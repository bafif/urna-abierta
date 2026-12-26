# Qué se probó

[English](../en/testing.md) · [Volver al README](../../README.md)

Estas son las pruebas que hice, con qué y qué dieron. Todas usan personas inventadas, salvo el
[reconocimiento de texto](#reconocimiento-de-texto), que se midió sin que nadie leyera los datos. Cada sección dice con qué comando se
repite.

## Lo que falta probar

Esto necesita una cuenta en la nube, una dirección pública, otro equipo o personas de verdad. Hasta que se pruebe, no está
comprobado:

| Qué | Por qué falta | Qué se hizo mientras tanto |
|---|---|---|
| Crear servidores en Oracle, AWS y Google | Hace falta una cuenta en cada una | Se probó contra simulaciones de cada API. La firma de AWS coincide con su suite oficial de pruebas |
| Pegar el texto al crear un servidor en una nube | Lo mismo | En cada cambio se pega en un Alpine en contenedor, como lo corre una nube |
| Certificado de Let's Encrypt para una IP | Hace falta una dirección pública | Caddy entiende la configuración. Se probó con un certificado interno |
| Un servidor gratuito de verdad | Hace falta una cuenta en la nube | Se midió con esos límites, en una computadora de escritorio |
| Copias y fotos en el S3 de AWS, Oracle o Cloudflare | Hace falta una cuenta en cada uno | Se probó con MinIO, que habla el mismo protocolo |
| Instalar por SSH en Debian, Fedora, Arch u openSUSE | Falta una corrida en cada uno | El script los contempla. Se probó en Alpine y en Ubuntu |
| El instalador en Windows y macOS | Hace falta una computadora con cada sistema | En cada cambio, GitHub Actions lo arma, lo desempaca y lo arranca en Windows, Linux y las dos Mac |
| El aviso con la app cerrada | Hace falta un teléfono de verdad y un servidor con HTTPS | En cada cambio se prueba el envío contra un servicio simulado |
| Un iPhone real | No hay emulador para Linux | Se probó con WebKit, que no reproduce ni la instalación ni el borrado por inactividad de Safari |
| Personas de verdad | Es el [simulacro](simulacro.md) | Nada lo reemplaza |

## El recorrido completo, en el navegador

`deploy/e2e.sh` corre en cada cambio contra los contenedores reales, en Chrome de Android y en WebKit de iPhone. La prueba más larga es
una elección entera: desde crearla hasta borrar los nombres, con el padrón, las mesas, cada fiscal con su link, los tachados, los sobres,
el escrutinio, la foto del acta y el panel de quien coordina.

Otras cortan la red: la app abre sin señal, conserva lo marcado al recargar, sincroniza al volver, respeta la marca de otro fiscal y
ofrece el plan B del aviso urgente.

WebKit en Linux no es Safari en un iPhone. Lo que falta de esa prueba está en [Prueba en un teléfono](pruebas-en-telefonos.md).

## La sincronización

- Sobre las reglas de tachado: 500 historias al azar, con operaciones desordenadas y repetidas, dan siempre el mismo resultado.
- Contra Postgres: con 12 teléfonos escribiendo a la vez, un lector no se saltea ninguna operación.

## Instalar de verdad

`node apps/installer/e2e/servidor.ts` instala por SSH en dos máquinas Alpine en contenedores. Antes se probó también en Ubuntu, con las
mismas comprobaciones:

| Comprobación | Resultado |
|---|---|
| Instala por SSH y arranca | Sí |
| Usa el tema elegido, y el primer administrador solo entra con el código | Sí |
| La copia de seguridad no deja leer ningún nombre, y se baja desde la app | Sí |
| Con otra llave, la copia no se abre | Sí |
| Restaurada en otro servidor, está todo, con las mismas sesiones y las categorías sensibles legibles | Sí |
| Después de reiniciar, vuelve sola | Sí |

`deploy/e2e-instalador.sh` recorre las pantallas del instalador en un navegador, desde la primera hasta el primer administrador en la app.

## Un teléfono Android

`apps/web/e2e-android/check.mjs`, en Chrome de un emulador de Android 15, con la señal cortada en modo avión: 14 de 14.

| Comprobación | Resultado |
|---|---|
| Abre sin señal, desde cero | Sí, con las 350 personas |
| Sobrevive al reinicio y a adelantar el reloj 9 días | Sí, con los datos intactos |
| Sin espacio, avisa y no deja tachar. Al liberar, sigue todo | Sí. El aviso se va solo en 44 s |
| Con poco espacio, pero suficiente (813 MB) | Anda normal, sin falsas alarmas |
| Al volver la señal, llega todo al servidor | 26 de 26 operaciones |
| Tachar con 350 personas y la CPU 6 veces más lenta (mediana / peor) | 26 ms / 84 ms |
| Tachar con 5.000 personas y la CPU 6 veces más lenta (mediana / peor) | 35 ms / 77 ms |

**Límites de esta prueba:** un emulador no es un teléfono viejo. Sin los servicios de Google no se pudo instalar la app, y sin instalar,
Chrome no protegió el almacenamiento; aun así, no borró nada. Tampoco se probó una jornada entera de batería.

## El servidor con 1 GB

`deploy/measure.sh`, en un pod limitado a 1 GB de memoria y un cuarto de procesador, con Postgres, servidor y Caddy
adentro, TLS real y una conexión por teléfono. Cada mesa tiene 350 personas. Hora pico son 120 votos por hora en cada mesa
y un jefe cada 10 mesas, que mira su panel cada 20 segundos. Cuando vuelve la señal, cada mesa manda 100 operaciones
pendientes. Después se revisa que no falte ni se repita ninguna, en una muestra de 25 mesas.

| Mesas | Situación | Respuesta (p95) | Mesa al día (p95) | Reintentos | Perdidas o duplicadas | Memoria máxima |
|---|---|---|---|---|---|---|
| 100 | Hora pico | 116 ms | | 0 | | 292 MB |
| 100 | Vuelve la señal, repartida en 30 s | 194 ms | 0,5 s | 0 | 0 | 325 MB |
| 100 | Vuelve la señal, todas a la vez | 9,1 s | 16 s | 9 | 0 | 372 MB |
| 200 | Hora pico | 107 ms | | 0 | | 453 MB |
| 200 | Vuelve la señal, repartida en 30 s | 1,2 s | 2,6 s | 0 | 0 | 461 MB |
| 200 | Vuelve la señal, todas a la vez | 9,9 s | 35 s | 164 | 0 | 463 MB |

En reposo usa 185 MB, y en ninguna corrida se quedó sin memoria. Que 200 mesas vuelvan en el mismo instante es el peor caso posible, porque
los teléfonos reales reparten su espera al azar.

Con un procesador entero alcanza para más. En una medición anterior, cuando la app todavía no tenía login, 500 mesas dieron 22 ms en la
hora pico, y volviendo todas a la vez se pusieron al día en 11 s, con 507 MB de memoria y sin perder nada.

**Límites de esta medición:** corrió en una computadora de escritorio limitada a esa CPU, sin la latencia de una red real.
Hay que repetirla en un servidor gratuito de verdad antes de publicar una cifra de capacidad.

## Reconocimiento de texto

Probé sobre dos padrones reales escaneados, de 89 y 56 páginas, que comparten gente. Como son escaneos independientes, sus
errores también lo son: cruzarlos mide la calidad con solo contar, sin que nadie lea los datos. Todo corrió en un espacio sin
acceso a la red.

| Motor | Documentos que coinciden | Nombres casi iguales (≥90 %) | Legajos que coinciden |
|---|---|---|---|
| Tesseract por columnas | 90,5 % | 88 % | 84 % |
| RapidOCR en español, recortando cada celda a su tinta | **98,4 %** | **97,6 %** | **96,7 %** |

Quedó RapidOCR, con licencia Apache-2.0 y sin dependencias de sistema. Los documentos que no coinciden (1,6 %) incluyen a
quienes de verdad están en un solo padrón, así que es un techo de error para los dos archivos juntos.

- **Completitud:** se leyeron las 145 páginas. Comparando con la numeración del propio padrón no falta nadie en uno y falta
  1 persona en el otro.
- **A revisar:** el lector marca entre 13 % y 14 % de las filas, sobre todo por legajos dudosos.
- **Lo que falta mejorar:** los nombres coinciden exactos en 88,6 %. La mayoría de las diferencias es una sola letra, entre
  letras finas como `i`, `l` y `t`.
- **El modelo** pesa 47 MB. El lector empaquetado lo trae adentro, para que leer no dependa del sitio de donde se baja.

Falta una verificación manual: esta comparación no ve un error que se repita igual en los dos escaneos.

## Decisiones que salieron de estas pruebas

- **Sin espacio, la app no escribe.** En un teléfono lleno, escribir en la base la rompe, y al liberar espacio vuelve vacía, sin el padrón
  ni lo que no se había enviado. Si no se escribe, no se pierde nada. Por eso la app comprueba el espacio con una escritura aparte, deja de
  tachar mientras no haya lugar y nunca muestra como guardado lo que no se guardó.
- **La foto del acta se guarda en el teléfono como bytes,** no como `Blob`: WebKit no deja guardar un `Blob` en la base del
  navegador.
- **El servidor recuerda las sesiones y el estado de la elección.** Sin eso, con login y 200 mesas en hora pico, el p95
  pasaba de 85 ms a 2,2 s; con eso, queda en 107 ms.
- **Una mesa callada se avisa solo mientras se vota y si no cerró su día.** Si no, de noche todas las mesas parecerían sin
  datos.
- **El ejecutable único se arma con el binario oficial de Node, en GitHub Actions.** Con el Node que empaquetan algunas
  distribuciones de Linux da fallo de segmento.
