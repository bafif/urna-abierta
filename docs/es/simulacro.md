# Simulacro

[English](../en/drill.md) · [Volver al README](../../README.md)

Antes de usar Urna Abierta en una elección, hacé un simulacro con personas de verdad y datos inventados. Cada uno de estos puntos es algo
que una prueba automática no puede contestar.

Hace falta: un padrón inventado, y al menos seis personas con sus propios teléfonos, entre ellas dos que no hayan visto nunca la app.
Reservá dos horas.

Se hace dos veces, siempre con el padrón inventado: nunca con datos reales.

1. **Primer ensayo, en tu computadora.** En el instalador, «Probar en esta computadora» con «También desde los teléfonos», que abre una
   dirección para los teléfonos por un túnel de Cloudflare. Se arma en minutos, sin cuenta en ninguna nube. No prueba la nube, el
   certificado ni el desastre, y si cerrás el instalador la dirección cambia y todos vuelven a preparar la mesa: saltá lo que dice
   «solo en el segundo».
2. **Segundo ensayo, en un servidor gratuito.** En el instalador, «Crear un servidor nuevo» en Oracle Cloud. Es el que prueba la
   nube, el certificado para la dirección y el desastre de verdad. Hace falta una cuenta de Oracle, y preparar la máquina puede
   tardar media hora o más.

## Preparar

- [ ] Instalá con el instalador, como dice arriba para cada ensayo. Anotá cuánto tardó, y guardá el archivo de acceso.
- [ ] Armá el padrón inventado: `node deploy/padron-inventado.mjs 350 > padron.csv`. No uses `deploy/serve.sh`, que es una base de prueba.
- [ ] Creá la elección completa desde la app: partido, equipo, días, listas, padrón, mesas.
- [ ] Corregí lo armado: mové el corte de una mesa por apellido, pasá a una persona sola a otra mesa y revisá las filas dudosas.
- [ ] En **Cambiar los datos**, poné el horario de votación. Desde la ficha de un fiscal, dale un turno, una hora de llegada y un punto de
      encuentro, y mirá el **Cronograma**: ¿se entiende impreso?
- [ ] Mandá las invitaciones por el medio que uses de verdad.
- [ ] El día anterior, en **Fiscales** y en **Ver cómo va** del jefe: ¿se ve quién todavía no entró y quién no preparó la mesa?

## Primer uso

- [ ] Dos personas que nunca la vieron abren su link **sin que nadie les explique**. ¿Llegan solas al padrón? Anotá dónde dudan.
- [ ] Prueben en sus teléfonos, y que entre ellos haya al menos un iPhone y un Android viejo.
- [ ] En iPhone, directo desde Safari. Aparte, si alguien quiere el ícono: agregar a inicio y entrar con el número.
- [ ] Prueben cambiar el tema y el idioma.

## Votación

- [ ] Todos preparan la mesa con señal, y después activan el modo avión.
- [ ] Tachen 30 personas seguidas, buscando por apellido y por número. Una persona dicta rápido, como en una fila real.
- [ ] Una persona tacha a alguien por error y lo deshace.
- [ ] Dos fiscales de la misma mesa tachan a la misma persona, sin señal. Después vuelve la señal: tiene que seguir tachada una sola vez.
- [ ] Reinicien un teléfono sin señal: tiene que seguir todo.
- [ ] Alguien manda un aviso sin señal: ¿entiende qué hacer? ¿Llama?
- [ ] Vuelve la señal. El jefe de distrito ve el aviso, y lo resuelve.
- [ ] Quien cuida el sistema activa **Avisos con la app cerrada** y el jefe lo pide en sus **Ajustes**. Con el teléfono bloqueado, un fiscal
      manda un aviso: ¿suena, cuánto tarda, y abre la app en el panel?
- [ ] Con el jefe en otra pantalla de la app, como el detalle de una mesa o el cronograma, un fiscal manda otro aviso: ¿suena y vibra?
- [ ] Una mesa queda sin señal media hora: el jefe tiene que verla como «sin datos».
- [ ] Solo en el segundo: apagá el servidor 10 minutos en medio de la votación, y volvelo a prender. Nadie tendría que notarlo, salvo por lo que falta enviar.

## Cierre

- [ ] Cada fiscal cuenta los sobres. Una mesa carga un número que no coincide: ¿lo nota el fiscal? ¿Lo ve el jefe?
- [ ] Cargan el escrutinio de a una lista y sacan la foto del acta, con buena y con mala luz.
- [ ] Dos fiscales cargan números distintos en la misma mesa: el jefe tiene que elegir cuál vale.
- [ ] El panel del jefe pasa a **Escrutinio**: una barra de cuántas mesas cargaron todo, y primero las que lo necesitan. Con **Ver los
      totales** ve los resultados de su distrito; coordinación ve los de todo el partido y baja la planilla.
