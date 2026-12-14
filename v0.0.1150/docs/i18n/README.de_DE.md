<div align="center">

# HOLLOWMERE
**Überquere einen überfluteten Dammweg, parriere den Barrow Knight und steige in das Beinhaus hinab – in einem kompakten Browser-Action-RPG.**

[![License](https://img.shields.io/badge/Code-Apache_2.0-blue.svg)](../../LICENSE)
[![Three.js](https://img.shields.io/badge/Three.js-0.169.0-black.svg)](../../package-lock.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6.svg)](../../package-lock.json)
[![Vite](https://img.shields.io/badge/Vite-6.4.3-646CFF.svg)](../../package-lock.json)
[![Tests](https://img.shields.io/badge/tests-54%20passed-brightgreen.svg)](#entwicklung)

[English](../../README.md) · [한국어](README.ko_KR.md) · [日本語](README.ja_JP.md) · [简体中文](README.zh_CN.md) · [繁體中文](README.zh_TW.md) · [Español](README.es.md) · **Deutsch** · [Français](README.fr_FR.md) · [Português (Brasil)](README.pt_BR.md) · [Русский](README.ru_RU.md) · [Italiano](README.it_IT.md) · [Bahasa Indonesia](README.id_ID.md) · [Türkçe](README.tr_TR.md)

[Jetzt spielen](https://hollowmere-two.vercel.app/) · [Schnellstart](#schnellstart) · [Architektur](#architektur) · [Credits](../../CREDITS.md)

![Hollowmere — The Drowned Ossuary](../screenshots/hero.png)
</div>

> Dieses Dokument ist eine Übersetzung des [englischen Originals](../../README.md). Bei Abweichungen hat die englische Fassung Vorrang.

> [!IMPORTANT]
> Apache-2.0 gilt nur für den Quellcode. Medien-Assets unterliegen den Stufen und Herkunftsnachweisen in [CREDITS.md](../../CREDITS.md); diese Bedingungen haben für die jeweiligen Dateien Vorrang. Ein nicht aufgeführtes Asset ist undokumentiert, nicht frei nutzbar.

## Was ist das?

Hollowmere ist ein düsterer isometrischer Action-RPG-Vertical-Slice für den Browser. Wähle den Nahkämpfer Reaver oder den Fernkämpfer Vessel, säubere drei Begegnungsbereiche, brich den zweiphasigen Barrow Knight und steige in das Drowned Ossuary hinab. Kampf, Fortschritt, Kontrollpunkte, der Parry und das Ausrüstungssystem mit vier relics laufen vollständig innerhalb einer deterministischen Fixed-Step-Simulation; Three.js stellt diesen Zustand dar, ohne ihn zu besitzen. Dies ist ein kompakter, durchspielbarer Slice und kein vollständiges kommerzielles Spiel: zwei Zonen, ein Boss und kein Meta-Fortschritt jenseits des relics, das du trägst.

## Highlights

- Deterministische 60-Hz-Simulation mit Seed-RNG und skriptgesteuerten vollständigen Durchläufen für beide Klassen.
- 54 bestandene Vitest-Tests in zwei Testdateien, auf diesem öffentlichen Snapshot gemessen.
- Drei Begegnungsbereiche, vier Gegnerarten einschließlich Boss sowie vier relics mit einer deterministischen Boss-Belohnung.
- Ein diskreter Parry (`F`) mit 0,22 s Fenster, 0,9 s Abklingzeit und 0,55 s Stagger für den Angreifer – es gibt keine posture-Anzeige, ein Read ist also genau einen Schlag wert.
- Versionierte lokale Spielstände: Die Schemata v1 und v2 werden geladen und auf das aktuelle v3 migriert.
- Tastatur/Maus und coarse-pointer Touch-Steuerung, Pause bei Fokusverlust, Stummschaltung, Zoom und Rendering mit Rücksicht auf reduzierte Bewegung.
- 10 kanonische Browser-fixtures im Screenshot-Gate, mit null Konsolen- oder Seitenfehlern, plus ein liveness-probe, der fehlschlägt, wenn die Simulation stehen bleibt.
- 62 mitgelieferte Medien-payload-Dateien von Dritten: 15 Charakter-, 27 Umgebungs-, 11 Audio- und 9 Partikeltextur-Dateien; jede mit CC0-Nachweis und SHA-256 in [CREDITS.md](../../CREDITS.md).
- Prozedurale Geometrie, VFX und synthetisierte Audio-fallbacks bleiben neben den kuratierten CC0-Modellen, Texturen und Samples erhalten, damit der Slice auch läuft, wenn ein payload nicht lädt.

## Screenshots

| Vessel gegen den Barrow Knight | Die Telegrafie des Barrow-Knight-Slams |
|---|---|
| ![Der Vessel wirkt auf dem Hollowmere Causeway, während der Barrow Knight näher kommt](../screenshots/causeway-vessel.png) | ![Der Barrow Knight holt auf dem Dammweg zu einem telegrafierten Slam aus](../screenshots/barrow-knight.png) |

| Ein perfekter Parry | Relics of the Mere |
|---|---|
| ![Der Reaver landet einen perfekten Parry gegen den Barrow Knight](../screenshots/perfect-parry.png) | ![Die Ausrüstungsansicht mit vier relics und ausgerüstetem Barrow Heart](../screenshots/relic-inventory.png) |

Alle fünf Bilder sind unbearbeitete Aufnahmen aus `npm run shots` und `npm run relic-qa`, auf 1280 px Breite verkleinert und in [CREDITS.md](../../CREDITS.md) mit hash erfasst.

## Spielen

Spiele den aktuellen Web-Build unter [hollowmere-two.vercel.app](https://hollowmere-two.vercel.app/). Der Fortschritt liegt im `localStorage` des Browsers; eine neue Reise überschreibt den gewählten Speicherplatz.

Desktop-Steuerung:

| Eingabe | Aktion |
|---|---|
| `WASD` / Pfeiltasten | Bewegung relativ zur Kamera |
| Maus | Zielen |
| Linke Maustaste | Standardangriff |
| `Q` | Cleave / Frost Nova |
| `F` | Parry |
| `Space` | Ausweichrolle |
| `1` oder `R` | Flask |
| `E` | Shrine entzünden |
| `Tab` | Relic-Ausrüstung öffnen |
| `Esc` | Pause / Panel schließen |
| `M` / `V` / Rad | Stumm / FPS-Overlay / Zoom |

Touch-Geräte erhalten einen schwebenden Bewegungsstick sowie Buttons für Zielen, skill, parry, dodge, flask, shrine, pause und relic.

## Schnellstart

Voraussetzungen: Node.js und npm. Die folgenden Befehle wurden mit Node.js `v26.3.1` und npm `11.16.0` verifiziert.

```bash
git clone <your-fork-url> hollowmere
cd hollowmere
npm ci
npm run dev
```

Öffne die von Vite ausgegebene lokale URL. Konto, Datenbank und Umgebungsdatei sind nicht erforderlich.

## Architektur

```mermaid
flowchart LR
  I[Tastatur, Maus, Touch oder bot] --> S[Deterministische 60-Hz-Simulation]
  C[Datenverträge und Seed-RNG] --> S
  S --> E[Zustand und Ereignisse]
  E --> R[Three.js-Renderer und HUD]
  E --> A[Sample- und synth-Audio]
  S <--> V[Versionierter lokaler Spielstand]
  F[Fixture-Query-Parameter] --> S
  F --> R
```

Die Trennung ist die tragende Entscheidung. `src/sim/` ist DOM-frei und besitzt Kampf, Kollision, Begegnungen, Fortschritt, Speicherung, Gegenstände und bot-Entscheidungen; Three.js wird dort nie importiert. `src/render/` konsumiert Simulationszustand und die Ereignisliste pro tick für Modelle, Interpolation, VFX, HUD und Audio und schreibt nie zurück. Der shell in `src/main.ts` verwaltet Eingaben, die Fixed-Step-Akkumulatorschleife, Menüs, Speicherplätze und QA-fixtures.

Daraus folgen zwei Dinge, die den Slice prüfbar machen. Erstens ist die Verteidigungsauflösung eine einzige authoritative Funktion, die `evade | parry | hit` zurückgibt; Ausweich-i-frames, Parry-Fenster und Unverwundbarkeit nach einem Treffer können also nicht zwischen Renderer und Regeln auseinanderlaufen. Zweitens treibt ein rein visuelles RNG Funken und Trümmer und fließt nie in den authoritativen Zustand zurück, sodass derselbe Seed identisch abläuft, während die Darstellung lebendig bleibt. Fixture-Query-Parameter setzen die Simulation direkt in einen von zehn benannten Zuständen, und genau das erlaubt einem headless Browser, die zweite Bossphase zu fotografieren, ohne sie erst zu erspielen.

## Projektstruktur

```text
src/
  sim/                 deterministische Regeln, Inhalte, RNG, bot, Gegenstände
    sim.ts             Fixed-Step-tick, Verteidigungsauflösung, Ereignisse
    content.ts         Tuning-Verträge, Gegner, Bereiche, Hindernisse
    items.ts           die vier relics und Ausrüstungseffekte
    bot.ts             skriptgesteuerte Entscheidungspolitik für Durchläufe
    rng.ts             Seed-Generator der Simulation
  render/              Three.js-Szene, Modelle, HUD, VFX, Audio
  main.ts              Browser-shell, Eingabe, Spielstände, fixtures
public/
  models/              kuratierte CC0-Charakter- und Umgebungs-payloads
  textures/fx/         kuratierte CC0-Partikeltexturen für Skills und Treffer
  audio/               kuratierte CC0-Ambient-Beds und SFX
tests/                 deterministische Simulations- und VFX-lifecycle-Tests
tools/                 Browser-probes shot.mjs, relic-qa.mjs, mobile-qa.mjs
docs/
  screenshots/         verifizierte Aufnahmen für dieses README
  i18n/                übersetzte README-Sammlung und Index
index.html             Spiel-UI und Touch-Steuerungs-shell
```

## Wie es entstand

Dieser Slice entstand mit einem KI-gestützten Owner-Workflow – nicht von Hand und nicht mit einem einzigen Prompt – und der Prozess ist im Repository sichtbar.

- **Agenten-Staffel.** Die Arbeit lief über eine Codex ↔ Claude-Staffel: Ein Agent implementierte oder prüfte einen klar begrenzten Bereich, ein zweiter überprüfte Verhalten und Belege, und der Owner lieferte das Urteil aus echten Spieltests. Die Prüfausgabe der Staffel bleibt in [`docs/CODEX_AUX_REVIEW_2026-07-28.md`](../CODEX_AUX_REVIEW_2026-07-28.md) und [`docs/CODEX_ASSET_RESEARCH_2026-07-28.md`](../CODEX_ASSET_RESEARCH_2026-07-28.md) erhalten, statt zusammengefasst zu werden.
- **Deterministische Gates vor Meinungen.** Weil `src/sim/` DOM-frei ist, können 54 Tests exakte Kampf-, Migrations- und Begegnungsergebnisse in Millisekunden prüfen. Agenten dürfen Tuning nur über die Datenverträge in `src/sim/content.ts` ändern, sodass eine Regression als fehlgeschlagene Assertion auftritt und nicht als Diskussion über Spielgefühl.
- **Screenshot-QA-probes.** `tools/shot.mjs` führt einen headless Browser durch 10 fixtures, schlägt bei jedem Konsolen- oder Seitenfehler fehl und startet danach einen liveness-probe mit Aufwärmen und Messung, der fehlschlägt, wenn der tick-Zähler nicht weiter steigt. Genau dieser probe fängt den Fehler, den Tests nicht sehen: eine Szene, die ein Standbild rendert, während die Simulation tot ist. `tools/relic-qa.mjs` und `tools/mobile-qa.mjs` decken Ausrüstungs-, Speicher-, Tastatur- und Touch-Abläufe auf gleiche Weise ab.
- **Asset-Lizenz-Gating.** Der Medien-Import ist fail-closed. Quell-URL, Lizenztext, ein eingefrorener upstream commit, wenn die Quelle ein Git-Repository ist, und ein SHA-256-digest werden erfasst, bevor eine Datei mitgeliefert werden darf; die `PROVENANCE.md`-Dateien pro Verzeichnis und [`docs/CODEX_ASSET_SHA256_2026-07-28.txt`](../CODEX_ASSET_SHA256_2026-07-28.txt) sind die Rohaufzeichnung, [CREDITS.md](../../CREDITS.md) das daraus gebaute wirksame Register.
- **Publikations-Gates.** Dieses README ist keine handgepflegte Prosa. Jede quantitative Aussage dieser Seite wird von einem Befehl im Publikations-claims-Gate neu abgeleitet – Asset-Zahlen pro Verzeichnis, Zahl der Testdateien, Registerzeilen, Übersetzungen, Abschnitte – und die Publikation bricht ab, sobald eine davon nicht mehr zum Baum passt.

## Entwicklung

```bash
npm run test       # 54 deterministische und VFX-Tests
npm run build      # TypeScript-Prüfung + Vite production build
npm run shots      # 10 kanonische Aufnahmen + Fehler- und liveness-probe
npm run relic-qa   # relic/save/keyboard/parry-Browserabläufe
npm run gate       # test + build + beide Browser-QA-suites
```

`npm run shots` benötigt zuerst einen Build, weil es `dist/` mit `vite preview` ausliefert. `npm run gate` ordnet das bereits korrekt.

Die Browser-suites starten strict-port preview server. Sind die Ports `4179` oder `4181` belegt, verwende freie Ports, etwa `SHOT_PORT=4192 RELIC_QA_PORT=4193 npm run gate`. Meide Ports aus der [WHATWG-Liste blockierter Ports](https://fetch.spec.whatwg.org/#port-blocking): `4190` (ManageSieve) ist blockiert, der headless Browser erreicht dort keinen preview server.

Die QA-query-Parameter sind `?seed=N`, `?save=slot`, `?fresh=1`, `?bot=1`, `?class=reaver|vessel`, `?fixture=p1|p2|p3|boss|bossrush|bossp2|inventory|victory|death|z2`, `?mute=1`, `?nofps=1` und `?touch=1`. `window.__hm` stellt für begrenzte probes die aktuelle simulation, mode, FPS und version bereit.

Beiträge sollten Werte möglichst in den data contracts anpassen, bei Verhaltensänderungen einen deterministischen regression test hinzufügen, `npm run gate` ausführen und bei Medienänderungen [CREDITS.md](../../CREDITS.md) sowie das hash ledger aktualisieren.

## Lokalisierung

Das englische README ist maßgeblich. Übersetzungen liegen in [`docs/i18n/`](./) und sind in [`README-INDEX.md`](README-INDEX.md) verzeichnet. Befehle, Pfade, Eigennamen, Zahlen, Links und gemessene Aussagen müssen mit der englischen Fassung übereinstimmen.

## Credits

[CREDITS.md](../../CREDITS.md) enthält das wirksame vierstufige Medienregister und Links auf die erhaltenen provenance-Dokumente. Für Kunst, Audio, Texturen und Modelle haben die asset-spezifischen Bedingungen Vorrang vor der Code-Lizenz.

## Lizenz

Der Quellcode steht unter der [Apache License 2.0](../../LICENSE); Änderungshinweise stehen in [NOTICE](../../NOTICE). Medien sind nicht durch Apache-2.0 lizenziert und unterliegen [CREDITS.md](../../CREDITS.md).
