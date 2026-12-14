<div align="center">

# HOLLOWMERE
**Cruza una calzada inundada, hazle parry al Barrow Knight y desciende al osario en un RPG de acción compacto para navegador.**

[![License](https://img.shields.io/badge/Code-Apache_2.0-blue.svg)](../../LICENSE)
[![Three.js](https://img.shields.io/badge/Three.js-0.169.0-black.svg)](../../package-lock.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6.svg)](../../package-lock.json)
[![Vite](https://img.shields.io/badge/Vite-6.4.3-646CFF.svg)](../../package-lock.json)
[![Tests](https://img.shields.io/badge/tests-54%20passed-brightgreen.svg)](#desarrollo)

[English](../../README.md) · [한국어](README.ko_KR.md) · [日本語](README.ja_JP.md) · [简体中文](README.zh_CN.md) · [繁體中文](README.zh_TW.md) · **Español** · [Deutsch](README.de_DE.md) · [Français](README.fr_FR.md) · [Português (Brasil)](README.pt_BR.md) · [Русский](README.ru_RU.md) · [Italiano](README.it_IT.md) · [Bahasa Indonesia](README.id_ID.md) · [Türkçe](README.tr_TR.md)

[Jugar ahora](https://hollowmere-two.vercel.app/) · [Inicio rápido](#inicio-rápido) · [Arquitectura](#arquitectura) · [Créditos](../../CREDITS.md)

![Hollowmere — The Drowned Ossuary](../screenshots/hero.png)
</div>

> Este documento es una traducción del [original en inglés](../../README.md). Si hay discrepancias, prevalece la versión inglesa.

> [!IMPORTANT]
> Apache-2.0 solo cubre el código fuente. Los recursos multimedia se rigen por los niveles y registros de origen de [CREDITS.md](../../CREDITS.md), que prevalecen para esos archivos. Un recurso no listado está sin documentar; no es de libre uso.

## Qué es

Hollowmere es un vertical slice de RPG de acción isométrico y oscuro que funciona en el navegador. Elige al Reaver cuerpo a cuerpo o al Vessel a distancia, limpia tres zonas de encuentro, rompe al Barrow Knight de dos fases y desciende al Drowned Ossuary. El combate, la progresión, los puntos de control, el parry y el sistema de equipo con cuatro relics funcionan dentro de una simulación determinista de paso fijo; Three.js representa ese estado sin controlarlo. Es un slice compacto y terminable, no un juego comercial completo: dos zonas, un jefe y ninguna metaprogresión más allá del relic que decidas llevar.

## Características

- Simulación determinista a 60 Hz, RNG con semilla y bots de recorrido completo para ambas clases.
- 54 pruebas Vitest aprobadas en dos archivos, medidas en este snapshot público.
- Tres zonas de encuentro, cuatro tipos de enemigo incluido el jefe, y cuatro relics con una recompensa de jefe determinista.
- Un parry discreto (`F`) con ventana de 0,22 s, enfriamiento de 0,9 s y 0,55 s de stagger sobre el atacante: no hay medidor de posture, así que una lectura vale exactamente un golpe.
- Datos de guardado local versionados: los esquemas v1 y v2 se cargan y migran al v3 actual.
- Controles de teclado/ratón y táctiles coarse-pointer, pausa al perder el foco, silencio, zoom y renderizado compatible con reducción de movimiento.
- 10 fixtures canónicos de navegador capturados por la puerta de screenshots, con cero errores de consola o página, más un probe de liveness que falla si la simulación deja de avanzar.
- 62 archivos multimedia payload de terceros: 15 de personajes, 27 de entorno, 11 de audio y 9 de texturas de partículas; todos con registro CC0 y SHA-256 en [CREDITS.md](../../CREDITS.md).
- Geometría, VFX y audio sintetizado fallback procedurales junto a modelos, texturas y muestras CC0 seleccionados, de modo que el slice sigue funcionando si un payload no carga.

## Capturas

| Vessel frente al Barrow Knight | El telegrafiado del golpe del Barrow Knight |
|---|---|
| ![Vessel lanzando un hechizo en Hollowmere Causeway mientras el Barrow Knight se acerca](../screenshots/causeway-vessel.png) | ![El Barrow Knight preparando un golpe telegrafiado en la calzada](../screenshots/barrow-knight.png) |

| Un parry perfecto | Relics of the Mere |
|---|---|
| ![El Reaver logrando un parry perfecto contra el Barrow Knight](../screenshots/perfect-parry.png) | ![La pantalla de equipo con cuatro relics y Barrow Heart equipado](../screenshots/relic-inventory.png) |

Las cinco imágenes son capturas sin editar de `npm run shots` y `npm run relic-qa`, reducidas a 1280 px de ancho y con hash registrado en [CREDITS.md](../../CREDITS.md).

## Jugar

Juega la build web actual en [hollowmere-two.vercel.app](https://hollowmere-two.vercel.app/). Guarda el progreso en el `localStorage` del navegador; iniciar un nuevo viaje reemplaza la ranura de guardado seleccionada.

Controles de escritorio:

| Entrada | Acción |
|---|---|
| `WASD` / flechas | Moverse en relación con la cámara |
| Ratón | Apuntar |
| Botón izquierdo | Ataque básico |
| `Q` | Cleave / Frost Nova |
| `F` | Parry |
| `Space` | Rodar para esquivar |
| `1` o `R` | Flask |
| `E` | Encender shrine |
| `Tab` | Abrir equipo de relics |
| `Esc` | Pausar / cerrar panel |
| `M` / `V` / rueda | Silencio / overlay de FPS / zoom |

Los dispositivos táctiles reciben un stick de movimiento flotante y botones de apuntado, skill, parry, dodge, flask, shrine, pause y relic.

## Inicio rápido

Requisitos: Node.js y npm. Los comandos siguientes se verificaron con Node.js `v26.3.1` y npm `11.16.0`.

```bash
git clone <your-fork-url> hollowmere
cd hollowmere
npm ci
npm run dev
```

Abre la URL local que muestra Vite. No se necesita cuenta, base de datos ni archivo de entorno.

## Arquitectura

```mermaid
flowchart LR
  I[Teclado, ratón, táctil o bot] --> S[Simulación determinista a 60 Hz]
  C[Contratos de datos y RNG con semilla] --> S
  S --> E[Estado y eventos]
  E --> R[Renderizador Three.js y HUD]
  E --> A[Audio de samples y synth]
  S <--> V[Guardado local versionado]
  F[Parámetros de fixture] --> S
  F --> R
```

La separación es la decisión que sostiene todo. `src/sim/` no toca el DOM y es dueño del combate, las colisiones, los encuentros, la progresión, el guardado, los objetos y las decisiones del bot; nunca importa Three.js. `src/render/` consume el estado de la simulación y la lista de eventos por tick para modelos, interpolación, VFX, HUD y audio, y nunca escribe de vuelta. El shell de `src/main.ts` gestiona la entrada, el bucle de paso fijo con acumulador, los menús, las ranuras de guardado y los fixtures de QA.

De ahí salen dos consecuencias que hacen testeable el slice. Primero, la resolución de la defensa es una única función authoritative que devuelve `evade | parry | hit`, así que los i-frames de esquiva, la ventana de parry y la invulnerabilidad tras el golpe no pueden discrepar entre el renderizador y las reglas. Segundo, un RNG solo visual mueve chispas y escombros y nunca vuelve al estado authoritative, de modo que la misma semilla se reproduce igual mientras la presentación sigue viva. Los parámetros de fixture siembran la simulación directamente en cualquiera de diez estados con nombre, y eso es lo que permite a un navegador headless fotografiar la segunda fase del jefe sin llegar jugando hasta ella.

## Estructura del proyecto

```text
src/
  sim/                 reglas deterministas, contenido, RNG, bot, objetos
    sim.ts             tick de paso fijo, resolución de defensa, eventos
    content.ts         contratos de tuning, enemigos, zonas, obstáculos
    items.ts           los cuatro relics y sus efectos de equipo
    bot.ts             política de decisión de recorrido completo
    rng.ts             generador con semilla usado por la simulación
  render/              escena Three.js, modelos, HUD, VFX, audio
  main.ts              shell del navegador, entrada, guardado, fixtures
public/
  models/              payloads CC0 seleccionados de personajes y entorno
  textures/fx/         texturas de partículas CC0 para habilidades e impactos
  audio/               camas ambientales y SFX CC0 seleccionados
tests/                 pruebas de simulación determinista y ciclo de vida de VFX
tools/                 probes de navegador shot.mjs, relic-qa.mjs, mobile-qa.mjs
docs/
  screenshots/         capturas verificadas usadas por este README
  i18n/                conjunto de READMEs traducidos e índice
index.html             UI del juego y shell de controles táctiles
```

## Cómo se construyó

Este slice se produjo con un flujo del propietario aumentado con IA, no a mano ni con un único prompt, y el proceso queda visible en el repositorio.

- **Relevo de agentes.** El trabajo pasó por un relevo Codex ↔ Claude: un agente implementaba o auditaba un carril acotado, un segundo contrastaba el comportamiento y las pruebas, y el propietario aportaba el criterio de juego real. La salida de auditoría del relevo se conserva en [`docs/CODEX_AUX_REVIEW_2026-07-28.md`](../CODEX_AUX_REVIEW_2026-07-28.md) y [`docs/CODEX_ASSET_RESEARCH_2026-07-28.md`](../CODEX_ASSET_RESEARCH_2026-07-28.md) en lugar de resumirse.
- **Puertas deterministas antes que opiniones.** Como `src/sim/` no toca el DOM, 54 pruebas pueden afirmar resultados exactos de combate, migración y encuentros en milisegundos. Los agentes solo pueden cambiar el tuning a través de los contratos de datos de `src/sim/content.ts`, así que una regresión aparece como una aserción fallida y no como una discusión de sensaciones.
- **Probes de QA por screenshot.** `tools/shot.mjs` conduce un navegador headless por 10 fixtures, falla ante cualquier error de consola o página y después ejecuta un probe de liveness con calentamiento y muestreo que falla si el contador de ticks deja de subir. Ese probe atrapa el fallo que las pruebas no ven: una escena que dibuja un fotograma congelado mientras la simulación está muerta. `tools/relic-qa.mjs` y `tools/mobile-qa.mjs` cubren igual los recorridos de equipo, guardado, teclado y táctil.
- **Puerta de licencias de assets.** La entrada de multimedia es fail-closed. Antes de que un archivo pueda distribuirse se registran la URL de origen, el texto de licencia, el commit upstream congelado cuando la fuente es un repositorio Git y un digest SHA-256; los `PROVENANCE.md` por directorio y [`docs/CODEX_ASSET_SHA256_2026-07-28.txt`](../CODEX_ASSET_SHA256_2026-07-28.txt) son el registro bruto, y [CREDITS.md](../../CREDITS.md) es el registro efectivo construido a partir de ellos.
- **Puertas de publicación.** Este README no es prosa mantenida a mano. Cada afirmación cuantitativa de la página se vuelve a derivar mediante un comando de la puerta de claims de publicación —recuentos de assets por directorio, número de archivos de prueba, filas del registro, número de traducciones, número de secciones— y la publicación se aborta si alguna deja de coincidir con el árbol.

## Desarrollo

```bash
npm run test       # 54 pruebas deterministas y de VFX
npm run build      # comprobación TypeScript + Vite production build
npm run shots      # 10 capturas canónicas + probe de errores y liveness
npm run relic-qa   # recorridos de navegador relic/save/keyboard/parry
npm run gate       # test + build + ambas suites QA de navegador
```

`npm run shots` necesita una build previa, porque sirve `dist/` con `vite preview`. `npm run gate` ya los ordena correctamente.

Las suites de navegador inician preview servers con strict-port. Si los puertos `4179` o `4181` están ocupados, usa puertos libres como `SHOT_PORT=4192 RELIC_QA_PORT=4193 npm run gate`. Evita los puertos de la [lista de puertos bloqueados de WHATWG](https://fetch.spec.whatwg.org/#port-blocking): `4190` (ManageSieve) está bloqueado, así que el navegador headless no puede alcanzar un preview server ahí.

Los query parameters de QA son `?seed=N`, `?save=slot`, `?fresh=1`, `?bot=1`, `?class=reaver|vessel`, `?fixture=p1|p2|p3|boss|bossrush|bossp2|inventory|victory|death|z2`, `?mute=1`, `?nofps=1` y `?touch=1`. `window.__hm` expone simulation, mode, FPS y version actuales para probes acotados.

Las contribuciones deben ajustar valores en los data contracts cuando sea posible, añadir una regression test determinista para cambios de comportamiento, ejecutar `npm run gate` y actualizar [CREDITS.md](../../CREDITS.md) y el hash ledger al cambiar multimedia.

## Localización

El README inglés es canónico. Las traducciones están en [`docs/i18n/`](./) y se indexan en [`README-INDEX.md`](README-INDEX.md). Mantén comandos, rutas, nombres propios, números, enlaces y afirmaciones medidas sincronizados con la versión inglesa.

## Créditos

Consulta [CREDITS.md](../../CREDITS.md) para el registro multimedia efectivo de cuatro niveles y los documentos provenance conservados. Sus condiciones específicas prevalecen sobre la licencia del código para arte, audio, texturas y modelos.

## Licencia

El código fuente se distribuye bajo [Apache License 2.0](../../LICENSE) y los avisos de modificación están en [NOTICE](../../NOTICE). Los archivos multimedia no están cubiertos por Apache-2.0 y se rigen por [CREDITS.md](../../CREDITS.md).
