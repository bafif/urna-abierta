# Prepares a Linux machine and starts Urna Abierta. Runs as root, once. Debian, Ubuntu, Kali and the like (apt),
# Fedora and the like (dnf), Arch (pacman), Alpine (apk) and openSUSE (zypper); systemd or OpenRC.
# The installer puts the settings before this, so that it fits in one block. The `urna` script comes in the server image.
set -eu

home=/opt/urna-abierta
# Whoever runs this may be in a folder the user of the containers cannot enter.
cd /
# Each step says a key, and the installer shows it in the person's language. Words, so that a log still reads.
say() { printf 'urna-abierta: %s\n' "$*"; }

if command -v apt-get >/dev/null 2>&1; then pm=apt
elif command -v dnf >/dev/null 2>&1; then pm=dnf
elif command -v pacman >/dev/null 2>&1; then pm=pacman
elif command -v apk >/dev/null 2>&1; then pm=apk
elif command -v zypper >/dev/null 2>&1; then pm=zypper
else
  say 'needs_supported_linux' >&2
  exit 1
fi

# A machine created minutes ago may still be setting itself up, or updating, and holding apt. Over SSH it waits for
# cloud-init to finish; when this runs inside cloud-init, as pasted text, waiting for it would never end.
case "$0" in
  */var/lib/cloud/*) ;;
  *) if command -v cloud-init >/dev/null 2>&1; then say 'waiting_system'; timeout 900 cloud-init status --wait >/dev/null 2>&1 || true; fi ;;
esac
say 'packages'
case "$pm" in
  apt)
    export DEBIAN_FRONTEND=noninteractive
    apt_get() { apt-get -o DPkg::Lock::Timeout=600 "$@"; }
    # Updating the lists has its own lock, which the timeout above may not cover.
    tries=1
    until apt_get update -qq; do
      [ "$tries" -lt 10 ] || exit 1
      tries=$((tries + 1))
      sleep 20
    done
    # sudo: a minimal Debian may come without it, and the way in for later (urna-admin) needs it.
    apt_get install -y -qq podman uidmap slirp4netns passt gnupg curl openssl dbus-user-session sudo >/dev/null
    ;;
  dnf) dnf install -y -q podman shadow-utils slirp4netns passt gnupg2 curl openssl sudo util-linux >/dev/null ;;
  # The whole system up to date first: Arch does not support installing over old package lists.
  pacman) pacman -Syu --noconfirm --needed podman slirp4netns passt gnupg curl openssl sudo shadow util-linux >/dev/null ;;
  apk)
    # Podman is in the community repository, which some images leave commented out.
    grep -q '^[^#].*/community' /etc/apk/repositories || sed -i 's|^#\(.*/community\)$|\1|' /etc/apk/repositories
    apk update -q
    # shadow: useradd; shadow-subids: the ranges of ids rootless Podman needs; runuser: what `urna` uses as root;
    # busybox-openrc: the service of crond, which makes the backups; nano: the editor the servers' guide names.
    apk add -q podman slirp4netns passt gnupg curl openssl sudo shadow shadow-subids runuser util-linux-misc \
      iptables busybox-openrc nano >/dev/null
    ;;
  zypper) zypper --non-interactive --quiet install podman slirp4netns passt gpg2 curl openssl sudo shadow util-linux >/dev/null ;;
esac

# OpenRC (Alpine): rootless Podman needs the unified cgroups, which OpenRC mounts with its cgroups service.
openrc=
if command -v rc-service >/dev/null 2>&1 && [ ! -d /run/systemd/system ]; then
  openrc=si
  if ! grep -q '^rc_cgroup_mode="unified"' /etc/rc.conf 2>/dev/null; then
    sed -i 's/^#*rc_cgroup_mode=.*/rc_cgroup_mode="unified"/' /etc/rc.conf
    grep -q '^rc_cgroup_mode=' /etc/rc.conf || echo 'rc_cgroup_mode="unified"' >>/etc/rc.conf
  fi
  rc-update add cgroups boot >/dev/null 2>&1 || true
  rc-service cgroups start >/dev/null 2>&1 || true
fi

# Small free machines: a little swap avoids killing the database under a peak.
if [ "$(tail -n +2 /proc/swaps | wc -l)" = 0 ] && [ "$(awk '/MemTotal/ {print $2}' /proc/meminfo)" -lt 2000000 ] && [ -z "${URNA_NO_SWAP:-}" ]; then
  say 'swap'
  { fallocate -l 1G /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count=1024 2>/dev/null; } && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile && echo '/swapfile none swap sw 0 0' >>/etc/fstab || say 'swap_failed'
fi

