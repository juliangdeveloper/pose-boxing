# 🎮 BodyPad

> Controla cualquier juego o web con tu cuerpo: tus poses, gestos de la mano y movimientos se convierten en teclas y toques, con [pose-engine](https://juliangdeveloper.github.io/pose-engine/).

**[▶ Probar la demo](https://juliangdeveloper.github.io/pose-boxing/)**

App web con tres ventanas: controles, cámara y destino. En horizontal los controles van a la izquierda y el destino a la derecha; en el iPad en vertical la ventana principal queda arriba y los dos paneles abajo.

Versión v1.8.0. Se muestra en la app y viaja en el caché del service worker, el manifest y cada `?v=`.

<img src="assets/screenshot.png" alt="pantalla de BodyPad" width="640">

## Ejecutar

Cualquier servidor estático desde la raíz:

```
python3 -m http.server 8000
```

## Ventanas

Cada ventana tiene un botón de agrandar en su esquina superior izquierda: en la ventana principal oculta los paneles y la deja en pantalla completa, y el mismo botón restaura las tres ventanas. Los paneles laterales también se pueden enfocar con su botón. Arrastra los divisores para cambiar el tamaño; en el iPad en vertical los divisores cambian de eje. La distribución y los tamaños se guardan en el dispositivo.

## Poses, gestos y movimientos

En Poses, Capturar guarda tu pose actual tras la pose T y una cuenta de 3. Gesto guarda un gesto de la mano: toca la pantalla con la mano a la vista y, tras la cuenta de 3, haces el gesto que quieras guardar; no requiere la pose T ni la calibración del cuerpo. Poses, Gestos y Movimientos abren la biblioteca del motor, separada por tipos: un movimiento es una secuencia de poses y gestos, por ejemplo arriba y luego abajo. En la biblioteca ves, renombras, borras y creas elementos, y copias o pegas los datos. La biblioteca se comparte con pose-engine en el mismo dispositivo.

## Mapeo

El mapeo empieza vacío: cada pose, gesto o movimiento se asigna a cualquier tecla o combinación (Shift+W, Ctrl+Espacio, varias teclas a la vez) o a un toque que colocas tocando el área de destino, con modo Pulsar (una pulsación) o Mantener (mientras dure la pose o el gesto). Desde una pose también puedes crear un Toque analógico: eliges qué ángulo de articulación mueve el eje X y cuál el eje Y de tu joystick táctil, colocas su centro sobre el joystick, y BodyPad desplaza el toque en proporción a cuánto se mueve ese ángulo desde la pose guardada, con zona muerta, rango, inversión y radio ajustables. Pulsa Asignar y presiona la combinación en el teclado, o toca las teclas de la lista (pensada para iPhone/iPad sin teclado). Los mapeos se guardan como perfiles con nombre: crear, renombrar, duplicar y eliminar. Cada destino usa su propio perfil y recuerda la última elección.

## Destino

Por defecto el área de destino muestra la hoja de texto: cada tecla que disparan tus poses, gestos y movimientos aparece como texto real, y las teclas especiales, las combinaciones y las mantenidas se ven como marcas con el nombre de la tecla, resaltadas mientras se mantienen. El botón Limpiar vacía la hoja. En Ajustes agregas URLs con nombre opcional para usarlas como destino; en el navegador solo las del mismo sitio aceptan eventos de teclado, las demás muestran un aviso corto.

## Detección

El panel de cámara es la vista de detección de pose-engine: cámara, sombra sobre el jugador, calibración con la pose T, avisos de distancia, encuadre y luz, y el botón de modo detallado. Cámara la enciende o apaga y Calibrar repite la calibración, que se guarda por cámara. Cuando detecta un movimiento muestra su nombre sobre el jugador y cuenta las repeticiones.

## Stack

JavaScript vanilla y PWA, con MediaPipe a través de pose-engine vendorizado. Sin dependencias de npm.

## Créditos

1. pose-engine, [MIT](https://github.com/juliangdeveloper/pose-engine) — motor de poses, gestos y movimientos, vendorizado en `vendor/pose-engine` (versión 0.16.0, commit d490146), con su configuración, su biblioteca y sus módulos de visor, captura, gestos y biblioteca.

---

Más proyectos: https://juliangdeveloper.github.io/

Hecho con ❤️ y 🎮
