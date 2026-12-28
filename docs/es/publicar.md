# Cómo se publica

[English](../en/releasing.md) · [Volver al README](../../README.md)

Cada cambio que llega a `main` es una versión. No hay que etiquetar nada ni elegir cuándo sale: lo que se baja de la página es siempre
el último cambio que pasó las pruebas. Lo hace GitHub Actions (`.github/workflows/release.yml`). Al mismo tiempo corre las pruebas y arma
los archivos, y no publica nada hasta que las dos cosas terminan bien:

1. **Las pruebas.** Las unitarias, la app y el instalador en un navegador, y la instalación por SSH en dos máquinas Alpine.
2. **El nombre.** Es la fecha y un número que siempre crece, como `v2026.12.27-45`.
3. **Las imágenes** del servidor y de la app, para x86 y ARM, con la etiqueta de la versión y su atestación. Todavía no se toca
   `latest`.
4. **Un release en borrador,** uno solo para los dos idiomas. Sus notas dicen qué bajar, en español y en inglés
   (`.github/release-notes.md`), arriba de la lista de cambios que arma GitHub.
5. **Los instaladores** de Windows, macOS (Apple e Intel) y Linux (glibc y musl). Cada uno se desempaca y se arranca como lo haría una
   persona, y tiene que mostrar sus pantallas y decir su versión antes de subirse al borrador, con su SHA-256 y su atestación.
6. **La publicación.** Antes, comprueba que las imágenes se puedan bajar sin cuenta, para las dos arquitecturas, como las baja cada
   servidor. Recién entonces `latest` pasa a apuntar a esta versión y el release deja de ser borrador.

Si algo falla, la versión anterior sigue siendo la que se baja, y el borrador se borra con la próxima que salga. Si dos cambios seguidos
terminan en otro orden, queda el más nuevo.

Los archivos que se publican tienen nombres que una persona reconoce: `urna-abierta-instalador-windows.exe`,
`urna-abierta-instalador-mac-apple.zip`, `urna-abierta-instalador-mac-intel.zip`, `urna-abierta-instalador-linux-x64.tar.gz` (cualquier Linux con glibc 2.28 o más nueva) y
`urna-abierta-instalador-linux-x64-musl.tar.gz` (Alpine, armado en un contenedor de Alpine). Los de macOS
y Linux van comprimidos porque así conservan el permiso de ejecutarse, que el navegador pierde al bajar un archivo suelto.

## En cada servidor

Un servidor no cambia de versión solo. `sudo urna actualizar` busca la última en la página de releases, y `sudo urna actualizar` con el
nombre de una versión va a esa. Las anteriores quedan publicadas para poder volver.

## Si copiás el proyecto en otra cuenta

GitHub crea cada paquete nuevo como privado, y un servidor no puede bajar una imagen privada. En la primera versión, el paso 6 falla con
«cannot be pulled without an account». Se arregla una sola vez, para cada uno de los dos paquetes:

1. En GitHub, tu perfil, **Packages**, `urna-abierta-server`.
2. **Package settings**, **Change visibility**, **Public**, y confirmar con el nombre del paquete.
3. Lo mismo con `urna-abierta-web`.
4. En la ejecución que falló, **Re-run failed jobs**.