# Oracle's Ubuntu images come with a firewall that only lets SSH in.
if command -v iptables >/dev/null 2>&1 && iptables -S INPUT 2>/dev/null | grep -q -- '-j REJECT'; then
  say 'firewall'
  iptables -I INPUT 1 -p tcp -m multiport --dports 80,443 -j ACCEPT
  iptables -I INPUT 1 -p udp --dport 443 -j ACCEPT
  command -v netfilter-persistent >/dev/null 2>&1 && netfilter-persistent save >/dev/null 2>&1 || true
  [ -n "$openrc" ] && rc-service iptables save >/dev/null 2>&1 && rc-update add iptables default >/dev/null 2>&1 || true
fi

# Fedora and openSUSE come with firewalld, which lets in only SSH.
if command -v firewall-cmd >/dev/null 2>&1 && firewall-cmd --state >/dev/null 2>&1; then
  say 'firewall'
  firewall-cmd -q --permanent --add-service=http --add-service=https --add-port=443/udp && firewall-cmd -q --reload || true
fi

if ! id urna >/dev/null 2>&1; then
  useradd --create-home --home-dir "$home" --shell /bin/sh urna
fi
uid=$(id -u urna)
# Rootless Podman needs ranges of ids; some useradd do not give them.
grep -q '^urna:' /etc/subuid 2>/dev/null || echo "urna:$((100000 + uid * 65536)):65536" >>/etc/subuid
grep -q '^urna:' /etc/subgid 2>/dev/null || echo "urna:$((100000 + uid * 65536)):65536" >>/etc/subgid
echo 'net.ipv4.ip_unprivileged_port_start=80' >/etc/sysctl.d/90-urna-abierta.conf
sysctl -q --system >/dev/null 2>&1 || sysctl -q -w net.ipv4.ip_unprivileged_port_start=80 >/dev/null 2>&1 || true
loginctl enable-linger urna 2>/dev/null || true
# The session of the user takes a moment to appear, and without systemd it never does.
for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
  [ -d "/run/user/$uid" ] && break
  sleep 1
done
[ -d "/run/user/$uid" ] || install -d -m 700 -o urna -g urna "/run/user/$uid"

# Without an address given, the machine asks what its public one is.
if [ "${URNA_SITE:-}" = auto ]; then
  ip=$(curl -4 -fsS --max-time 8 https://checkip.amazonaws.com || curl -4 -fsS --max-time 8 https://api.ipify.org)
  URNA_SITE=https://$(printf '%s' "$ip" | tr -d '[:space:]')
fi

# What nobody has to see is made here, not in the block that installs, which a cloud keeps where its console shows it:
# the database password and the key of the sealed fields. Installing again keeps those of the installation that is
# there, which its database and its sealed fields need.
kept() { sed -n "s/^$1=\([0-9a-f]\{1,\}\)\$/\1/p" "$home/.env" 2>/dev/null | head -n 1; }
POSTGRES_PASSWORD=$(kept POSTGRES_PASSWORD)
[ -n "$POSTGRES_PASSWORD" ] || POSTGRES_PASSWORD=$(openssl rand -hex 24)
URNA_FIELD_KEY=$(kept URNA_FIELD_KEY)
[ -n "$URNA_FIELD_KEY" ] || URNA_FIELD_KEY=$(openssl rand -hex 32)

# The language «urna» answers in: the one of the installer, es or en. Empty, it follows the system's.
case "${URNA_IDIOMA:-}" in es | en) ;; *) URNA_IDIOMA='' ;; esac
if [ "$URNA_IDIOMA" = es ]; then
  backup_unit='Copia de seguridad de Urna Abierta' backup_timer='Una copia cada 6 horas'
else
  backup_unit='Urna Abierta backup' backup_timer='A backup every 6 hours'
fi

