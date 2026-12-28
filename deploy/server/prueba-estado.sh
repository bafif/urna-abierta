#!/bin/sh
# Runs «urna estado» against fakes of podman, curl, timedatectl and openssl, and checks what it says, in Spanish
# and in English.
#   sh deploy/server/prueba-estado.sh
set -eu
urna=$(cd "$(dirname "$0")" && pwd)/urna
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/bin" "$work/home/copias" "$work/home/fotos"

# Every container is running. The server answers with FAKE_HEALTH, or not at all when it is empty.
cat >"$work/bin/podman" <<'EOF'
#!/bin/sh
[ "$1" = inspect ] && { echo running; exit 0; }
# How many elections are being voted: none, if not said.
case "$*" in *"FROM elections WHERE status"*) echo "${FAKE_VOTING:-0}"; exit 0 ;; esac
exit 1
EOF
cat >"$work/bin/curl" <<'EOF'
#!/bin/sh
[ -n "${FAKE_HEALTH:-}" ] || exit 7
printf '%s' "$FAKE_HEALTH"
EOF
printf '#!/bin/sh\necho yes\n' >"$work/bin/timedatectl"
# There is a certificate only when FAKE_CERT says until when. FAKE_LEFT is how many seconds it has left: plenty, if not said.
cat >"$work/bin/openssl" <<'EOF'
#!/bin/sh
[ "$3" = -checkend ] && { [ "${FAKE_LEFT:-400000}" -gt "$4" ]; exit; }
[ "$1" = x509 ] && [ -n "${FAKE_CERT:-}" ] && { echo "notAfter=$FAKE_CERT"; exit 0; }
exit 1
EOF
chmod +x "$work/bin/"*
touch "$work/home/copias/urna-20270101-000000.tar.gpg"

failures=0
# estado <name> <.env lines> [VAR=value…]: runs it on a system in Spanish, keeping what it says in $said. $args, when
# set, goes in place of «estado».
args=''
estado() {
  name=$1 env=$2
  shift 2
  printf '%s\n' 'URNA_IMAGE_SERVER=ghcr.io/bafif/urna-abierta-server:v9.9.9' 'URNA_SITE=https://203.0.113.24' 'URNA_POD=otra' "$env" >"$work/home/.env"
  # shellcheck disable=SC2086
  said=$(env PATH="$work/bin:$PATH" URNA_HOME="$work/home" URNA_RUN_AS_ROOT=si LANG=es_AR.UTF-8 LC_ALL= LC_MESSAGES= LANGUAGE= URNA_IDIOMA= "$@" sh "$urna" ${args:-estado} 2>&1 || true)
}
says() {
  case "$said" in
    *"$1"*) ;;
    *) echo "FALLA $name: no dice «$1»"; printf '%s\n' "$said" | sed 's/^/    /'; failures=$((failures + 1)) ;;
  esac
}
never() {
  case "$said" in
    *"$1"*) echo "FALLA $name: dice «$1»"; printf '%s\n' "$said" | sed 's/^/    /'; failures=$((failures + 1)) ;;
  esac
}

bucket='URNA_S3_ENDPOINT=https://s3.ejemplo.test
URNA_S3_BUCKET=fotos-prueba'

cert='FAKE_CERT=Feb  1 00:00:00 2027 GMT'

# The first boot while the cloud's firewall keeps the ports closed: it is the certificate, not the server.
estado 'sin certificado todavía' ''
says 'espera el servidor responde: sin certificado no se le puede preguntar'
says 'FALLA  certificado: todavía no hay'
says 'abrí TCP 80 y 443, y UDP 443, en el firewall de la nube'
never 'podman logs'

estado 'sin respuesta, con bucket' "$bucket" "$cert"
says 'FALLA  el servidor responde: no contesta. Mirá lo último que dijo con «podman logs --tail 50 otra-server»'
never 'urna-server'
says 'espera fotos: según .env se guardan en el bucket fotos-prueba de https://s3.ejemplo.test, cifradas. El bucket no entra en la copia. Hasta que el servidor conteste, no se sabe si llegan'

estado 'sin respuesta, sin bucket' '' "$cert"
says "bien   fotos: en el disco, en $work/home/fotos, y entran en la copia"

