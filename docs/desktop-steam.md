# CaptureAgeV2 Desktop para Steam

Es un modo opcional de la aplicación Java. Usa tu navegador como interfaz y escucha por defecto en 127.0.0.1 en un puerto libre. No instala servicios ni cambia la configuración de Steam, AoE2 DE o CaptureAge. Para ver órdenes de una partida guardada no necesitas abrir el juego, disponer de CaptureAge Pro ni configurar gRPC.

## Inicio en Windows

Con JDK 25 y desde la carpeta del proyecto, ejecuta en PowerShell:

```powershell
.\captureage-desktop.cmd
```

También puedes abrir el archivo con doble clic. La primera compilación descarga dependencias de Maven y el compilador de Protocol Buffers. Deja la consola abierta. Si Windows no abre el navegador, copia la URL completa de la línea **CaptureAgeV2 Desktop** de la consola, incluido `?desktop=1`. Usa Ctrl+C en esa consola para cerrar el servidor.

## Ver una repetición

Para utilizar la nueva cámara isométrica y los controles de tiempo, consulta el [visor de partidas](visor-de-partidas.md). Pulsa **Abrir visor** para probar el ejemplo con estados o **Mapa táctico** para ver las órdenes de la grabación de Steam seleccionada.

1. Elige un archivo de **Grabaciones locales** y pulsa **Play local**. Es el [mapa de órdenes](motor-de-repeticiones.md) de CaptureAgeV2.
2. Pulsa **Actualizar** tras acabar una partida. La lista se actualiza también al volver a la ventana si la biblioteca de Steam está seleccionada y el reproductor está cerrado.
3. Si no aparece la partida, pulsa **Elegir carpeta** y selecciona la carpeta de grabaciones. Para localizarla, en AoE2 DE abre un jugador, cargar partida y abrir carpeta de partidas guardadas. **Steam** vuelve a la detección automática.

Por defecto se consultan los archivos .aoe2record de hasta 64 MiB directamente en
`%USERPROFILE%\Games\Age of Empires 2 DE\<SteamID de 17 cifras>\savegame`.
La lista distingue perfiles por las últimas cuatro cifras. El ID de perfil del historial de World's Edge es otro identificador. Se leen los bytes al solicitar la partida y se rechazan cambios de tamaño o fecha entre selección y lectura. Un archivo aún en escritura puede estar incompleto.

Si tienes otra ubicación, puedes establecer `APP_DESKTOP_ROOT` para esa sesión de PowerShell con la ruta de la carpeta que contiene los directorios de los perfiles. El selector manual de carpeta funciona también para ubicaciones sin esa estructura.

La lectura automática pasa por el servidor Java de tu equipo. La selección manual usa el navegador. Ambas evitan enviar tus grabaciones a servidores externos. **Sincronizar** consulta el historial en línea. El modo web ordinario sigue disponible con `.\mvnw.cmd spring-boot:run` y no incluye estas rutas de escritorio.

## Ver la ventana del juego junto a las órdenes

