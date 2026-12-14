# INFORME — Paquetes de vocabulario + Haz la maleta

Rama: `feature/maleta` (sin push ni merge). Commits locales por fase.

## Estado
- Fases 1–5 del plan principal completadas y commiteadas.
- Ampliación (A/B/C) pendiente en este documento; se irá actualizando al terminar cada juego.

## Qué se hizo (fases 1–5)
1. **Paquetes de vocabulario**: `src/data/vocabulary/` con `food`, `animals`, `home`,
   `clothing`, `colors`, `nature` y `legacy`. Cada JSON mantiene `id` para conservar el
   progreso. Español latinoamericano (papa, jugo, celular, café, tenis…).
   - Colores con `color` hex; ropa con `pair` para “a pair of”.
   - `legacy.json` conserva `car` y `heart` (no usados por juegos).
   - `nature.json` mantiene la categoría “nature” de “¿Dónde va?”.
   - El vocabulario combinado asigna `pack`; los juegos filtran por paquete.
2. **Haz la maleta individual**: intro, 3 vidas, temporizador por pedido 14 s → mínimo 8 s
   (baja 0,6 s por pedido servido), puntaje, resultados y repaso. Pedidos en inglés con
   voz/texto, plurales (`dresses`, `scarves`), “a pair of” y colores. Prendas dibujadas con
   Phaser Graphics (16 tipos) y colores como manchas/parches, sin teñir emojis.
3. **Rush**: “Haz la maleta” integrada con selector propio de ropa+colores, máximo 2
   palabras nuevas por ronda, presentación previa sin temporizador y rotación en bolsa
   con los 4 juegos sin repetir seguido.
4. **Móvil**: revisión en 360×640 y 390×844; se corrigió la tarjeta grande de Rush (se
   encogía y cortaba) y se impidió el scroll de página al arrastrar. Capturas revisadas.
5. **Pruebas**: build/lint y pruebas headless con CDP (ver abajo).

## Decisiones tomadas
- Solo comidas con cantidad cuando son contables; incontables (bread, milk, rice, cheese,
  chicken) sin número.
- Pedidos de maleta siempre con color (no se implementó variante “sin color”); es una
  simplificación reversible del plan.
- Temporizador individual de maleta: 14 s inicial, −0,6 s por pedido servido, mínimo 8 s.
- Ropa en pares (pants, sock, shoe, glove) usa “a pair of / N pairs of”.
- Menú: Modo Rush grande + sección “Mini juegos” con 4 tarjetas.
- La tarjeta Rush se arregló con flex y `flex-shrink:0` en los hijos del menú.

## Pruebas realizadas y cómo
- `npm run build` y `npm run lint` en cada fase (OK; oxlint 1.94.0).
- Compatibilidad de progreso: se sembraron ids antiguos en localStorage, recarga y menú
  mostró “10 palabras descubiertas”; cocina, shooter, “¿Dónde va?” y Rush abrieron sin
  excepciones.
- Maleta individual (headless/CDP): pedido “One black tie and two gold ties”, arrastre de
  tarjetas, acierto (+155), siguiente pedido con timer 13,4 s, fallo de vida, timeout de
  vida y resultados (1/4, 25 %, repaso). Sin errores de consola.
- Rush: primera tanda con los 4 juegos distintos; máximo 2 palabras nuevas por ronda y
  todas dentro de la ronda; maleta “Three black scarves” completada con arrastre; sin
  excepciones.
- Móvil: capturas 360×640 y 390×844; sin scroll de página al arrastrar; canvas dentro del
  viewport; menú con scroll interno cuando hace falta.

## Qué falló o no se pudo verificar
- **Voz real y tacto real en celular: pendiente de que los pruebes tú.** En este equipo no
  hay voces TTS y las pruebas táctiles son emuladas.
- No se repitió una prueba automatizada exhaustiva de ganar/perder en cocina, shooter y
  “¿Dónde va?” tras el cambio de paquetes; sí se abrieron y se probó el flujo Rush con
  ellos. La lógica de esos juegos no se reescribió salvo filtros por paquete.
- El texto del temporizador de maleta es pequeño en 360 px; la barra es visible.
- Los botones secundarios de “Repetir” dentro del canvas son pequeños en móvil.
- El pedido de maleta no incluye la variante “sin color” del ejemplo.

## Cómo probarlo paso a paso
1. `export LD_LIBRARY_PATH=/tmp/nodelibs` (solo esta máquina).
2. `npm run dev`; abrir `http://localhost:5173` (o IP de red en celular).
3. Menú: Modo Rush arriba; “Mini juegos” con Cocina, Shooter, ¿Dónde va?, Haz la maleta.
4. Haz la maleta: toca empezar, escucha/lee el pedido y arrastra las prendas correctas a
   la maleta. La barra es el tiempo del vuelo; 3 vidas.
5. Modo Rush: 4 juegos en rotación, 3 vidas, velocidad creciente; récord en el menú.
6. Probar en 360×640 y 390×844 (modo dispositivo del navegador).

## 3 ideas para lo siguiente
1. Añadir modo “sin color” y prendas de dos colores en maleta.
2. Añadir selector de paquete temático para practicar solo ropa/colores/casa.
3. Añadir una pantalla de progreso por paquete (vistas, aciertos, errores).

## Ampliación A/B/C
### A. Ordena el cuarto — HECHO
- Individual + Rush; `RoomScene`; paquete `home`; preposiciones in/on/under/next to.
- Intro con leyenda de preposiciones; 3 vidas; resultados.
- Rush: instrucción “¡Ordena!”, selector de objeto+cama, máximo 2 nuevas.
- Probado: “Put the fork under the bed.” (acierto y 3 fallos → resultados) y en Rush
  “Put the camera in the bed.” completado; rotación de 5 juegos distinta.
- Simplificación: en Rush no se repite la leyenda de preposiciones (solo en individual).
- Pendiente: voz/tacto real en celular.

### B. Doctor exprés — HECHO
- Paquete `body.json` (head, eye, ear, mouth, arm, hand, stomach, leg, knee, foot).
- Individual + Rush; paciente dibujado con zonas táctiles sin solaparse.
- “My {part} hurts.” en texto y voz; el jugador toca la parte.
- Probado: “My head hurts.” (acierto y 3 fallos → resultados) y en Rush “My hand hurts.”
  ganado; sin errores.
- Pendiente: voz/tacto real en celular.

### C. ¡Haz esto! — PENDIENTE
