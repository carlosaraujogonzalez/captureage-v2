# Visor de partidas de CaptureAgeV2

## Ver una partida

En la rama `experimento-motor-repeticiones`, ejecuta `.\captureage-desktop.cmd` con JDK 25 y pulsa **Abrir visor**. La [guía de escritorio](desktop-steam.md) explica cómo iniciar el servidor local. También puedes abrir la versión HTML autónoma en Chrome o Edge. El visor dibuja el mapa y mueve el tiempo en el navegador. Para ver el ejemplo no hace falta iniciar Steam, el juego ni CaptureAge.

1. Pulsa **Espacio** para empezar. Las flechas saltan diez segundos y **R** invierte la reproducción. El selector ajusta cuántos segundos de partida pasan por segundo real.
2. Pulsa un jugador para centrar su base. Arrastra, usa **WASD** o pulsa el minimapa para cambiar de zona. La rueda acerca el punto bajo el cursor. **M** encuadra el mapa completo.
3. En **Momentos**, pulsa **Ver resumen de combates** para recorrer ocho enfrentamientos de la final. Cada tramo empieza hasta diez segundos antes de la primera eliminación y termina cinco segundos después de la última. Pulsa **Esc** o la etiqueta del resumen para salir. Si eliges un instante manualmente, recuperas el control del tiempo.
4. En la final de ejemplo, abre **?** y elige **Explorador**, **Aldeanos** o **Arqueros**. El visor salta al recorrido, acerca la cámara y reproduce a 1× con visión completa. Puedes cambiar la velocidad o pulsar **R** para seguir los pasos hacia atrás. En cualquier partida con estados, haz doble clic en una unidad para seguirla mientras siga visible. Un clic muestra su tipo y sus puntos de vida cuando están disponibles. Arrastra para soltar la cámara.
5. En **Estadísticas**, elige una métrica y pulsa en el gráfico para revisar ese momento. Las curvas muestran toda la partida, incluido el desenlace. La perspectiva de un jugador filtra las entidades en el mapa y minimapa. El terreno base, el marcador y el resumen siguen siendo de espectador.

## Gráficos y sonido

Pulsa el botón de ajustes junto al altavoz. Puedes cambiar entre el mapa detallado y el esquemático sin perder el instante de la partida. El altavoz silencia el visor y los ajustes permiten graduar el volumen.

En la vista detallada de partidas con estados, las unidades a pie alternan piernas y brazos, los caballos trotan por diagonales y los jinetes acompañan el movimiento. La fauna también tiene animación propia. En **Personalizar recursos** puedes previsualizar la marcha de cada figura aunque la partida esté en pausa. La vista esquemática conserva sus símbolos.

El visor genera las posturas con modelos articulados propios. Calcula la fase de la zancada a partir de la distancia recorrida entre posiciones observadas. Usa 16 orientaciones y 24 fases por ciclo. La figura se detiene si falta la siguiente posición o hay un salto en los datos. Al rebobinar se recupera la misma postura en el mismo instante. Los pasos son una interpretación visual. La grabación no aporta los movimientos de cada articulación. Quedan pendientes las animaciones de ataque, recolección y construcción.

Los edificios, los recursos y otras figuras usan láminas originales del proyecto. Algunos tipos comparten ilustración y el estilo arquitectónico no cambia por civilización o edad.

Durante la reproducción hacia delante, el visor mezcla ambiente sintetizado, una campana de cambio de edad, efectos de construcción y de combate. En partidas con estados, la construcción suena al pasar de cimientos a edificio y el combate al registrarse una eliminación. Estos dos efectos se filtran por cámara y visibilidad. El sonido de selección responde al clic. En el mapa de órdenes, la campana indica una solicitud de avance. Una pausa o salto corta los efectos y el retroceso no reproduce eventos al revés.

### Probar un recurso de la comunidad

