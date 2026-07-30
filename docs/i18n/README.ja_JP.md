<div align="center">

# HOLLOWMERE
**水没した土手道を進み、Barrow Knightをパリィし、納骨堂へ降りるコンパクトなブラウザ向けアクションRPG。**

[![License](https://img.shields.io/badge/Code-Apache_2.0-blue.svg)](../../LICENSE)
[![Three.js](https://img.shields.io/badge/Three.js-0.169.0-black.svg)](../../package-lock.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6.svg)](../../package-lock.json)
[![Vite](https://img.shields.io/badge/Vite-6.4.3-646CFF.svg)](../../package-lock.json)
[![Tests](https://img.shields.io/badge/tests-54%20passed-brightgreen.svg)](#開発)

[English](../../README.md) · [한국어](README.ko_KR.md) · **日本語** · [简体中文](README.zh_CN.md) · [繁體中文](README.zh_TW.md) · [Español](README.es.md) · [Deutsch](README.de_DE.md) · [Français](README.fr_FR.md) · [Português (Brasil)](README.pt_BR.md) · [Русский](README.ru_RU.md) · [Italiano](README.it_IT.md) · [Bahasa Indonesia](README.id_ID.md) · [Türkçe](README.tr_TR.md)

[今すぐプレイ](https://hollowmere-two.vercel.app/) · [クイックスタート](#クイックスタート) · [アーキテクチャ](#アーキテクチャ) · [クレジット](../../CREDITS.md)

![Hollowmere — The Drowned Ossuary](../screenshots/hero.png)
</div>

> この文書は[英語原文](../../README.md)の翻訳です。内容が一致しない場合は英語版が優先されます。

> [!IMPORTANT]
> Apache-2.0が対象とするのはソースコードだけです。メディア素材には[CREDITS.md](../../CREDITS.md)の区分と出典記録が適用され、該当ファイルではそれらが優先されます。未掲載の素材は自由利用可能なのではなく、未記録です。

## これは何か

Hollowmereはブラウザで動くダークなアイソメトリック・アクションRPGのバーティカルスライスです。近接型のReaverか遠隔型のVesselを選び、三つの遭遇エリアを突破し、二段階のBarrow Knightを倒してDrowned Ossuaryへ降ります。戦闘、成長、チェックポイント、パリィ、四つのrelic装備システムはすべて決定論的な固定ステップ・シミュレーションの内側で動き、Three.jsはその状態を所有せず描画のみを行います。完成した商用ゲームではなく、小規模ながら最後まで遊べるスライスです。ゾーンは2つ、ボスは1体で、装備するrelicの選択以外のメタ成長はありません。

## ハイライト

- シード付きRNGと両クラスのスクリプト式フルプレイbotを備えた決定論的60 Hzシミュレーション。
- この公開スナップショットで実測したVitest 2ファイル、54テスト合格。
- 遭遇エリア3個、ボスを含む敵の種類4種、relic 4個と決定論的なボス報酬。
- 離散的なパリィ（`F`）：有効時間0.22秒、クールダウン0.9秒、攻撃側のスタガー0.55秒。posture ゲージがないため、読み勝ちの価値はちょうど一撃分です。
- バージョン付きローカルセーブ：v1とv2のスキーマを読み込み、現行のv3へ移行します。
- キーボード/マウスとcoarse-pointerタッチ操作、フォーカス喪失時の一時停止、ミュート、ズーム、モーション低減への対応。
- スクリーンショットゲートで取得した標準ブラウザfixture 10個、コンソール/ページエラー0件。シミュレーションが停止すると失敗するliveness probeも実行します。
- サードパーティ製メディアpayload 62ファイル：キャラクター15、環境27、音声11、パーティクルテクスチャ9。すべて[CREDITS.md](../../CREDITS.md)にCC0記録とSHA-256付き。
- 厳選したCC0モデル、テクスチャ、サンプルに加え、プロシージャルなジオメトリ、VFX、合成音声fallbackも維持しているため、payloadの読み込みに失敗してもスライスは動作します。

## スクリーンショット

| Barrow Knightと対峙するVessel | Barrow Knightのスラム予兆 |
|---|---|
| ![Barrow Knightが迫るなかHollowmere Causewayで詠唱するVessel](../screenshots/causeway-vessel.png) | ![土手道で予兆を出しつつスラムを溜めるBarrow Knight](../screenshots/barrow-knight.png) |

| パーフェクトパリィ | Relics of the Mere |
|---|---|
| ![Barrow Knightに対してパーフェクトパリィを成立させたReaver](../screenshots/perfect-parry.png) | ![Barrow Heartを装備したrelic 4個の装備画面](../screenshots/relic-inventory.png) |

5枚はいずれも`npm run shots`と`npm run relic-qa`の無編集キャプチャで、横1280 pxに縮小し[CREDITS.md](../../CREDITS.md)にhashを記録しています。

## プレイ方法

現在のウェブビルドは[hollowmere-two.vercel.app](https://hollowmere-two.vercel.app/)で遊べます。進行状況はブラウザの`localStorage`に保存され、新しい旅を選ぶと選択中のセーブスロットを置き換えます。

デスクトップ操作:

| 入力 | 動作 |
|---|---|
| `WASD` / 方向キー | カメラ基準の移動 |
| マウス | 照準 |
| マウス左ボタン | 通常攻撃 |
| `Q` | Cleave / Frost Nova |
| `F` | パリィ |
| `Space` | ドッジロール |
| `1` または `R` | Flask |
| `E` | Shrine点火 |
| `Tab` | Relic装備を開く |
| `Esc` | 一時停止 / パネルを閉じる |
| `M` / `V` / ホイール | ミュート / FPS表示 / ズーム |

タッチ端末では移動スティックに加えて、攻撃照準、skill、parry、dodge、flask、shrine、pause、relicのボタンが表示されます。

## クイックスタート

前提条件はNode.jsとnpmです。以下のコマンドはNode.js `v26.3.1`、npm `11.16.0`で検証しました。

```bash
git clone <your-fork-url> hollowmere
cd hollowmere
npm ci
npm run dev
```

Viteが表示するローカルURLを開いてください。アカウント、データベース、環境ファイルは不要です。

## アーキテクチャ

```mermaid
flowchart LR
  I[キーボード, マウス, タッチ または bot] --> S[60 Hz 決定論的シミュレーション]
  C[データ契約とシードRNG] --> S
  S --> E[状態とイベント]
  E --> R[Three.jsレンダラーとHUD]
  E --> A[サンプルとsynth音声]
  S <--> V[バージョン付きローカルセーブ]
  F[Fixtureクエリパラメータ] --> S
  F --> R
```

この分離が要となる設計判断です。`src/sim/`はDOMに依存せず、戦闘、衝突、遭遇、成長、セーブ、アイテム、bot判断を担当し、Three.jsをimportしません。`src/render/`はモデル、補間、VFX、HUD、音声のためにシミュレーション状態とtickごとのイベント列を消費し、書き戻しは一切行いません。`src/main.ts`のshellは入力、固定ステップaccumulatorループ、メニュー、セーブスロット、QA fixtureを担当します。

この構造から二つの帰結が生まれ、テスト可能性を支えます。第一に、防御判定は`evade | parry | hit`を返す単一のauthoritative関数なので、回避i-frame、パリィ受付、被弾後の無敵がレンダラーとルールで食い違うことがありません。第二に、視覚専用RNGが火花や破片を駆動し、authoritativeな状態へは戻らないため、同じシードは同一に再生されつつ演出は毎回生きています。Fixtureクエリパラメータは名前付きの10状態のいずれかへ直接シードするので、ヘッドレスブラウザはボス第2段階までプレイせずにその場面を撮影できます。

## プロジェクト構成

```text
src/
  sim/                 決定論的ルール、コンテンツ、RNG、bot、アイテム
    sim.ts             固定ステップtick、防御判定、イベント
    content.ts         チューニング契約、敵、遭遇エリア、障害物
    items.ts           relic 4個と装備効果
    bot.ts             スクリプト式フルプレイの判断ポリシー
    rng.ts             シミュレーションが使うシード生成器
  render/              Three.jsシーン、モデル、HUD、VFX、音声
  main.ts              ブラウザshell、入力、セーブ、fixture
public/
  models/              厳選したCC0キャラクター/環境payload
  textures/fx/         スキルと打撃用の厳選CC0パーティクルテクスチャ
  audio/               厳選したCC0 ambientとSFX
tests/                 決定論シミュレーションとVFX lifecycleテスト
tools/                 shot.mjs、relic-qa.mjs、mobile-qa.mjsのブラウザprobe
docs/
  screenshots/         このREADMEが使う検証済みキャプチャ
  i18n/                README翻訳セットとインデックス
index.html             ゲームUIとタッチ操作shell
```

## 制作方法

このスライスは手作業だけでも単一プロンプトでもなく、AIで拡張したオーナーワークフローで制作しました。その過程はリポジトリに残っています。

- **エージェントリレー。** 作業はCodex ↔ Claudeリレーを通ります。一方のエージェントが範囲を限定したレーンを実装または監査し、二番目のエージェントが挙動と証拠を相互確認し、オーナーがプレイ判断を与えます。リレーの監査結果は要約して捨てず、[`docs/CODEX_AUX_REVIEW_2026-07-28.md`](../CODEX_AUX_REVIEW_2026-07-28.md)と[`docs/CODEX_ASSET_RESEARCH_2026-07-28.md`](../CODEX_ASSET_RESEARCH_2026-07-28.md)に保存しています。
- **意見の前に決定論ゲート。** `src/sim/`がDOMに依存しないため、54件のテストが戦闘、移行、遭遇の結果をミリ秒単位で厳密に検証できます。エージェントは`src/sim/content.ts`のデータ契約経由でしかチューニングを変更できず、回帰は感覚の議論ではなく失敗したアサーションとして現れます。
- **スクリーンショットQA probe。** `tools/shot.mjs`はヘッドレスブラウザで10個のfixtureを巡回し、コンソールまたはページのエラーが一つでもあれば失敗し、その後warmupと標本測定によりtickカウンタが伸びなければ失敗するliveness probeを実行します。このprobeこそが、テストでは見えない失敗、つまりシミュレーションが死んだまま静止画を描き続ける状態を捕まえます。`tools/relic-qa.mjs`と`tools/mobile-qa.mjs`は同じ方式で装備、セーブ、キーボード、タッチの経路を覆います。
- **アセットのライセンスゲート。** メディアの受け入れはfail-closedです。出典URL、ライセンス文、出典がGitリポジトリなら固定したupstream commit、そしてSHA-256 digestを記録してから初めてファイルを同梱できます。ディレクトリごとの`PROVENANCE.md`と[`docs/CODEX_ASSET_SHA256_2026-07-28.txt`](../CODEX_ASSET_SHA256_2026-07-28.txt)が一次資料で、[CREDITS.md](../../CREDITS.md)はそれらから構築した実効台帳です。
- **公開ゲート。** このREADMEは手で維持する文章ではありません。ページ上の数値主張はすべて公開claimsゲートのコマンドで再算出されます。ディレクトリ別アセット数、テストファイル数、台帳行数、翻訳数、セクション数が対象で、いずれかがツリーと一致しなくなると公開は中断します。

## 開発

```bash
npm run test       # 決定論/VFXテスト54個
npm run build      # TypeScriptチェック + Vite production build
npm run shots      # 標準キャプチャ10個 + ブラウザエラー/liveness probe
npm run relic-qa   # relic/save/keyboard/parryのブラウザjourney
npm run gate       # test + build + 二つのブラウザQA suite
```

`npm run shots`は`vite preview`で`dist/`を配信するため、先にビルドが必要です。`npm run gate`は既に正しい順序で実行します。

ブラウザsuiteはstrict-port preview serverを起動します。ポート`4179`または`4181`が使用中なら、`SHOT_PORT=4192 RELIC_QA_PORT=4193 npm run gate`のように未使用ポートを指定してください。[WHATWGのブロックポート一覧](https://fetch.spec.whatwg.org/#port-blocking)にあるポートは避けます。`4190`（ManageSieve）はブロックされており、ヘッドレスブラウザはそのポートのpreview serverへ到達できません。

QA query parameterは`?seed=N`、`?save=slot`、`?fresh=1`、`?bot=1`、`?class=reaver|vessel`、`?fixture=p1|p2|p3|boss|bossrush|bossp2|inventory|victory|death|z2`、`?mute=1`、`?nofps=1`、`?touch=1`です。`window.__hm`は限定的なprobe向けに現在のsimulation、mode、FPS、versionを公開します。

コントリビューションでは可能な限りdata contractで調整し、動作変更には決定論的regression testを追加し、`npm run gate`を実行してください。メディアを変更した場合は[CREDITS.md](../../CREDITS.md)とhash ledgerも更新します。

## ローカライズ

英語READMEが正本です。翻訳は[`docs/i18n/`](./)にあり、[`README-INDEX.md`](README-INDEX.md)に一覧化されています。コマンド、パス、固有名詞、数値、リンク、実測した主張を英語版と同期してください。

## クレジット

有効な4段階のメディア台帳と既存provenance文書へのリンクは[CREDITS.md](../../CREDITS.md)にあります。アート、音声、テクスチャ、モデルには素材固有の条件がコードライセンスより優先されます。

## ライセンス

ソースコードは[Apache License 2.0](../../LICENSE)で提供され、変更通知は[NOTICE](../../NOTICE)に記録されています。メディアファイルにはApache-2.0は適用されず、[CREDITS.md](../../CREDITS.md)の条件に従います。
