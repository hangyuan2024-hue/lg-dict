# lg-dict · 桌面视觉智能体的标准化底层交互语言（ABI）

一套状态词加 8 个原子动作原语。整套桌面智能体里五个地方都只说这一种话：

| 闭环 | 用字典说什么 |
|---|---|
| 感官压缩 | 世界引擎（`lg.world/1`）的一帧 → 几十行字典词 |
| 云端与端侧协同 | 云端只派任务 `{goal, scope, done_condition}`，条件用字典里的词 |
| 本机 2B 模型的低延迟 | 本机小模型是单步状态转移函数，每次只回一行：1 个原子动作，或 `GOAL_DONE` / `DISMISS_MODAL` |
| 跨软件经验迁移 | 经验只用字典词记（「行 灰的」被双击 → 弹出了一块），不带软件、不带字 |
| 微调数据规范 | 样本 = 目标 + 这一帧 + 最近 3 下 → 一行动作（`lg.step/1`） |

字典里没有任何软件档案、业务套路、定位规则。换一个软件，字典一个字都不用改。

```
用户：帮我在酷狗放周杰伦的晴天
云端大模型（拿到一段纯文本的「电脑上现在的样子」，睁着眼派活）：
  {"goal":"在酷狗里放周杰伦唱的《晴天》，不要 Live 版","scope":"酷狗音乐","done_condition":"在放音乐 来自 酷狗音乐"}
本机，每 30 毫秒一拍（OODA）：
  看世界引擎的这一帧 → 终态到了吗、老师接手了吗、酷狗还在最前面吗、冒出弹窗了吗
  → 本机小模型：【目标】+【这一帧】+【最近 3 下】→ 「点 #16」→ 「输入 "晴天 周杰伦"」→ 「按 回车」→ 「双击 #28」
  → 一响起音乐，终态到了，停
```

## 用法

```js
const D = require("lg-dict");
const r = await D.run({ goal: "在酷狗里放周杰伦唱的《晴天》，不要 Live 版", scope: "酷狗音乐", done_condition: "在放音乐 来自 酷狗音乐" }, env);
// r = { ok, goalMet, acts: [{ said, effect }], failed?: { code, why, page }, vars?, facts, ticks, ms }

D.compile(task)        // 校验任务 → { ok, task, plan, errors }
D.parseAction("双击 #28")   // 单步输出 → { prim: "double", id: 28 }
D.frame(view, { within })   // 世界引擎的一帧 → 字典词
D.step.input({ goal, frame, history })   // 本机小模型的输入（lg.step/1）
D.prompt()             // 给云端大模型的那一页：怎么派任务
```

`env` 是执行的一方：世界引擎、本机视觉语言模型、鼠标键盘（见 SPEC.md 第 6 节）。参考执行方是捞小智的 `pptassist/core/pc.js`。

## 文件

| 文件 | 内容 |
|---|---|
| `SPEC.md` | 规范（lg.dict/2、lg.step/1、lg.fact/1） |
| `dict/core.json` | 词表：原语、单步输出、任务字段、状态词、条件、元素、键名、意图、风险词、码 |
| `src/task.js` | 读任务、校验 |
| `src/parse.js` | 读条件、读单步输出 |
| `src/frame.js` | 感官压缩：一帧 → 字典词；经验的写法 |
| `src/stepfmt.js` | 单步状态转移函数的输入输出（lg.step/1） |
| `src/run.js` | 30 毫秒一拍的实时状态机（OODA） |
| `src/prompt.js` | 给云端大模型的那一页 |
| `schema/*.json` | 任务、样本、经验的 JSON Schema |
| `examples/*.json` | 任务的例子（含跨软件传参） |
| `test/` | 测试：一个像酷狗的小世界 + 假的单步模型 |

## 测试

```
npm test
```

## 许可

见 `LICENSE`。