estado 'sin respuesta, entrando como root' "$bucket" "$cert" URNA_FROM_ROOT=si
says "no contesta. Mirá lo último que dijo con «sudo runuser -u $(id -un) -- env XDG_RUNTIME_DIR=/run/user/$(id -u) HOME=$work/home podman logs --tail 50 otra-server»"

estado 'con respuesta, con bucket' "$bucket" "$cert" FAKE_HEALTH='{"ok":true,"photos":{"storage":"s3","working":true}}'
says 'bien   el servidor responde'
says 'bien   fotos: en el bucket fotos-prueba de https://s3.ejemplo.test, cifradas'
says 'bien   certificado hasta: Feb  1 00:00:00 2027 GMT'

estado 'el bucket no anda' "$bucket" "$cert" FAKE_HEALTH='{"ok":true,"photos":{"storage":"s3","working":false}}'
says 'FALLA  fotos: no se pueden guardar en el bucket fotos-prueba'
says '«podman logs --tail 50 otra-server»'

estado 'el certificado venció' '' "$cert" FAKE_LEFT=0 FAKE_HEALTH='{"ok":true}'
says 'FALLA  certificado: venció el Feb  1 00:00:00 2027 GMT, y los teléfonos no dejan entrar'
never 'Todo en orden'

estado 'el certificado no se renueva' '' "$cert" FAKE_LEFT=3600 FAKE_HEALTH='{"ok":true}'
says 'FALLA  certificado: vence el Feb  1 00:00:00 2027 GMT y todavía no se renovó'
never 'Todo en orden'

estado 'un certificado de prueba dura horas' 'URNA_CERT=internal' "$cert" FAKE_LEFT=3600 FAKE_HEALTH='{"ok":true}'
says 'bien   certificado hasta'

# In English: on a system that is not in Spanish, and when asked for it.
estado 'in English, without a certificate yet' '' LANG=C.UTF-8
says 'wait   the server answers: without a certificate it cannot be asked'
says 'FAIL   certificate: there is none yet'
says 'open TCP 80 and 443, and UDP 443, in the cloud firewall'
never 'FALLA'

estado 'in English, answering, with a bucket' "$bucket" "$cert" LANG=en_US.UTF-8 FAKE_HEALTH='{"ok":true,"photos":{"storage":"s3","working":true}}'
says 'ok     the server answers'
says 'ok     photos: in the bucket fotos-prueba at https://s3.ejemplo.test, encrypted'
says 'ok     certificate until: Feb  1 00:00:00 2027 GMT'

estado 'in English, not answering' "$bucket" "$cert" URNA_IDIOMA=en
says 'FAIL   the server answers: it does not answer. See the last thing it said with “podman logs --tail 50 otra-server”'

# The language of the installer, in .env, wins over the system's; --idioma wins over both.
estado 'el idioma del instalador' 'URNA_IDIOMA=es' "$cert" LANG=en_US.UTF-8
says 'bien   certificado hasta'
args='--idioma en estado'
estado 'with --idioma' 'URNA_IDIOMA=es' "$cert"
says 'ok     certificate until'
args=''
estado 'LANGUAGE con español' '' "$cert" LANG=en_US.UTF-8 LANGUAGE=fr:es
says 'bien   certificado hasta'

args='actualizar v9.9.10'
estado 'actualizar durante la votación' 'URNA_IMAGE_WEB=ghcr.io/bafif/urna-abierta-web:v9.9.9' FAKE_VOTING=1
says 'Hay una votación en curso'
never 'Bajando la versión'
estado 'actualizar sin votación' 'URNA_IMAGE_WEB=ghcr.io/bafif/urna-abierta-web:v9.9.9'
says 'Bajando la versión v9.9.10'
for args in 'actualizar v9.9.10 --igual' 'actualizar --igual v9.9.10'; do
  estado "$args" 'URNA_IMAGE_WEB=ghcr.io/bafif/urna-abierta-web:v9.9.9' FAKE_VOTING=1
  says 'Bajando la versión v9.9.10'
done

args=ayuda
estado 'help in English' '' LANG=C
says 'urna estado              says whether everything is fine'
says 'With --idioma es or --idioma en before the command'
args=''

[ "$failures" = 0 ] && echo 'urna estado: todo como se espera.'
exit "$failures"
