# Motor de repeticiones de CaptureAgeV2

Decisión técnica del 21 de diciembre de 2026 · Cronología v1

## Qué puedes comprobar en una partida

En el historial, pulsa **Sincronizar** y luego **Play**. Para una grabación guardada en el PC, elige su carpeta y usa **Play local**. Los archivos seleccionados en el navegador se leen en memoria y no se suben al servidor. En el historial, Spring Boot descarga y conserva una copia local de la grabación. Si usa la búsqueda aproximada por fecha en una carpeta configurada, el visor muestra un aviso. Esa coincidencia por fecha y jugadores puede ser incorrecta.

En **Órdenes de avance de edad**, pulsa cualquier hora para pausar en ese instante. En 1 contra 1, la diferencia compara tu primera orden con la primera del rival. Si no se conoce tu posición de jugador o falta un dato, se omite la comparación correspondiente. Dos órdenes de la misma edad se conservan. Es posible cancelar una investigación. Para retroceder o avanzar cinco segundos, enfoca la barra y usa las flechas.

| Indicador | Cómo leerlo | Qué no se puede deducir |
| --- | --- | --- |
| Mapa inicial | Terreno esquemático y posiciones reconocidas de centros urbanos, muros y algunos recursos de la cabecera | Cantidades restantes, propiedad posterior, destrucciones o visibilidad |
| Cámara | La cruz sigue el último centro de cámara registrado desde la perspectiva del archivo | Cámara del rival, campo de visión o posición de una unidad |
| Cuadrados y líneas | Órdenes acumuladas de construir y amurallar | Que un edificio se haya completado o siga en pie |
| Círculos | Destinos de los últimos ocho segundos, incluidos puntos de reunión | Caminos reales, combates o bajas |
| Actividad | Registros interpretados en la ventana (t − 60 s, t], sin eliminar repeticiones | APM efectivo o productividad de los aldeanos |
| Cola de producción | Petición de encolar | Unidades terminadas o tiempo de inactividad del centro urbano |

El historial usa segundos entre el inicio y el fin según World's Edge. El visor usa milisegundos del reloj de la simulación. Acelerar la reproducción modifica la velocidad de consulta. Los tiempos se muestran en minutos y segundos completos.

## Decisión y alternativas

Mantener Spring Boot como responsable del historial y de obtener la grabación. Leer las órdenes en el navegador permite analizar también archivos locales sin red una vez cargada la aplicación. Mantener el estado observado del juego como una fuente opcional e independiente.

| Alternativa | Evidencia y decisión |
| --- | --- |
| Interpretar directamente el archivo DE | Permite saltos inmediatos y comparaciones reproducibles. Es la implementación actual. El formato cambia entre versiones. |
| Usar aoc-mgz como servidor de análisis | Su lector rápido del cuerpo permite una comparación independiente. El modelo completo de mgz 1.8.51 falló al leer la cabecera de una muestra de esta versión. Se usa solo en pruebas opcionales. |
| Reimplementar la simulación completa | Para conseguir determinismo habría que reproducir reglas por parche, colisiones, economía y otros sistemas del juego. No hay una prueba de equivalencia. Se descarta como base para estadísticas exactas. |
| Capturar estados al reproducir en Windows | Es la vía que merece la próxima prueba. LibreMatch describe una interfaz gRPC comunitaria durante la reproducción. Falta validar compatibilidad, disponibilidad y condiciones de uso en la versión instalada. No se presupone que sea un SDK público estable. |
| Reutilizar un formato de terceros | CaptureAge documenta la creación de .caderec tras observar una partida. LibreMatch propone .dlpr. El modo de escritorio permite consultar los metadatos de algunos .caderec. No interpreta su simulación ni el formato .dlpr. |

## Separación de responsabilidades

1. **Java**. El historial identifica la partida. ReplayResolverService resuelve el archivo y MatchController sirve sus bytes con X-Replay-Source. El antiguo endpoint replay-data solo produce metadatos de vista previa y no alimenta el visor.
2. **recording.js**. Adapta el formato binario a un objeto con schema 1, build, size, tiles, own, perspective, initial, events, camera, checks, actionRecords y durationMs. La posición del perfil en la cabecera se reconoce de forma heurística. Los códigos de acción sin interpretar cuentan en el denominador. Se omite el chat.
3. **timeline.js**. Consulta por tiempo absoluto. Cada evento conserva ms, player, type y, cuando se conocen, id y coordenadas normalizadas. La búsqueda binaria incluye todos los eventos del instante solicitado y excluye lo posterior. La tabla de edades muestra por diseño la partida entera, incluidos hitos futuros.
4. **replay-map.js y replay-view.js**. Dibujan el mapa y gestionan el reproductor. El navegador no calcula estados de simulación. No se necesitan Python ni Node para reproducir.

