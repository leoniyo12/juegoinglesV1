# INFORME — Paquetes de vocabulario, Haz la maleta y ampliación A/B/C

Rama: `feature/maleta` (commits locales, sin push ni merge).
Estado: fases 1–5 y ampliación A/B/C implementadas y commiteadas.

## Qué se hizo

### Paquetes de vocabulario
- `src/data/vocabulary/` con un JSON por tema: `food`, `animals`, `home`, `clothing`,
  `colors`, `nature`, `body`, `actions` y `legacy`.
- Inglés + español latinoamericano (papa, jugo, celular, café, tenis, jalar…).
- Se conservaron los `id` antiguos para no perder `juegoingles:progress`.
- `legacy.json` mantiene `car` y `heart` (no los usa ningún juego).
- Colores con hex; ropa con `pair` para “a pair of”.
- Comida incontable (bread, milk, cheese, rice, chicken) sin cantidad en los pedidos.

### Minijuegos (menú “Mini juegos”)
1. **Cocina exprés**: arrastrar o apretar ingredientes (botón para alternar); pedidos con
   voz/texto; paquete `food`.
2. **Shooter de palabras**: solo palabras de cocina vistas; requiere 4 para desbloquear;
   fallar quita vida y termina la ronda; racha y velocidad creciente.
3. **¿Dónde va?**: arrastra el emoji a animals/home/nature; paquetes `animals`, `home`,
   `nature`; modo individual + Rush.
4. **Haz la maleta**: individual (3 vidas, 14 s → mínimo 8 s, −0,6 s por pedido servido) y
   Rush. Prendas dibujadas con Phaser Graphics (16 tipos) en su color real; colores como
   manchas; voz/texto; plurales (`dresses`, `scarves`), “a pair of”; 3 vidas; resultados.
   Todos los pedidos llevan color (no se hizo variante sin color).
5. **Ordena el cuarto**: “Put the {objeto} {in|on|under|next to} the bed.”; cama dibujada
   con cuatro zonas; leyenda de preposiciones en la intro individual; 3 vidas; Rush.
6. **Doctor exprés**: paquete `body`; paciente dibujado con zonas táctiles sin solaparse
   (head, eye, ear, mouth, arm, hand, stomach, leg, knee, foot); “My {part} hurts.”;
   3 vidas; Rush.
7. **¡Haz esto!**: paquete `actions`; verbos tap, push, pull, swipe, hold, shake, spin;
   gestos detectados con el puntero (sin sensores): pulsación corta, arrastre vertical,
   arrastre horizontal, mantener 850 ms, cambios de dirección (shake) y suma de ángulo
   (spin). Pista visual en español la primera vez por acción (en la sesión). 3 vidas;
   individual + Rush.

### Modo Rush
- Botón grande en el menú; 3 vidas, puntaje, velocidad máxima 2, duración 8 s → 4 s.
- Bolsa de rotación con los 7 microjuegos: todos una vez antes de repetir y sin repetir
  seguido (el primero de una nueva tanda se cambia si coincide con el último).
- Máximo 2 palabras nuevas por ronda; presentación previa sin temporizador; se marca como
  vista solo lo que aparece en la ronda.
- Selectores por microjuego: cocina/shooter (comida), ¿Dónde va? (1 palabra animals/home/
  nature), maleta (ropa+colores con presupuesto compartido de 2 nuevas), cuarto (objeto +
  cama), doctor (1 parte del cuerpo), ¡Haz esto! (1 verbo).
- Récord de Rush en `localStorage` (`juegoingles:rush-record`), visible en menú y resultados.

### Progreso y móvil
- `juegoingles:progress` guarda vistas, aciertos y errores por palabra; las falladas
  aparecen más. Se conservó el progreso anterior.
- Scroll de página bloqueado; scroll interno en menú y resultados; corrección de la tarjeta
  Rush que se encogía y cortaba en 360 px.

## Decisiones
- Sexto paquete `nature` para “¿Dónde va?”; `legacy` para no perder ids antiguos.
- Temporizador de maleta: 14 s al inicio, −0,6 s por pedido servido, mínimo 8 s.
- Maleta: pedidos siempre con color; “a pair of / N pairs of” para pants/sock/shoe/glove.
- En Rush no se repite la leyenda de preposiciones de “Ordena el cuarto” (solo individual).
- La pista de gestos de “¡Haz esto!” se recuerda por sesión (no persiste al recargar).
- Los botones “Repetir” dentro del canvas son secundarios y pequeños en 360 px.

