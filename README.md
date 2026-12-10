# Cuarenta · Versión 0.26.0

Juego ecuatoriano de cartas para jugar contra Don Julio o con otra persona en el mismo dispositivo. Puedes escoger una de seis mesas ilustradas y practicar con una mano guiada. [Jugar en el navegador](https://nobodyjmc.github.io/cuarenta/).

## Versión para probar en línea

**La carta mayor** abre cada partida nueva y revancha en los cuatro niveles de Don Julio y en Dos jugadores. Al tocar el mazo, cada jugador recibe una carta. La más alta decide quién reparte y el rival abre la partida. El orden va de A, 2, 3, 4, 5, 6 y 7 a J, Q y K. Si ambos sacan el mismo valor, vuelven a sacar. Después se barajan las 40 cartas para jugar. Si cierras el juego durante el sorteo, **Continuar sorteo** recupera las cartas que ya salieron.

Desde seis cartas, la mesa organiza los naipes en filas y resalta el valor y el palo. Si las filas ocupan más espacio del disponible, puedes recorrerlas dentro del paño. Tu mano y el botón de jugar siguen a la vista.

**Aprender a jugar** abre una mesa de práctica a pantalla completa. Escoge una carta de tu mano, toca las cartas de la mesa que quieras recoger y confirma la jugada. La primera pista explica qué buscar y la segunda señala las cartas. Puedes practicar otra mano con Don Julio o repasar las sumas y la diferencia entre una pareja y una caída.

Cada ciudad tiene un grabado panorámico en la cabecera. Al cambiar el color del paño en **Personalizar mesa**, el grabado adopta ese tono y el juego recuerda la elección para esa ciudad. La etiqueta **Última** identifica la última carta jugada mientras siga en la mesa.

Las figuras J, Q y K llevan los grabados originales de la ciudad elegida. Desde la portada, **Cambiar mesa** muestra las seis ciudades y permite probar sus colores con las cartas a la vista.

Al cierre de cada ciclo, el resumen muestra en tamaño legible las cartas que recogió cada jugador, una por una. Solo presenta el total de cartas recogidas; **Omitir conteo** permite avanzar enseguida.

Cada recogida muestra la carta jugada y todas las cartas ganadas en la mesa. Se abren en abanico, se apilan y salen hacia quien hizo la jugada. En una caída se ve primero el golpe sobre la pareja. La caída y la limpia muestran los puntos otorgados. Con **Reducir movimiento** aparece un aviso fijo.

Esta versión está preparada para GitHub Pages. En cada cambio de `main`, GitHub Actions ejecuta las pruebas, genera `site/index.html` y publica ese directorio junto con `site/assets/`. El comando `npm run prepare:pages` también genera el `index.html` de la raíz, que usa las pistas de `dist/assets/`. Para subir el proyecto y activar Pages, sigue [SUBIR_A_GITHUB.md](SUBIR_A_GITHUB.md). El enlace público aparecerá en **Settings → Pages** después de completar el primer despliegue.

### Guía rápida para el grupo

1. Abre el enlace en Chrome, Edge o Safari desde PC o celular.
2. Pulsa **Jugar contra Don Julio** y elige Fácil, Medio, Difícil o Experto. En Experto puedes valorar la dificultad al final de la partida.
3. Prueba **Dos jugadores** para pasar el dispositivo entre turnos.
4. Revisa las reglas de ronda: tres iguales al repartir suman 2 puntos; una caída inmediata a una carta de la ronda rival gana la partida.
5. Recarga la página para comprobar que la partida puede continuar en el mismo navegador.

Para informar un error, abre **Issues → Bug report** en el repositorio e incluye dispositivo, navegador, modo/nivel, pasos para reproducir y resultado esperado. Evita publicar datos personales.

### Privacidad y límites de esta prueba

Las partidas locales, las preferencias y las valoraciones del bot se guardan en cada navegador. Las valoraciones ajustan el nivel Experto en ese navegador.

### Pausa de Mesa privada

**Mesa privada** está pausada en GitHub Pages y en el inicio local normal. Las invitaciones anteriores abren la portada del juego.

Para reactivar el modo público, primero verifica una API de Mesa privada disponible por HTTPS. Después configura `CUARENTA_PRIVATE_ORIGIN` con ese origen en el paso de compilación del [flujo de GitHub Pages](.github/workflows/static.yml) y vuelve a desplegar.

### Prueba interna de Mesa privada con dos dispositivos

1. En este directorio, ejecuta `npm run start:private`. Deja abierta la terminal durante la prueba.
2. Conecta ambos dispositivos a la misma red y abre en los dos la dirección **En la misma red** que imprime la terminal. Usa la dirección de la red de tu PC también en el primer dispositivo, así el enlace generado será accesible para el segundo.
3. Uno elige **Mesa privada → Crear mesa**, escribe su nombre y comparte el enlace. El otro abre el enlace, escribe su nombre y toca **Unirme**. El código también sirve si los dos abren la misma dirección.
4. Cada persona juega desde su pantalla con su propia mano. Si se corta la conexión, el juego vuelve a consultar la mesa. También puedes recargar la misma pestaña para recuperar tu asiento mientras la sala siga abierta.

El servidor valida cada jugada y conserva las salas en memoria. Las salas en espera caducan a los 30 minutos. Una sala con partida caduca a las dos horas sin jugadas o a las doce horas de creada. Reiniciar el servidor cierra sus salas. Para una prueba por internet, aloja esta edición en un servicio Node.js con HTTPS y una sola instancia. Ejecuta `npm run start:private`; el servidor usa el puerto que el alojamiento indique en `PORT`.

Las compilaciones de Pages y las pruebas se describen en [VALIDACION.md](VALIDACION.md); la arquitectura y el uso local se explican en el resto de este README.

## Jugar ahora

1. Abre **Jugar_Cuarenta.html** con doble clic en un navegador moderno de escritorio.
2. Pulsa **Jugar contra Don Julio** para elegir el nivel, **Aprender a jugar** para practicar o **Dos jugadores** para compartir el dispositivo.
3. En **Ajustes → Nombres y reglas de la mesa** puedes cambiar los nombres y configurar **2** o **4 puntos** por caída y limpia juntas. Si hay una partida guardada, **Continuar partida** aparece primero.
4. Selecciona una carta y confirma la jugada. Si admite varias capturas, cambia entre las opciones antes de confirmar.
5. Elige **Horizontal** o **Vertical** en **Ajustes** durante la partida. En el celular, tocar **Horizontal** gira la vista completa y **Vertical** la devuelve a la vista normal. El navegador recuerda tu elección.
6. El turno, la mano, las cartas de la mesa y el botón de jugar comparten pantalla. Toca el marcador para abrir el historial, ver los datos del reparto y consultar las reglas. Desde Preferencias puedes abrir la práctica o preparar otra partida.

Las caídas y las victorias tienen un efecto sobre la mesa. Puedes desactivarlo en **Preferencias → Reducir movimiento**. El aviso y las cartas de una ronda solo aparecen en la vista de quien la recibe. Los puntos se suman al marcador.

En el inicio, pulsa **Personalizar mesa**. Puedes elegir Quito, Cuenca, Guayaquil, Loja, Manta o Ambato. Cada ciudad tiene un rótulo, una textura de paño y figuras propias para la J, la Q y la K. Prueba cualquiera de los ocho colores en la vista previa. El juego recuerda tu elección para cada ciudad en ese navegador y la aplica tanto en la partida como en el aprendizaje. Durante una partida puedes cambiarla en **Ajustes → Diseño de mesa**.

**Reminiscencias** suena al empezar o continuar una partida por primera vez. En **Preferencias → Sonido y música** puedes elegir *Nuestro Juramento*, ajustar el volumen o apagar la música. El navegador recuerda esos ajustes. La música se pausa al salir de la pestaña.

Los **Sonidos de la mesa** vienen activados y se oyen desde el primer reparto visible. Puedes silenciarlos en **Preferencias → Sonido y música**. La caída y la victoria usan variaciones suaves de la misma baraja. Los efectos de la partida y la práctica provienen de [Casino Audio de Kenney (CC0)](https://kenney.nl/assets/casino-audio).

Una captura por suma empieza con **exactamente dos cartas numéricas** de la mesa. Por ejemplo, un 6 recoge 2 + 4; A + 2 + 3 no vale aunque dé 6. Después de la suma puedes recoger las cartas consecutivas de la escalera. El motor y el tutorial aplican la misma regla, con las opciones de ronda y caída propias de esta mesa. La mecánica de suma de dos cartas está descrita en el [reglamento del Torneo Internacional de Cuarenta](https://es.scribd.com/document/612816076/REGLAS-DEL-TORNEO-DE-CUARENTA).

Desde el inicio, toca **Aprender a jugar** para jugar un ciclo guiado en Fácil contra Don Julio. Puedes elegir cualquier jugada válida. Si marcas una combinación incompleta, puedes corregirla en el mismo turno. La primera práctica ofrece ocasiones para probar igualdad, suma, escalera, caída, limpia y ronda. Con **Nuevo reparto** cambian las cartas. Al cerrar el ciclo ves cómo se cuenta el cartón. Abre **Retos de reglas** para practicar situaciones como el cierre desde 38 o la caída a la ronda. Al terminar puedes jugar en Fácil, elegir otro nivel o jugar con otra persona. La práctica usa tu variante de puntos de caída y limpia y conserva tu partida guardada.

El archivo contiene todo el juego: no necesita instalación, conexión, cuentas ni recursos externos. Para volver, abre el mismo archivo en el mismo navegador. Si este permite el almacenamiento local, aparece **Continuar partida**. El guardado de archivos locales depende del navegador; mover el HTML, usar modo privado o borrar los datos puede impedir recuperar la partida. El juego avisa si no puede guardar.

La interfaz usa un fondo oscuro y se adapta a celulares, tabletas y escritorio. En el teléfono puedes abrir el enlace público directamente en Safari o Chrome.

## Otra forma de abrirlo en Windows

**Iniciar_Cuarenta.cmd** abre la versión modular en `http://127.0.0.1:4173`. Mantén la carpeta completa. Requiere Node.js 20 o superior; el lanzador también reconoce el Node incluido con Codex en este equipo. No instala programas. Esta dirección ofrece un origen estable para el guardado en ese navegador.

El servidor escucha únicamente en el equipo local. No habilita conexiones desde otros dispositivos. Si necesitas otro puerto: `powershell -ExecutionPolicy Bypass -File .\Iniciar_Cuarenta.ps1 -Port 4174`. Ese cambio de política se limita al proceso del lanzador.

Para una sesión de servidor con cierre visible, ejecuta `node scripts/serve.mjs` y termina con Ctrl+C. El lanzador de doble clic deja el pequeño servidor en segundo plano hasta que se cierre su proceso o el equipo; el HTML independiente no usa servidor.

## Incluido

- Partida a 40 puntos contra Don Julio, una máquina con cuatro estrategias y nombre personalizable.
- Dos personas en el mismo dispositivo, con una pantalla de entrega que oculta ambas manos entre turnos.
- Baraja de 40 cartas, capturas por igualdad y suma, escalera, caída, limpia, ronda, cartón, límite de 30 por cartón y cierre desde 38.
- Elección previa de caída y limpia juntas por 2 o 4 puntos; reglas fijas durante la partida.
- Opciones de captura explícitas, marcador, registro de jugadas, conteo al acabar cada ciclo y revancha.
- Guardado automático, recuperación, minijuego de aprendizaje, reglas consultables, sonidos opcionales, reducción de movimiento y velocidad de la máquina.
- Seis mesas de Ecuador con rótulos ilustrados, marcador marfil y cartas inspiradas en oficios locales. La mesa se adapta a la orientación del dispositivo.

## Presentación: versión 0.3

La versión 0.3 renueva la presentación sin cambiar las reglas de Cuarenta ni las rutas del juego. El inicio da prioridad a elegir modalidad, nivel, nombre y puntos de caída; las cartas y la mesa conservan su protagonismo en una superficie oscura. Botones redondeados, espacios amplios, foco visible, paleta azul y soporte para movimiento reducido completan la interfaz. El modo claro u oscuro se ajusta a la preferencia del dispositivo.

El estilo usa CSS propio y fuentes instaladas en el sistema. Es una referencia visual, no una interfaz oficial ni un producto afiliado a Apple.

## Dificultad Experto: versión 0.4

**Experto** amplía la búsqueda de Difícil: primero prioriza jugadas legales, luego estima respuestas del rival con probabilidades basadas en cartas desconocidas y analiza hasta 12 candidatas, las 8 respuestas más fuertes por escenario y una contra-jugada propia. El cálculo está acotado para mantenerlo utilizable en dispositivos modestos. Usa solo la mano propia, la mesa y la información pública; no consulta la mano rival ni el orden real del mazo. Es una heurística, no un jugador perfecto, y no garantiza la victoria. La dificultad se conserva al reanudar y en una revancha.

**Fácil** elige al azar entre acciones legales. **Medio** prioriza victorias, puntos y cartas recogidas. **Difícil** estima respuestas inmediatas y protege cartas de ronda. El nivel describe la estrategia de la máquina, no una garantía de ganar o perder. El tiempo de respuesta se ajusta por separado en Preferencias.

## Retroalimentación del bot: versión 0.5.1

En Preferencias está activada **Retroalimentación del Experto**. Al terminar una partida contra Experto, la pantalla del resultado pregunta cómo estuvo el reto. Puedes elegir **Demasiado fácil**, **Buen reto** o **Demasiado difícil**, u omitir la valoración. Cada partida muestra la pregunta una sola vez y no interrumpe las jugadas. Las opciones para aumentar o reducir el reto cambian el alcance local de búsqueda; “Buen reto” lo mantiene. La búsqueda estándar considera hasta 12 candidatas y 8 respuestas del rival; el ajuste puede cambiar esos límites entre 4 y 24 candidatas y 3 y 14 respuestas. **Restablecer ajuste** vuelve al valor inicial. El ajuste se guarda en las preferencias de este navegador y no se transmite.

La retroalimentación calibra cuánto explora la heurística; no entrena un modelo de IA ni promete que cada ajuste sea mejor. Puedes apagar las solicitudes en Preferencias. El ajuste solo se usa en Experto y no altera las reglas de Cuarenta.

## Rondas y reglas: versión 0.2

El nuevo perfil **cuarenta-local-v2-combo-2/4** aplica las reglas solicitadas:

- Exactamente tres cartas del mismo valor en un reparto forman una **ronda**: **+2 puntos** automáticos, también a partir de 30 y 38. Si llega a 40, gana. Cuatro iguales tienen prioridad sobre la ronda.
- Si el rival juega una de las tres cartas originales de su ronda y le haces una **caída inmediata por igualdad**, ganas la partida con cualquier marcador. Puede ser su primera, segunda o tercera carta de la ronda.
- No cuenta recogerla por suma, por escalera, en un turno posterior o en otro reparto. Cada reparto registra sus propias rondas.
- Los puntos de la captura se conservan en el marcador; no se inventa un resultado de 40 cuando la victoria es por caída a la ronda. El resultado explica el motivo.
- Si ambos llegan a 40 por ronda en el mismo reparto, tiene prioridad el asiento que empieza. La limpia no cierra desde 38; sí lo hacen la caída y los 2 puntos de una ronda nueva.

La dificultad se guarda con la partida y se conserva en la revancha. Las partidas V1 ya guardadas conservan su reglamento anterior; el inicio avisa cuando ocurre. **Inicia una partida nueva para usar las reglas V2.** No se modifica el SRS histórico: este documento registra la ampliación solicitada.

El resto de reglas permanece: cartón limitado a 30, 2 al siguiente repartidor en empate, sobrantes descartadas y cuatro iguales como victoria directa. Las variantes familiares o de torneo pueden añadirse como otros perfiles. El detalle se consulta dentro del juego.

## Estructura para continuar el desarrollo

| Archivo | Responsabilidad |
| --- | --- |
| `dist/js/engine.js` | Estado serializable, reglas, turnos, revisión de comandos y vista filtrada por jugador. No depende del DOM. |
| `dist/js/bot.js` | Selección de jugadas usando únicamente información visible para ese jugador. |
| `dist/js/session.js` | Sesión en un dispositivo, validación del guardado y persistencia local. |
| `dist/js/dealer-draw.js` | Cartas altas antes de cada partida y desempate, separado del mazo de juego. |
| `dist/js/cards.js` | Baraja vectorial, reversos y etiquetas de accesibilidad. |
| `dist/js/app.js` | Pantallas, interacción, tutorial y flujo de la partida. |
| `dist/js/practice.js` | Repartos y sugerencias de la partida guiada. |
| `dist/js/tutorial.js` | Retos de aprendizaje y comprobación de jugadas con el motor. |
| `dist/styles.css` | Estilo y adaptación a tamaños de pantalla. |
| `scripts/serve.mjs` | Servidor estático opcional limitado a loopback. |
| `scripts/build-standalone.mjs` | Empaqueta los módulos y estilos en un HTML sin dependencias. |
| `tests/` | Pruebas del motor, sesión, servidor, lanzador y empaquetado. |

Sin paquetes de terceros ni paso de instalación. Con Node.js 20+ disponible:

```powershell
node --test
node scripts/build-standalone.mjs
node scripts/serve.mjs
```

Edita los archivos de `dist/` y vuelve a construir el HTML. No edites solo el HTML generado: los cambios se perderían en el siguiente empaquetado. `dist/index.html` usa módulos y debe abrirse mediante el servidor. Para jugar sin conexión en un solo archivo, ejecuta `npm run build` y abre **Jugar_Cuarenta.html** con doble clic.

## Evolución a dispositivos cercanos

La separación del motor permite conservar reglas y pruebas. El siguiente hito requiere implementar un anfitrión de partida, transporte de comandos y vistas privadas por jugador. No está activado en este prototipo.

1. **Sala en una red local:** un anfitrión valida los comandos y distribuye una vista filtrada a cada participante. Unión por código/QR, identidad de asiento y comprobación de versión de reglas.
2. **Resistencia a desconexiones:** revisiones y comandos con identificador único, rechazo de repetidos, reanudación por asiento y sincronización de una instantánea. Definir qué pasa si se apaga el anfitrión.
3. **Distribución móvil:** decidir PWA mediante HTTPS o contenedor nativo. Probar Android/iOS reales, instalación, suspensión, almacenamiento, área segura, orientación y gestos.
4. **Más modalidades y juego en línea:** añadir equipos de cuatro jugadores, servidor autoritativo remoto, salas y políticas de reconexión. Son ampliaciones con nuevas pruebas, no un interruptor ya implementado.

Para una primera sala cercana se propone Wi-Fi/LAN. Bluetooth y Wi-Fi Direct no están implementados y requieren una decisión de plataforma. El servidor actual no se debe exponer a Internet como servidor de partidas. En un único dispositivo, quien controle el navegador puede inspeccionar el estado local completo; la vista filtrada protege la interfaz y el bot, no constituye seguridad multijugador.

## Alcance y validación

Consulta **VALIDACION.md** para las comprobaciones de esta entrega y sus límites. El SRS original de PC/móvil permanece en la carpeta superior; esta entrega concreta su primera fase local. No incluye cuentas, pagos, rankings, multijugador entre dispositivos, backend de producción ni publicación en tiendas.
