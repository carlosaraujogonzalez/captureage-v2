# Visor de partidas de CaptureAgeV2

## Ver una partida

En la rama `experimento-motor-repeticiones`, ejecuta `.\captureage-desktop.cmd` con JDK 25 y pulsa **Abrir visor**. La [guía de escritorio](desktop-steam.md) explica cómo iniciar el servidor local. También puedes abrir la versión HTML autónoma en Chrome o Edge. El visor dibuja el mapa y mueve el tiempo en el navegador. Para ver el ejemplo no hace falta iniciar Steam, el juego ni CaptureAge.

1. Pulsa **Espacio** para empezar. Las flechas saltan diez segundos y **R** invierte la reproducción. El selector ajusta cuántos segundos de partida pasan por segundo real.
2. Pulsa un jugador para centrar su base. Arrastra, usa **WASD** o pulsa el minimapa para cambiar de zona. La rueda acerca el punto bajo el cursor. **M** encuadra el mapa completo.
3. En **Momentos**, pulsa **Ver resumen de combates** para recorrer ocho enfrentamientos de la final. Cada tramo empieza hasta diez segundos antes de la primera eliminación y termina cinco segundos después de la última. Pulsa **Esc** o la etiqueta del resumen para salir. Si eliges un instante manualmente, recuperas el control del tiempo.
4. Prueba **28:42** y pulsa **Espacio**. Con doble clic puedes seguir una unidad mientras siga visible. Un clic muestra su tipo y sus puntos de vida cuando están disponibles. Arrastra para soltar la cámara.
5. En **Estadísticas**, elige una métrica y pulsa en el gráfico para revisar ese momento. Las curvas muestran toda la partida, incluido el desenlace. La perspectiva de un jugador filtra las entidades en el mapa y minimapa. El terreno base, el marcador y el resumen siguen siendo de espectador.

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
