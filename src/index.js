// lg-dict · 大模型和本机之间的通用语言字典（lg.dict/1）
//   大模型把用户的话翻成字典语（8 个原语 + 状态词 + [描述]）→ parse 读成程序 → check 校验 → run 一边看世界一边做；
//   「描述的是哪一个」由执行一方的本地视觉语言模型判断（env.locate / env.decide），字典里没有任何软件、任何定位规则
"use strict";
const V = require("./vocab");
const { parse, parseText, parseTarget, parseCond } = require("./parse");
const { check } = require("./check");
const { explain } = require("./explain");
const { run } = require("./run");
const { prompt } = require("./prompt");
const select = require("./select");
function compile(src) {
  try { const p = parse(src), c = check(p); return { ok: c.ok, program: p, plan: explain(p), errors: c.errors }; }
  catch (e) { return { ok: false, program: null, plan: "", errors: [{ path: "", msg: e.message }] }; }
}
module.exports = { SPEC: V.SPEC, VERSION: "1.0.0", vocab: V, parse, parseText, parseTarget, parseCond, check, explain, run, prompt, compile, select };