1. En **Gráficos y sonido**, elige el elemento o efecto en **Personalizar recursos** y pulsa **Cargar archivo**. Usa material propio o con permiso de reutilización para este uso.
2. Elige un PNG o WebP transparente de hasta 1024 × 1024 píxeles y 4 MiB, con un único elemento y una proporción parecida al ejemplo. La imagen sustituye al elemento en todos los jugadores y conserva sus propios colores. Si sustituyes una figura animada, se mostrará la imagen fija hasta que restaures la figura incluida.
3. Para el audio, elige un WAV, MP3 u OGG compatible con el navegador, de hasta 5 segundos, 2 MiB y dos canales. El botón de altavoz junto al archivo permite escuchar la muestra.
4. Pulsa la flecha de restauración para recuperar el recurso incluido. Los cambios se mantienen en memoria al abrir otra partida y se descartan al recargar la página.

El visor no lee el directorio de instalación de Steam ni abre paquetes de mods de AoE2 DE. Para ver los gráficos y escuchar el audio originales, reproduce la grabación en el juego. El visor web independiente tiene su propio dibujo y su propia mezcla de sonido.

## Qué puedes ver según el archivo

| Fuente | Datos disponibles |
| --- | --- |
| Ejemplo incluido o archivo de estados `.cav2` | Posiciones observadas, edificios, recursos, vida, población, edad, puntuación y eventos entre jugadores. El campo de visión depende de la presencia de máscaras de visibilidad. |
| Grabación DE `.aoe2record` | Mapa inicial, órdenes compatibles, perspectiva de cámara si existe, destinos, solicitudes de construcción y actividad por jugador. El lector reconoce objetos iniciales en la versión 188329. Algunas versiones pueden no abrirse o mostrar menos información. |

Para tus grabaciones de Steam, selecciona una en la biblioteca de escritorio y pulsa **Mapa táctico**. También puedes usar **Abrir partida** desde el visor. Elige **Cámara grabada** para seguir la perspectiva guardada. Un cuadrado indica una orden de construcción. El botón de resumen recorre la primera orden de avance de cada edad por jugador, aunque se cancelase. El gráfico muestra las órdenes interpretadas en los 60 segundos anteriores o el total acumulado. Los controles mueven el reloj del visor. Las grabaciones abiertas a mano se procesan en el navegador.

El formato nativo guarda las condiciones iniciales y las órdenes. Para medir qué unidades sobrevivieron, por dónde caminaron y qué recursos quedaban en cada momento hace falta reproducir la simulación con un motor compatible y obtener sus estados. Todavía no hay una conexión verificada que exporte esos estados desde la instalación de Steam del usuario. La prueba gRPC de la aplicación de escritorio sigue siendo independiente y opcional. Abrir la ventana del juego no proporciona por sí solo esta información.

## Cómo se representan los estados

El ejemplo de Arabia corresponde al primer mapa de la final de King of the Desert IV, Vinchester contra TheViper. Contiene 1.893 muestras, desde 4.946 hasta 1.909.997 milisegundos de tiempo de juego. Faltan los primeros segundos. El visor conserva el reloj original. El dibujo isométrico utiliza símbolos propios, con edificios y tipos de unidad simplificados.

- **Reloj.** Se usa la última muestra disponible. El visor interpola solo movimientos de la misma unidad de hasta tres casillas entre muestras separadas por menos de 2,5 segundos. No calcula rutas, impactos ni resultados de órdenes.
- **Marcador.** Los recursos, los puntos y la población proceden de la muestra. Las dos cifras junto a la edad cuentan las eliminaciones y pérdidas registradas entre jugadores distintos. Se excluyen eventos sin posición y bajas de entorno. Pueden diferir de las estadísticas finales del juego.
- **Combates.** Se agrupan eliminaciones consecutivas separadas por menos de 15 segundos a menos de 14 casillas del primer punto del grupo. El resumen selecciona grupos con tres o más eliminaciones. Dos tramos pueden coincidir en el tiempo si muestran zonas distintas.
- **Visión.** Se usa la máscara actual de cada casilla. SAGE califica estos datos como experimentales. El terreno atenuado no reproduce la memoria de exploración del jugador.

