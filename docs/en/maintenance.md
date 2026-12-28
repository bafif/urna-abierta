# Maintaining the server

[Español](../es/mantenimiento.md) · [Back to installation](installation.md)

The server makes its own backups and, on Alpine, applies the system's fixes. This guide is for the rest: checking that everything is fine,
updating, keeping a backup elsewhere, restoring it and closing everything at the end. How to create it is in
[Creating a server](servers.md).

## The commands

With SSH on the server:

```sh
sudo urna estado      # says whether everything is fine and what to do if not
sudo urna copia       # makes an encrypted backup now
sudo urna actualizar  # makes a backup and moves to the latest version
sudo urna reiniciar   # creates the containers again with what /opt/urna-abierta/.env says, keeping the data
sudo urna alpine      # on Alpine: makes a backup and moves to its new version
sudo urna invitar "Laura Méndez"   # if nobody in coordination can get into the app: see below
```

If the only person with “Coordinate with me” loses their phone or their browser's data is wiped, `sudo urna invitar` on its own says
who has that task. With the name of one of them, it gives them a new invitation, closes their other accesses (the lost phone's too, in
less than a minute) and lets them set up the second step again. With another name, it adds that person with the task. The invitation
works only once, expires in 14 days and goes in the log. Whoever gets into the server can already read the whole database, so this
gives them nothing new.

What was running comes back by itself after a reboot.

`urna` answers in the language the installer was used in, kept as `URNA_IDIOMA` in `/opt/urna-abierta/.env`, or in the server's when
that line is empty. For the other language just once: `sudo urna --idioma es estado`; for good, set that line to `es` or `en`.

## Updating

`sudo urna actualizar` downloads the latest published version, makes a backup, replaces the `urna` commands with that version's too,
and creates the containers again, keeping the data. To go to a particular version: `sudo urna actualizar v2026.12.27-45`. While
people are voting it does not update, unless you add `--igual`. Meanwhile, the site
stops answering for a minute or two. `sudo urna estado` says which version it is on.

Update before preparing an election or after closing it, never during voting or in the days before. If a new version brings a problem,
it has to show up in a [drill](drill.md), not on election day.

If the new version does not start, `urna actualizar` says so, with the last thing the server said, and explains how to go back in two
steps: `sudo urna actualizar` with the previous version, then `sudo urna restaurar` with the backup it made before updating. If the new
version had already changed the database, the previous one does not start until that backup is restored: `urna actualizar` names it
again, and not the backup it makes when going back, which that version cannot open.

The database stays in the new version's format. A backup made after updating restores on that version or a newer one.

## The system

On Alpine, the server applies the fixes of its Alpine version once a day, Podman's included. How the last run went stays in
`/var/log/urna-abierta-parches.log`. Alpine releases a new version every six months, and from then on the previous one stops getting
Podman fixes: `sudo urna estado` says when it is out. `sudo urna alpine` makes a backup and moves the server to the new version. Then
restart it with `sudo reboot`, and what was running comes back by itself. As with updating Urna Abierta, do it on a day with no
election going on. If it stops halfway, run it again and it goes on from there.

On other Linux systems, the system is updated the usual way for that Linux.

## Backups

The server makes the first one on installing and then one every 6 hours. It keeps the last 28 on its disk, which is one week, encrypted:
only the recovery key in your access file opens them.

### A backup off the server

If the server is lost, or the cloud closes the account, the backups on its disk are lost with it. There are two ways to always have one
elsewhere:

- **Download it from the app,** in **More**, **Backups**, now and then and above all before the election. On voting days, until someone
  downloads a backup made that day, the start screen of whoever looks after the system says “Download today’s backup”.