umask 077
# Installing again starts from the .env that is there: what someone wrote by hand stays, unless this run brings its own.
previous=$home/.env.anterior
rm -f "$previous"
[ ! -f "$home/.env" ] || cp "$home/.env" "$previous"
cat >"$home/.env" <<EOF
POSTGRES_PASSWORD=$POSTGRES_PASSWORD
URNA_FIELD_KEY=$URNA_FIELD_KEY
URNA_BACKUP_PUBLIC_KEY=$URNA_BACKUP_PUBLIC_KEY
URNA_SETUP_CODE_HASH=$URNA_SETUP_CODE_HASH
URNA_TEMA=$URNA_TEMA
URNA_SITE=$URNA_SITE
URNA_CERT=$URNA_CERT
URNA_IMAGE_DB=$URNA_IMAGE_DB
URNA_IMAGE_SERVER=$URNA_IMAGE_SERVER
URNA_IMAGE_WEB=$URNA_IMAGE_WEB
# Idioma de «urna»: es o en; vacío, el del sistema. Language of «urna»: es or en; empty, the system's.
URNA_IDIOMA=$URNA_IDIOMA
# Fotos en un almacenamiento S3: si quedan vacías, van al disco. Después de cambiarlas, «urna reiniciar».
# Photos in S3 storage: left empty, they go to disk. After changing them, «urna reiniciar».
URNA_S3_ENDPOINT=${URNA_S3_ENDPOINT:-}
URNA_S3_BUCKET=${URNA_S3_BUCKET:-}
URNA_S3_REGION=${URNA_S3_REGION:-}
URNA_S3_ACCESS_KEY_ID=${URNA_S3_ACCESS_KEY_ID:-}
URNA_S3_SECRET_ACCESS_KEY=${URNA_S3_SECRET_ACCESS_KEY:-}
URNA_S3_PREFIX=${URNA_S3_PREFIX:-}
${URNA_EXTRA_ENV:-}
EOF
if [ -f "$previous" ]; then
  # Without a bucket chosen now, the one it had. Half of one and half of the other would open neither.
  if [ -z "${URNA_S3_ENDPOINT:-}" ] && grep -q '^URNA_S3_ENDPOINT=.' "$previous"; then sed -i '/^URNA_S3_/d' "$home/.env"; fi
  # An old plain setup code would win over the new one.
  awk -F= 'NR == FNR { set[$1] = 1; next } /^[A-Za-z_][A-Za-z0-9_]*=/ && $1 != "URNA_SETUP_CODE" && !($1 in set)' "$home/.env" "$previous" >"$home/.env.sumar"
  cat "$home/.env.sumar" >>"$home/.env"
  rm -f "$home/.env.sumar" "$previous"
fi
umask 022
mkdir -p "$home/copias" "$home/fotos" "$home/.config/systemd/user/default.target.wants" "$home/.config/systemd/user/timers.target.wants"

cat >"$home/.config/systemd/user/urna-abierta.service" <<EOF
[Unit]
Description=Urna Abierta
After=network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
Environment=URNA_HOME=$home
ExecStart=$home/urna arrancar sin-esperar
ExecStop=$home/urna frenar
TimeoutStartSec=600

[Install]
WantedBy=default.target
EOF
cat >"$home/.config/systemd/user/urna-copia.service" <<EOF
[Unit]
Description=$backup_unit

[Service]
Type=oneshot
Environment=URNA_HOME=$home
ExecStart=$home/urna copia
EOF
cat >"$home/.config/systemd/user/urna-copia.timer" <<EOF
[Unit]
Description=$backup_timer

[Timer]
OnCalendar=00/6:30
Persistent=true

[Install]
WantedBy=timers.target
EOF
ln -sf ../urna-abierta.service "$home/.config/systemd/user/default.target.wants/urna-abierta.service"
ln -sf ../urna-copia.timer "$home/.config/systemd/user/timers.target.wants/urna-copia.timer"
# Not everything inside: the volumes and the photos belong to the users of the containers, which may be running.
chown urna:urna "$home" "$home/.env"
chown -R urna:urna "$home/copias" "$home/.config"
[ -n "$(ls -A "$home/fotos")" ] || chown urna:urna "$home/fotos"
chmod 600 "$home/.env"

run_as_urna() { runuser -u urna -- env XDG_RUNTIME_DIR="/run/user/$uid" HOME="$home" URNA_HOME="$home" "$@"; }

if [ -n "${URNA_IMAGES_TAR:-}" ]; then
  say 'images_load'
  run_as_urna podman load -q -i "$URNA_IMAGES_TAR" >/dev/null
else
  say 'images_pull'
  run_as_urna podman pull -q "$URNA_IMAGE_DB" "$URNA_IMAGE_SERVER" "$URNA_IMAGE_WEB" >/dev/null
fi
# The commands of this version, from its image: «urna actualizar» brings the ones of the next.
run_as_urna podman run --rm --network none --entrypoint cat "$URNA_IMAGE_SERVER" /app/urna >"$home/urna"
chown urna:urna "$home/urna"
chmod 755 "$home/urna"
ln -sf "$home/urna" /usr/local/bin/urna

# A way in for later, to update the server or restore a copy, with the key of the access file the installer gave.
if [ -n "${URNA_ADMIN_KEY:-}" ]; then
  shell=/bin/bash
  [ -x "$shell" ] || shell=/bin/sh
  id urna-admin >/dev/null 2>&1 || useradd -m -s "$shell" urna-admin
  # No password, but not locked: useradd leaves the account locked, and an sshd without PAM, like Alpine's, turns a
  # locked one away even with its key. Also on an installation that is already there.
  echo 'urna-admin:*' | chpasswd -e
  install -d -m 700 -o urna-admin -g urna-admin /home/urna-admin/.ssh
  printf 'ssh-ed25519 %s urna-abierta\n' "$URNA_ADMIN_KEY" >/home/urna-admin/.ssh/authorized_keys
  chown urna-admin:urna-admin /home/urna-admin/.ssh/authorized_keys
  chmod 600 /home/urna-admin/.ssh/authorized_keys
  printf 'urna-admin ALL=(ALL) NOPASSWD:ALL\n' >/etc/sudoers.d/urna-admin
  chmod 440 /etc/sudoers.d/urna-admin
