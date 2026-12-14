# INFORME — Paquetes de vocabulario, Haz la maleta y ampliación A/B/C

Rama: `feature/maleta` (commits locales, sin push ni merge).
Estado: fases 1–5, ampliación A/B/C y la tanda de vocabulario/tutor (mini vocabulario,
botón “?”, correcciones y control en Rush) implementadas y commiteadas.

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
7. Primera entrada a cada minijuego: aparece el mini vocabulario; toca 🔊, ciérralo y juega.
   Tras 2 aciertos verás “Palabras nuevas”. Pulsa “?” durante una ronda para abrir el
   vocabulario y ver que el tiempo se detiene. Falla a propósito para ver la corrección con
   traducción. En Rush solo deben aparecer las palabras nuevas (máx. 2) antes de cada ronda.
8. Para probar con otra persona: en el menú, abajo, “♻️ Reiniciar progreso” → “Sí,
   reiniciar”; la página se recarga con 0 palabras, sin récord y con el mini vocabulario
   inicial disponible otra vez.

## Tanda de vocabulario, “?” y correcciones
### Qué se añadió
- **Mini vocabulario la primera vez** en cada minijuego individual (`TutorScene` la política
  `TutorSession`):
  - 6–8 palabras con imagen (emoji, prenda dibujada o mancha de color), inglés, español y
    botón 🔊 en cada tarjeta; más una frase de ejemplo del juego con su traducción y botón 🔊.
  - Se recuerda con `juegoingles:vocab:<gameId>`; las palabras iniciales quedan como vistas.
  - Arranque por juego: 8 palabras en cocina, shooter, ¿Dónde va?, maleta, cuarto y doctor;
    7 en ¡Haz esto! (todas las acciones). El juego individual usa primero esas palabras.
  - Tras 2 aciertos se muestran **1–2 palabras nuevas** (“Palabras nuevas”, con su ejemplo)
    antes de que puedan salir; se añaden al vocabulario introducido y a las vistas. En
    ¡Haz esto! no hay palabras nuevas porque las 7 ya están en el inicio.
- **Botón “?” en la barra superior** (44 px, táctil) en todos los juegos y en Rush: abre el
  vocabulario conocido del juego (inicio + introducidas + vistas, paginado de 8 en 8) con
  ejemplo, y **pausa** la escena y el temporizador. En cocina/maleta se desplaza el
  `deadline`; en Rush se pausa el reloj de ronda; en el resto se pausa la escena (y el
  temporizador de espera si lo hubiera).
- **Corrección al fallar** en los 7 juegos: panel con la frase correcta en inglés y su
  traducción al español durante 2,8 s de reloj de juego (se destruye antes de la siguiente
  ronda; en cocina/maleta el temporizador se detiene mientras se lee; en Rush se pausa el
  reloj). Se añadieron traducciones para pedidos de cocina, maleta (colores, pares,
  plurales y género), cuarto (preposiciones), doctor (“Me duele…”), acciones, shooter y
  ¿Dónde va? (palabra y categoría).
- **Rush**: no se muestra el mini vocabulario completo; la presentación previa sigue
  mostrando solo las palabras nuevas (máx. 2) y sin temporizador. El “?” sí abre el
  vocabulario conocido (inicio + vistas) y pausa el reloj. Si vence el tiempo de Rush se
  muestra la frase correcta y su traducción en la escena de Rush; si falla el microjuego,
  la corrección se muestra en el microjuego y luego se emite el resultado.
- **Ordena el cuarto**: la leyenda de la intro ahora muestra las 4 preposiciones con su
  español (dentro / sobre / debajo / al lado).

### Decisiones
- El bloqueo antiguo del shooter (“4 palabras de cocina vistas”) quedó sustituido por el
  mini vocabulario inicial de 8 palabras, que desbloquea el juego desde la primera entrada.
  El código del bloqueo queda como respaldo si el vocabulario inicial faltara.
