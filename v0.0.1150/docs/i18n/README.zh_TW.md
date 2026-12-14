<div align="center">

# HOLLOWMERE
**穿越沉沒的堤道、招架 Barrow Knight，再深入藏骨堂的精巧瀏覽器動作 RPG。**

[![License](https://img.shields.io/badge/Code-Apache_2.0-blue.svg)](../../LICENSE)
[![Three.js](https://img.shields.io/badge/Three.js-0.169.0-black.svg)](../../package-lock.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6.svg)](../../package-lock.json)
[![Vite](https://img.shields.io/badge/Vite-6.4.3-646CFF.svg)](../../package-lock.json)
[![Tests](https://img.shields.io/badge/tests-54%20passed-brightgreen.svg)](#開發)

[English](../../README.md) · [한국어](README.ko_KR.md) · [日本語](README.ja_JP.md) · [简体中文](README.zh_CN.md) · **繁體中文** · [Español](README.es.md) · [Deutsch](README.de_DE.md) · [Français](README.fr_FR.md) · [Português (Brasil)](README.pt_BR.md) · [Русский](README.ru_RU.md) · [Italiano](README.it_IT.md) · [Bahasa Indonesia](README.id_ID.md) · [Türkçe](README.tr_TR.md)

[立即遊玩](https://hollowmere-two.vercel.app/) · [快速開始](#快速開始) · [架構](#架構) · [製作人員與素材](../../CREDITS.md)

![Hollowmere — The Drowned Ossuary](../screenshots/hero.png)
</div>

> 本文件為[英文原文](../../README.md)的譯本。若兩者不一致，以英文版為準。

> [!IMPORTANT]
> Apache-2.0 僅涵蓋原始碼。媒體素材受 [CREDITS.md](../../CREDITS.md) 中的分級與來源紀錄約束，對這些檔案而言該條款具有優先效力。未列出的素材代表尚未登錄，而不是可以自由取用。

## 這是什麼

Hollowmere 是一個在瀏覽器中執行的黑暗等距視角動作 RPG 垂直切片。選擇近戰 Reaver 或遠程 Vessel，清除三個遭遇區域，擊破分為兩個階段的 Barrow Knight，然後往下進入 Drowned Ossuary。戰鬥、成長、檢查點、招架與四件 relic 裝備系統全部在確定性的固定步長模擬中運作；Three.js 只負責渲染該狀態，並不擁有它。這是一個規模精巧但能玩到結局的切片，而非完整的商業遊戲：只有兩個區域、一名 Boss，除了選擇要佩戴哪件 relic 之外沒有 meta 成長。

## 亮點

- 採用種子 RNG 的確定性 60 Hz 模擬，並為兩個職業各備一支腳本化的全流程 bot。
- 在此公開快照上實測：2 個 Vitest 測試檔案、54 項測試全部通過。
- 3 個遭遇區域、4 種敵人（含 Boss）、4 件 relic，以及確定性的 Boss 獎勵。
- 離散式招架（`F`）：有效窗口 0.22 秒、冷卻 0.9 秒、對攻擊者造成 0.55 秒硬直。沒有 posture 計量條，所以一次成功的判讀正好值一次攻擊。
- 帶版本的本機存檔資料：可讀取 v1 與 v2 結構並遷移到目前的 v3。
- 鍵盤／滑鼠與 coarse-pointer 觸控操作、失去焦點時暫停、靜音、縮放，並支援減少動態效果的偏好設定。
- 由截圖關卡（gate）擷取的 10 個標準瀏覽器 fixture，主控台與頁面錯誤皆為 0，另附一個在模擬停止推進時就失敗的 liveness probe。
- 隨版發布的第三方媒體 payload 共 62 個檔案：角色 15 個、場景 27 個、音訊 11 個、粒子貼圖 9 個，每一個都在 [CREDITS.md](../../CREDITS.md) 中登錄為 CC0 並附 SHA-256 摘要。
- 除了精選的 CC0 模型、貼圖與取樣之外，程序化幾何、VFX 與合成音訊的 fallback 依然保留，因此即使某個 payload 載入失敗，這個切片仍然跑得起來。

## 螢幕截圖

| 與 Barrow Knight 對峙的 Vessel | Barrow Knight 的重砸預告動作 |
|---|---|
| ![Barrow Knight 逼近時，在 Hollowmere Causeway 上施法的 Vessel](../screenshots/causeway-vessel.png) | ![在堤道上做出預告動作、蓄力重砸的 Barrow Knight](../screenshots/barrow-knight.png) |

| 完美招架 | Relics of the Mere |
|---|---|
| ![對 Barrow Knight 成功完成完美招架的 Reaver](../screenshots/perfect-parry.png) | ![已裝備 Barrow Heart 的四件 relic 裝備畫面](../screenshots/relic-inventory.png) |

這五張圖都是 `npm run shots` 與 `npm run relic-qa` 的未經編輯擷圖，縮小到寬 1280 px，並在 [CREDITS.md](../../CREDITS.md) 中記錄雜湊值。

## 遊玩

目前的網頁版本可在 [hollowmere-two.vercel.app](https://hollowmere-two.vercel.app/) 遊玩。進度儲存在瀏覽器的 `localStorage`；開始新旅程會覆寫所選的存檔欄位。

桌機操作：

| 輸入 | 動作 |
|---|---|
| `WASD` ／方向鍵 | 相對於攝影機移動 |
| 滑鼠 | 瞄準 |
| 滑鼠左鍵 | 普通攻擊 |
| `Q` | Cleave / Frost Nova |
| `F` | 招架 |
| `Space` | 翻滾閃避 |
| `1` 或 `R` | Flask |
| `E` | 點燃 shrine |
| `Tab` | 開啟 relic 裝備 |
| `Esc` | 暫停／關閉面板 |
| `M` / `V` ／滾輪 | 靜音／FPS 疊層／縮放 |

觸控裝置會顯示浮動移動搖桿，以及攻擊瞄準、skill、parry、dodge、flask、shrine、pause 與 relic 按鈕。

## 快速開始

前置需求：Node.js 與 npm。以下命令已在 Node.js `v26.3.1`、npm `11.16.0` 上驗證。

```bash
git clone <your-fork-url> hollowmere
cd hollowmere
npm ci
npm run dev
```

開啟 Vite 印出的本機 URL。不需要帳號、資料庫或環境變數檔案。

## 架構

```mermaid
flowchart LR
  I[鍵盤、滑鼠、觸控或 bot] --> S[60 Hz 確定性模擬]
  C[資料契約與種子 RNG] --> S
  S --> E[狀態與事件]
  E --> R[Three.js 渲染器與 HUD]
  E --> A[取樣與 synth 音訊]
  S <--> V[帶版本的本機存檔]
  F[Fixture 查詢參數] --> S
  F --> R
```

這個切分是最關鍵的設計決策。`src/sim/` 不依賴 DOM，負責戰鬥、碰撞、遭遇、成長、存檔、道具與 bot 決策，而且從不 import Three.js。`src/render/` 為模型、內插、VFX、HUD 與音訊消費模擬狀態與每個 tick 的事件清單，並且絕不回寫。`src/main.ts` 中的 shell 負責輸入、固定步長 accumulator 迴圈、選單、存檔欄位與 QA fixture。

由此衍生的兩個結果讓這個切片可被測試。第一，防禦判定是單一具權威性的函式，回傳 `evade | parry | hit`，因此閃避 i-frame、招架窗口與受擊後無敵不可能在渲染器與規則之間產生分歧。第二，僅供視覺使用的 RNG 驅動火花與碎屑，且從不回饋到權威狀態，所以同一個種子會完全重現，而畫面表現依然生動。Fixture 查詢參數會把模擬直接種入十個命名狀態之一，這正是無頭瀏覽器不必真的打到 Boss 第二階段就能把那一幕拍下來的原因。

## 專案結構

```text
src/
  sim/                 確定性規則、內容、RNG、bot、道具
    sim.ts             固定步長 tick、防禦判定、事件
    content.ts         調校契約、敵人、遭遇區域、障礙物
    items.ts           四件 relic 與裝備效果
    bot.ts             腳本化的全流程決策策略
    rng.ts             模擬所使用的種子產生器
  render/              Three.js 場景、模型、HUD、VFX、音訊
  main.ts              瀏覽器 shell、輸入、存檔、fixture
public/
  models/              精選的 CC0 角色與場景 payload
  textures/fx/         用於技能與命中的精選 CC0 粒子貼圖
  audio/               精選的 CC0 ambient 與 SFX
tests/                 確定性模擬與 VFX lifecycle 測試
tools/                 shot.mjs、relic-qa.mjs、mobile-qa.mjs 瀏覽器 probe
docs/
  screenshots/         本 README 使用的已驗證擷圖
  i18n/                README 譯本集與索引
index.html             遊戲 UI 與觸控操作 shell
```

## 製作方式

這個切片不是純手工、也不是靠一句提示做出來的，而是以 AI 增強的擁有者工作流製作，過程在儲存庫中看得見。

- **代理接力。** 工作經由 Codex ↔ Claude 接力推進：一個代理實作或稽核一條界線清楚的工作線，第二個代理交叉檢驗其行為與證據，擁有者則提供實際試玩的判斷。接力的稽核產出沒有被摘要掉，而是保存在 [`docs/CODEX_AUX_REVIEW_2026-07-28.md`](../CODEX_AUX_REVIEW_2026-07-28.md) 與 [`docs/CODEX_ASSET_RESEARCH_2026-07-28.md`](../CODEX_ASSET_RESEARCH_2026-07-28.md)。
- **先過確定性關卡，再談意見。** 由於 `src/sim/` 不依賴 DOM，54 項測試能在毫秒內斷言精確的戰鬥、遷移與遭遇結果。代理只能透過 `src/sim/content.ts` 的資料契約調整數值，因此退化會以斷言失敗的形式浮現，而不是變成手感之爭。
- **截圖 QA probe。** `tools/shot.mjs` 驅動無頭瀏覽器走過 10 個 fixture，只要出現任何主控台或頁面錯誤就失敗，接著執行先暖機再取樣的 liveness probe：一旦 tick 計數不再上升就失敗。這個 probe 抓的正是測試看不見的失敗型態——模擬已死，畫面卻還在渲染一張靜止的影格。`tools/relic-qa.mjs` 與 `tools/mobile-qa.mjs` 以同樣方式覆蓋裝備、存檔、鍵盤與觸控流程。
- **素材授權關卡。** 媒體引入是 fail-closed。來源 URL、授權條文、來源為 Git 儲存庫時的凍結 upstream commit，以及 SHA-256 摘要都必須先登錄，檔案才可以隨版發布；各目錄下的 `PROVENANCE.md` 與 [`docs/CODEX_ASSET_SHA256_2026-07-28.txt`](../CODEX_ASSET_SHA256_2026-07-28.txt) 是原始紀錄，[CREDITS.md](../../CREDITS.md) 則是由此建立的生效登記簿。
- **發布關卡。** 這份 README 不是手工維護的散文。頁面上每一項量化主張都由發布 claims 關卡中的命令重新推導——依目錄統計的素材數、測試檔案數、登記簿列數、譯本數、章節數——其中任何一項與檔案樹不符，發布就會中止。

## 開發

```bash
npm run test       # 54 項確定性與 VFX 測試
npm run build      # TypeScript 檢查 + Vite production build
npm run shots      # 10 張標準擷圖 + 瀏覽器錯誤與 liveness probe
npm run relic-qa   # relic/save/keyboard/parry 瀏覽器流程
npm run gate       # test + build + 兩套瀏覽器 QA suite
```

`npm run shots` 會以 `vite preview` 服務 `dist/`，所以必須先建置。`npm run gate` 已經按正確順序排好。

瀏覽器測試套件會啟動 strict-port preview server。若連接埠 `4179` 或 `4181` 已被占用，請改用未被占用的埠，例如 `SHOT_PORT=4192 RELIC_QA_PORT=4193 npm run gate`。請避開 [WHATWG 封鎖埠清單](https://fetch.spec.whatwg.org/#port-blocking) 中的埠：`4190`（ManageSieve）已被封鎖，無頭瀏覽器無法連上綁在該埠的 preview server。

QA query parameter 有 `?seed=N`、`?save=slot`、`?fresh=1`、`?bot=1`、`?class=reaver|vessel`、`?fixture=p1|p2|p3|boss|bossrush|bossp2|inventory|victory|death|z2`、`?mute=1`、`?nofps=1` 與 `?touch=1`。`window.__hm` 會為受限的 probe 曝露目前的 simulation、mode、FPS 與 version。

貢獻時請盡量把調校值留在 data contract 中，為行為變更補上確定性的 regression test，並執行 `npm run gate`；任何媒體變動都要一併更新 [CREDITS.md](../../CREDITS.md) 與雜湊 ledger。

## 本地化

英文 README 是正本。譯本位於 [`docs/i18n/`](./)，並在 [`README-INDEX.md`](README-INDEX.md) 中編列。命令、路徑、專有名稱、數字、連結與實測主張都必須與英文版保持同步；兩者不一致時，以英文版為準。

## 製作人員與素材

生效的四級媒體登記簿，以及它所引用的來源證明文件，請見 [CREDITS.md](../../CREDITS.md)。對美術、音訊、貼圖與模型而言，素材各自的條款優先於程式碼授權。

## 授權

原始碼採用 [Apache License 2.0](../../LICENSE)，修改告知記錄於 [NOTICE](../../NOTICE)。媒體檔案不受 Apache-2.0 授權，仍由 [CREDITS.md](../../CREDITS.md) 管理。