fi
# Whoever came in with root's password the first time: from now on, only keys. This file goes before the ones of the
# cloud, and the first value sshd reads is the one it keeps.
if [ "${URNA_SOLO_LLAVES:-}" = si ] && [ -n "${URNA_ADMIN_KEY:-}" ] && [ -d /etc/ssh/sshd_config.d ]; then
  printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\n' >/etc/ssh/sshd_config.d/10-urna-abierta.conf
  systemctl reload ssh 2>/dev/null || systemctl reload sshd 2>/dev/null || rc-service sshd reload 2>/dev/null || true
fi

say 'starting'
# Installing again on a machine that already has it: the containers that exist keep the settings they were made with, so
# they are made again. The data stays, in volumes and folders.
run_as_urna podman pod rm -f urna >/dev/null 2>&1 || true
# With a user session it starts through systemd, so that it comes back after a reboot.
if [ -d "/run/user/$uid" ] && run_as_urna systemctl --user daemon-reload 2>/dev/null; then
  run_as_urna systemctl --user enable --now urna-copia.timer >/dev/null 2>&1 || true
  run_as_urna systemctl --user enable --now urna-abierta.service >/dev/null 2>&1 || true
fi
# Without systemd (OpenRC): a service of the system starts it at boot as urna, and cron makes the backups at the same
# hours as the timer (00/6:30). /run/user is lost at each boot, and nothing else makes it without systemd: the service
# makes it again, parent first, which checkpath does not.
if [ -n "$openrc" ]; then
  cat >/etc/init.d/urna-abierta <<EOF
#!/sbin/openrc-run
description="Urna Abierta"
depend() { need net cgroups; after firewall iptables sysctl; }
start() {
  ebegin "Urna Abierta"
  checkpath -d -m 0755 /run/user
  # The ports 80 and 443 for a user that is not root, also where nothing applies sysctl.d at boot.
  sysctl -q -w net.ipv4.ip_unprivileged_port_start=80 >/dev/null 2>&1 || true
  checkpath -d -m 0700 -o urna:urna /run/user/$uid
  runuser -u urna -- env XDG_RUNTIME_DIR=/run/user/$uid HOME=$home URNA_HOME=$home $home/urna arrancar sin-esperar
  eend \$?
}
stop() {
  ebegin "Urna Abierta"
  runuser -u urna -- env XDG_RUNTIME_DIR=/run/user/$uid HOME=$home URNA_HOME=$home $home/urna frenar
  eend \$?
}
EOF
  chmod 755 /etc/init.d/urna-abierta
  rc-update add urna-abierta default >/dev/null 2>&1 || true
  # Started through OpenRC, so that it counts as running and is stopped well when the machine shuts down.
  rc-service urna-abierta start >/dev/null 2>&1 || true
  printf '30 0,6,12,18 * * * XDG_RUNTIME_DIR=/run/user/%s HOME=%s URNA_HOME=%s %s/urna copia\n' "$uid" "$home" "$home" "$home" |
    crontab -u urna -
  rc-update add crond default >/dev/null 2>&1 || true
  rc-service crond start >/dev/null 2>&1 || true
fi
# Alpine applies no fixes by itself, as Ubuntu does: every day, at the hour of its periodic tasks, the fixes of this
# Alpine version, Podman's included. Never a new version of Alpine, which changes more than fixes. The last run stays in
# the log.
if [ "$pm" = apk ] && [ -d /etc/periodic/daily ]; then
  cat >/etc/periodic/daily/urna-abierta-parches <<'EOF'
#!/bin/sh
{ date; apk update -q && apk upgrade -q --no-interactive; echo "rc=$?"; } >/var/log/urna-abierta-parches.log 2>&1
EOF
  chmod 755 /etc/periodic/daily/urna-abierta-parches
fi
# Starts what systemd did not, waits for it to answer and makes the first backup. A slow certificate, as while the
# cloud's firewall keeps 80 and 443 closed, stops nothing: everything keeps running, and «urna estado» says what is missing.
answered=0
run_as_urna "$home/urna" arrancar || answered=$?
case "$answered" in
  0) say "ready $URNA_SITE" ;;
  3) say "still_waiting $URNA_SITE" ;;
  *) exit 1 ;;
esac
