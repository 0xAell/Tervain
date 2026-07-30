<div align="center">

# HOLLOWMERE
**Traversez une chaussée noyée, parez le Barrow Knight et descendez dans l’ossuaire dans ce RPG d’action compact pour navigateur.**

[![License](https://img.shields.io/badge/Code-Apache_2.0-blue.svg)](../../LICENSE)
[![Three.js](https://img.shields.io/badge/Three.js-0.169.0-black.svg)](../../package-lock.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6.svg)](../../package-lock.json)
[![Vite](https://img.shields.io/badge/Vite-6.4.3-646CFF.svg)](../../package-lock.json)
[![Tests](https://img.shields.io/badge/tests-54%20passed-brightgreen.svg)](#développement)

[English](../../README.md) · [한국어](README.ko_KR.md) · [日本語](README.ja_JP.md) · [简体中文](README.zh_CN.md) · [繁體中文](README.zh_TW.md) · [Español](README.es.md) · [Deutsch](README.de_DE.md) · **Français** · [Português (Brasil)](README.pt_BR.md) · [Русский](README.ru_RU.md) · [Italiano](README.it_IT.md) · [Bahasa Indonesia](README.id_ID.md) · [Türkçe](README.tr_TR.md)

[Jouer](https://hollowmere-two.vercel.app/) · [Démarrage rapide](#démarrage-rapide) · [Architecture](#architecture) · [Crédits](../../CREDITS.md)

![Hollowmere — The Drowned Ossuary](../screenshots/hero.png)
</div>

> Ce document est une traduction de [l’original anglais](../../README.md). En cas de divergence, la version anglaise prévaut.

> [!IMPORTANT]
> Apache-2.0 couvre uniquement le code source. Les médias sont régis par les niveaux et les sources consignés dans [CREDITS.md](../../CREDITS.md), qui prévalent pour ces fichiers. Un média absent de la liste n’est pas libre d’utilisation : il n’est pas encore documenté.

## Présentation

Hollowmere est un vertical slice de RPG d’action isométrique sombre jouable dans un navigateur. Choisissez le Reaver de mêlée ou le Vessel à distance, nettoyez trois zones de rencontre, brisez le Barrow Knight en deux phases puis descendez dans le Drowned Ossuary. Le combat, la progression, les points de contrôle, le parry et le système d’équipement à quatre relics reposent entièrement sur une simulation déterministe à pas fixe ; Three.js affiche cet état sans le posséder. Il s’agit d’un slice compact et terminable, pas d’un jeu commercial complet : deux zones, un boss et aucune méta-progression au-delà du relic que vous portez.

## Points forts

- Simulation déterministe à 60 Hz, RNG avec graine et bots de parcours complet pour les deux classes.
- 54 tests Vitest réussis dans deux fichiers, mesurés sur ce snapshot public.
- Trois zones de rencontre, quatre types d’ennemis dont le boss, et quatre relics avec une récompense de boss déterministe.
- Un parry discret (`F`) : fenêtre de 0,22 s, recharge de 0,9 s et 0,55 s de stagger sur l’attaquant. Sans jauge de posture, une lecture vaut exactement un coup.
- Sauvegarde locale versionnée : les schémas v1 et v2 sont chargés puis migrés vers le v3 actuel.
- Clavier/souris et commandes tactiles coarse-pointer, pause à la perte du focus, mode muet, zoom et rendu sensible à la réduction des animations.
- 10 fixtures canoniques capturées par le gate de screenshots, avec zéro erreur de console ou de page, plus un probe de liveness qui échoue si la simulation n’avance plus.
- 62 fichiers média payload tiers : 15 de personnages, 27 d’environnement, 11 audio et 9 textures de particules ; tous disposent d’un enregistrement CC0 et d’un SHA-256 dans [CREDITS.md](../../CREDITS.md).
- Géométrie, VFX et audio synthétisé fallback procéduraux conservés aux côtés des modèles, textures et samples CC0 sélectionnés, afin que le slice tourne même si un payload ne se charge pas.

## Captures d’écran

| Le Vessel face au Barrow Knight | Le télégraphe du slam du Barrow Knight |
|---|---|
| ![Le Vessel incante sur Hollowmere Causeway tandis que le Barrow Knight approche](../screenshots/causeway-vessel.png) | ![Le Barrow Knight prépare un slam télégraphié sur la chaussée](../screenshots/barrow-knight.png) |

| Un parry parfait | Relics of the Mere |
|---|---|
| ![Le Reaver réussit un parry parfait contre le Barrow Knight](../screenshots/perfect-parry.png) | ![L’écran d’équipement des quatre relics avec Barrow Heart équipé](../screenshots/relic-inventory.png) |

Les cinq images sont des captures non retouchées de `npm run shots` et `npm run relic-qa`, réduites à 1280 px de large et enregistrées avec leur hash dans [CREDITS.md](../../CREDITS.md).

## Jouer

Jouez au build web actuel sur [hollowmere-two.vercel.app](https://hollowmere-two.vercel.app/). La progression est stockée dans le `localStorage` du navigateur ; démarrer un nouveau voyage remplace l’emplacement de sauvegarde sélectionné.

Commandes bureau :

| Entrée | Action |
|---|---|
| `WASD` / flèches | Déplacement relatif à la caméra |
| Souris | Visée |
| Clic gauche | Attaque de base |
| `Q` | Cleave / Frost Nova |
| `F` | Parry |
| `Space` | Roulade d’esquive |
| `1` ou `R` | Flask |
| `E` | Allumer un shrine |
| `Tab` | Ouvrir l’équipement relic |
| `Esc` | Pause / fermer un panneau |
| `M` / `V` / molette | Muet / overlay FPS / zoom |

Les appareils tactiles reçoivent un stick de déplacement flottant ainsi que des boutons de visée, skill, parry, dodge, flask, shrine, pause et relic.

## Démarrage rapide

Prérequis : Node.js et npm. Les commandes ci-dessous ont été vérifiées avec Node.js `v26.3.1` et npm `11.16.0`.

```bash
git clone <your-fork-url> hollowmere
cd hollowmere
npm ci
npm run dev
```

Ouvrez l’URL locale affichée par Vite. Aucun compte, base de données ou fichier d’environnement n’est requis.

## Architecture

```mermaid
flowchart LR
  I[Clavier, souris, tactile ou bot] --> S[Simulation déterministe à 60 Hz]
  C[Contrats de données et RNG avec graine] --> S
  S --> E[État et événements]
  E --> R[Renderer Three.js et HUD]
  E --> A[Audio samples et synth]
  S <--> V[Sauvegarde locale versionnée]
  F[Paramètres de fixture] --> S
  F --> R
```

La séparation est la décision porteuse. `src/sim/` est sans DOM et possède le combat, les collisions, les rencontres, la progression, la sauvegarde, les objets et les décisions du bot ; il n’importe jamais Three.js. `src/render/` consomme l’état de la simulation et la liste d’événements par tick pour les modèles, l’interpolation, les VFX, le HUD et l’audio, et n’écrit jamais en retour. Le shell de `src/main.ts` gère l’entrée, la boucle à pas fixe avec accumulateur, les menus, les emplacements de sauvegarde et les fixtures de QA.

Deux conséquences rendent le slice testable. D’abord, la résolution de défense est une unique fonction authoritative qui renvoie `evade | parry | hit`, si bien que les i-frames d’esquive, la fenêtre de parry et l’invulnérabilité après coup ne peuvent pas diverger entre le renderer et les règles. Ensuite, un RNG purement visuel anime étincelles et débris et ne revient jamais dans l’état authoritative : la même graine se rejoue à l’identique alors que la présentation reste vivante. Les paramètres de fixture amorcent la simulation directement dans l’un des dix états nommés, ce qui permet à un navigateur headless de photographier la deuxième phase du boss sans y parvenir en jouant.

## Organisation du projet

```text
src/
  sim/                 règles déterministes, contenu, RNG, bot, objets
    sim.ts             tick à pas fixe, résolution de défense, événements
    content.ts         contrats de tuning, ennemis, zones, obstacles
    items.ts           les quatre relics et les effets d’équipement
    bot.ts             politique de décision pour un parcours complet
    rng.ts             générateur à graine utilisé par la simulation
  render/              scène Three.js, modèles, HUD, VFX, audio
  main.ts              shell navigateur, entrée, sauvegardes, fixtures
public/
  models/              payloads CC0 sélectionnés de personnages et décors
  textures/fx/         textures de particules CC0 pour compétences et impacts
  audio/               nappes d’ambiance et SFX CC0 sélectionnés
tests/                 tests de simulation déterministe et de lifecycle VFX
tools/                 probes navigateur shot.mjs, relic-qa.mjs, mobile-qa.mjs
docs/
  screenshots/         captures vérifiées utilisées par ce README
  i18n/                ensemble de READMEs traduits et index
index.html             UI du jeu et shell de commandes tactiles
```

## Méthode de création

Ce slice a été produit avec un workflow du propriétaire augmenté par l’IA, ni à la main ni via un prompt unique, et le processus reste visible dans le dépôt.

- **Relais d’agents.** Le travail a circulé dans un relais Codex ↔ Claude : un agent implémentait ou auditait une voie délimitée, un second recoupait le comportement et les preuves, et le propriétaire apportait son jugement de jeu réel. La sortie d’audit du relais est conservée dans [`docs/CODEX_AUX_REVIEW_2026-07-28.md`](../CODEX_AUX_REVIEW_2026-07-28.md) et [`docs/CODEX_ASSET_RESEARCH_2026-07-28.md`](../CODEX_ASSET_RESEARCH_2026-07-28.md) au lieu d’être résumée.
- **Des gates déterministes avant les avis.** Comme `src/sim/` est sans DOM, 54 tests peuvent affirmer des résultats exacts de combat, de migration et de rencontre en quelques millisecondes. Les agents ne peuvent modifier le tuning que par les contrats de données de `src/sim/content.ts`, si bien qu’une régression apparaît comme une assertion en échec et non comme un débat de ressenti.
- **Probes de QA par screenshot.** `tools/shot.mjs` pilote un navigateur headless à travers 10 fixtures, échoue à la moindre erreur de console ou de page, puis lance un probe de liveness avec préchauffage et échantillonnage qui échoue si le compteur de ticks cesse de monter. C’est ce probe qui attrape la panne invisible aux tests : une scène qui affiche une image figée alors que la simulation est morte. `tools/relic-qa.mjs` et `tools/mobile-qa.mjs` couvrent de la même façon les parcours équipement, sauvegarde, clavier et tactile.
- **Gate de licence des assets.** L’intégration des médias est fail-closed. URL source, texte de licence, commit upstream figé lorsque la source est un dépôt Git et digest SHA-256 sont consignés avant qu’un fichier puisse être distribué ; les `PROVENANCE.md` par répertoire et [`docs/CODEX_ASSET_SHA256_2026-07-28.txt`](../CODEX_ASSET_SHA256_2026-07-28.txt) forment l’enregistrement brut, et [CREDITS.md](../../CREDITS.md) le registre effectif qui en découle.
- **Gates de publication.** Ce README n’est pas une prose maintenue à la main. Chaque affirmation quantitative de la page est recalculée par une commande du gate de claims de publication — comptes d’assets par répertoire, nombre de fichiers de test, lignes du registre, nombre de traductions, nombre de sections — et la publication s’interrompt dès que l’une d’elles cesse de correspondre à l’arbre.

## Développement

```bash
npm run test       # 54 tests déterministes et VFX
npm run build      # vérification TypeScript + Vite production build
npm run shots      # 10 captures canoniques + probes erreurs et liveness
npm run relic-qa   # parcours navigateur relic/save/keyboard/parry
npm run gate       # test + build + les deux suites QA navigateur
```

`npm run shots` exige un build préalable, car il sert `dist/` via `vite preview`. `npm run gate` les ordonne déjà correctement.

Les suites navigateur démarrent des preview servers en strict-port. Si les ports `4179` ou `4181` sont occupés, utilisez des ports libres, par exemple `SHOT_PORT=4192 RELIC_QA_PORT=4193 npm run gate`. Évitez les ports de la [liste WHATWG des ports bloqués](https://fetch.spec.whatwg.org/#port-blocking) : `4190` (ManageSieve) est bloqué, le navigateur headless ne peut donc pas y joindre un preview server.

Les query parameters de QA sont `?seed=N`, `?save=slot`, `?fresh=1`, `?bot=1`, `?class=reaver|vessel`, `?fixture=p1|p2|p3|boss|bossrush|bossp2|inventory|victory|death|z2`, `?mute=1`, `?nofps=1` et `?touch=1`. `window.__hm` expose la simulation, le mode, les FPS et la version actuels pour des probes délimités.

Les contributions doivent privilégier les data contracts pour les réglages, ajouter un regression test déterministe à tout changement de comportement, exécuter `npm run gate` et mettre à jour [CREDITS.md](../../CREDITS.md) ainsi que le hash ledger pour toute modification média.

## Localisation

Le README anglais est canonique. Les traductions se trouvent dans [`docs/i18n/`](./) et sont indexées dans [`README-INDEX.md`](README-INDEX.md). Gardez les commandes, chemins, noms propres, nombres, liens et affirmations mesurées synchronisés avec la version anglaise.

## Crédits

Consultez [CREDITS.md](../../CREDITS.md) pour le registre média effectif à quatre niveaux et les liens vers les documents provenance conservés. Pour l’art, l’audio, les textures et les modèles, ses conditions spécifiques prévalent sur la licence du code.

## Licence

Le code source est distribué sous [Apache License 2.0](../../LICENSE) ; les avis de modification figurent dans [NOTICE](../../NOTICE). Les médias ne sont pas couverts par Apache-2.0 et restent régis par [CREDITS.md](../../CREDITS.md).
