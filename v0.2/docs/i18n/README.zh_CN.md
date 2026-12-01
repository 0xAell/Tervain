<div align="center">

# HOLLOWMERE
**穿过淹没的堤道，招架 Barrow Knight，并深入藏骨堂的紧凑型浏览器动作 RPG。**

[![License](https://img.shields.io/badge/Code-Apache_2.0-blue.svg)](../../LICENSE)
[![Three.js](https://img.shields.io/badge/Three.js-0.169.0-black.svg)](../../package-lock.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6.svg)](../../package-lock.json)
[![Vite](https://img.shields.io/badge/Vite-6.4.3-646CFF.svg)](../../package-lock.json)
[![Tests](https://img.shields.io/badge/tests-54%20passed-brightgreen.svg)](#开发)

[English](../../README.md) · [한국어](README.ko_KR.md) · [日本語](README.ja_JP.md) · **简体中文** · [繁體中文](README.zh_TW.md) · [Español](README.es.md) · [Deutsch](README.de_DE.md) · [Français](README.fr_FR.md) · [Português (Brasil)](README.pt_BR.md) · [Русский](README.ru_RU.md) · [Italiano](README.it_IT.md) · [Bahasa Indonesia](README.id_ID.md) · [Türkçe](README.tr_TR.md)

[立即游玩](https://hollowmere-two.vercel.app/) · [快速开始](#快速开始) · [架构](#架构) · [制作人员与素材](../../CREDITS.md)

![Hollowmere — The Drowned Ossuary](../screenshots/hero.png)
</div>

> 本文档是[英文原文](../../README.md)的译本。如有不一致，以英文版为准。

> [!IMPORTANT]
> Apache-2.0 仅覆盖源代码。媒体素材受 [CREDITS.md](../../CREDITS.md) 中的等级和来源记录约束，这些条款对相应文件具有优先效力。未列出的素材代表尚未记录，而不是可以自由使用。

## 这是什么

Hollowmere 是一个在浏览器中运行的黑暗等距视角动作 RPG 垂直切片。选择近战 Reaver 或远程 Vessel，清除三个遭遇区域，击败拥有两个阶段的 Barrow Knight，然后进入 Drowned Ossuary。战斗、成长、检查点、招架以及四件 relic 装备系统全部运行在确定性的固定步长模拟内部；Three.js 只负责渲染该状态，并不拥有它。这是一个规模紧凑但可完整游玩的切片，并非完整商业游戏：两个区域、一名 Boss，除了选择佩戴哪件 relic 之外没有元进度。

## 亮点

- 使用种子 RNG，并为两个职业提供脚本化全流程 bot 的确定性 60 Hz 模拟。
- 在此公开快照上实测：2 个 Vitest 测试文件，共 54 项测试通过。
- 3 个遭遇区域、4 种敌人（包括 Boss），4 件 relic 以及确定性的 Boss 奖励。
- 离散招架（`F`）：有效窗口 0.22 秒、冷却 0.9 秒、对攻击者造成 0.55 秒硬直。没有 posture 槽，所以一次判断恰好值一次攻击。
- 带版本的本地存档：可读取 v1 与 v2 架构并迁移到当前的 v3。
- 支持键盘/鼠标与 coarse-pointer 触控、失去焦点时暂停、静音、缩放和减少动态效果设置。
- 截图门禁捕获 10 个标准浏览器 fixture，控制台和页面错误均为 0，并附带一个模拟停止推进即失败的 liveness probe。
- 62 个随项目发布的第三方媒体 payload：15 个角色文件、27 个环境文件、11 个音频文件、9 个粒子纹理文件；每个文件都在 [CREDITS.md](../../CREDITS.md) 中有 CC0 记录和 SHA-256。
- 在精选 CC0 模型、纹理和采样之外保留程序化几何、VFX 与合成音频 fallback，因此即使某个 payload 加载失败，切片依然可以运行。

## 截图

| 面对 Barrow Knight 的 Vessel | Barrow Knight 的砸击预兆 |
|---|---|
| ![Barrow Knight 逼近时在 Hollowmere Causeway 施法的 Vessel](../screenshots/causeway-vessel.png) | ![在堤道上给出预兆并蓄力砸击的 Barrow Knight](../screenshots/barrow-knight.png) |

| 完美招架 | Relics of the Mere |
|---|---|
| ![对 Barrow Knight 完成完美招架的 Reaver](../screenshots/perfect-parry.png) | ![已装备 Barrow Heart 的四件 relic 装备界面](../screenshots/relic-inventory.png) |

这五张图都是 `npm run shots` 与 `npm run relic-qa` 的未编辑截图，缩放到宽 1280 px，并在 [CREDITS.md](../../CREDITS.md) 中记录了 hash。

## 游玩

当前网页版本可在 [hollowmere-two.vercel.app](https://hollowmere-two.vercel.app/) 游玩。进度保存在浏览器 `localStorage` 中；开始新旅程会覆盖所选存档槽。

桌面操作：

| 输入 | 动作 |
|---|---|
| `WASD` / 方向键 | 相对摄像机移动 |
| 鼠标 | 瞄准 |
| 鼠标左键 | 普通攻击 |
| `Q` | Cleave / Frost Nova |
| `F` | 招架 |
| `Space` | 翻滚闪避 |
| `1` 或 `R` | Flask |
| `E` | 点燃 shrine |
| `Tab` | 打开 relic 装备 |
| `Esc` | 暂停 / 关闭面板 |
| `M` / `V` / 滚轮 | 静音 / FPS 显示 / 缩放 |

触控设备会显示浮动移动摇杆，以及攻击瞄准、skill、parry、dodge、flask、shrine、pause 和 relic 按钮。

## 快速开始

前置条件：Node.js 和 npm。以下命令已在 Node.js `v26.3.1`、npm `11.16.0` 上验证。

```bash
git clone <your-fork-url> hollowmere
cd hollowmere
npm ci
npm run dev
```

打开 Vite 输出的本地 URL。不需要账号、数据库或环境文件。

## 架构

```mermaid
flowchart LR
  I[键盘、鼠标、触控或 bot] --> S[60 Hz 确定性模拟]
  C[数据契约与种子 RNG] --> S
  S --> E[状态与事件]
  E --> R[Three.js 渲染器与 HUD]
  E --> A[采样与 synth 音频]
  S <--> V[带版本的本地存档]
  F[Fixture 查询参数] --> S
  F --> R
```

这个拆分是关键设计决策。`src/sim/` 不依赖 DOM，负责战斗、碰撞、遭遇、成长、存档、道具和 bot 决策，并且从不 import Three.js。`src/render/` 为模型、插值、VFX、HUD 和音频消费模拟状态与每 tick 的事件列表，绝不写回。`src/main.ts` 中的 shell 负责输入、固定步长 accumulator 循环、菜单、存档槽和 QA fixture。

由此产生两个结果，让切片可被测试。第一，防御判定是一个返回 `evade | parry | hit` 的 authoritative 函数，因此闪避 i-frame、招架窗口和受击后无敌不可能在渲染器与规则之间产生分歧。第二，仅用于视觉的 RNG 驱动火花与碎屑，且从不回流到 authoritative 状态，所以同一个种子会完全重放，而表现依然生动。Fixture 查询参数会把模拟直接播种到十个命名状态之一，这正是无头浏览器无需真正打到 Boss 第二阶段就能拍下该画面的原因。

## 项目结构

```text
src/
  sim/                 确定性规则、内容、RNG、bot、道具
    sim.ts             固定步长 tick、防御判定、事件
    content.ts         调参契约、敌人、遭遇区域、障碍
    items.ts           四件 relic 与装备效果
    bot.ts             脚本化全流程决策策略
    rng.ts             模拟使用的种子生成器
  render/              Three.js 场景、模型、HUD、VFX、音频
  main.ts              浏览器 shell、输入、存档、fixture
public/
  models/              精选 CC0 角色与环境 payload
  textures/fx/         用于技能与命中的精选 CC0 粒子纹理
  audio/               精选 CC0 ambient 与 SFX
tests/                 确定性模拟与 VFX lifecycle 测试
tools/                 shot.mjs、relic-qa.mjs、mobile-qa.mjs 浏览器 probe
docs/
  screenshots/         本 README 使用的已验证截图
  i18n/                README 翻译集与索引
index.html             游戏 UI 与触控 shell
```

## 制作方式

这个切片不是纯手工也不是靠单条提示完成的，而是通过 AI 增强的所有者工作流制作，过程在仓库中可见。

- **代理接力。** 工作流经 Codex ↔ Claude 接力：一个代理实现或审计一条边界清晰的车道，第二个代理交叉核对行为与证据，所有者提供实际游玩判断。接力的审计产出没有被摘要掉，而是保存在 [`docs/CODEX_AUX_REVIEW_2026-07-28.md`](../CODEX_AUX_REVIEW_2026-07-28.md) 和 [`docs/CODEX_ASSET_RESEARCH_2026-07-28.md`](../CODEX_ASSET_RESEARCH_2026-07-28.md)。
- **先确定性门禁，再谈意见。** 由于 `src/sim/` 不依赖 DOM，54 项测试可以在毫秒内断言精确的战斗、迁移与遭遇结果。代理只能通过 `src/sim/content.ts` 的数据契约修改调参，因此回归会表现为断言失败，而不是手感之争。
- **截图 QA probe。** `tools/shot.mjs` 驱动无头浏览器走完 10 个 fixture，任何控制台或页面错误都会导致失败，随后运行 warmup 与采样式 liveness probe：如果 tick 计数不再增长就失败。这个 probe 捕捉的正是测试看不见的失败形态——模拟已死但场景仍在渲染静止画面。`tools/relic-qa.mjs` 与 `tools/mobile-qa.mjs` 以同样方式覆盖装备、存档、键盘与触控流程。
- **素材许可门禁。** 媒体引入是 fail-closed 的。必须先记录来源 URL、许可证文本、来源为 Git 仓库时的冻结 upstream commit，以及 SHA-256 digest，文件才可以随项目发布；各目录下的 `PROVENANCE.md` 与 [`docs/CODEX_ASSET_SHA256_2026-07-28.txt`](../CODEX_ASSET_SHA256_2026-07-28.txt) 是原始记录，[CREDITS.md](../../CREDITS.md) 是据此构建的生效登记册。
- **发布门禁。** 本 README 不是手工维护的文字。页面上每一个量化主张都由发布 claims 门禁中的命令重新推导：按目录统计的素材数、测试文件数、登记册行数、翻译数、章节数；其中任何一项与代码树不符，发布即中止。

## 开发

```bash
npm run test       # 54 项确定性与 VFX 测试
npm run build      # TypeScript 检查 + Vite production build
npm run shots      # 10 个标准截图 + 浏览器错误和 liveness probe
npm run relic-qa   # relic/save/keyboard/parry 浏览器流程
npm run gate       # test + build + 两套浏览器 QA suite
```

`npm run shots` 通过 `vite preview` 服务 `dist/`，因此需要先构建。`npm run gate` 已按正确顺序执行。

浏览器 suite 会启动 strict-port preview server。如果端口 `4179` 或 `4181` 已被占用，请使用未占用端口，例如 `SHOT_PORT=4192 RELIC_QA_PORT=4193 npm run gate`。请避开 [WHATWG 阻止端口清单](https://fetch.spec.whatwg.org/#port-blocking) 中的端口：`4190`（ManageSieve）被阻止，无头浏览器无法访问绑定在该端口的 preview server。

QA query parameter 包括 `?seed=N`、`?save=slot`、`?fresh=1`、`?bot=1`、`?class=reaver|vessel`、`?fixture=p1|p2|p3|boss|bossrush|bossp2|inventory|victory|death|z2`、`?mute=1`、`?nofps=1` 和 `?touch=1`。`window.__hm` 为有限 probe 暴露当前 simulation、mode、FPS 和 version。

贡献时应尽量在 data contract 中调整数值，为行为变更增加确定性 regression test，并运行 `npm run gate`。媒体变更还必须更新 [CREDITS.md](../../CREDITS.md) 与 hash ledger。

## 本地化

英文 README 是规范版本。译本位于 [`docs/i18n/`](./)，并在 [`README-INDEX.md`](README-INDEX.md) 中索引。命令、路径、专有名称、数字、链接和实测声明必须与英文版同步。

## 制作人员与素材

[CREDITS.md](../../CREDITS.md) 包含有效的四级媒体台账及现有 provenance 文档链接。对于美术、音频、纹理和模型，素材专属条款优先于代码许可证。

## 许可证

源代码采用 [Apache License 2.0](../../LICENSE)，修改通知记录在 [NOTICE](../../NOTICE) 中。媒体文件不受 Apache-2.0 许可，而由 [CREDITS.md](../../CREDITS.md) 管理。
