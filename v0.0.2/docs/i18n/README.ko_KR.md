<div align="center">

# HOLLOWMERE
**물에 잠긴 둑길을 건너 Barrow Knight를 패링하고 ossuary로 내려가는 컴팩트 브라우저 액션 RPG.**

[![License](https://img.shields.io/badge/Code-Apache_2.0-blue.svg)](../../LICENSE)
[![Three.js](https://img.shields.io/badge/Three.js-0.169.0-black.svg)](../../package-lock.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6.svg)](../../package-lock.json)
[![Vite](https://img.shields.io/badge/Vite-6.4.3-646CFF.svg)](../../package-lock.json)
[![Tests](https://img.shields.io/badge/tests-54%20passed-brightgreen.svg)](#개발)

[English](../../README.md) · **한국어** · [日本語](README.ja_JP.md) · [简体中文](README.zh_CN.md) · [繁體中文](README.zh_TW.md) · [Español](README.es.md) · [Deutsch](README.de_DE.md) · [Français](README.fr_FR.md) · [Português (Brasil)](README.pt_BR.md) · [Русский](README.ru_RU.md) · [Italiano](README.it_IT.md) · [Bahasa Indonesia](README.id_ID.md) · [Türkçe](README.tr_TR.md)

[지금 플레이](https://hollowmere-two.vercel.app/) · [빠른 시작](#빠른-시작) · [아키텍처](#아키텍처) · [크레딧](../../CREDITS.md)

![Hollowmere — The Drowned Ossuary](../screenshots/hero.png)
</div>

> 이 문서는 [영어 원본](../../README.md)의 번역본입니다. 불일치할 경우 영어본이 우선합니다.

> [!IMPORTANT]
> Apache-2.0은 소스코드만 다룹니다. 미디어 에셋은 [CREDITS.md](../../CREDITS.md)의 등급과 출처 기록이 통제하며, 해당 파일에는 그 조건이 우선합니다. 목록에 없는 에셋은 자유 이용물이 아니라 미기록 상태입니다.

## 무엇인가

Hollowmere는 브라우저에서 실행되는 다크 아이소메트릭 액션 RPG 버티컬 슬라이스입니다. 근접 Reaver 또는 원거리 Vessel을 골라 세 개의 조우 구역을 정리하고, 2단계 Barrow Knight를 쓰러뜨린 뒤 Drowned Ossuary로 내려갑니다. 전투, 성장, 체크포인트, 패링, 네 개의 relic 장비 시스템은 모두 결정론적 고정 스텝 시뮬레이션 안에서 실행되고 Three.js는 그 상태를 소유하지 않고 렌더링만 합니다. 완전한 상용 게임이 아니라 작지만 끝까지 플레이할 수 있는 슬라이스입니다. 존 2개, 보스 1명이며 착용할 relic 선택 외의 메타 성장은 없습니다.

## 하이라이트

- 시드 RNG와 두 클래스의 스크립트 전체 플레이 bot을 갖춘 결정론적 60 Hz 시뮬레이션.
- 이 공개 스냅샷에서 실측한 Vitest 테스트 2개 파일, 54개 통과.
- 조우 구역 3개, 보스를 포함한 적 종류 4종, relic 4개와 결정론적 보스 보상.
- 이산 패링(`F`): 유효 창 0.22초, 재사용 대기 0.9초, 공격자 경직 0.55초. posture 게이지가 없어 읽기 한 번이 정확히 일격만큼의 값을 가집니다.
- 버전형 로컬 저장 데이터: v1, v2 스키마를 읽어 현재 v3로 이관합니다.
- 키보드/마우스와 coarse-pointer 터치 조작, 포커스 이탈 일시정지, 음소거, 줌, 모션 감소 설정 대응.
- 스크린샷 게이트로 캡처한 표준 브라우저 fixture 10개, 콘솔 및 페이지 오류 0건. 시뮬레이션이 멈추면 실패하는 liveness probe 포함.
- 서드파티 미디어 payload 62개: 캐릭터 15개, 환경 27개, 오디오 11개, 파티클 텍스처 9개. 모두 [CREDITS.md](../../CREDITS.md)에 CC0 기록과 SHA-256을 보유.
- 선별한 CC0 모델·텍스처·샘플과 함께 프로시저럴 지오메트리, VFX, 합성 오디오 fallback을 유지하므로 payload 로드가 실패해도 슬라이스는 계속 동작합니다.

## 스크린샷

| Barrow Knight와 맞선 Vessel | Barrow Knight의 내려찍기 예고 |
|---|---|
| ![Barrow Knight가 접근하는 동안 Hollowmere Causeway에서 시전하는 Vessel](../screenshots/causeway-vessel.png) | ![둑길에서 예고 동작과 함께 내려찍기를 준비하는 Barrow Knight](../screenshots/barrow-knight.png) |

| 퍼펙트 패링 | Relics of the Mere |
|---|---|
| ![Barrow Knight를 상대로 퍼펙트 패링에 성공한 Reaver](../screenshots/perfect-parry.png) | ![Barrow Heart를 장착한 relic 4개 장비 화면](../screenshots/relic-inventory.png) |

다섯 이미지는 모두 `npm run shots`와 `npm run relic-qa`의 무편집 캡처이며, 가로 1280 px로 축소하고 [CREDITS.md](../../CREDITS.md)에 hash를 기록했습니다.

## 플레이

현재 웹 빌드는 [hollowmere-two.vercel.app](https://hollowmere-two.vercel.app/)에서 플레이할 수 있습니다. 진행 상황은 브라우저 `localStorage`에 저장되며, 새 여정을 선택하면 선택된 저장 슬롯을 교체합니다.

데스크톱 조작:

| 입력 | 동작 |
|---|---|
| `WASD` / 방향키 | 카메라 기준 이동 |
| 마우스 | 조준 |
| 마우스 왼쪽 버튼 | 기본 공격 |
| `Q` | Cleave / Frost Nova |
| `F` | 패링 |
| `Space` | 구르기 회피 |
| `1` 또는 `R` | Flask |
| `E` | Shrine 점화 |
| `Tab` | Relic 장비 열기 |
| `Esc` | 일시정지 / 패널 닫기 |
| `M` / `V` / 휠 | 음소거 / FPS 표시 / 줌 |

터치 기기에는 이동 스틱과 함께 공격 조준, skill, parry, dodge, flask, shrine, pause, relic 버튼이 표시됩니다.

## 빠른 시작

전제조건은 Node.js와 npm입니다. 아래 명령은 Node.js `v26.3.1`, npm `11.16.0`에서 검증했습니다.

```bash
git clone <your-fork-url> hollowmere
cd hollowmere
npm ci
npm run dev
```

Vite가 출력한 로컬 URL을 여세요. 계정, 데이터베이스, 환경 파일은 필요하지 않습니다.

## 아키텍처

```mermaid
flowchart LR
  I[키보드, 마우스, 터치 또는 bot] --> S[60 Hz 결정론적 시뮬레이션]
  C[데이터 계약과 시드 RNG] --> S
  S --> E[상태와 이벤트]
  E --> R[Three.js 렌더러와 HUD]
  E --> A[샘플 및 synth 오디오]
  S <--> V[버전형 로컬 저장]
  F[Fixture 쿼리 파라미터] --> S
  F --> R
```

이 분리가 핵심 설계 결정입니다. `src/sim/`은 DOM에 의존하지 않고 전투, 충돌, 조우, 성장, 저장, 아이템, bot 결정을 담당하며 Three.js를 import하지 않습니다. `src/render/`는 모델, 보간, VFX, HUD, 오디오를 위해 시뮬레이션 상태와 틱별 이벤트 목록을 소비하고 절대 되쓰지 않습니다. `src/main.ts`의 shell은 입력, 고정 스텝 accumulator 루프, 메뉴, 저장 슬롯, QA fixture를 담당합니다.

이 구조에서 두 가지 결과가 테스트 가능성을 만듭니다. 첫째, 방어 판정은 `evade | parry | hit`를 반환하는 단일 authoritative 함수이므로 회피 i-frame, 패링 창, 피격 후 무적이 렌더러와 규칙 사이에서 어긋날 수 없습니다. 둘째, 시각 전용 RNG가 불꽃과 파편을 구동하며 authoritative 상태로 되돌아가지 않으므로, 같은 시드는 동일하게 재생되면서도 표현은 매번 살아 있습니다. Fixture 쿼리 파라미터는 명명된 10개 상태 중 하나로 시뮬레이션을 직접 시드하며, 덕분에 헤드리스 브라우저가 보스 2단계까지 플레이하지 않고도 그 장면을 촬영할 수 있습니다.

## 프로젝트 구성

```text
src/
  sim/                 결정론적 규칙, 콘텐츠, RNG, bot, 아이템
    sim.ts             고정 스텝 tick, 방어 판정, 이벤트
    content.ts         튜닝 계약, 적, 조우 구역, 장애물
    items.ts           relic 4개와 장비 효과
    bot.ts             스크립트 전체 플레이 결정 정책
    rng.ts             시뮬레이션이 쓰는 시드 생성기
  render/              Three.js 장면, 모델, HUD, VFX, 오디오
  main.ts              브라우저 shell, 입력, 저장, fixture
public/
  models/              선별한 CC0 캐릭터 및 환경 payload
  textures/fx/         스킬과 타격용 선별 CC0 파티클 텍스처
  audio/               선별한 CC0 ambient 및 SFX
tests/                 결정론 시뮬레이션 및 VFX lifecycle 테스트
tools/                 shot.mjs, relic-qa.mjs, mobile-qa.mjs 브라우저 probe
docs/
  screenshots/         이 README가 쓰는 검증된 캡처
  i18n/                README 번역 세트와 인덱스
index.html             게임 UI 및 터치 조작 shell
```

## 제작 방식

이 슬라이스는 손으로만 만들거나 단일 프롬프트로 만든 것이 아니라 AI-증강 오너 워크플로로 제작했고, 그 과정이 레포지토리에 남아 있습니다.

- **에이전트 릴레이.** 작업은 Codex ↔ Claude 릴레이를 통과했습니다. 한 에이전트가 경계가 분명한 레인을 구현하거나 감사하고, 두 번째 에이전트가 동작과 증거를 교차 확인하며, 오너가 실제 플레이 판단을 제공합니다. 릴레이의 감사 산출물은 요약해 버리지 않고 [`docs/CODEX_AUX_REVIEW_2026-07-28.md`](../CODEX_AUX_REVIEW_2026-07-28.md)와 [`docs/CODEX_ASSET_RESEARCH_2026-07-28.md`](../CODEX_ASSET_RESEARCH_2026-07-28.md)에 보존했습니다.
- **의견보다 결정론 게이트 먼저.** `src/sim/`이 DOM에 의존하지 않으므로 54개 테스트가 전투, 이관, 조우 결과를 밀리초 단위로 정확히 단정할 수 있습니다. 에이전트는 `src/sim/content.ts`의 데이터 계약을 통해서만 튜닝을 바꿀 수 있어, 회귀가 감각 논쟁이 아니라 실패한 단정으로 드러납니다.
- **스크린샷 QA probe.** `tools/shot.mjs`는 헤드리스 브라우저로 fixture 10개를 순회하고, 콘솔 또는 페이지 오류가 하나라도 있으면 실패하며, 이어서 warmup 후 표본을 재어 tick 카운터가 오르지 않으면 실패하는 liveness probe를 실행합니다. 이 probe가 테스트로는 볼 수 없는 실패 양태, 즉 시뮬레이션이 죽은 채 정지 화면만 렌더링되는 상태를 잡아냅니다. `tools/relic-qa.mjs`와 `tools/mobile-qa.mjs`는 같은 방식으로 장비, 저장, 키보드, 터치 여정을 덮습니다.
- **에셋 라이선스 게이팅.** 미디어 반입은 fail-closed입니다. 출처 URL, 라이선스 문구, 출처가 Git 레포지토리인 경우 동결한 upstream commit, SHA-256 digest를 기록한 뒤에만 파일을 실을 수 있습니다. 디렉터리별 `PROVENANCE.md`와 [`docs/CODEX_ASSET_SHA256_2026-07-28.txt`](../CODEX_ASSET_SHA256_2026-07-28.txt)가 원자료이고, [CREDITS.md](../../CREDITS.md)가 그것으로 만든 실효 원장입니다.
- **퍼블리케이션 게이트.** 이 README는 손으로 관리하는 산문이 아닙니다. 이 문서의 모든 수치 주장은 퍼블리케이션 claims 게이트의 명령으로 다시 산출됩니다. 디렉터리별 에셋 수, 테스트 파일 수, 원장 행 수, 번역 수, 섹션 수가 대상이며, 하나라도 트리와 어긋나면 퍼블리케이션이 중단됩니다.

## 개발

```bash
npm run test       # 결정론 및 VFX 테스트 54개
npm run build      # TypeScript 검사 + Vite production build
npm run shots      # 표준 캡처 10개 + 브라우저 오류 및 liveness probe
npm run relic-qa   # relic/save/keyboard/parry 브라우저 여정
npm run gate       # test + build + 두 브라우저 QA suite
```

`npm run shots`는 `vite preview`로 `dist/`를 서브하므로 먼저 빌드가 필요합니다. `npm run gate`는 이미 올바른 순서로 실행합니다.

브라우저 suite는 strict-port preview server를 시작합니다. 포트 `4179` 또는 `4181`이 사용 중이면 `SHOT_PORT=4192 RELIC_QA_PORT=4193 npm run gate`처럼 사용하지 않는 포트를 지정하세요. [WHATWG 차단 포트 목록](https://fetch.spec.whatwg.org/#port-blocking)의 포트는 피해야 합니다. `4190`(ManageSieve)은 차단되어 있어 헤드리스 브라우저가 그 포트의 preview server에 접속할 수 없습니다.

QA query parameter는 `?seed=N`, `?save=slot`, `?fresh=1`, `?bot=1`, `?class=reaver|vessel`, `?fixture=p1|p2|p3|boss|bossrush|bossp2|inventory|victory|death|z2`, `?mute=1`, `?nofps=1`, `?touch=1`입니다. `window.__hm`은 제한된 probe를 위해 현재 시뮬레이션, mode, FPS, version을 노출합니다.

기여 시 가능하면 data contract에서 튜닝하고, 동작 변경에는 결정론 regression test를 추가하고, `npm run gate`를 실행하세요. 미디어가 바뀌면 [CREDITS.md](../../CREDITS.md)와 hash ledger도 갱신해야 합니다.

## 현지화

영어 README가 정본입니다. 번역은 [`docs/i18n/`](./)에 있고 [`README-INDEX.md`](README-INDEX.md)에 정리되어 있습니다. 명령, 경로, 고유명사, 숫자, 링크, 실측 주장을 영어본과 동일하게 유지하세요.

## 크레딧

실효적인 4단계 미디어 원장과 기존 provenance 문서 링크는 [CREDITS.md](../../CREDITS.md)에 있습니다. 아트, 오디오, 텍스처, 모델에는 에셋별 조건이 코드 라이선스보다 우선합니다.

## 라이선스

소스코드는 [Apache License 2.0](../../LICENSE)으로 제공되며 수정 고지는 [NOTICE](../../NOTICE)에 기록됩니다. 미디어 파일에는 Apache-2.0이 적용되지 않으며 [CREDITS.md](../../CREDITS.md)의 조건을 따릅니다.
