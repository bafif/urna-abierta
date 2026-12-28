# Mantener el servidor

[English](../en/maintenance.md) · [Volver a la instalación](instalacion.md)

El servidor hace solo sus copias de seguridad y, si es Alpine, aplica los arreglos del sistema. Esta guía es para lo demás: mirar si está
todo bien, actualizar, tener una copia afuera, restaurarla y cerrar todo al terminar. Cómo crearlo está en
[Crear un servidor](servidores.md).

## Los comandos

Con SSH en el servidor:

```sh
sudo urna estado      # dice si está todo bien y qué hacer si no
sudo urna copia       # hace una copia cifrada ahora
sudo urna actualizar  # hace una copia y pasa a la última versión
sudo urna reiniciar   # vuelve a crear los contenedores con lo que dice /opt/urna-abierta/.env, sin borrar datos
sudo urna alpine      # en Alpine: hace una copia y pasa a su versión nueva
sudo urna invitar "Laura Méndez"   # si nadie de coordinación puede entrar a la app: ver abajo
```

Si la única persona con «Coordinar conmigo» pierde el teléfono o se le borran los datos del navegador, `sudo urna invitar` sin nada
más dice quién tiene esa tarea. Con el nombre de una de esas personas, le da una invitación nueva, cierra sus otros accesos (también el
del teléfono perdido, en menos de un minuto) y le deja configurar de nuevo el segundo paso. Con otro nombre, suma a esa persona con la
tarea. La invitación sirve una sola vez, vence en 14 días y queda en el registro. Quien entra al servidor ya puede leer la base entera,
así que esto no le da nada nuevo.

Lo que estaba andando vuelve solo después de un reinicio.

`urna` contesta en el idioma en que se usó el instalador, que queda como `URNA_IDIOMA` en `/opt/urna-abierta/.env`, o en el del servidor
si esa línea está vacía. Para el otro idioma por una vez: `sudo urna --idioma en estado`; para siempre, poné `es` o `en` en esa línea.

## Actualizar

`sudo urna actualizar` baja la última versión publicada, hace una copia, cambia también los comandos de `urna` por los de esa versión y
vuelve a crear los contenedores, sin borrar datos. Para ir a una versión en particular: `sudo urna actualizar v2026.12.27-45`. Con una votación en curso no
actualiza, salvo que le agregues `--igual`. Mientras tanto,
el sitio deja de responder uno o dos minutos. `sudo urna estado` dice en qué versión está.

Actualizá antes de preparar una elección o después de cerrarla, nunca durante la votación ni en los días previos. Si una versión nueva
trae un problema, tiene que aparecer en un [simulacro](simulacro.md), no el día de la elección.

Si la versión nueva no arranca, `urna actualizar` lo dice, con lo último que dijo el servidor, y explica cómo volver en dos pasos:
`sudo urna actualizar` con la versión anterior, y después `sudo urna restaurar` con la copia que hizo antes de actualizar. Si la versión
nueva llegó a cambiar la base, la anterior no arranca hasta restaurar esa copia: `urna actualizar` vuelve a nombrarla, y no la copia que
hace al volver, que esa versión no puede abrir.

La base queda en el formato de la versión nueva. Una copia hecha después de actualizar se restaura en esa versión o en una más nueva.

## El sistema

En Alpine, el servidor aplica una vez por día los arreglos de su versión de Alpine, los de Podman incluidos. Cómo salió la última
vez queda en `/var/log/urna-abierta-parches.log`. Alpine saca una versión nueva cada seis meses, y desde ese momento la anterior deja
de recibir arreglos de Podman: `sudo urna estado` avisa cuando sale. `sudo urna alpine` hace una copia y pasa el servidor a la versión
nueva. Después reinicialo con `sudo reboot`, y lo que estaba andando vuelve solo. Como al actualizar Urna Abierta, hacelo un día sin
elección en curso. Si se corta a mitad de camino, correlo de nuevo y sigue desde ahí.

En otros Linux, el sistema se actualiza como siempre en ese Linux.

## Copias de seguridad

El servidor hace la primera al instalarse y después una cada 6 horas. Guarda en su disco las últimas 28, que son una semana, cifradas: solo
las abre la llave de recuperación de tu archivo de acceso.

### Una copia fuera del servidor

Si se pierde el servidor, o la nube cierra la cuenta, las copias de su disco se pierden con él. Hay dos maneras de tener siempre una
afuera:

- **Bajarla desde la app,** en **Más cosas**, **Copias de seguridad**, cada tanto y sobre todo antes de la elección. Los días de
  votación, mientras nadie haya bajado una copia de ese día, el inicio de quien cuida el sistema dice «Bajá la copia de hoy».