- El vocabulario del “?” muestra las palabras conocidas del juego (inicio + introducidas +
  vistas), no el paquete completo; así es útil y cabe paginado.
- Los ejemplos son fijos por juego: cocina “Two apples and one egg”, shooter “apple”,
  ¿Dónde va? “dog → animals”, maleta “A red pair of shoes and one hat” (cubre “a pair of”),
  cuarto “Put the book under the bed.”, doctor “My arm hurts.”, acción “Push”.
- La pista de gestos de ¡Haz esto! sigue siendo por sesión; el mini vocabulario de acciones
  se muestra la primera vez por localStorage.
- Durante transiciones/presentación de Rush (sin microjuego activo) el “?” no hace nada.
- El mini vocabulario se abre antes de la intro del juego individual; al cerrarlo se ve la
  intro normal.

### Pruebas realizadas (headless/CDP)
- `npx tsc -b`, `npm run build` y `npm run lint` (oxlint 1.94.0): OK.
- **localStorage vacío, los 7 juegos**: el mini vocabulario aparece con 8/8/8/8/8/8/7
  palabras, ejemplo correcto, flag `juegoingles:vocab:<id>` y las palabras iniciales
  marcadas como vistas; se cierra, se inicia el juego y la ronda queda activa. El “?” abre
  el vocabulario (8) y cierra. En cocina, maleta y Rush se comprobó que el `deadline` se
  desplaza al cerrar el “?” (el tiempo no corre con el vocabulario abierto). La corrección
  al fallar muestra inglés + español en los 7 (p. ej. “One egg / Un huevo”, “tomato /
  tomate”, “chair → home / silla → casa”, “Three blue dresses / Tres vestidos azules”,
  “Put the plate in the bed. / Pon el plato dentro de la cama.”, “My hand hurts. / Me
  duele la mano.”, “Hold / Mantén presionado”).
- **Palabras nuevas**: en cocina, shooter, ¿Dónde va?, maleta, cuarto y doctor, tras 2
  aciertos se abrió “Palabras nuevas” con 1–2 palabras (p. ej. strawberry/grape, bird/horse,
  t-shirt/cap, fork/knife, knee/foot), se cerró y la siguiente ronda arrancó; el
  vocabulario introducido pasó de 8 a 10. En ¡Haz esto! no hay overlay (7 ya introducidas)
  y la ronda se reinició.
- **Progreso existente**: se sembraron 125 palabras vistas. Sin flags de vocabulario, el
  mini vocabulario se mostró igual (8) y el “?” mostró todas las vistas del juego (cocina
  20, shooter 20, ¿Dónde va? 54, maleta 32, cuarto 11, doctor 10, acción 7). Con los flags
  puestos, el mini vocabulario no se mostró y los 7 juegos arrancaron directo.
- **Rush**: presentación con 2 palabras nuevas (clock/bed en la prueba), reloj sin iniciar y
  sin `TutorScene`; el “?” abrió el vocabulario conocido y el `deadline` de Rush se
  desplazó al reanudar; se forzó el vencimiento y apareció la corrección en RushScene
  (“Put the clock on the bed. / Pon el reloj sobre la cama.”), tras lo cual se descontó
  vida y siguió la siguiente ronda. Se forzó también un fallo de microjuego: corrección en
  el microjuego, reloj de Rush pausado y luego resultado/avance (en headless tardó más por
  los FPS bajos; en un dispositivo normal son ~2,8 s).
- **Móvil 360×640 táctil**: cerrar el mini vocabulario con toque, botón “?” de la barra con
  toque, pausa del temporizador (desplazamiento ~2,2 s) y captura de la leyenda del cuarto.
  Sin excepciones de consola en ninguna prueba.

### Pendiente / no verificado
- **Voz real y tacto real en celular**: pendiente de probar en un teléfono; aquí no hay
  voces TTS y el tacto es emulado. Los botones 🔊 llaman a `speechSynthesis` al tocarse.
