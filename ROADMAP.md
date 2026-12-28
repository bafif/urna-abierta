# Hoja de ruta de Urna Abierta

[English](ROADMAP.en.md)

Esto es lo que viene en Urna Abierta, para la app y para el [lector de padrones](https://github.com/bafif/urna-abierta-padrones).
Cada cambio que pasa las pruebas [sale publicado](docs/es/publicar.md): lo que se baja es siempre lo último, y nada de esta lista frena
a lo demás.

Lo que ya anda y cómo se probó está en [Qué se probó](docs/es/pruebas.md).

## El día de la votación

- [ ] Cambiar de mesa a un fiscal que ya la preparó, y que su teléfono pase solo al padrón nuevo.
- [ ] Abrir al instante con señal mala, con lo que el teléfono ya tiene guardado y sin esperar a la red.
- [ ] Reconocer una mesa por su identificador al volver a subir el padrón, aunque le hayan cambiado el nombre.
- [ ] Anotar en el día que corresponde los sobres que se cuentan después de medianoche.
- [ ] Cargar el escrutinio de una mesa que se quedó sin fiscal.
- [ ] Un comienzo más claro para el fiscal con iPhone, donde conviene instalar la app antes de empezar.
- [ ] Entrar varias personas a la vez desde la misma red, como pasa en una escuela con wifi.
- [ ] Volver a instalar sobre el mismo servidor y que tome la configuración nueva.
- [ ] En el lector, retomar la revisión donde quedó al recargar la página, y mostrar aparte cada fila que no se pudo leer
      para completarla a mano.

## El partido, el instalador y el servidor

- [ ] Las tareas de cada partido, armadas al crearlo: qué puede hacer cada una, cuál se apaga y qué permiso especial se le
      da a una persona, siempre con la responsabilidad del partido a la vista.
- [ ] Pedir la dirección fija antes de armar el texto para pegar, así el servidor arranca con ella en cualquier nube.
- [ ] Avisar en `urna estado` cuando el certificado está por vencer.
- [ ] Pedir la firma gratuita de SignPath para el instalador de Windows.

## Con personas y equipos de verdad

Las pruebas automáticas corren en contenedores y máquinas virtuales. Esto suma, y lo puede hacer cualquiera:

- [ ] Un [simulacro](docs/es/simulacro.md) con personas, en una computadora y en un servidor.
- [ ] Probar en un Windows, una Mac y un iPhone de verdad, y repetir la medición en un servidor gratuito.
- [ ] Probar en una nube real la creación del servidor, el texto pegado, el certificado y las copias en un almacenamiento
      S3.

Antes de usarla en una elección real, un abogado lee la licencia y el [aviso legal](LEGAL.md).

## En estudio

- Cargar el semáforo desde una planilla.
- Elecciones nacionales: un solo día, miles de mesas y otro conteo.
- Otros países, con su documento, sus teléfonos y su zona horaria.
- Leer un padrón difícil con tu propia inteligencia artificial, desde las pantallas del lector y del instalador. Desde la
  terminal [ya se puede](https://github.com/bafif/urna-abierta-padrones/blob/main/docs/ia-propia.md).

## Para qué está pensada hoy

Supone una elección argentina: documentos de 7 u 8 números, y teléfonos y hora de Argentina. El lector trabaja con padrones
impresos, con una tabla con líneas o con un encabezado que reconozca; no lee letra manuscrita.
