# Pose Boxing

Boxing Fury controlado con poses del cuerpo mediante [pose-engine](https://juliangdeveloper.github.io/pose-engine/). App web (HTML, JS, Three.js) en horizontal: controles a la izquierda, captura en vivo del esqueleto debajo, juego a la derecha.

Versión v1.4.0. Se muestra en la app y viaja en el caché del service worker, el manifest y cada `?v=`.

## Ejecutar

Cualquier servidor estático desde la raíz:

```
python3 -m http.server 8000
```

## Hoja de texto

Por defecto el área de juego muestra la hoja de texto. Cada tecla que disparan tus poses y movimientos aparece en la hoja: las letras y caracteres se escriben como texto real, y las teclas especiales, las combinaciones y las teclas mantenidas se ven como marcas con el nombre de la tecla, resaltadas mientras se mantienen. El botón Limpiar vacía la hoja. Para cambiar de destino usa el conmutador de arriba del área de juego: Hoja de texto, cada URL guardada y Boxing Fury.

## URLs en Ajustes

En la sección Ajustes agrega URLs con nombre opcional y URL, y elimínalas con Eliminar. Cada URL guardada sale en el conmutador superior. En la app iOS se abre con cualquier página; en el navegador solo las del mismo sitio aceptan eventos de teclado, las demás muestran un aviso corto.

## Perfiles de mapeo

Los mapeos se guardan como perfiles con nombre. En la sección Mapeo puedes crear, renombrar, duplicar y eliminar perfiles (no se puede eliminar el último). Cada destino usa su propio perfil y recuerda la última elección; el perfil activo se cambia desde el conmutador superior o desde la sección Mapeo. El mismo perfil sirve para distintos destinos.

## Poses propias

La sección Poses captura tu pose con la cámara: enciende la cámara, pulsa Capturar pose, haz la pose T y mantén, luego ponte en la pose que quieres guardar y espera la cuenta de 3. El motor promedia varias muestras y queda vista previa con el fantasma sobre tu esqueleto en vivo. Puedes editar el nombre, tocar Ver para ver el fantasma, regrabar la misma pose (la reemplaza) o borrarla. Las poses quedan guardadas en `localStorage` (clave compartida `pose-engine.library`) y están disponibles para cualquier destino: hoja de texto, Boxing Fury o una página web.

## Mapeo

Cada pose o movimiento se mapea a cualquier tecla o combinación (Shift+W, Ctrl+Espacio, varias teclas a la vez) o a un toque, que colocas tocando el área de juego: Pulsar (una pulsación) o Mantener (mientras dure la pose). Pulsa Asignar y presiona la combinación en el teclado, o toca las teclas de la lista (pensada para iPhone/iPad sin teclado). Cada tecla tiene modo Pulsar (un pulso al hacer la pose) o Mantener (mientras dure la pose). Por defecto: Flexión arriba con W (Pulsar), Flexión abajo con Espacio (Mantener), Dominada abajo con A (Mantener), Dominada arriba con D (Mantener); los movimientos Flexión completa y Dominada también tienen teclas por defecto. La calibración usa la pose T del motor. El panel inferior muestra el esqueleto en vivo, la silueta guía al calibrar, el fantasma de la pose capturada y los avisos de distancia, encuadre y luz del motor; el botón Detalle enciende el modo detallado del visor. Las secciones del panel superior son colapsables y su estado se recuerda en el dispositivo.

## Créditos

1. Boxing Fury © RhysBox Game Studios, [MIT](https://github.com/RhysBoxGameStudios/boxing-fury) — juego base.
2. pose-engine © Julián Pineda, [MIT](https://github.com/juliangdeveloper/pose-engine) — motor de poses, vendorizado en `vendor/pose-engine` (versión 0.7.2, commit 577cb59).
3. three.js r128, [MIT](https://threejs.org) — vendorizado en `vendor/three.min.js`.