## Pruebas realizadas y cómo
- `npm run build` y `npm run lint` (oxlint 1.94.0) tras cada fase/ampliación: OK.
- Compatibilidad de progreso: ids antiguos sembrados en localStorage; menú mostró 10
  palabras descubiertas; cocina, shooter, “¿Dónde va?” y Rush abrieron sin excepciones.
- Maleta individual (headless/CDP): “One black tie and two gold ties” ganado (+155); timer
  siguiente 13,4 s; fallo y timeout restaron vidas; resultados 1/4, 25 %. Captura revisada.
- Rush con 4 juegos: primera tanda distinta; máximo 2 nuevas; maleta “Three black scarves”
  ganada; sin excepciones.
- Ordena el cuarto: “Put the fork under the bed.” ganado y 3 fallos → resultados; en Rush
  “Put the camera in the bed.” ganado; tanda con Room incluida (5 juegos distintos).
- Doctor exprés: “My head hurts.” ganado y 3 fallos → resultados; en Rush “My hand hurts.”
  ganado; captura revisada.
- ¡Haz esto!: los 7 gestos (tap, push, pull, swipe, hold, shake, spin) ganaron con ratón
  emulado; 3 gestos incorrectos → resultados 7/10 (70 %); en Rush “shake” ganado; en
  360×640 un tap táctil emulado ganó; canvas dentro del viewport y scroll 0. Captura
  revisada.
- Móvil: 360×640 y 390×844 para menú/maleta; canvas dentro del viewport, sin scroll de
  página al arrastrar; menú con scroll interno. Capturas revisadas.

## Qué falló o no se pudo verificar
- **Voz real y tacto real en celular: pendiente de que los pruebes tú.** Aquí no hay voces
  TTS y el tacto es emulado.
- No se hizo una prueba automatizada exhaustiva de ganar/perder en cocina, shooter y
  “¿Dónde va?” tras el cambio de paquetes; sí se abrieron y se usaron en Rush. Su lógica
  no se reescribió salvo filtros por paquete.
- No se observó una tanda completa de 7 juegos distintos en una sola corrida de Rush; sí
  tandas parciales sin repeticiones (4, 5 juegos) y la bolsa contiene los 7.
- La ronda de Rush de “¡Haz esto!” a velocidad máxima (4 s) no se cronometró; los gestos
  individuales se completaron con holgura (hold 0,85 s, shake/spin ~1 s).
- La pista de gestos es por sesión; al recargar puede volver a mostrarse.
- “Haz la maleta” no implementa la variante sin color del ejemplo.
- Botones “Repetir” pequeños en móvil; el temporizador de maleta es pequeño en 360 px.

## Cómo probarlo paso a paso
1. `export LD_LIBRARY_PATH=/tmp/nodelibs` (solo esta máquina).
2. `npm run dev`; abrir `http://localhost:5173` o la IP de red en el celular.
3. Menú: Modo Rush grande; “Mini juegos” con los 7 juegos.
4. Prueba cada minijuego; en “¡Haz esto!”: tap = tocar; push = arrastrar hacia arriba;
   pull = hacia abajo; swipe = horizontal; hold = mantener ~1 s; shake = mover izquierda-
   derecha varias veces; spin = girar el dedo en círculo.
5. Modo Rush: 7 juegos en rotación, 3 vidas, velocidad creciente; récord en el menú.
6. Revisar en 360×640 y 390×844 (modo dispositivo).

## 3 ideas para lo siguiente
1. Añadir modo “sin color” y prendas de dos colores en “Haz la maleta”.
2. Selector de paquete temático (comida/ropa/casa/cuerpo/acciones) para practicar solo.
3. Pantalla de progreso por paquete (vistas, aciertos, errores) y repaso espaciado.

## Commits locales (rama `feature/maleta`)
- `686b171` Baseline
- `7013f76` Fase 1: paquetes de vocabulario
- `195e605` Fase 2: Haz la maleta individual
- `9c0b794` Fase 3: Haz la maleta en Rush
- `c343979` Fase 4: revisión móvil
- `149baf0` Fase 5: pruebas/documentación
- `e819c76` Ampliación A: Ordena el cuarto
- `bd910ff` Ampliación B: Doctor exprés
- (este commit) Ampliación C: ¡Haz esto! + informe final
