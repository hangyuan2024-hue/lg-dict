// lg-dict 2 的测试：任务（goal / scope / done_condition，没有步骤）、单步输出的字典语、30 毫秒一拍的实时状态机（OODA）
"use strict";
const assert = require("assert");
const D = require("../src");
const SIM = require("./sim");
const ok = (m) => console.log("✓ " + m);
const PLAY = { goal: "在酷狗里放周杰伦唱的《晴天》，不要 Live 版", scope: "酷狗音乐", done_condition: "在放音乐 来自 酷狗音乐" };

(async () => {
  {
    let c = D.compile(PLAY);
    assert.ok(c.ok && c.task.done.c === "music" && c.task.scope === "酷狗音乐" && c.task.intent === "MEDIA_PLAY", JSON.stringify(c));
    c = D.compile(JSON.stringify(PLAY)); assert.ok(c.ok, "JSON 字符串也认");
    c = D.compile("目标：读出列表上面的标题，记作 $标题\n软件：酷狗音乐"); assert.ok(c.ok && c.task.as === "标题" && !c.task.done, JSON.stringify(c));
    c = D.compile({ goal: "放歌", steps: [{ do: "click" }] }); assert.ok(!c.ok && /不要写步骤/.test(c.errors[0].msg), "带步骤的不收：" + JSON.stringify(c.errors));
    c = D.compile({ goal: "放歌", done_condition: "在放音乐 来自" }); assert.ok(!c.ok || c.task.done, "条件写坏了要报");
    c = D.compile({ goal: "x", done_condition: "[开关] 变成 飞起来" }); assert.ok(!c.ok && c.errors[0].path === "done_condition", JSON.stringify(c.errors));
    c = D.compile({ scope: "酷狗音乐" }); assert.ok(!c.ok && c.errors[0].path === "goal");
    const A = (s) => JSON.stringify(D.parseAction(s));
    assert.strictEqual(A("双击 #41"), '{"prim":"double","id":41}');
    assert.strictEqual(A('输入 "晴天 周杰伦"'), '{"prim":"type","text":"晴天 周杰伦"}');
    assert.strictEqual(A("按 回车"), '{"prim":"keys","keys":"enter"}');
    assert.strictEqual(A('GOAL_DONE "搜索结果"'), '{"done":true,"text":"搜索结果"}');
    assert.strictEqual(A("DISMISS_MODAL"), '{"dismiss":true}');
    assert.strictEqual(A("点 (512,300)"), '{"prim":"click","x":512,"y":300}');
    assert.strictEqual(D.parseAction("随便说两句"), null);
    ok("任务只有 goal / scope / done_condition（带 steps 的不收）；单步输出是一行字典语：8 个原语之一，或 GOAL_DONE / DISMISS_MODAL");
  }
  {
    const env = SIM.create();
    const r = await D.run(PLAY, env);
    const S = env.S, kg = env.world().entities.find((e) => e.kind === "window" && e.name === "酷狗音乐");
    assert.ok(r.ok && r.goalMet === "goal" && S.playing && S.playing[1] === "周杰伦" && !/Live/.test(S.playing[0]), "放对了：" + JSON.stringify(r).slice(0, 400));
    assert.deepStrictEqual(r.acts.map((a) => a.said.split(" ")[0]), ["点", "输入", "按", "双击"], JSON.stringify(r.acts));
    assert.ok(S.clicks.filter((c) => c.double).length === 1, "只双击了一次");
    assert.ok(S.reqs.every((q) => q.goal === PLAY.goal && q.history.length <= 3 && /^窗口「酷狗音乐」/.test(q.frame) && q.within && q.within.win === kg.id), "每次问小模型：目标 + 这一帧（锁定的酷狗窗口）+ 最近 3 下");
    assert.ok(S.reqs[3].history.length === 3 && /→ 变了/.test(S.reqs[3].history[0]), JSON.stringify(S.reqs[3].history));
    assert.ok(Math.abs(r.ms / r.ticks - D.TICK) < 15, `一拍约 30 毫秒：${r.ms} 毫秒 ${r.ticks} 拍`);
    ok(`放歌：云端只给目标，本机 ${r.ticks} 拍（约 ${Math.round(r.ms / r.ticks)} 毫秒一拍）里问了小模型 ${S.decides} 次、做了 ${r.acts.length} 下：点框 → 打字 → 回车 → 双击周杰伦那首，听到音乐就停`);
  }
  {
    // 终态每一拍先看：一开始就是了，一下都不做
    let env = SIM.create({ page: "results" });
    let r = await D.run({ goal: "搜出晴天", scope: "酷狗音乐", done_condition: '有字 "搜索结果"' }, env);
    assert.ok(r.ok && r.goalMet === "goal" && !r.acts.length && !env.S.decides, "一开始就是了：" + JSON.stringify(r));
    // 放音乐的事没写终态：一响就熔断；开始前就在放的不算
    env = SIM.create();
    r = await D.run({ goal: "放周杰伦唱的《晴天》", scope: "酷狗音乐" }, env);
    assert.ok(r.ok && r.goalMet === "music" && env.S.clicks.filter((c) => c.double).length === 1, "一响就停：" + JSON.stringify(r).slice(0, 300));
    env = SIM.create({ playingBefore: true });
    r = await D.run(PLAY, env);
    assert.ok(r.ok && env.S.clicks.some((c) => c.double), "开始前就在放的不算做到了：" + JSON.stringify(r.acts));
    ok("Orient ①：每一拍先判终态（一开始就是了一下都不做）；放音乐的事一响就熔断，开始前就在放的不算");
  }
  {
    // 聚光灯：微信跳到前面 → 下一拍按句柄切回酷狗；模型指到窗口外面 → 不点
    let env = SIM.create({ thiefAfter: 1 });
    let r = await D.run(PLAY, env);
    assert.ok(r.ok && env.S.focuses.includes("酷狗音乐") && r.refocus >= 1, "切回酷狗接着做：" + JSON.stringify(env.S.focuses));
    env = SIM.create();
    r = await D.run({ goal: "乱点", scope: "酷狗音乐", done_condition: '有字 "不会有"' }, env);
    assert.ok(!r.ok && r.failed.code === "REPLAN" && !env.S.clicks.length && /在锁定的窗口外面/.test(r.acts[0].effect) && /酷狗音乐/.test(r.failed.page), "窗口外面的不点：" + JSON.stringify(r).slice(0, 300));
    env = SIM.create();
    r = await D.run({ goal: "放周杰伦唱的《晴天》", scope: "网易云音乐" }, env);
    assert.ok(!r.ok && r.failed.code === "NOT_FOUND" && env.S.opened === "网易云音乐", "没开着就让系统打开；打不开照实说：" + JSON.stringify(r.failed));
    env = SIM.create({ childAfter: 1 });
    r = await D.run({ goal: "打开设置", scope: "酷狗音乐" }, env);
    assert.ok(r.ok && r.adopted === 1 && !env.S.focuses.length, "同一个软件自己开的设置窗口：跟过去，不切回去：" + JSON.stringify(r).slice(0, 300));
    env = SIM.create({ ignorePlain: true });
    r = await D.run(PLAY, env);
    assert.ok(r.ok && env.S.plainIgnored >= 1 && (env.S.learned || []).some((n) => n.how && n.how.via === "post") && r.acts.some((a) => /投进窗口点的/.test(a.said)), "不认模拟点击：换投进窗口再点，成了记下来：" + JSON.stringify(r.acts));
    ok("Orient ③ 聚光灯：只在锁定的窗口里看、点，别的软件跳出来按句柄切回去、同一个软件自己开的窗口跟过去；指到窗口外面的不点；没开着的软件由系统打开；点了没反应先换一种点法（投进窗口），成了记下来");
  }
  {
    // 突然冒出来的弹窗：压一层「先关弹窗」，关掉了弹回原来的目标
    let env = SIM.create({ popupAt: 100 });
    let r = await D.run(PLAY, env);
    assert.ok(r.ok && r.modals >= 1 && env.S.clicks.some((c) => c.k === "popx") && env.S.reqs.some((q) => q.modal), "关掉弹窗再放：" + JSON.stringify(r.acts));
    // 自己点出来的弹窗（暂无音源）：小模型回 DISMISS_MODAL；经验只用字典词记，下次「这一帧」里就写着
    env = SIM.create({ page: "results", gray: [1] });
    r = await D.run(PLAY, env);
    const f = (env.S.facts || []).find((x) => x.do === "double" && x.effect === "弹出了一块");
    assert.ok(f && f.on === "行 灰的" && Object.keys(f).sort().join() === "do,effect,fmt,on", "经验：动作 + 东西（元素 + 状态词）+ 结果，不带软件、不带字：" + JSON.stringify(env.S.facts));
    assert.ok(!r.ok && r.failed.code === "REPLAN" && env.S.reqs.some((q) => /灰的（双击过 2 次：弹出了一块）/.test(q.frame)), "同一种东西弹了两次，这一帧里就写着：" + JSON.stringify(r).slice(0, 200));
    const env2 = SIM.create({ page: "results", gray: [1] });
    const r2 = await D.run(PLAY, env2, { facts: r.facts });
    assert.ok(!env2.S.clicks.some((c) => c.double) && /双击过 2 次：弹出了一块/.test(env2.S.reqs[0].frame), "带着经验再来：第一帧就写着，一次都没再双击灰的：" + JSON.stringify(env2.S.clicks));
    void r2;
    ok("Orient ④：突然冒出来的弹窗压栈（先关弹窗，关掉弹回来）；小模型也能回 DISMISS_MODAL；经验只用字典词记（「行 灰的」双击 → 弹出了一块），下一次第一帧就写着");
  }
  {
    // 想的时候画面变了：答案作废，照新的一帧重想（不盲跑）
    let env = SIM.create({ think: 300, flipAt: 150 });
    let r = await D.run(PLAY, env);
    assert.ok(r.ok && r.discarded >= 1 && env.S.clicks[0].double, "旧的一帧想出来的「点搜索框」没做，直接双击：" + JSON.stringify(env.S.clicks));
    // 小模型卡住：想太久就作废重想；连着卡两次就停（不卡死）
    env = SIM.create({ hang: 1 });
    r = await D.run(PLAY, env);
    assert.ok(r.ok && r.hangs === 1, "卡了一次，重想就好了：" + JSON.stringify(r).slice(0, 200));
    env = SIM.create({ hang: 9 });
    r = await D.run(PLAY, env);
    assert.ok(!r.ok && r.failed.code === "NO_MODEL" && /卡住了/.test(r.failed.why), JSON.stringify(r.failed));
    env = SIM.create({ noModel: true });
    r = await D.run(PLAY, env);
    assert.ok(!r.ok && r.failed.code === "NO_MODEL", "模型没装照实说");
    ok("Decide：小模型想的时候拍子照走——想完画面变了就作废重想（不盲跑），想太久算卡住、重想，连着卡就停（不卡死）");
  }
  {
    // 老师接手、又说话了：下一拍就停
    let env = SIM.create({ stopAfter: 1 });
    let r = await D.run(PLAY, env);
    assert.ok(!r.ok && r.failed.code === "INTERRUPTED" && env.S.clicks.length === 1, JSON.stringify(r.failed));
    env = SIM.create({ heardAt: 1200 });
    r = await D.run(PLAY, env);
    assert.ok(!r.ok && r.failed.code === "INTERRUPTED" && /说话/.test(r.failed.why), JSON.stringify(r.failed));
    // 要确认的：点的东西写着「删除」，动手前问（拦下了就是 DECLINED）
    env = SIM.create({ page: "results", delBtn: true, confirm: false });
    r = await D.run({ goal: "删除第一首", scope: "酷狗音乐" }, env);
    assert.ok(!r.ok && r.failed.code === "DECLINED" && !env.S.deleted && (env.S.confirms || []).length === 1, JSON.stringify(r.failed));
    env = SIM.create({ page: "results", delBtn: true });
    r = await D.run({ goal: "删除第一首", scope: "酷狗音乐" }, env);
    assert.ok(r.ok && env.S.deleted && /删除/.test(env.S.confirms[0]), JSON.stringify(r));
    ok("Orient ② 老师接手、又说话了就停；Act 意图层：要点的东西写着「删除 / 发送 / 付款」先确认，拦下了就不做");
  }
  {
    // 没进展：点「返回」也回不去 → 带着页面请云端重新派
    let env = SIM.create({ page: "detail" });
    let r = await D.run(PLAY, env);
    assert.ok(r.ok && env.S.clicks[0].k === "back", "详情页：小模型自己点返回，再搜、再放：" + JSON.stringify(env.S.clicks.map((c) => c.k)));
    env = SIM.create({ page: "detail2" });
    r = await D.run(PLAY, env);
    assert.ok(!r.ok && r.failed.code === "REPLAN" && /歌手详情/.test(r.failed.page) && r.acts.length === 3, "连着 3 下没反应：REPLAN + 页面：" + JSON.stringify(r).slice(0, 300));
    // 小模型说做完了，可终态没到：不信它
    env = SIM.create({ doneEarly: true });
    r = await D.run(PLAY, env);
    assert.ok(!r.ok && r.failed.code === "REPLAN" && /一直没到/.test(r.failed.why), JSON.stringify(r.failed));
    ok("没进展就停：连着 3 下没反应、小模型说做完了可终态没到 → REPLAN，带上锁定窗口现在的页面（纯文本）");
  }
  {
    // 黑板：读出来的记作 $名字，下一个任务的 goal 里直接用；字还没认出来就等它
    let env = SIM.create({ page: "results", slowRead: 400 });
    let r = await D.run("目标：读出列表上面的标题，记作 $标题\n软件：酷狗音乐", env);
    assert.ok(r.ok && r.vars && r.vars["标题"] === "搜索结果", "读到了（识别器 0.4 秒才认出来）：" + JSON.stringify(r).slice(0, 300));
    env = SIM.create();
    r = await D.run({ goal: "在酷狗里放周杰伦唱的《$歌》，不要 Live 版", scope: "酷狗音乐", done_condition: "在放音乐 来自 酷狗音乐" }, env, { board: { 歌: "晴天" } });
    assert.ok(r.ok && env.S.typed === "晴天 周杰伦" && env.S.reqs[0].goal.includes("《晴天》"), "黑板上的 $歌 换进目标：" + env.S.typed);
    ok("黑板：goal 里「…记作 $名字」，小模型 GOAL_DONE 带回读到的字；下一个任务的 goal 写 $名字（只在内存里）");
  }
  {
    // 微调样本（lg.step/1）：目标 + 这一帧 + 最近 3 下 → 一行动作；打的字只记几个字（画面描述里、动作里都是）
    const env = SIM.create();
    await D.run(PLAY, env);
    const xs = env.S.samples || [];
    assert.ok(xs.length >= 4 && xs.every((x) => x.fmt === "lg.step/1" && x.goal && typeof x.frame === "string" && x.history.length <= 3 && x.output), JSON.stringify(xs[0]));
    assert.ok(xs.some((x) => x.output === "输入 <6 字>") && !xs.some((x) => /输入框「晴天|输入 "/.test(JSON.stringify(x))), "打的字不进样本：" + xs.map((x) => x.output).join(" / "));
    assert.ok(xs.some((x) => /输入框「<6 字>」/.test(x.frame)) && env.S.reqs.some((q) => /输入框「晴天 周杰伦」/.test(q.frame)), "样本里的框只写几个字；给模型看的是原样");
    const inp = D.step.input({ goal: "g", frame: "窗口「x」", history: ["点 #1 → 变了", "a", "b", "c"] });
    assert.ok(/【目标】g/.test(inp) && /【这一帧】/.test(inp) && /【最近 3 下】\n1\. a\n2\. b\n3\. c/.test(inp) && /GOAL_DONE/.test(inp) && /DISMISS_MODAL/.test(inp), inp);
    ok(`微调样本 ${xs.length} 条（lg.step/1）：输入固定是 目标 + 这一帧 + 最近 3 下，输出一行动作；打的字只记几个字`);
  }
  {
    const p = D.prompt();
    for (const w of ["goal", "scope", "done_condition", "不写步骤", "$名字", "条件："]) assert.ok(p.includes(w), "说明里有「" + w + "」");
    assert.ok(!/8 个原语|双击 \[|如果 .* 那么/.test(p), "说明里没有步骤、原语");
    assert.ok(p.length < 2000, "说明不长：" + p.length);
    for (const line of p.split("例子：\n")[1].split("\n只回")[0].trim().split("\n")) { const c = D.compile(line); assert.ok(c.ok, "例子都对：" + line + JSON.stringify(c.errors)); }
    ok(`给云端的那一页 ${p.length} 字：只讲怎么写任务（goal / scope / done_condition），例子都能直接交`);
  }
  console.log("lg-dict：全部通过");
})().catch((e) => { console.error(e); process.exit(1); });