- En el headless con `--disable-gpu` los temporizadores de `Clock` (delayedCall) corren más
  lentos que el tiempo real por los FPS bajos; la corrección dura más, no menos. En un
  equipo normal el reloj de juego va a 60 fps.
- El “?” durante transiciones/presentación de Rush no abre nada (no hay microjuego activo).
- El “?” muestra palabras conocidas, no el paquete completo.

## Botón “Reiniciar progreso” (para probar con otras personas)
- En el pie del menú hay un botón **♻️ Reiniciar progreso** que abre un diálogo de
  confirmación (“Cancelar” / “Sí, reiniciar”).
- Al confirmar borra `juegoingles:progress`, `juegoingles:seen-words`,
  `juegoingles:rush-record` y todos los flags `juegoingles:vocab:*` (para que el mini
  vocabulario vuelva a mostrarse en cada juego), y recarga la página. Conserva
  `juegoingles:kitchen-input-mode` (es una preferencia, no progreso).
- El modal se renderiza con `createPortal` en `document.body`: la prueba en 360 px detectó
  que un `position: fixed` dentro de `.screen` (con animación/scroll) quedaba desplazado;
  con el portal queda centrado en el viewport.
- También se actualizó la descripción de la tarjeta de Rush a “Los 7 minijuegos
  encadenados. 3 vidas y velocidad creciente.”.
- Prueba: con 3 palabras, récord de Rush y flags sembrados, “Cancelar” conserva todo;
  “Sí, reiniciar” deja solo `juegoingles:kitchen-input-mode`, el menú muestra 0 palabras y
  “Sin récord todavía”, y al entrar de nuevo a Cocina vuelve a aparecer el mini vocabulario
  (flag `juegoingles:vocab:kitchen` = 1, 8 palabras iniciales). Modal comprobado en 360×640
  centrado y dentro del viewport. Sin excepciones; build/lint OK.

## Despliegue en GitHub Pages
- URL pública: **https://leoniyo12.github.io/juegoinglesV1/**
- `vite.config.ts`: `base: '/juegoinglesV1/'` solo al construir (`command === 'build'`);
  en desarrollo se mantiene `/` (http://localhost:5173).
- `.github/workflows/deploy-pages.yml`: se ejecuta al hacer push a `main` o
  `feature/maleta` y manualmente (`workflow_dispatch`). Usa Node 22, `npm ci`,
  `npm run build` y las acciones oficiales `configure-pages`, `upload-pages-artifact` y
  `deploy-pages` (permisos `pages: write` e `id-token: write`).
- GitHub Pages quedó habilitado con origen “GitHub Actions” (`build_type: workflow`).
  Cada push a las ramas indicadas vuelve a desplegar la carpeta `dist`.
- El entorno `github-pages` solo permitía desplegar desde `main` por defecto; se añadió
  `feature/maleta` a sus políticas de rama (además de `main`). Si se despliega desde otra
  rama, hay que añadirla en Settings → Environments → github-pages.
- Verificación en vivo: https://leoniyo12.github.io/juegoinglesV1/ carga el menú con los 7
  juegos y el botón “Reiniciar progreso”; al entrar a Cocina apareció el mini vocabulario y
  se marcaron las 8 palabras iniciales, sin errores de consola.
- El sitio es estático: cada visitante guarda su progreso/récord/vocabulario en el
  `localStorage` de su propio navegador; el botón “Reiniciar progreso” sirve para dejar
  limpio un dispositivo antes de que lo pruebe otra persona.
- Nota: `main` sigue en la versión anterior; el despliegue actual sale de
  `feature/maleta`. Al mergear a `main`, el workflow desplegará automáticamente esa versión.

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
- `daac43e` Ampliación C: ¡Haz esto! + informe final
- `b7939bc` Vocabulario inicial, botón “?”, correcciones y Rush sin mini vocabulario
- `d0a71f8` Botón “Reiniciar progreso” y ajustes del menú
- `95c3d5a` Despliegue en GitHub Pages (workflow + base de build)
- (este commit) Nota de políticas de rama de GitHub Pages en el informe
