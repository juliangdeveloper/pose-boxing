# Pose Boxing

Boxing Fury controlado con poses del cuerpo mediante [pose-engine](https://juliangdeveloper.github.io/pose-engine/). App web (HTML, JS, Three.js) en horizontal: controles a la izquierda, captura en vivo del esqueleto debajo, juego a la derecha.

Versión v1.3.0. Se muestra en la app y viaja en el caché del service worker, el manifest y cada `?v=`.

## Ejecutar

Cualquier servidor estático desde la raíz:

```
python3 -m http.server 8000
```

## Poses propias

La sección Poses captura tu pose con la cámara: enciende la cámara, pulsa Capturar pose, haz la pose T y mantén, luego ponte en la pose que quieres guardar y espera la cuenta de 3. El motor promedia varias muestras y queda vista previa con el fantasma sobre tu esqueleto en vivo. Puedes editar el nombre, tocar Ver para ver el fantasma, regrabar la misma pose (la reemplaza) o borrarla. Las poses quedan guardadas en `localStorage` (clave compartida `pose-engine.library`) y están disponibles para cualquier juego: Boxing Fury o una página web.

## Mapeo por juego

Cada pose o movimiento se mapea a cualquier tecla o combinación (Shift+W, Ctrl+Espacio, varias teclas a la vez). Pulsa Asignar y presiona la combinación en el teclado, o toca las teclas de la lista (pensada para iPhone/iPad sin teclado). Cada tecla tiene modo Pulsar (un pulso al hacer la pose) o Mantener (mientras dure la pose). El mapeo se guarda por juego en `localStorage` (`pose-boxing.mapping.<juego>`).

Por defecto en Boxing Fury: Golpe con W (Pulsar), Bloqueo con Espacio (Mantener), Mover a la izquierda con A (Mantener), Mover a la derecha con D (Mantener); Patada queda sin asignar. La calibración usa la pose T del motor. El panel inferior muestra el esqueleto en vivo, la silueta guía al calibrar, el fantasma de la pose capturada y los avisos de distancia, encuadre y luz del motor. Las secciones del panel superior son colapsables y su estado se recuerda en el dispositivo.

## Página web

En la sección Juego elige Página web, pega la URL que quieras y pulsa Abrir. La página se abre en un iframe a pantalla completa junto a la cámara y las poses inyectan eventos `keydown`/`keyup` en el iframe. El mapeo se guarda por URL/origen. Si la página pertenece a otro sitio y no acepta eventos, la app muestra un aviso corto. En la app iOS el modo URL funciona con cualquier página; en el navegador solo con páginas del mismo sitio. No existe lista de juegos: solo la URL que pegues tú.

## Créditos

1. Boxing Fury © RhysBox Game Studios, [MIT](https://github.com/RhysBoxGameStudios/boxing-fury) — juego base.
2. pose-engine © Julián Pineda, [MIT](https://github.com/juliangdeveloper/pose-engine) — motor de poses, vendorizado en `vendor/pose-engine` (versión 0.6.1, commit 888d721).
3. three.js r128, [MIT](https://threejs.org) — vendorizado en `vendor/three.min.js`.
