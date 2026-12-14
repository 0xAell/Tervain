<div align="center">

# HOLLOWMERE
**Attraversa una strada sommersa, para i colpi del Barrow Knight e scendi nell'ossario: un action RPG compatto che gira nel browser.**

[![License](https://img.shields.io/badge/Code-Apache_2.0-blue.svg)](../../LICENSE)
[![Three.js](https://img.shields.io/badge/Three.js-0.169.0-black.svg)](../../package-lock.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6.svg)](../../package-lock.json)
[![Vite](https://img.shields.io/badge/Vite-6.4.3-646CFF.svg)](../../package-lock.json)
[![Tests](https://img.shields.io/badge/tests-54%20passed-brightgreen.svg)](#sviluppo)

[English](../../README.md) · [한국어](README.ko_KR.md) · [日本語](README.ja_JP.md) · [简体中文](README.zh_CN.md) · [繁體中文](README.zh_TW.md) · [Español](README.es.md) · [Deutsch](README.de_DE.md) · [Français](README.fr_FR.md) · [Português (Brasil)](README.pt_BR.md) · [Русский](README.ru_RU.md) · **Italiano** · [Bahasa Indonesia](README.id_ID.md) · [Türkçe](README.tr_TR.md)

[Gioca ora](https://hollowmere-two.vercel.app/) · [Avvio rapido](#avvio-rapido) · [Architettura](#architettura) · [Crediti](../../CREDITS.md)

![Hollowmere — The Drowned Ossuary](../screenshots/hero.png)
</div>

> Questo documento è la traduzione dell'[originale in inglese](../../README.md). In caso di discrepanza prevale la versione inglese.

> [!IMPORTANT]
> Apache-2.0 copre soltanto il codice sorgente. Gli asset multimediali sono regolati dai livelli e dai record di provenienza in [CREDITS.md](../../CREDITS.md), che per quei file hanno la precedenza. Un asset non elencato non è libero da riutilizzare: è semplicemente non registrato.

## Che cos'è

Hollowmere è una vertical slice di un action RPG isometrico dark che gira nel browser. Scegli il Reaver corpo a corpo o il Vessel a distanza, ripulisci tre sacche di scontro, spezza il Barrow Knight a due fasi e scendi nel Drowned Ossuary. Combattimento, progressione, checkpoint, parata e il sistema di equipaggiamento a quattro relic girano tutti dentro una simulazione deterministica a passo fisso; Three.js ne disegna lo stato senza possederlo. È una slice compatta e completabile, non un gioco commerciale finito: ci sono due zone, un boss e nessuna meta-progressione oltre alla relic che scegli di indossare.

## Punti chiave

- Simulazione deterministica a 60 Hz con RNG basato su seed e bot scriptati che completano l'intera partita con entrambe le classi.
- 54 test Vitest superati su due file di test, misurati su questo snapshot pubblico.
- Tre sacche di scontro, quattro tipi di nemico incluso il boss e quattro relic con una ricompensa del boss deterministica.
- Una parata discreta (`F`) con finestra di 0,22 s, recupero di 0,9 s e 0,55 s di stagger sull'attaccante: nessun indicatore di posture, quindi una lettura corretta vale esattamente un colpo.
- Salvataggi locali versionati: gli schemi v1 e v2 vengono caricati e migrati nell'attuale v3.
- Controlli da tastiera/mouse e da touch coarse-pointer, pausa alla perdita del focus, mute, zoom e rendering che rispetta la riduzione del movimento.
- 10 fixture canoniche del browser catturate dal gate degli screenshot con zero errori di console o di pagina, più una sonda di liveness che fallisce se la simulazione smette di avanzare.
- 62 file multimediali di terze parti distribuiti con il progetto — 15 di personaggi, 27 di ambiente, 11 audio e 9 texture di particelle — ognuno registrato come CC0 con digest SHA-256 in [CREDITS.md](../../CREDITS.md).
- Geometria procedurale, VFX e audio sintetizzato restano disponibili come fallback accanto ai modelli, alle texture e ai campioni CC0 selezionati, così la slice continua a funzionare anche se un file non viene caricato.

## Screenshot

| Il Vessel contro il Barrow Knight | Il telegrafo dello schianto del Barrow Knight |
|---|---|
| ![Il Vessel lancia un incantesimo sulla Hollowmere Causeway mentre il Barrow Knight avanza](../screenshots/causeway-vessel.png) | ![Il Barrow Knight carica uno schianto telegrafato sulla strada sommersa](../screenshots/barrow-knight.png) |

| Una parata perfetta | Relics of the Mere |
|---|---|
| ![Il Reaver mette a segno una parata perfetta contro il Barrow Knight](../screenshots/perfect-parry.png) | ![La schermata di equipaggiamento con le quattro relic e Barrow Heart indossata](../screenshots/relic-inventory.png) |

Tutte e cinque le immagini sono catture non ritoccate di `npm run shots` e `npm run relic-qa`, ridotte a 1280 px di larghezza e hashate in [CREDITS.md](../../CREDITS.md).

## Come giocare

La build web attuale è giocabile su [hollowmere-two.vercel.app](https://hollowmere-two.vercel.app/). I progressi restano nel `localStorage` del browser; avviare un nuovo viaggio sostituisce lo slot di salvataggio selezionato.

Controlli su desktop:

| Input | Azione |
|---|---|
| `WASD` / frecce direzionali | Movimento relativo alla telecamera |
| Mouse | Mira |
| Tasto sinistro del mouse | Attacco primario |
| `Q` | Cleave / Frost Nova |
| `F` | Parata |
| `Space` | Capriola evasiva |
| `1` o `R` | Flask |
| `E` | Accendi lo shrine |
| `Tab` | Apri l'equipaggiamento relic |
| `Esc` | Pausa / chiudi un pannello |
| `M` / `V` / rotellina | Mute / overlay FPS / zoom |

Sui dispositivi touch compaiono uno stick di movimento flottante e i pulsanti di attacco-mira, skill, parry, dodge, flask, shrine, pause e relic.

## Avvio rapido

Prerequisiti: Node.js e npm. I comandi seguenti sono stati verificati con Node.js `v26.3.1` e npm `11.16.0`.

```bash
git clone <your-fork-url> hollowmere
cd hollowmere
npm ci
npm run dev
```

Apri l'URL locale stampato da Vite. Non serve alcun account, database o file di ambiente.

## Architettura

```mermaid
flowchart LR
  I[Tastiera, mouse, touch o bot] --> S[Simulazione deterministica a 60 Hz]
  C[Contratti dati e RNG con seed] --> S
  S --> E[Stato ed eventi]
  E --> R[Renderer Three.js e HUD]
  E --> A[Audio campionato e synth]
  S <--> V[Salvataggio locale versionato]
  F[Parametri query delle fixture] --> S
  F --> R
```

Questa separazione è la decisione portante. `src/sim/` è privo di DOM e possiede combattimento, collisioni, scontri, progressione, salvataggi, oggetti e decisioni del bot; non importa mai Three.js. `src/render/` consuma lo stato della simulazione e la lista di eventi di ogni tick per modelli, interpolazione, VFX, HUD e audio, e non scrive mai a sua volta. Lo shell in `src/main.ts` gestisce input, loop dell'accumulatore a passo fisso, menu, slot di salvataggio e fixture di QA.

Da qui derivano due conseguenze che rendono la slice testabile. Primo, la risoluzione della difesa è un'unica funzione autorevole che restituisce `evade | parry | hit`, quindi i frame di invulnerabilità della capriola, la finestra di parata e l'invulnerabilità post-colpo non possono divergere tra renderer e regole. Secondo, un RNG puramente visivo alimenta scintille e detriti e non torna mai a influenzare lo stato autorevole: lo stesso seed si riproduce identico mentre la presentazione resta viva. I parametri query delle fixture seminano la simulazione direttamente in uno di dieci stati con nome, ed è ciò che permette a un browser headless di fotografare la seconda fase del boss senza arrivarci giocando.

## Struttura del progetto

```text
src/
  sim/                 regole deterministiche, contenuti, RNG, bot, oggetti
    sim.ts             tick a passo fisso, risoluzione della difesa, eventi
    content.ts         contratti di tuning, nemici, sacche, ostacoli
    items.ts           le quattro relic e gli effetti di equipaggiamento
    bot.ts             politica decisionale scriptata per l'intera partita
    rng.ts             generatore con seed usato dalla simulazione
  render/              scena Three.js, modelli, HUD, VFX, audio
  main.ts              shell del browser, input, salvataggi, fixture
public/
  models/              payload CC0 selezionati di personaggi e ambiente
  textures/fx/         texture di particelle CC0 selezionate per abilità e impatti
  audio/               letti ambientali e SFX CC0 selezionati
tests/                 test di simulazione deterministica e ciclo di vita dei VFX
tools/                 sonde browser shot.mjs, relic-qa.mjs, mobile-qa.mjs
docs/
  screenshots/         catture verificate usate da questo README
  i18n/                set di README tradotti e indice
index.html             UI di gioco e shell dei controlli touch
```

## Come è stato costruito

Questa slice è nata da un workflow del proprietario potenziato dall'IA, non dal lavoro a mano né da un singolo prompt, e il processo è visibile nel repository.

- **Staffetta fra agenti.** Il lavoro è passato attraverso una staffetta Codex ↔ Claude: un agente implementava o verificava una corsia delimitata, un secondo controllava in modo indipendente comportamento ed evidenze, e il proprietario forniva il giudizio di playtest. Gli esiti degli audit della staffetta sono conservati in [`docs/CODEX_AUX_REVIEW_2026-07-28.md`](../CODEX_AUX_REVIEW_2026-07-28.md) e [`docs/CODEX_ASSET_RESEARCH_2026-07-28.md`](../CODEX_ASSET_RESEARCH_2026-07-28.md) invece di essere riassunti via.
- **Gate deterministici prima delle opinioni.** Poiché `src/sim/` è privo di DOM, 54 test possono asserire in millisecondi esiti esatti di combattimento, migrazione e scontri. Agli agenti è consentito modificare il tuning solo attraverso i contratti dati in `src/sim/content.ts`, così una regressione si presenta come un'asserzione che fallisce e non come una discussione sul feeling.
- **Sonde di QA a screenshot.** `tools/shot.mjs` guida un browser headless attraverso 10 fixture, fallisce a qualunque errore di console o di pagina e poi esegue una sonda di liveness con riscaldamento e campionamento che fallisce se il contatore dei tick smette di salire. È quella sonda a intercettare la modalità di guasto che i test non possono vedere: una scena che disegna un fotogramma immobile mentre la simulazione è morta. `tools/relic-qa.mjs` e `tools/mobile-qa.mjs` coprono nello stesso modo i percorsi di equipaggiamento, salvataggio, tastiera e touch.
- **Gate sulle licenze degli asset.** L'ingresso dei media è fail-closed. URL della fonte, testo della licenza, commit upstream congelato quando la fonte è un repository Git e digest SHA-256 vanno registrati prima che un file possa essere distribuito; i file `PROVENANCE.md` per directory e [`docs/CODEX_ASSET_SHA256_2026-07-28.txt`](../CODEX_ASSET_SHA256_2026-07-28.txt) sono i record grezzi, e [CREDITS.md](../../CREDITS.md) è il registro effettivo costruito a partire da essi.
- **Gate di pubblicazione.** Questo README non è prosa mantenuta a mano. Ogni affermazione quantitativa di questa pagina viene ricalcolata da un comando del gate delle claims di pubblicazione — conteggi di asset per directory, numero di file di test, righe del registro, numero di traduzioni, numero di sezioni — e la pubblicazione si interrompe se una di esse smette di corrispondere all'albero dei file.

## Sviluppo

```bash
npm run test       # 54 test deterministici e di VFX
npm run build      # controllo TypeScript + build di produzione Vite
npm run shots      # 10 catture canoniche + sonda di errori browser e liveness
npm run relic-qa   # percorsi browser relic/save/keyboard/parry
npm run gate       # test + build + entrambe le suite di QA browser
```

`npm run shots` richiede prima una build, perché serve `dist/` con `vite preview`. `npm run gate` li ordina già correttamente.

Le suite browser avviano server di preview a porta stretta. Se le porte `4179` o `4181` sono già occupate, lancia il gate con override liberi come `SHOT_PORT=4192 RELIC_QA_PORT=4193 npm run gate`. Evita le porte nella [lista WHATWG delle porte bloccate](https://fetch.spec.whatwg.org/#port-blocking): `4190` (ManageSieve) è bloccata, quindi il browser headless non riesce a raggiungere un server di preview in ascolto su di essa.

I parametri query di QA sono `?seed=N`, `?save=slot`, `?fresh=1`, `?bot=1`, `?class=reaver|vessel`, `?fixture=p1|p2|p3|boss|bossrush|bossp2|inventory|victory|death|z2`, `?mute=1`, `?nofps=1` e `?touch=1`. `window.__hm` espone simulazione corrente, mode, FPS e version per sonde delimitate.

I contributi dovrebbero tenere il tuning nei contratti dati dove possibile, aggiungere un test di regressione deterministico per i cambi di comportamento, eseguire `npm run gate` e aggiornare [CREDITS.md](../../CREDITS.md) e il registro degli hash per ogni modifica ai media.

## Localizzazione

Il README inglese è canonico. Le traduzioni stanno in [`docs/i18n/`](./) e sono indicizzate in [`README-INDEX.md`](README-INDEX.md). Mantieni comandi, percorsi, nomi propri, numeri, link e affermazioni misurate sincronizzati con quel file; quando i documenti divergono, vince quello inglese.

## Crediti

Vedi [CREDITS.md](../../CREDITS.md) per il registro multimediale effettivo a quattro livelli e i documenti di provenienza che promuove. I suoi termini specifici per asset prevalgono sulla licenza del codice per grafica, audio, texture e modelli.

## Licenza

Il codice sorgente è distribuito sotto [Apache License 2.0](../../LICENSE); le note di modifica sono registrate in [NOTICE](../../NOTICE). I file multimediali non sono coperti da Apache-2.0 e restano regolati da [CREDITS.md](../../CREDITS.md).
