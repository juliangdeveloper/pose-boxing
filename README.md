# Pose Boxing

Boxing Fury controlado con poses del cuerpo mediante [pose-engine](https://juliangdeveloper.github.io/pose-engine/). App web (HTML, JS, Three.js) en horizontal: controles a la izquierda, captura en vivo del esqueleto debajo, juego a la derecha.

Versión v1.0.0. Se muestra en la app y viaja en el caché del service worker, el manifest y cada `?v=`.

## Ejecutar

Cualquier servidor estático desde la raíz:

```
python3 -m http.server 8000
```

## Acciones del juego y mapeo por defecto

Las poses y movimientos se inyectan como las teclas que el juego ya acepta. Cada acción admite cualquier pose o movimiento grabado en el motor; el mapeo se guarda en el dispositivo y se restaura con el botón correspondiente. Todos los movimientos por defecto leen ambos brazos: un puño solo cuenta si el otro brazo permanece en guardia.

1. Golpe: Puño izquierdo, Puño derecho
2. Patada: sin asignar
3. Bloqueo: Guardia izquierda, Guardia derecha, Defensa
4. Mover a la izquierda: Mano derecha en T, Esquiva izquierda
5. Mover a la derecha: Mano izquierda en T, Esquiva derecha

Brazos arriba queda como pose libre, sin asignar. La calibración usa la pose T del motor.

## Créditos

1. Boxing Fury © RhysBox Game Studios, [MIT](https://github.com/RhysBoxGameStudios/boxing-fury) — juego base.
2. pose-engine © Julián Pineda, [MIT](https://github.com/juliangdeveloper/pose-engine) — motor de poses, vendorizado en `vendor/pose-engine` (versión 0.4.0, commit 15c3484).
3. three.js r128, [MIT](https://threejs.org) — vendorizado en `vendor/three.min.js`.