- [ ] Un fiscal corrige su escrutinio desde el plan: el jefe tiene que volver a elegir.
- [ ] Después de cerrar la elección, un fiscal que estuvo sin señal manda su escrutinio. Su teléfono tiene que decir que llegó tarde, y
      coordinación lo ve en **Llegaron cosas después del cierre**, donde lo suma o lo descarta.

## Recuperarse de un desastre

Lo más importante de todo el simulacro. Solo en el segundo.

- [ ] Quien cuida el sistema ve «Bajá la copia de hoy» en su inicio. Bajala desde ahí: al volver, el recordatorio ya no está.
- [ ] Borrá el servidor, de verdad.
- [ ] Instalá uno nuevo y restaurá la copia con la llave de recuperación del archivo de acceso, la que empieza con `AGE-SECRET-KEY-1`:
      el servidor no la tiene.
- [ ] Comprobá que estén la elección, los tachados, las fotos y los permisos. Medí cuánto tardó todo: ese es tu tiempo real de
      recuperación.
- [ ] Si la dirección cambió, cada fiscal tiene que volver a preparar la mesa. Medí cuánto tarda eso con todo el equipo.
- [ ] La persona de coordinación pierde su acceso: borrá los datos del navegador de su teléfono. Volvé a entrar con
      `sudo urna invitar "su nombre"` desde el servidor, y comprobá que el acceso viejo ya no sirva.

## Ley y seguridad

Cómo se usa cada herramienta está en la guía de [datos personales](datos-personales.md).

- [ ] Una persona pide sus datos. En **Pedidos de personas**, buscala, tocá «Bajar todo lo que tenemos», corregí su documento y anotá un
      consentimiento. ¿Lo que se bajó se entiende sin explicación?
- [ ] En **Registro**, escribí su apellido: tiene que aparecer todo lo de ella, con quién lo hizo y cuántas veces se vieron y se
      cambiaron sus datos. Bajalo en planilla.
- [ ] Borrá sus datos. En **Registro** queda la línea del borrado, sin su nombre, y su apellido ya no encuentra nada.
- [ ] Medí cuánto tardó cada cosa: los plazos de la ley son de 10 días corridos y 5 hábiles.
- [ ] Anotale un consentimiento a alguien con una marca en el semáforo, y después **Retiró su consentimiento**: su marca se tiene que
      borrar en ese momento.
- [ ] Desde «Anotar quién nos vota», creá una categoría del semáforo marcada como sensible y anotá a alguien con ella. Quien tiene
      esa tarea la ve, y el registro dice «Miró categorías sensibles». Nadie más la tiene que ver: ni coordinación, ni un jefe, ni
      estadísticas.
- [ ] Bajá el padrón de una mesa preparándola desde un teléfono, y una copia de seguridad desde la app: el registro tiene que decir quién
      lo hizo.
- [ ] Pasá la seguridad a «Municipal o provincial». Todos menos los fiscales tienen que confirmar con un código, y el fiscal tiene que ver
      solo los últimos 3 números de cada documento. Después volvé a la de antes.
- [ ] Sacá a una persona del equipo: la próxima vez que su teléfono se conecte, tiene que decir «Este teléfono ya no tiene acceso».
- [ ] Después de cerrar la elección, un fiscal intenta tachar y volver a preparar la mesa. Anotá qué pasa: nada de lo que mande tiene que
      contar.

## Terminar

- [ ] Cerrá la elección y purgala. Comprobá que no quede ningún nombre: buscá uno en **Pedidos de personas**.
- [ ] Comprobá que no quede ningún documento en la base. Los del padrón inventado empiezan con 9900, así que esto tiene que contestar `0`:

      ```sh
      sudo runuser -u urna -- env XDG_RUNTIME_DIR=/run/user/$(id -u urna) HOME=/opt/urna-abierta \
        podman exec urna-db pg_dump -U urna urna | grep -cw '9900[0-9]\{4\}'
      ```

      Si da más, es un error de la app: anotalo y avisá como dice la [política de seguridad](../../SECURITY.md).

- [ ] Corré `sudo urna copia` en el servidor: borra las copias anteriores a la purga. Las que bajaste a tu computadora borralas vos, como
      dice [Las copias de seguridad](datos-personales.md#las-copias-de-seguridad).
- [ ] Borrá el servidor. Revisá en la consola de la nube que no quede nada cobrando.

## Lo que hay que anotar

Dónde dudó cada persona, cuánto tardó cada cosa y qué se rompió. Si una persona nueva se trabó, el problema es de la app.
