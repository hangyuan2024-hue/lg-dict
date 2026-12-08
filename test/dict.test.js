// lg-dict 的测试：读、校验、讲给人听、照着做（在 test/sim.js 那个小世界里，配一个测试用的假模型）
"use strict";
const assert = require("assert");
const D = require("../src");
const SIM = require("./sim");
const ok = (m) => console.log("✓ " + m);
const PLAY = `打开 酷狗音乐
输入 "晴天 周杰伦" 到 [顶部的搜索框] 回车 => 出现 [搜索结果列表] 超时 10
如果 有弹窗 那么
  做 [关掉这个弹窗] => 不 有弹窗
结束
双击 [歌手是周杰伦的《晴天》那一行，不要 Live 版] => 在放音乐 来自 酷狗音乐 超时 10`;

(async () => {
  {
    const p = D.parse(PLAY);
    assert.equal(p.steps.length, 4);
    assert.deepEqual(p.steps[1], { do: "type", text: "晴天 周杰伦", into: { desc: "顶部的搜索框" }, enter: true, expect: { c: "appear", target: { desc: "搜索结果列表" } }, timeout: 10 });
    assert.deepEqual(p.steps[2].if, { c: "overlay" });
    assert.deepEqual(p.steps[2].then[0], { do: "do", goal: "关掉这个弹窗", expect: { c: "not", not: { c: "overlay" } } });
    assert.deepEqual(p.steps[3].expect, { c: "music", app: "酷狗音乐" });
    assert.deepEqual(D.parse("点搜索框").steps[0], { do: "click", target: { desc: "搜索框" } }, "粘着写也认，没加方括号的词算描述");
    assert.deepEqual(D.parse('点 [开关] "开机启动" 开着的 第2个').steps[0].target, { desc: "开关", text: { is: "开机启动" }, states: ["checked"], nth: 2 });
    assert.deepEqual(D.parse({ steps: [{ do: "双击", target: "第一首歌" }] }).steps[0], { do: "double", target: { desc: "第一首歌" } }, "JSON 也行");
    const bad = D.compile("挑 [第一首歌]");
    assert.ok(!bad.ok && /开头不是字典里的动作/.test(bad.errors[0].msg));
    const bad2 = D.compile({ steps: [{ do: "click", target: { desc: "x", states: ["nope"] } }] });
    assert.ok(!bad2.ok && /字典里没有/.test(bad2.errors[0].msg));
    const core = D.vocab.DATA.core;
    assert.deepEqual(core.primitives.map((v) => v.id), ["click", "double", "right", "drag", "keys", "type", "scroll", "wait"], "8 个原语");
    assert.ok(!core.apps && !core.phrases && !core.nouns && !core.places, "字典里没有软件档案、套路、定位规则");
    ok("字典语：8 个原语 + [描述] + 状态词 + 条件；粘着写也认；写错了给一句能改的话；字典里没有任何软件档案、套路、定位规则");
  }
  {
    const env = SIM.create();
    const r = await D.run(PLAY, env);
    assert.ok(r.ok, JSON.stringify(r.failed || r).slice(0, 400));
    assert.deepEqual(env.S.playing, ["晴天", "周杰伦", "叶惠美"], "放的是周杰伦那首");
    assert.ok(!env.S.clicks.some((c) => c.k === "glass"), "点的是框里，不是放大镜（模型指的位置）");
    ok("照着做：打字、等结果、双击模型指出的那一行、听到声音才算放起来（定位全由模型给）");
  }
  {
    const env = SIM.create({ ignorePlain: true });
    const r = await D.run('输入 "稻香" 到 [搜索框] 回车 => 出现 [搜索结果列表]', env);
    assert.ok(r.ok && env.S.plainIgnored === 1 && env.S.clicks.some((c) => c.via === "post") && env.S.learned, "点了没反应：换一种做法、成了记住：" + JSON.stringify(r.failed));
    const env2 = SIM.create({ ignorePlain: true, alts: false });
    const r2 = await D.run('输入 "稻香" 到 [搜索框] 回车', env2);
    assert.ok(!r2.ok && r2.failed.code === "NO_EFFECT" && !env2.S.keys, "换不了：照实说没反应，不按回车");
    ok("点了没反应：执行一方的其他做法试一遍、成了记住；没有就 NO_EFFECT、不按回车");
  }
  {
    const env = SIM.create({ page: "results", gray: [1] });
    const r = await D.run('双击 [歌手是周杰伦的《晴天》那一行] => 在放音乐 超时 3 否则 做 [关掉这个弹窗] => 不 有弹窗', env);
    assert.ok(r.ok && !env.S.popup && env.S.clicks.some((c) => c.k === "popx"), "暂无音源的弹窗：让模型自己关（点它自己的 ×）：" + JSON.stringify(env.S.clicks));
    assert.equal(env.S.clicks.filter((c) => c.double).length, 1, "软件有反应（弹出了一块）：这一下点成了，不换点法再双击一次：" + JSON.stringify(env.S.clicks));
    assert.ok(/弹出了一块/.test(r.steps[0].why || JSON.stringify(r.steps)), "回报里说了软件有反应：" + JSON.stringify(r.steps).slice(0, 300));
    const env2 = SIM.create({ page: "results", confirm: false });
    const r2 = await D.run('点 [「稻香」] 要确认', env2);
    assert.ok(!r2.ok && r2.failed.code === "DECLINED" && !env2.S.clicks.length, "要确认的一步，用户不让：不做");
    const env3 = SIM.create({ page: "results", noModel: true });
    const r3 = await D.run('点 [「稻香」]', env3);
    assert.ok(!r3.ok && r3.failed.code === "NO_MODEL", "模型没装：照实说");
    ok("软件有反应（弹出「暂无音源」）只点一下、不换点法再点；「做 [想要的结果]」让模型自己一下一下做；要确认的问用户；模型没装照实说");
  }
  {
    const p = D.prompt();
    for (const w of ["8 个原语", "[描述]", "做 [想要的结果]", "要确认", "有弹窗", "如果"]) assert.ok(p.includes(w), "说明里有「" + w + "」");
    assert.ok(!/酷狗.*搜索框在|档案|套路/.test(p.split("例子：")[0]), "说明里没有软件档案、套路");
    assert.ok(p.length < 3000, "说明不长：" + p.length);
    for (const e of p.split("例子：")[1].split("只回字典语")[0].trim().split(/\n\n/)) { const r = D.compile(e); assert.ok(r.ok, "例子都是对的：" + e + "\n" + JSON.stringify(r.errors)); }
    ok(`给大模型的那一页 ${p.length} 字，例子都能直接执行`);
  }
  console.log("lg-dict：全部通过");
})().catch((e) => { console.error(e); process.exit(1); });