1. Abre una partida en **Play local** o en **Play** del historial y pulsa **Ver con AoE2 DE**. Para empezar, usa una partida reciente.
2. Si el archivo ya está en la biblioteca de Steam, anota el nombre mostrado. Para una descarga exacta del historial, selecciona el perfil de Steam y pulsa **Guardar copia en savegame**. La aplicación comprueba el contenido antes de copiarlo como `CaptureAgeV2-<partida>.aoe2record`. Conserva cualquier archivo anterior. Una coincidencia aproximada requiere abrir la grabación correcta desde **Play local**.
3. Pulsa **Iniciar AoE2 DE en Steam** o vuelve al juego si está abierto. En **Un jugador**, busca la grabación en **Repeticiones** y cárgala. Steam inicia el juego y tú eliges el archivo. Si acabas de copiarlo, puede ser necesario volver al menú principal para que aparezca. Las grabaciones de versiones antiguas pueden fallar. Consulta la [guía de Age of Empires](https://support.ageofempires.com/hc/en-us/articles/34920298779540-Downloading-Replay-Files-through-the-Age-of-Empires-Stats-page).
4. Vuelve al navegador, pulsa **Elegir ventana del juego** y selecciona la ventana de AoE2 DE. Usa Chrome o Edge de escritorio. Si ves una imagen negra, cambia el juego a modo ventana y mantenlo sin minimizar. Comprueba que has elegido la partida y la ventana correctas. El navegador permite elegir otras ventanas.
5. Deja visible el reloj de AoE2 DE. **Seguir reloj** se activa al mostrar la ventana. Comprueba que el tiempo de la barra inferior coincide con el de la partida. El navegador expresa el tiempo en minutos totales, por ejemplo `69:03` para `01:09:03`. La cámara, la pausa y la velocidad de la partida se controlan en AoE2 DE.

### Seguimiento del reloj de la ventana

El lector experimental comprueba la zona superior central de la ventana compartida cuatro veces por segundo. Busca seis cifras blancas en formato `hh:mm:ss` y confirma lecturas consecutivas antes de ajustar las órdenes. El análisis sigue al reloj con precisión de segundos. Si el reloj se detiene o se oculta, el análisis se queda en el último tiempo confirmado. Al recuperar el reloj se reanuda el seguimiento. Tras un salto grande con el juego en pausa puedes desmarcar y volver a marcar **Seguir reloj** para confirmar el nuevo tiempo.

Un cambio de fuente, de escala o de posición del reloj puede causar errores. Para corregirlos, escribe el tiempo visible, por ejemplo `00:04:48` o `4:48`, y pulsa **Ajustar análisis**. Esta acción, arrastrar la barra o pulsar una orden pasa al modo manual. Para avanzar a mano elige la velocidad de la repetición y pulsa **Play** en el análisis. Al compartir la ventana se propone 1,7× para el modo manual. Marca **Seguir reloj** para reanudar la lectura automática.

La vista es local y sin audio. **Dejar de mostrar**, **Volver al mapa** y cerrar el reproductor terminan la captura de la ventana. No cierran el juego.

## Guardar un vídeo para verlo sin ejecutar AoE2 DE

Con la ventana visible, pulsa **Grabar vídeo local** y elige un nombre nuevo para el MP4. Cuando veas el indicador de grabación, reproduce la parte que te interese. Se guarda todo lo visible en esa ventana, incluida cualquier información que aparezca en ella. Para una mejor sincronización mantén una velocidad constante. Pulsa **Detener y guardar** y espera al aviso de guardado antes de cerrar la pestaña.

El navegador escribe el vídeo directamente en el archivo elegido, sin enviarlo al servidor. Reserva unos 2 GB por hora a 4 Mbit/s. El botón requiere un navegador con selector de guardado y codificación MP4. La copia conserva la perspectiva que grabaste. Para mover la cámara libremente vuelve a abrir la partida en el juego.

Al pulsar **Play** de nuevo sobre la misma grabación en la misma pestaña, se abre el vídeo recién guardado. Tras recargar la página o reiniciar la aplicación, abre la partida y pulsa **Ver con AoE2 DE → Abrir vídeo guardado**. Selecciona el MP4 correspondiente. El navegador no conserva permisos para abrir archivos automáticamente entre sesiones.

Usa los controles del vídeo para reproducirlo. Elige el **Ritmo al grabar** y ajusta el análisis al reloj visible en la imagen. Puedes pulsar una orden para pausar y saltar a su posición estimada en el vídeo. El cálculo usa un ritmo constante desde el último ajuste. Si el juego estuvo en pausa o cambió de ritmo, vuelve a alinear los relojes.

## Ficha de CaptureAge

Si ya tienes una grabación .caderec, pulsa **Consultar ficha .caderec**. El navegador consulta el directorio ZIP y la entrada metadata.json para mostrar mapa, duración y nombres. El resto de la simulación queda fuera del lector. Solo se admiten fichas compatibles, sin cifrar, de hasta 256 KiB y con directorio ZIP convencional de hasta 256 KiB. La reproducción completa de .caderec corresponde a CaptureAge. Su [documentación](https://captureage.com/cade/docs/cade-latest/caderecs) explica cómo crearlas con Pro. No conviertas una extensión a otra cambiando el nombre.

## Control del motor de repeticiones en la rama experimental

El objetivo es poder ver una partida terminada desde CaptureAgeV2 con cámara, tiempo y estadísticas propios. Esta prueba evalúa la comunicación con el motor, sin depender de la ventana ni del lector del reloj. Todavía no dibuja el mundo ni permite rebobinar o acelerar.

Hace falta un servicio local compatible con [CadeRemote](https://librematch.github.io/wiki/grpc/main.html) y autorizado para aplicaciones de terceros. La descripción de LibreMatch es comunitaria. No hemos verificado que la instalación normal de Steam exponga este servicio a CaptureAgeV2. La ejecución simultánea de AoE2 DE y CaptureAge tampoco demuestra ese acceso. Si no dispones de un puerto de repetición facilitado por el proveedor, deja la configuración sin cambios. No hay un puerto predeterminado que debas probar.

1. Solo si dispones de esa conexión, configura `CAPTUREAGE_REPLAY_PORT` con el puerto indicado, inicia el escritorio y abre una repetición terminada en el motor. El puerto HTTP del navegador es independiente.
2. En **Motor de repeticiones**, pulsa **Conectar a la repetición abierta**. Comprueba que aumenta el reloj y que hay fotogramas con cambios. La interfaz interpreta las marcas de tiempo como milisegundos y muestra el valor recibido para contrastarlo con el motor. Esta prueba controla la sesión activa. No vincula la sesión a una fila del historial.
3. Pulsa **Pausar** y verifica que se detienen el reloj de la partida y el del panel. Pulsa **Reanudar** y comprueba que vuelven a avanzar. El panel indica si el motor aceptó la orden. El cambio de estado debe comprobarse también en el juego. **Ver jugador** solicita una perspectiva entre J1 y J8 y comprueba el identificador de respuesta.
4. Pulsa **Desconectar** para cerrar el flujo. Si habías pausado, tendrás que reanudar desde el motor o volver a conectar cuando se esté reproduciendo.

El servidor escucha en la dirección local configurada para escritorio. El cliente de repeticiones conecta únicamente a `127.0.0.1` en el puerto indicado, sin TLS ni búsqueda de procesos o puertos. Los controles requieren datos de la misma sesión. El programa cierra la conexión si el reloj retrocede, termina el flujo, falta el primer fotograma o el navegador deja de consultar la sesión durante 90 segundos.

Las cifras solo cuentan eventos observados desde la conexión. Un evento de eliminación puede incluir cualquier entidad. Las cantidades de mercado y tributos cuentan operaciones y no miden recursos ni bajas militares. El servidor descarta el contenido de cada cambio después de contar los fotogramas con datos normales o inversos. Para implementar cámara libre y saltos de tiempo hacen falta el estado inicial, cambios interpretables y puntos de restauración. El recuento de fotogramas por sí solo no garantiza estos datos.

Las pruebas Java usan un servicio gRPC local simulado y verifican conexión, pausa, reanudación, perspectiva, permisos, desconexión y reinicios del reloj. No requieren una instalación del juego. La validación pendiente consiste en repetir los pasos anteriores con una fuente real y autorizada.

## Muestra breve de estados del juego

El cliente gRPC es experimental y está desactivado por defecto. La [descripción de LibreMatch](https://librematch.github.io/wiki/grpc/main.html) es comunitaria. No hemos verificado la disponibilidad de esta interfaz en la instalación de Windows del usuario. La instalación de CaptureAge por sí sola no indica que exista un servicio accesible para aplicaciones de terceros.

Solo si ya dispones de un servicio compatible y autorizado para reproducir una partida terminada, configura `CAPTUREAGE_REPLAY_PORT` en la sesión de PowerShell con el número de puerto indicado por el proveedor antes de iniciar el lanzador. No es el puerto del navegador. Si desconoces ese dato, deja la variable sin configurar. No hace falta para Play local.

Con la repetición abierta, despliega **Prueba de estados del juego** y pulsa **Leer muestra local**. Se consulta exclusivamente el puerto configurado en 127.0.0.1, con gRPC sin TLS. La llamada Info pide la versión y Frames solicita una muestra de hasta tres segundos o 256 fotogramas. No se envían órdenes de control, credenciales ni cambios de perspectiva. Si se rechaza el acceso se detiene la prueba.

El resultado resume versiones, número de fotogramas, valores inicial y final del reloj recibido y recuentos de notificaciones. Una eliminación de entidad no equivale por sí sola a una baja militar. El cliente no conserva el flujo ni extrae conversaciones ni reconstruye los cambios binarios del mundo. La muestra no se asocia a la partida seleccionada en el navegador. El estado exacto de las unidades, la economía y las colas sigue pendiente de validación.

## Desarrollo y comprobaciones

```powershell
.\mvnw.cmd -Pdesktop clean test
node --test src/test/js/replay.test.mjs src/test/js/caderec.test.mjs src/test/js/local-video.test.mjs src/test/js/game-clock.test.mjs
```

El perfil Maven desktop añade las fuentes y dependencias locales con salida en target/desktop. El perfil Spring desktop activa el controlador local. El lanzador habilita los dos. En pruebas se usaron directorios temporales, una grabación de Arena, el directorio y los metadatos de un [ejemplo público SAGE](https://huggingface.co/datasets/Siewart/sage) y un servidor gRPC simulado. Las pruebas no requieren instalar el juego. La apertura automática del navegador en Windows y el protocolo frente a AoE2 DE real requieren validación en ese entorno.