### Próximo experimento de escritorio en Windows

Elegir una repetición propia compatible con la versión instalada. Verificar primero si el modo de reproducción permite consumir estados mediante una interfaz autorizada y documentada para ese uso. Trabajar únicamente con partidas terminadas. Si no existe esa vía, conservar el análisis de órdenes y evaluar importaciones de estados exportados con permiso.

El primer prototipo debería tomar muestras locales de posición, recursos y estado de una cola en tres momentos comprobables en el juego. Asociar la captura al archivo exacto, su versión y su perspectiva. Mantener los datos de cada jugador y las marcas de tiempo de juego. Validar que la pausa no duplica registros y que los valores coinciden con la repetición al volver a los mismos momentos. Si falta una muestra, mostrar «sin dato».

Si se confirma la fuente, incorporar un adaptador de estados separado del de órdenes. Propuesta de almacenamiento por tramos con estado completo periódico más cambios ordenados. Una consulta recuperaría el último estado anterior y aplicaría solo los cambios hasta el tiempo solicitado. Exigir el mismo resultado al reproducir linealmente y al saltar. No publicar métricas de inactividad, bajas o economía hasta compararlas con datos observados. El [modo de escritorio para Steam](desktop-steam.md) ya permite localizar grabaciones y probar una muestra gRPC opcional con un servicio configurado. La prueba automatizada usa un servidor simulado. Queda por validar el juego en Windows.

## Evidencia y límites de validación

Se comprobaron siete partidas estándar 1 contra 1 de Arena, Arabia y Arabian Desert, todas de la versión **188329**. En otras versiones, la capa de objetos iniciales queda desactivada. La lectura de terreno y órdenes conserva comprobaciones estructurales, sin garantía para otros parches, partidas restauradas, equipos, mods o escenarios.

| Comprobación | Resultado |
| --- | --- |
| Reloj de juego | 1.606 controles de sincronización y siete tiempos finales coincidentes |
| Órdenes | 9.916 de 10.268 registros de acción reconocidos en 22 tipos. Se compararon el instante, jugador, tipo, identificador cuando procede y coordenadas de destino disponibles |
| Avances | 32 órdenes, incluida una solicitud repetida |
| Cámara | 8.888 muestras tras eliminar posiciones consecutivas idénticas. Coinciden el tiempo y las coordenadas |
| Centros urbanos | 14 referencias iniciales contrastadas con las primeras colas de aldeanos. En las siete partidas, la primera cámara coincide con el centro urbano de la perspectiva grabada |

El contraste usa el cuerpo leído por mgz.fast y no certifica el estado simulado, los colores del terreno ni todos los objetos iniciales. La comparación entre lectores tampoco equivale a comprobar cada orden en el juego. No se versionan grabaciones de jugadores.

### Repetir las pruebas en PowerShell

Con Java 25 y Node 24, desde la raíz del proyecto:

```powershell
.\mvnw.cmd test
node --test src/test/js/replay.test.mjs
```

Para el contraste opcional, crea una carpeta local con grabaciones completas estándar 1 contra 1, con centro urbano de inicio, de la versión verificada. Se necesita Python 3.12 y el lector de referencia. El comando usa una carpeta de ejemplo que puedes sustituir.

```powershell
py -3.12 -m venv "$env:TEMP\captureage-ref"
$env:PYTHON = "$env:TEMP\captureage-ref\Scripts\python.exe"
& $env:PYTHON -m pip install mgz==1.8.51
node tools/compare-recordings.mjs "D:\repeticiones-prueba"
```

Para validar un nuevo parche, repetir el contraste con muestras propias, comprobar manualmente el mapa, el jugador y la cámara, y revisar las diferencias antes de habilitar los objetos iniciales de esa versión.

## Referencias

- [aoc-mgz, modelo de grabación y limitaciones](https://github.com/happyleavesaoc/aoc-mgz#frequently-asked-questions)
- [CaptureAge, grabaciones propias y requisitos de creación](https://captureage.com/cade/docs/cade-latest/caderecs)
- [CaptureAge, métricas del panel de espectador](https://captureage.com/cade/docs/cade-latest/dashboard)
- [Soporte de AoE, archivos y cambios de versión](https://support.ageofempires.com/hc/en-us/articles/9897722830100-Age-II-DE-Replays-on-PC)
- [LibreMatch, documentación comunitaria de gRPC](https://librematch.github.io/wiki/grpc/index.html)
- [LibreMatch, propuesta Delta Play Replay](https://github.com/librematch/delta-play-replay)
