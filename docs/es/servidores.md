# Crear un servidor

[English](../en/servers.md) · [Volver a la instalación](instalacion.md)

El instalador crea el servidor por vos, en cualquiera de estas tres nubes. Te pide una credencial, que usa una sola vez y no guarda.
Acá está cómo sacarla. Si preferís no dársela, elegí **Prefiero pegar un texto** y creás el servidor a mano, como explica
[Sin darle ninguna clave al instalador](#sin-darle-ninguna-clave-al-instalador).

Una vez que anda, cómo actualizarlo, cuidar las copias y cerrarlo está en [Mantener el servidor](mantenimiento.md).

Estos planes y sus pantallas cambian seguido: ante cualquier duda, manda la documentación de cada proveedor.

**Estado.** La creación automática se probó contra simulaciones de cada API, y la firma de AWS contra su suite oficial, pero todavía no
contra las nubes reales. Si ahí falla, la opción de pegar un texto hace lo mismo a mano.

Lo probado de punta a punta es la instalación por SSH en Alpine y en Ubuntu, incluido restaurar una copia en otro servidor y reiniciar.
El script contempla también Debian, Fedora, Arch y openSUSE, sin probar todavía. Las imágenes de Alpine para la nube se probaron en
máquinas virtuales: arrancan con BIOS y con UEFI, también la de ARM, y corren el texto pegado como root.

**Sistema.** Los servidores que crea el instalador son Alpine Linux, de sus imágenes oficiales para la nube
([alpinelinux.org/cloud](https://alpinelinux.org/cloud/)). AWS ya las tiene publicadas. Google y Oracle no: el instalador baja la
imagen, comprueba su SHA-512, la sube a un bucket de tu cuenta y la convierte en una imagen propia. Cuando el servidor arranca, borra
el bucket y la imagen. En Google eso suma unos minutos; en Oracle, importar la imagen puede llevar media hora o más.

## Oracle Cloud

Es la recomendada: gratis y sin plazo. Las máquinas son ARM y a veces no hay disponibles: el instalador prueba cada zona, y si no hay,
crea una x86 más chica. Oracle puede recuperar las instancias inactivas de las cuentas gratuitas, así que no la dejes sin usar.

1. Creá una cuenta en [oracle.com/cloud/free](https://www.oracle.com/cloud/free/). Te pide una tarjeta para verificarte.
2. Arriba a la derecha, tu perfil, **Mi perfil**, **Claves de API**, **Agregar clave de API**. Bajá la clave privada.
3. Oracle te muestra un bloque con todo lo que pide el instalador: `user`, `fingerprint`, `tenancy` y `region`.
4. Pegá esos datos en el instalador, junto con el contenido del archivo de la clave privada.

[Documentación de Oracle sobre las claves de API](https://docs.oracle.com/en-us/iaas/Content/API/Concepts/apisigningkey.htm).

Cuando termines, borrá esa clave de API: el instalador ya no la necesita.

## AWS

Gratis hasta 6 meses, o hasta agotar los créditos: alcanza para una elección. Al terminar el plan la cuenta se cierra y los datos se
borran a los 90 días, así que no dejes nada ahí.

1. Creá una cuenta en [aws.amazon.com/free](https://aws.amazon.com/free/).
2. Entrá a **IAM**, **Usuarios**, **Crear usuario**. Dale el permiso `AmazonEC2FullAccess`.
3. Dentro del usuario, **Credenciales de seguridad**, **Crear clave de acceso**. Copiá las dos partes.
4. Pegalas en el instalador. La región `sa-east-1` es São Paulo, la más cercana.

[Documentación de AWS sobre las claves de acceso](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_access-keys.html).

Cuando termines, borrá el usuario: el instalador ya no lo necesita.

## Google Cloud

La máquina es gratuita, pero la dirección IP se cobra: unos USD 3,65 por mes. Solo tiene el plan gratuito en Estados Unidos, y ahí la crea
el instalador.

1. Creá una cuenta y un proyecto en [console.cloud.google.com](https://console.cloud.google.com/), y activá la facturación.
2. Activá la **Compute Engine API** en ese proyecto.
3. **IAM y administración**, **Cuentas de servicio**, **Crear cuenta de servicio**. Dale los roles **Administrador de Compute** y
   **Administrador de almacenamiento** (este último, para subir la imagen de Alpine).
4. Dentro de la cuenta, **Claves**, **Agregar clave**, **JSON**. Se baja un archivo.
5. Pegá el contenido de ese archivo en el instalador.

[Documentación de Google sobre las cuentas de servicio](https://cloud.google.com/iam/docs/service-account-creds).

Cuando termines, borrá esa clave.

## Sin darle ninguna clave al instalador

Reservá primero una dirección fija en tu nube: IP reservada en Oracle, Elastic IP en AWS, IP estática en Google. Elegí **Prefiero
pegar un texto** y escribila: el servidor arranca sabiendo cuál es la suya, aunque se la pongas después de crearlo. Al final, el
instalador te da un bloque. Creá vos el servidor, en cualquier proveedor:

- **Sistema:** Alpine Linux 3.24. Si tu proveedor no la ofrece, Debian 13.
- **Tamaño:** alcanza con 1 GB de memoria y 20 GB de disco.
- **Dirección fija:** la que reservaste. Oracle y Google dejan elegirla al crear la máquina; en AWS se asocia apenas está creada.
- **Puertos abiertos:** 80 y 443 en TCP, y 443 en UDP. El 22 solo si vas a entrar a mantenerlo.
- **Bloque:** pegalo en el campo de inicio. Se llama *user data*, *cloud-init* o *script de inicio*, según el proveedor.

El servidor se instala solo en unos minutos. Volvé al instalador y tocá **Comprobar**.

Si dejaste la dirección vacía, el servidor usa la que tenía al arrancar. Para cambiársela después, entrá al servidor y decísela, con la tuya en lugar de esta:

```sh
sudo urna direccion 203.0.113.24
```

El bloque queda guardado en la cuenta de esa nube. No trae nada que abra tus datos: lo explica lo que sigue.

## Lo que queda guardado en la nube

Cuando el instalador crea el servidor, o cuando pegás el bloque, la nube guarda ese bloque como *user data* de la máquina, y no lo
borra nunca. Ahí van la **llave pública** de las copias, que sirve para cifrarlas pero no para abrirlas, y el código de instalación,
solo como un resumen del que no se puede sacar. La clave de la base de datos y la de los campos sellados no pasan por ahí: se generan
en el servidor.

La **llave de recuperación**, la única que abre las copias, nunca llega al servidor ni a la nube: queda en tu archivo de acceso. Ni
quien vea la cuenta de la nube ni un programa que corra en el servidor pueden abrir una copia, ni las del servidor ni las del bucket.
La contracara: si perdés esa llave, nadie te la puede devolver. Guardá el archivo de acceso en dos lugares.