- **Send them to S3 storage.** The installer offers it in “Where do the backups stay?” and tests the key before going on. On a server
  already installed it is turned on by hand, as [Photos and backups in S3 storage](#photos-and-backups-in-s3-storage) explains. Each
  backup also goes to the bucket, already encrypted, and the 28 newest stay there. Better with a different company than the server's: the
  backup survives if that account closes.

`sudo urna estado` says whether the last backup reached the bucket. Without S3, it reminds you with a `note` line: the backups only live
on that server.

### Restoring a backup

First upload the backup to the server. From your computer, in the folder where you downloaded it and with the server's SSH key:

```sh
scp -i urna-abierta.key urna-20270406-063000.tar.age urna-admin@203.0.113.24:
```

On Windows the same command works in PowerShell; [WinSCP](https://winscp.net/) also does. The backup lands in your user's folder.
Then, on the server:

```sh
sudo urna restaurar urna-20270406-063000.tar.age YOUR-RECOVERY-KEY
```

Restoring replaces all the data on that server. It takes the recovery key of the installation that made the backup, the one in the
access file, which starts with `AGE-SECRET-KEY-1`: if it is another one, it says so, and if the file is not a backup or got cut while
uploading, it says that too. A backup from an installation before the public key ends in `.tar.gpg` and restores the same way, with
the key of back then.

Backups are [age](https://age-encryption.org) files, an open format: they also open without Urna Abierta, on any computer with that
program, keeping the key in a file: `age -d -i key.txt urna-20270406-063000.tar.age > backup.tar`.

The backups the server makes afterwards open with **its own** recovery key, not with the one of the restored backup. Keep both.

If the photos went to S3 storage, also fill in the `URNA_S3_...` lines of `/opt/urna-abierta/.env` on the new server and run
`sudo urna reiniciar`: those settings are not in the backup, and without them the server stores on disk and cannot find the photos in
the bucket. `urna restaurar` reminds you.

## Photos and backups in S3 storage

The photos of the tally sheets are kept on the server's disk and go into every backup. For most elections that is enough. S3 storage is
worth it to have the backups off the server, and also if you expect many tables (each photo weighs up to 8 MB and every backup carries all
of them) or if the server's disk is small. Once it is set up, the backups and the new photos go there.

Better decide this before the election. The photos already on disk can still be seen and still go into the backup; the new ones go to the
bucket. If you later go back to disk, the ones left in the bucket can no longer be seen in the app.

### Turning it on in a server that is already installed

The installer fills all of this in if you choose “In cloud storage too”. To turn it on later:

1. Edit `/opt/urna-abierta/.env` (for example with `sudo nano /opt/urna-abierta/.env`) and fill in the `URNA_S3_...` lines of the table. If
   your server was installed with an earlier version, those lines are not there: add them at the end. Write the values without quotes or
   spaces.
2. Run `sudo urna reiniciar`, so that the server takes the new settings. The data stays.
3. `sudo urna estado` should say `ok     photos: in the bucket ...`. If it says `wait`, the server is still testing the bucket: run it
   again in a minute.

| Variable | What it is |
| --- | --- |
| `URNA_S3_ENDPOINT` | The address of the service, without the bucket. Examples below. |
| `URNA_S3_BUCKET` | The name of the bucket. Create it first, private. |
| `URNA_S3_REGION` | The region of the bucket. If empty, `us-east-1`. |
| `URNA_S3_ACCESS_KEY_ID` | The public part of the access key. |
| `URNA_S3_SECRET_ACCESS_KEY` | The secret part. |
| `URNA_S3_PREFIX` | The folder inside the bucket. If empty, `fotos/`. If it does not end in `/`, one is added. If two installations use the same bucket, a trial one and the real one for example, each needs its own: otherwise they delete each other's backups. |

Photos go to the bucket only when both `URNA_S3_ENDPOINT` and `URNA_S3_BUCKET` are set; with both empty, they go to disk. With only one of
them, or without the access keys, the server does not start and says what is missing. Addresses are path-style
(`https://service/bucket/photo`), which every provider below accepts.

### What is kept there

The backups go to the `backups/` folder, inside the photos one. The installer gives each installation a folder of its own (`urna-` and eight
letters and digits), which the access file writes down. If you set it up by hand and did not change `URNA_S3_PREFIX`, it is
`fotos/backups/`.

Before leaving the server, each photo is encrypted with AES-256-GCM, with a key derived from `URNA_FIELD_KEY`. The provider keeps data it
cannot read, under names that do not say which photo they are either. Without that key the photos cannot be opened: that is why it travels
inside every backup. The bucket settings (address, name and access keys) are not in the backup. To get everything back you need the backup,
the recovery key and those settings, which you set again on the new server.

**The photos in the bucket are not in the backup.** The backup carries the database and the photo folder on disk, which with S3 stays empty
or holds the older ones. The photos in the bucket are looked after by the provider; for more safety, turn on versioning for the bucket.

### What the key has to be allowed to do

The access key has to be able to save, read, list and delete in that bucket, and nowhere else:

- **Without permission to list,** the backups are still sent, but the old ones pile up.
- **Without permission to delete,** the old ones are not deleted either, and one of the objects the server tests itself with remains, always
  the same one.

Each time it starts, the server writes, reads and deletes a test object. If something fails, it writes so in plain sight in its log and
`urna estado` marks it as `FAIL`, but everything else keeps working: a photo that cannot be stored is not stored anywhere else, and each
phone keeps it and sends it again until it gets in.

A backup over 5 GB does not fit in one upload: it stays only on the server, and `urna estado` flags it. It happens when many photos from
before using the bucket were left on disk.

### Address and region for each provider

- **AWS S3:** `https://s3.<region>.amazonaws.com`, for example `https://s3.sa-east-1.amazonaws.com` with the region `sa-east-1`. It has to
  be the region of the bucket. For the keys, create an IAM user that can only `s3:PutObject`, `s3:GetObject` and `s3:DeleteObject` on
  `arn:aws:s3:::YOUR-BUCKET/*`, and `s3:ListBucket` on `arn:aws:s3:::YOUR-BUCKET` (without `/*`). Without permission to list, AWS answers
  "access denied" instead of "not found" when asked for a photo it does not have, and the server cannot tell a missing photo from a key
  without permission.
- **Oracle Object Storage:** use its S3 compatibility API, `https://<namespace>.compat.objectstorage.<region>.oci.customer-oci.com`, with
  the Oracle region, for example `sa-saopaulo-1`. The namespace shows in the bucket details. The keys are a **Customer Secret Key**, from
  your profile: Oracle shows the secret part only once.
  [Oracle's documentation](https://docs.oracle.com/en-us/iaas/Content/Object/Tasks/s3compatibleapi.htm).
- **Cloudflare R2:** `https://<account-id>.r2.cloudflarestorage.com`, with the region `auto`. The keys are an R2 API token with object read
  and write permission on that bucket. [Cloudflare's documentation](https://developers.cloudflare.com/r2/api/s3/api/).
- **Your own MinIO:** its address, for example `https://minio.your-domain.org`, with the region `us-east-1` unless you set another one. Use
  `https`: with `http` the photos still travel encrypted, but anyone on the way sees the signed requests. Only inside your own network it
  makes no difference.

**Status.** I tested it against MinIO and against a simulation that checks every signature; not yet against AWS, Oracle or R2.

## When the election is over

The server is seasonal. Purge the data from the app, download the last backup if needed and delete the machine, the disk and the address in
the cloud's console. If you do not delete them, they may keep charging.

If the photos went to S3 storage, they stay in the bucket even after you purge and delete the server, along with the backups in the
`backups/` folder, and the provider keeps charging for them. When you no longer need them, empty the bucket in the provider's console (every
version, if you turned on versioning), delete it and delete the access key you created for the server.
