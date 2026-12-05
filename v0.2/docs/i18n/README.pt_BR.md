<div align="center">

# HOLLOWMERE
**Atravesse uma passagem inundada, faça parry no Barrow Knight e desça ao ossuário em um RPG de ação compacto para navegador.**

[![License](https://img.shields.io/badge/Code-Apache_2.0-blue.svg)](../../LICENSE)
[![Three.js](https://img.shields.io/badge/Three.js-0.169.0-black.svg)](../../package-lock.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6.svg)](../../package-lock.json)
[![Vite](https://img.shields.io/badge/Vite-6.4.3-646CFF.svg)](../../package-lock.json)
[![Tests](https://img.shields.io/badge/tests-54%20passed-brightgreen.svg)](#desenvolvimento)

[English](../../README.md) · [한국어](README.ko_KR.md) · [日本語](README.ja_JP.md) · [简体中文](README.zh_CN.md) · [繁體中文](README.zh_TW.md) · [Español](README.es.md) · [Deutsch](README.de_DE.md) · [Français](README.fr_FR.md) · **Português (Brasil)** · [Русский](README.ru_RU.md) · [Italiano](README.it_IT.md) · [Bahasa Indonesia](README.id_ID.md) · [Türkçe](README.tr_TR.md)

[Jogar agora](https://hollowmere-two.vercel.app/) · [Início rápido](#início-rápido) · [Arquitetura](#arquitetura) · [Créditos](../../CREDITS.md)

![Hollowmere — The Drowned Ossuary](../screenshots/hero.png)
</div>

> Este documento é uma tradução do [original em inglês](../../README.md). Em caso de divergência, a versão em inglês prevalece.

> [!IMPORTANT]
> A Apache-2.0 cobre somente o código-fonte. Os recursos de mídia são regidos pelos níveis e registros de origem em [CREDITS.md](../../CREDITS.md), que prevalecem para esses arquivos. Um recurso não listado está sem registro; isso não significa uso livre.

## O que é

Hollowmere é um vertical slice de RPG de ação isométrico e sombrio executado no navegador. Escolha o Reaver corpo a corpo ou o Vessel de longa distância, limpe três áreas de encontro, quebre o Barrow Knight de duas fases e desça ao Drowned Ossuary. Combate, progressão, checkpoints, o parry e o sistema de equipamento com quatro relics rodam inteiramente dentro de uma simulação determinística de passo fixo; Three.js renderiza esse estado sem controlá-lo. Este é um slice compacto e finalizável, não um jogo comercial completo: duas zonas, um chefe e nenhuma metaprogressão além do relic que você decide usar.

## Destaques

- Simulação determinística de 60 Hz com RNG por seed e bots de campanha completa para as duas classes.
- 54 testes Vitest aprovados em dois arquivos, medidos neste snapshot público.
- Três áreas de encontro, quatro tipos de inimigo incluindo o chefe, e quatro relics com recompensa de chefe determinística.
- Um parry discreto (`F`) com janela de 0,22 s, recarga de 0,9 s e 0,55 s de stagger no atacante — não há medidor de posture, então uma leitura vale exatamente um golpe.
- Dados locais de save versionados: os esquemas v1 e v2 são carregados e migrados para o v3 atual.
- Controles de teclado/mouse e toque coarse-pointer, pausa ao perder foco, mudo, zoom e renderização sensível a movimento reduzido.
- 10 fixtures canônicos de navegador capturados pelo gate de screenshots, com zero erros de console ou página, mais um probe de liveness que falha se a simulação parar de avançar.
- 62 arquivos de mídia payload de terceiros: 15 de personagens, 27 de ambiente, 11 de áudio e 9 de texturas de partícula; todos com registro CC0 e SHA-256 em [CREDITS.md](../../CREDITS.md).
- Geometria, VFX e áudio sintetizado fallback procedurais mantidos junto dos modelos, texturas e samples CC0 selecionados, de modo que o slice continua rodando se um payload não carregar.

## Capturas de tela

| Vessel diante do Barrow Knight | O telegrafado do golpe do Barrow Knight |
|---|---|
| ![O Vessel conjurando em Hollowmere Causeway enquanto o Barrow Knight se aproxima](../screenshots/causeway-vessel.png) | ![O Barrow Knight preparando um golpe telegrafado na passagem](../screenshots/barrow-knight.png) |

| Um parry perfeito | Relics of the Mere |
|---|---|
| ![O Reaver acertando um parry perfeito contra o Barrow Knight](../screenshots/perfect-parry.png) | ![A tela de equipamento com quatro relics e o Barrow Heart equipado](../screenshots/relic-inventory.png) |

As cinco imagens são capturas sem edição de `npm run shots` e `npm run relic-qa`, reduzidas para 1280 px de largura e com hash registrado em [CREDITS.md](../../CREDITS.md).

## Jogar

Jogue a build web atual em [hollowmere-two.vercel.app](https://hollowmere-two.vercel.app/). O progresso fica no `localStorage` do navegador; iniciar uma nova jornada substitui o slot de save selecionado.

Controles de desktop:

| Entrada | Ação |
|---|---|
| `WASD` / setas | Mover em relação à câmera |
| Mouse | Mirar |
| Botão esquerdo | Ataque básico |
| `Q` | Cleave / Frost Nova |
| `F` | Parry |
| `Space` | Rolamento de esquiva |
| `1` ou `R` | Flask |
| `E` | Acender shrine |
| `Tab` | Abrir equipamento de relics |
| `Esc` | Pausar / fechar painel |
| `M` / `V` / roda | Mudo / overlay de FPS / zoom |

Dispositivos de toque recebem um stick de movimento flutuante e botões de mira, skill, parry, dodge, flask, shrine, pause e relic.

## Início rápido

Pré-requisitos: Node.js e npm. Os comandos abaixo foram verificados com Node.js `v26.3.1` e npm `11.16.0`.

```bash
git clone <your-fork-url> hollowmere
cd hollowmere
npm ci
npm run dev
```

Abra a URL local exibida pelo Vite. Não é necessário conta, banco de dados ou arquivo de ambiente.

## Arquitetura

```mermaid
flowchart LR
  I[Teclado, mouse, toque ou bot] --> S[Simulação determinística de 60 Hz]
  C[Contratos de dados e RNG por seed] --> S
  S --> E[Estado e eventos]
  E --> R[Renderizador Three.js e HUD]
  E --> A[Áudio de samples e synth]
  S <--> V[Save local versionado]
  F[Parâmetros de fixture] --> S
  F --> R
```

A separação é a decisão que sustenta o resto. `src/sim/` não toca o DOM e é dono do combate, das colisões, dos encontros, da progressão, do save, dos itens e das decisões do bot; nunca importa Three.js. `src/render/` consome o estado da simulação e a lista de eventos por tick para modelos, interpolação, VFX, HUD e áudio, e nunca escreve de volta. O shell em `src/main.ts` cuida da entrada, do laço de passo fixo com acumulador, dos menus, dos slots de save e dos fixtures de QA.

Disso saem duas consequências que tornam o slice testável. Primeiro, a resolução de defesa é uma única função authoritative que retorna `evade | parry | hit`, então i-frames de esquiva, janela de parry e invulnerabilidade após dano não podem divergir entre renderizador e regras. Segundo, um RNG apenas visual move faíscas e detritos e nunca volta ao estado authoritative, de modo que a mesma seed se repete igual enquanto a apresentação continua viva. Os parâmetros de fixture semeiam a simulação diretamente em um de dez estados nomeados, e é isso que permite a um navegador headless fotografar a segunda fase do chefe sem chegar lá jogando.

## Estrutura do projeto

```text
src/
  sim/                 regras determinísticas, conteúdo, RNG, bot, itens
    sim.ts             tick de passo fixo, resolução de defesa, eventos
    content.ts         contratos de tuning, inimigos, áreas, obstáculos
    items.ts           os quatro relics e efeitos de equipamento
    bot.ts             política de decisão para campanha completa
    rng.ts             gerador por seed usado pela simulação
  render/              cena Three.js, modelos, HUD, VFX, áudio
  main.ts              shell do navegador, entrada, saves, fixtures
public/
  models/              payloads CC0 selecionados de personagens e ambiente
  textures/fx/         texturas de partícula CC0 para habilidades e impactos
  audio/               camas ambientes e SFX CC0 selecionados
tests/                 testes de simulação determinística e lifecycle de VFX
tools/                 probes de navegador shot.mjs, relic-qa.mjs, mobile-qa.mjs
docs/
  screenshots/         capturas verificadas usadas por este README
  i18n/                conjunto de READMEs traduzidos e índice
index.html             UI do jogo e shell de controles de toque
```

## Como foi construído

Este slice foi produzido com um fluxo do proprietário ampliado por IA, não à mão nem com um único prompt, e o processo fica visível no repositório.

- **Revezamento de agentes.** O trabalho passou por um revezamento Codex ↔ Claude: um agente implementava ou auditava uma frente delimitada, um segundo cruzava comportamento e evidências, e o proprietário fornecia o julgamento de gameplay real. A saída de auditoria do revezamento está preservada em [`docs/CODEX_AUX_REVIEW_2026-07-28.md`](../CODEX_AUX_REVIEW_2026-07-28.md) e [`docs/CODEX_ASSET_RESEARCH_2026-07-28.md`](../CODEX_ASSET_RESEARCH_2026-07-28.md) em vez de ser resumida.
- **Gates determinísticos antes de opinião.** Como `src/sim/` não toca o DOM, 54 testes podem afirmar resultados exatos de combate, migração e encontros em milissegundos. Os agentes só podem mudar tuning pelos contratos de dados em `src/sim/content.ts`, então uma regressão aparece como assertiva falhando, e não como discussão de sensação.
- **Probes de QA por screenshot.** `tools/shot.mjs` conduz um navegador headless por 10 fixtures, falha diante de qualquer erro de console ou página e depois roda um probe de liveness com aquecimento e amostragem que falha se o contador de ticks parar de subir. Esse probe pega justamente a falha que os testes não veem: uma cena que renderiza um quadro parado enquanto a simulação está morta. `tools/relic-qa.mjs` e `tools/mobile-qa.mjs` cobrem do mesmo jeito as jornadas de equipamento, save, teclado e toque.
- **Gate de licença de assets.** A entrada de mídia é fail-closed. URL de origem, texto da licença, commit upstream congelado quando a fonte é um repositório Git e um digest SHA-256 são registrados antes de um arquivo poder ser distribuído; os `PROVENANCE.md` por diretório e [`docs/CODEX_ASSET_SHA256_2026-07-28.txt`](../CODEX_ASSET_SHA256_2026-07-28.txt) são o registro bruto, e [CREDITS.md](../../CREDITS.md) é o registro efetivo construído a partir deles.
- **Gates de publicação.** Este README não é prosa mantida à mão. Cada afirmação quantitativa desta página é re-derivada por um comando no gate de claims de publicação — contagens de assets por diretório, número de arquivos de teste, linhas do registro, número de traduções, número de seções — e a publicação é abortada se qualquer uma deixar de casar com a árvore.

## Desenvolvimento

```bash
npm run test       # 54 testes determinísticos e de VFX
npm run build      # verificação TypeScript + Vite production build
npm run shots      # 10 capturas canônicas + probes de erro e liveness
npm run relic-qa   # jornadas de navegador relic/save/keyboard/parry
npm run gate       # test + build + as duas suites QA do navegador
```

`npm run shots` exige um build antes, porque serve `dist/` com `vite preview`. `npm run gate` já ordena isso corretamente.

As suites do navegador iniciam preview servers com strict-port. Se as portas `4179` ou `4181` estiverem ocupadas, use portas livres, como `SHOT_PORT=4192 RELIC_QA_PORT=4193 npm run gate`. Evite portas da [lista de portas bloqueadas do WHATWG](https://fetch.spec.whatwg.org/#port-blocking): `4190` (ManageSieve) é bloqueada, então o navegador headless não alcança um preview server ali.

Os query parameters de QA são `?seed=N`, `?save=slot`, `?fresh=1`, `?bot=1`, `?class=reaver|vessel`, `?fixture=p1|p2|p3|boss|bossrush|bossp2|inventory|victory|death|z2`, `?mute=1`, `?nofps=1` e `?touch=1`. `window.__hm` expõe simulation, mode, FPS e version atuais para probes delimitados.

Contribuições devem preferir ajustes nos data contracts, adicionar um regression test determinístico para mudanças de comportamento, executar `npm run gate` e atualizar [CREDITS.md](../../CREDITS.md) e o hash ledger quando houver mudança de mídia.

## Localização

O README em inglês é canônico. As traduções ficam em [`docs/i18n/`](./) e são indexadas em [`README-INDEX.md`](README-INDEX.md). Mantenha comandos, caminhos, nomes próprios, números, links e afirmações medidas sincronizados com a versão em inglês.

## Créditos

Consulte [CREDITS.md](../../CREDITS.md) para o registro efetivo de mídia em quatro níveis e os links para documentos provenance preservados. Para arte, áudio, texturas e modelos, os termos específicos dos assets prevalecem sobre a licença do código.

## Licença

O código-fonte é disponibilizado sob a [Apache License 2.0](../../LICENSE), com avisos de modificação em [NOTICE](../../NOTICE). Arquivos de mídia não são licenciados pela Apache-2.0 e permanecem regidos por [CREDITS.md](../../CREDITS.md).