- **Mandarlas a un almacenamiento S3.** El instalador lo ofrece en «¿Dónde quedan las copias de seguridad?» y prueba la clave antes de
  seguir. En un servidor ya instalado se activa a mano, como explica
  [Fotos y copias en un almacenamiento S3](#fotos-y-copias-en-un-almacenamiento-s3). Cada copia va también al bucket, ya cifrada, y ahí
  quedan las 28 más nuevas. Conviene que sea de otra empresa que la del servidor: así la copia sobrevive si se cierra esa cuenta.

`sudo urna estado` dice si la última copia llegó al bucket. Sin S3, lo recuerda con una línea `aviso`: las copias quedan solo en ese
servidor.

### Restaurar una copia

Primero subí la copia al servidor. Desde tu computadora, en la carpeta donde la bajaste y con la llave SSH del servidor:

```sh
scp -i urna-abierta.key urna-20270406-063000.tar.age urna-admin@203.0.113.24:
```

En Windows ese mismo comando anda en PowerShell; también sirve [WinSCP](https://winscp.net/). La copia queda en la carpeta de tu
usuario. Después, en el servidor:

```sh
sudo urna restaurar urna-20270406-063000.tar.age TU-LLAVE-DE-RECUPERACION
```

Restaurar reemplaza todos los datos de ese servidor. Va la llave de recuperación de la instalación que hizo la copia, la del archivo de
acceso, que empieza con `AGE-SECRET-KEY-1`: si es otra, lo dice, y si el archivo no es una copia o se cortó al subirlo, también. Una
copia de una instalación anterior a la llave pública termina en `.tar.gpg` y se restaura igual, con la llave de entonces.

Las copias son archivos de [age](https://age-encryption.org), un formato abierto: también se abren sin Urna Abierta, en cualquier
computadora con ese programa, guardando la llave en un archivo: `age -d -i llave.txt urna-20270406-063000.tar.age > copia.tar`.

Las copias que el servidor haga después se abren con **su** llave de recuperación, no con la de la copia restaurada. Guardá las dos.

Si las fotos iban a un almacenamiento S3, en el servidor nuevo completá también las líneas `URNA_S3_...` de `/opt/urna-abierta/.env`
y corré `sudo urna reiniciar`: esos datos no entran en la copia, y sin ellos el servidor guarda en el disco y no encuentra las fotos del
bucket. `urna restaurar` te lo recuerda.

## Fotos y copias en un almacenamiento S3

Las fotos de las actas se guardan en el disco del servidor y entran en cada copia de seguridad. Para la mayoría de las elecciones alcanza.
Un almacenamiento S3 conviene para tener las copias fuera del servidor, y también si esperás muchas mesas (cada foto pesa hasta 8 MB y
cada copia las lleva todas) o si el disco del servidor es chico. Cuando está configurado, van ahí las copias y las fotos nuevas.

Conviene decidirlo antes de la elección. Las fotos que ya estaban en el disco se siguen viendo y siguen entrando en la copia; las nuevas
van al bucket. Si después volvés al disco, las que quedaron en el bucket dejan de verse en la app.

### Activarlo en un servidor ya instalado

El instalador completa todo esto si elegís «También en un almacenamiento en la nube». Para activarlo después:

1. Editá `/opt/urna-abierta/.env` (por ejemplo con `sudo nano /opt/urna-abierta/.env`) y completá las líneas `URNA_S3_...` de la tabla. Si
   tu servidor se instaló con una versión anterior, esas líneas no están: agregalas al final. Escribí los valores sin comillas ni
   espacios.
2. Corré `sudo urna reiniciar`, para que el servidor tome lo nuevo. Los datos quedan.
3. `sudo urna estado` tiene que decir `bien   fotos: en el bucket ...`. Si dice `espera`, el servidor todavía está probando el bucket:
   volvé a correrlo en un minuto.

| Variable | Qué es |
| --- | --- |
| `URNA_S3_ENDPOINT` | La dirección del servicio, sin el bucket. Ejemplos abajo. |
| `URNA_S3_BUCKET` | El nombre del bucket. Crealo antes, privado. |
| `URNA_S3_REGION` | La región del bucket. Si queda vacía, `us-east-1`. |
| `URNA_S3_ACCESS_KEY_ID` | La parte pública de la clave de acceso. |
| `URNA_S3_SECRET_ACCESS_KEY` | La parte secreta. |
| `URNA_S3_PREFIX` | La carpeta dentro del bucket. Si queda vacía, `fotos/`. Si no termina en `/`, se la agrega. Si dos instalaciones usan el mismo bucket, por ejemplo una de prueba y la de verdad, cada una necesita la suya: si no, se borran las copias entre ellas. |

Las fotos van al bucket solo si están `URNA_S3_ENDPOINT` y `URNA_S3_BUCKET`; si las dos quedan vacías, van al disco. Si está una sola, o
faltan las claves de acceso, el servidor no arranca y dice qué falta. Las direcciones usan el estilo de ruta
(`https://servicio/bucket/foto`), que aceptan todos los de más abajo.

### Qué se guarda ahí

Las copias van a la carpeta `backups/`, dentro de la de las fotos. El instalador le da a cada instalación una carpeta propia (`urna-` y ocho
letras y números), que queda anotada en el archivo de acceso. Si lo configuraste a mano y no cambiaste `URNA_S3_PREFIX`, es
`fotos/backups/`.

Antes de salir del servidor, cada foto se cifra con AES-256-GCM, con una clave que sale de `URNA_FIELD_KEY`. El proveedor guarda datos que
no puede leer, con nombres que tampoco dicen de qué foto son. Sin esa clave las fotos no se pueden abrir: por eso viaja dentro de cada
copia de seguridad. Los datos del bucket (dirección, nombre y claves de acceso) no van en la copia. Para recuperar todo hacen falta la
copia, la llave de recuperación y esos datos, que volvés a poner en el servidor nuevo.

**Las fotos del bucket no entran en la copia de seguridad.** La copia lleva la base y la carpeta de fotos del disco, que con S3 queda vacía
o con las de antes. Las fotos del bucket las cuida el proveedor; si querés más resguardo, activá el versionado del bucket.

### Los permisos de la clave

La clave de acceso tiene que poder guardar, leer, listar y borrar en ese bucket, y en ningún otro lado:

- **Sin permiso de listar,** las copias se mandan igual, pero las viejas se acumulan.
- **Sin permiso de borrar,** tampoco se borran las viejas, y del objeto con el que el servidor se prueba queda uno solo, siempre el mismo.

Cada vez que arranca, el servidor guarda, lee y borra un objeto de prueba. Si algo falla, lo escribe bien visible en su registro y
`urna estado` lo marca como `FALLA`, pero el resto sigue andando: una foto que no se puede guardar no se guarda en otro lado, y cada
teléfono la conserva y la vuelve a mandar hasta que entra.

Una copia de más de 5 GB no entra de una vez: queda solo en el servidor, y `urna estado` lo marca. Pasa cuando en el disco quedaron muchas
fotos de antes de usar el bucket.

### Direcciones y regiones de cada proveedor

- **AWS S3:** `https://s3.<región>.amazonaws.com`, por ejemplo `https://s3.sa-east-1.amazonaws.com` con la región `sa-east-1`. Tiene que
  ser la región del bucket. Para las claves, creá en IAM un usuario que solo pueda `s3:PutObject`, `s3:GetObject` y `s3:DeleteObject`
  sobre `arn:aws:s3:::TU-BUCKET/*`, y `s3:ListBucket` sobre `arn:aws:s3:::TU-BUCKET` (sin `/*`). Sin permiso de listar, AWS contesta
  «acceso denegado» en vez de «no existe» cuando le piden una foto que no tiene, y el servidor no puede distinguir una foto que falta de
  una clave sin permiso.
- **Oracle Object Storage:** usá su API compatible con S3, `https://<espacio-de-nombres>.compat.objectstorage.<región>.oci.customer-oci.com`,
  con la región de Oracle, por ejemplo `sa-saopaulo-1`. El espacio de nombres (*namespace*) aparece en los detalles del bucket. Las claves
  son una **clave secreta de cliente** (*Customer Secret Key*), de tu perfil: Oracle muestra la parte secreta una sola vez.
  [Documentación de Oracle](https://docs.oracle.com/en-us/iaas/Content/Object/Tasks/s3compatibleapi.htm).
- **Cloudflare R2:** `https://<id-de-cuenta>.r2.cloudflarestorage.com`, con la región `auto`. Las claves son un token de la API de R2
  con permiso de lectura y escritura de objetos en ese bucket.
  [Documentación de Cloudflare](https://developers.cloudflare.com/r2/api/s3/api/).
- **MinIO propio:** su dirección, por ejemplo `https://minio.tu-dominio.org`, con la región `us-east-1` si no le configuraste otra. Usá
  `https`: con `http` las fotos viajan cifradas igual, pero cualquiera en el camino ve los pedidos firmados. Solo dentro de una red propia
  da lo mismo.

**Estado.** Lo probé contra MinIO y contra una simulación que verifica cada firma; contra AWS, Oracle y R2 todavía no.

## Cuando termina la elección

El servidor es de temporada. Purgá los datos desde la app, bajá la última copia si hace falta y borrá la máquina, el disco y la dirección
en la consola de la nube. Si no los borrás, pueden seguir cobrando.

Si las fotos iban a un almacenamiento S3, siguen en el bucket aunque purgues y borres el servidor, junto con las copias de la carpeta
`backups/`, y el proveedor sigue cobrando por ellas. Cuando ya no las necesites, en la consola del proveedor vaciá el bucket (con todas las
versiones, si activaste el versionado), borralo y borrá la clave de acceso que creaste para el servidor.
