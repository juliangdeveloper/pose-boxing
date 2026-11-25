# BodyPad

BodyPad: convierte tus poses y movimientos en teclas y toques para controlar cualquier juego o web, con [pose-engine](https://juliangdeveloper.github.io/pose-engine/). App web (HTML, JS) en horizontal: por defecto controles a la izquierda, cámara y visor debajo, y el destino a la derecha en el panel enfocado.

Versión v1.5.1. Se muestra en la app y viaja en el caché del service worker, el manifest y cada `?v=`.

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

El panel grande de la derecha es el panel enfocado; por defecto muestra el destino. Cada panel de la izquierda tiene en su esquina superior izquierda un botón de pantalla completa (Enfocar panel): al tocarlo ese panel pasa al panel enfocado y el que estaba enfocado ocupa su lugar. Así puedes enfocar los controles, la cámara o el destino sin recargar la página ni apagar la cámara. Los divisores entre paneles siguen al puntero o al dedo, y la distribución y los tamaños se guardan en el dispositivo.

## Perfiles de mapeo

Los mapeos se guardan como perfiles con nombre. Sin perfiles la sección Mapeo está vacía y no se envía nada. En Mapeo puedes crear, renombrar, duplicar y eliminar perfiles. Cada destino usa su propio perfil y recuerda la última elección; el perfil activo se cambia desde la barra superior o desde Mapeo. El mismo perfil sirve para distintos destinos.

## Poses propias

La sección Poses captura tu pose con la cámara: enciende la cámara, pulsa Capturar pose, haz la pose T y mantén, luego ponte en la pose que quieres guardar y espera la cuenta de 3. Puedes editar el nombre, tocar Ver para ver el fantasma, regrabar la misma pose (la reemplaza) o borrarla. Las poses quedan guardadas en `localStorage` (clave compartida `pose-engine.library`) y están disponibles para cualquier destino: hoja de texto o una página web.

## Mapeo

Cada pose o movimiento se mapea a cualquier tecla o combinación (Shift+W, Ctrl+Espacio, varias teclas a la vez) o a un toque, que colocas tocando el área de destino: Pulsar (una pulsación) o Mantener (mientras dure la pose). Pulsa Asignar y presiona la combinación en el teclado, o toca las teclas de la lista (pensada para iPhone/iPad sin teclado). Cada tecla tiene modo Pulsar o Mantener. La calibración usa la pose T del motor. El panel de cámara muestra el esqueleto en vivo, la silueta guía al calibrar, el fantasma de la pose capturada y los avisos de distancia, encuadre y luz del motor; el botón Detalle enciende el modo detallado del visor. Las secciones del panel superior son colapsables y su estado se recuerda en el dispositivo.

## Créditos

1. pose-engine © Julián Pineda, [MIT](https://github.com/juliangdeveloper/pose-engine) — motor de poses, vendorizado en `vendor/pose-engine` (versión 0.8.1, commit e2460dd), con sus módulos de interfaz reutilizables para la biblioteca, la captura, el registro, el restablecer y el visor con modo detallado.
