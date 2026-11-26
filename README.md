# BodyPad

BodyPad: convierte tus poses y movimientos en teclas y toques para controlar cualquier juego o web, con [pose-engine](https://juliangdeveloper.github.io/pose-engine/). App web (HTML, JS) en horizontal: por defecto controles a la izquierda, cámara y visor debajo, y el destino a la derecha en el panel enfocado.

Versión v1.5.2. Se muestra en la app y viaja en el caché del service worker, el manifest y cada `?v=`.

<img src="assets/screenshot.png" alt="pantalla de BodyPad" width="640">

## Ejecutar

Cualquier servidor estático desde la raíz:

```
python3 -m http.server 8000
```

## Hoja de texto

Por defecto el área de destino muestra la hoja de texto. Cada tecla que disparan tus poses y movimientos aparece en la hoja: las letras y caracteres se escriben como texto real, y las teclas especiales, las combinaciones y las teclas mantenidas se ven como marcas con el nombre de la tecla, resaltadas mientras se mantienen. El botón Limpiar vacía la hoja. Para cambiar de destino usa el conmutador de arriba: Hoja de texto o una URL guardada.

## URLs en Ajustes

En la sección Ajustes agrega URLs con nombre opcional y URL, y elimínalas con Eliminar. Cada URL guardada sale en el conmutador superior. En la app iOS se abre con cualquier página; en el navegador solo las del mismo sitio aceptan eventos de teclado, las demás muestran un aviso corto.

## Paneles

El panel grande de la derecha es el panel enfocado; por defecto muestra el destino. Cada panel de la izquierda tiene en su esquina superior izquierda un botón de pantalla completa (Enfocar panel): al tocarlo ese panel pasa al panel enfocado y el que estaba enfocado ocupa su lugar. Así puedes enfocar los controles, la cámara o el destino sin recargar la página ni apagar la cámara. Arrastra los divisores para cambiar el tamaño de los paneles; la distribución y los tamaños se guardan en el dispositivo.

## Perfiles de mapeo

Los mapeos se guardan como perfiles con nombre. Sin perfiles la sección Mapeo está vacía y no se envía nada. En Mapeo puedes crear, renombrar, duplicar y eliminar perfiles. Cada destino usa su propio perfil y recuerda la última elección; el perfil activo se cambia desde la barra superior o desde Mapeo. El mismo perfil sirve para distintos destinos.

## Detección

El panel de cámara es la vista de detección de pose-engine: cámara, sombra sobre el jugador, calibración con la pose T, avisos de distancia, encuadre y luz, y el botón de modo detallado. Cámara la enciende o apaga y Calibrar repite la calibración, que se guarda por cámara.

## Poses y movimientos

En Poses, Capturar guarda tu pose actual tras una cuenta de 3. Poses y Movimientos abren la biblioteca del motor para ver, renombrar, borrar y crear movimientos, y para copiar o pegar los datos. La biblioteca se comparte con pose-engine en el mismo dispositivo.

## Mapeo

Cada pose o movimiento se mapea a cualquier tecla o combinación (Shift+W, Ctrl+Espacio, varias teclas a la vez) o a un toque, que colocas tocando el área de destino: Pulsar (una pulsación) o Mantener (mientras dure la pose). Pulsa Asignar y presiona la combinación en el teclado, o toca las teclas de la lista (pensada para iPhone/iPad sin teclado). Las secciones del panel superior son colapsables y su estado se recuerda en el dispositivo.

## Créditos

1. pose-engine, [MIT](https://github.com/juliangdeveloper/pose-engine) — motor de poses, vendorizado en `vendor/pose-engine` (versión 0.8.1, commit e2460dd), con su configuración, su biblioteca y sus módulos de visor, captura y biblioteca de poses.