## Importar otra partida ya procesada

La herramienta opcional de Python necesita las tablas Parquet de una partida SAGE ya exportada. No convierte un `.aoe2record` o un `.caderec` por sí solo. Usa una carpeta con las tablas `map`, `world`, `players`, `entities`, `masters`, `events` y, si está disponible, `fow`. Cada una debe tener la extensión `.parquet`. La muestra se ha probado con la exportación de intervalos de 1.000 ms.

```powershell
py -m pip install numpy pyarrow
py tools/import_sage.py "D:\SAGE\mi-partida" partida.cav2 --map Arabia --title "Mi partida"
```

Abre el resultado con **Abrir partida**. Las dependencias de Python solo se usan para la importación.

## Formato y pruebas

El contenedor v1 es JSON UTF-8 comprimido con gzip. Incluye versión, mapa, jugadores, terreno y elevación por filas, eventos de combate y una secuencia temporal de cambios. Las filas de la secuencia contienen tiempo absoluto en milisegundos, contadores en el orden de los jugadores, altas o cambios de objetos, identificadores retirados y pares de índice de casilla y máscara de visión. Cada objeto ocupa ocho enteros que representan su identificador, propietario, categoría, tipo de referencia, coordenadas X e Y en unidades de 1/32 de casilla, vida o cantidad, y tipo concreto. La categoría negativa de edificio identifica cimientos. Para retroceder se restaura un punto de control y solo se vuelven a aplicar los cambios necesarios.

El lector limita los estados a 32 MiB comprimidos y 96 MiB descomprimidos. El lector de órdenes admite hasta 64 MiB. El paquete HTML se construye de forma opcional con Python y esbuild en el PATH. Se probó con esbuild 0.28.2, Node 24 y Chromium. Desde el directorio del proyecto se pueden ejecutar las pruebas y generar el HTML sin subir archivos a ningún servidor.

```powershell
node --test src/test/js/*.mjs
.\mvnw.cmd -Pdesktop test
py tools/build_offline.py CaptureAgeV2-Visor.html
```

## Procedencia

Datos numéricos de la [muestra pública SAGE](https://huggingface.co/datasets/Siewart/sage/tree/main/sample-unzipped/export/1000/Kotd4-GF%20S01G1-Vinchester%20vs%20TheViper), publicados bajo [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Se han seleccionado y comprimido datos de las tablas Parquet. El ejemplo excluye las tablas de texto del juego, los gráficos del juego y las grabaciones originales. Age of Empires II pertenece a Microsoft. Este visor es independiente de Microsoft, World’s Edge y CaptureAge.

Siewart van Wingerden, Mariët Theune y Lorenzo Gatti (2026). *From Full Game State to Live Commentary. A Data-to-Text Pipeline and Corpus for Age of Empires II*. INLG 2026. [SAGE Dataset, DOI 10.57967/hf/10202](https://doi.org/10.57967/hf/10202).


### Recursos y referencias de la comunidad

- [Grass 001 de ambientCG](https://ambientcg.com/view?id=Grass001), mapa de color de 1K codificado en WebP, [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Se combina con los datos del terreno en el navegador.
- [Impact Sounds de Kenney](https://kenney.nl/assets/impact-sounds) y [RPG Audio de Kenney](https://kenney.nl/assets/rpg-audio), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Se incluyen cuatro efectos WAV de la [selección de JingleScript](https://github.com/receptron/jinglescript/blob/main/samples/sfx/SOURCES.md). Las muestras de campana, metal, libro y tela corresponden a `impactBell_heavy_003`, `impactMetal_light_003`, `bookPlace1` y `cloth2`.
- [Halfon de SiegeEngineers](https://github.com/SiegeEngineers/halfon) se consultó para identificar los números de referencia de edificios y fauna. Los gráficos de las láminas se diseñaron por separado.
