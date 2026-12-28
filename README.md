<div align="center">

<img src="landing/img/marca.svg" alt="" width="72">

# Urna Abierta

**La app libre para organizar a los fiscales de tu partido, en cualquier elección.**<br>
[English](README.en.md) · [Sitio](https://bafif.github.io/urna-abierta/) · [Instalar](#instalar) ·
[Tu primera elección](docs/es/primera-eleccion.md)

</div>

Cada partido la instala en su propio servidor. Los fiscales entran con un link, tachan a quienes votan aunque no haya
señal, avisan si algo anda mal y cargan el escrutinio con la foto del acta; el jefe de distrito ve primero las mesas que
lo necesitan. Alcanza con una app gratuita, un servidor propio y un rato de configuración: no hace falta la estructura
de un partido grande.

<p align="center"><img src="docs/assets/portada.png" width="100%" alt="Urna Abierta: tres pantallas de la app de
fiscales, en tres temas distintos"></p>

## Por qué Urna Abierta

- **Tus datos, en tu servidor.** Cada partido usa el suyo. El proyecto no aloja ni recibe nada: no hay servidor central
  ni telemetría.
- **Anda sin señal.** Todo se guarda primero en el teléfono y se manda solo cuando vuelve la señal. Si un aviso urgente
  no sale, la app ofrece llamar al jefe o escribirle por WhatsApp o SMS.
- **La entiende quien nunca la abrió.** Una pregunta por pantalla, un botón principal y un plan que dice qué sigue. Cada
  persona ve solo su trabajo, en el tema y el idioma que elija.
- **Pensada para no pagar servidor.** Apunta a los planes gratuitos: con 1 GB de memoria y un cuarto de procesador,
  anduvo con 200 mesas en una [prueba de laboratorio](docs/es/pruebas.md#el-servidor-con-1-gb).
- **Lee tus padrones.** Una planilla de Excel o CSV se sube directo. Un PDF escaneado pasa antes por el
  [lector de padrones](https://github.com/bafif/urna-abierta-padrones), que lo lee en tu computadora sin mandarlo a
  nadie.
- **Con la ley argentina en mente.** Permisos por tarea, un registro que no se puede cambiar desde la app y herramientas
  para atender los pedidos de las personas y borrar los datos al terminar. Cumplir la ley sigue siendo responsabilidad
  del partido.

## Quién hace qué

| Tarea | Qué hace |
|---|---|
| **Fiscal** | Entra con un link, tacha a quienes votan aunque no haya señal, cuenta los sobres cada noche y carga el escrutinio |
| **Jefe de distrito** | Ve primero las mesas que lo necesitan, y llama a su fiscal con un toque |
| **Coordinación** | Arma una vez el partido y el equipo, y crea una elección cada vez que hace falta |
| **Semáforo** | Arma las categorías de su partido y anota a cada persona en una; cada vez que mira una sensible, queda registrado |
| **Estadísticas** | Ve cuántos votaron, nunca un nombre |

## Instalar

Bajá el instalador para Windows, macOS o Linux de la [última versión](https://github.com/bafif/urna-abierta/releases/latest): hace
tres preguntas, crea tu servidor y deja todo configurado. Todavía no se usó en una elección real: antes, hacé un
[simulacro](docs/es/simulacro.md).

También se prueba desde el código, con Node 26 y Podman:

```sh
git clone https://github.com/bafif/urna-abierta && cd urna-abierta
npm install -g corepack   # Node 26 ya no lo trae
corepack pnpm install
deploy/serve.sh        # la app con personas inventadas: un link para cada tarea
deploy/instalador.sh   # o el instalador, para probarla en esta computadora
```

[Instalación](docs/es/instalacion.md) tiene el detalle: cada opción del instalador, cómo cargar el padrón y qué servidor
elegir.

## Cómo se usa

1. **Instalala.** El instalador pregunta dónde va a vivir (un servidor nuevo en Oracle, AWS o Google, uno que ya
   tengas, un texto para pegar al crearlo o esta computadora), cómo leer los padrones y cómo se ve. Al terminar te da la
   dirección y una llave de recuperación para las copias de seguridad.
2. **Armá el partido y el equipo.** La app te recibe con un asistente. Sumás a cada persona con su tarea y le mandás su
   link por WhatsApp o como quieras.
3. **Creá la elección.** Días, listas, padrón, mesas y fiscales, un paso por pantalla.
4. **El día de la votación,** los fiscales tachan y el panel muestra primero las mesas que necesitan algo. Al final se
   carga el escrutinio, se cierra la elección y se borran los datos personales.

Todo el recorrido, y qué hacer si algo falla, está en [Tu primera elección](docs/es/primera-eleccion.md). Antes de
usarla en una elección de verdad, hacé un [simulacro](docs/es/simulacro.md).

## Estado

Está en desarrollo y todavía no se usó en una elección real.

- **Probado:** una elección entera, de punta a punta, en Chrome de Android y en WebKit contra el servidor real; un
  Android en un emulador, sin señal, reiniciado y sin espacio; el servidor con los límites de un plan gratuito; y la
  instalación por SSH en Alpine y en Ubuntu, con copias, actualizaciones, restaurar en otro servidor y reiniciar.
- **Sin probar todavía:** una nube real (se probó contra simulaciones), un iPhone, un Windows y una Mac de verdad, y
  el simulacro con personas. El detalle está en [Qué se probó](docs/es/pruebas.md#lo-que-falta-probar).
- **Lo que viene:** está en orden en la [hoja de ruta](ROADMAP.md).

## Más documentación

**Usarla**

- [Instalación](docs/es/instalacion.md): el instalador, cada opción, cargar el padrón y qué servidor elegir.
- [Crear un servidor](docs/es/servidores.md): Oracle, AWS y Google paso a paso, o a mano en cualquier otro.
- [Tu primera elección](docs/es/primera-eleccion.md): de la instalación a borrar los datos, y qué hacer si algo falla.
- [Simulacro](docs/es/simulacro.md): qué probar con personas de verdad antes de una elección.
- [Tu propio tema](docs/es/temas.md): los colores de tu partido, siempre que se puedan leer.

**Cuidarla**

- [Mantener el servidor](docs/es/mantenimiento.md): las copias, actualizar, restaurar y cerrar todo al terminar.
- [Datos personales](docs/es/datos-personales.md): qué pide la ley, cómo inscribir la base y cómo atender cada pedido.
- [Información legal](LEGAL.md): licencia, responsabilidades y datos personales.
- [Comprobar la descarga](docs/es/comprobar-descarga.md): el SHA-256 y la atestación del instalador.
- [Seguridad](SECURITY.md): cómo avisar de una falla, en privado.

**Por dentro**

- [Cómo está hecha](docs/es/como-esta-hecha.md): arquitectura, sincronización, permisos y formato de padrón.
- [Qué se probó](docs/es/pruebas.md): las mediciones y lo que falta probar.
- [Hoja de ruta](ROADMAP.md): lo que viene, para la app y para el lector.
- [Prueba en un teléfono](docs/es/pruebas-en-telefonos.md): Android en un emulador, y la prueba pendiente en iPhone.
- [Cómo se publica](docs/es/publicar.md): qué hace GitHub Actions con cada cambio.
- [Cómo contribuir](CONTRIBUTING.md): las pruebas, los idiomas y cómo se trabaja.
- [Lector de padrones](https://github.com/bafif/urna-abierta-padrones): el repo que convierte padrones al formato
  abierto.

## Autor

Lo hago yo, **Bautista D. Fiori**, como proyecto personal: no pertenece a ningún partido ni agrupación. Si querés usarla
en tu elección o sumarte, escribime: [LinkedIn](https://www.linkedin.com/in/b-d-fiori/) ·
[GitHub](https://github.com/bafif).

## Licencia

[AGPL-3.0-or-later](LICENSE). Podés usarla, modificarla y compartirla; si ofrecés una versión modificada por red, tenés
que ofrecer también su código.
