// 测试用的小世界：一个像酷狗的软件（旁边一个微信），按 lg.world/1 的样子交出实体和变化，按点击、打字、按键改自己的样子。
//   时间是假的（一下就走完）：wait(ms) 直接把时钟拨到下一件事或 ms 以后。
//   decide 是测试用的「单步状态转移函数」：照这个小世界的样子按目标里的几个词挑下一下（真的是本机视觉语言模型看画面想），只为测执行器
"use strict";
function create(opt = {}) {
  let t = 1000, seqId = 10;
  const ids = new Map(), idOf = (k) => { if (!ids.has(k)) ids.set(k, ++seqId); return ids.get(k); };
  const S = { focused: false, text: "", page: opt.page || "home", playing: null, popup: null, clicks: [], plainIgnored: 0, typed: "", sounds: opt.playingBefore ? [{ source: "KuGou.exe", active: true, what: "music", since: 0 }] : [], front: "kugou", focuses: [], withins: [] };
  const songs = opt.songs || [["晴天", "刘瑞琦", "晴天"], ["晴天", "周杰伦", "叶惠美"], ["晴天 (Live)", "周杰伦", "地表最强"], ["稻香", "周杰伦", "魔杰座"]];
  const gray = new Set(opt.gray || []);
  const due = []; const later = (ms, fn) => due.push({ at: t + ms, fn });
  const W = { x: 100, y: 80, w: 1200, h: 760 }, WX = { x: 1320, y: 120, w: 560, h: 700 };   // 酷狗、旁边一个微信
  function build() {
    const E = [];
    const add = (k, e) => { const x = { id: idOf(k), ...e }; E.push(x); return x; };
    const win = add("win", { kind: "window", name: "酷狗音乐", box: W, parent: 1, z: 1, ext: { app: "KuGou.exe" }, state: S.front === "kugou" ? { focused: true } : {} });
    const wx = add("wx", { kind: "window", name: "微信", box: WX, parent: 1, z: 1, ext: { app: "WeChat.exe" }, state: S.front === "wechat" ? { focused: true } : {} });
    if (S.child) add("child", { kind: "window", name: "酷狗设置", box: { x: W.x + 300, y: W.y + 150, w: 500, h: 400 }, parent: 1, z: 6, ext: { app: "KuGou.exe" }, state: S.front === "child" ? { focused: true } : {} });
    add("wxmsg", { kind: "text", text: { value: "文件传输助手", size: 14 }, box: { x: WX.x + 80, y: WX.y + 100, w: 84, h: 14 }, parent: wx.id, z: 2 });
    add("wxsearch", { kind: "control", role: "input", box: { x: WX.x + 60, y: WX.y + 20, w: 240, h: 28 }, parent: wx.id, z: 2 });
    const head = add("head", { kind: "panel", role: "header", box: { x: W.x, y: W.y, w: W.w, h: 60 }, parent: win.id, z: 2 });
    // 点进了一个详情页：左上角有「返回」，搜索框没了（找不到东西时执行器先试「返回」）
    if (S.page === "detail" || S.page === "detail2") { add("back", { kind: "icon", name: "返回", box: { x: W.x + 16, y: W.y + 70, w: 20, h: 20 }, parent: win.id, z: 3 }); add("dt", { kind: "text", text: { value: "歌手详情", size: 18 }, box: { x: W.x + 60, y: W.y + 70, w: 72, h: 18 }, parent: win.id, z: 3 }); return E; }
    const inp = add("input", { kind: "control", role: "input", box: { x: W.x + 420, y: W.y + 13, w: 300, h: 34 }, parent: head.id, z: 3, state: S.focused ? { focused: true } : {} });
    if (S.text) add("q", { kind: "text", text: { value: S.text, size: 14 }, box: { x: inp.box.x + 12, y: inp.box.y + 10, w: 80, h: 14 }, parent: inp.id, z: 4 });
    else if (!S.focused) add("hot", { kind: "text", role: "placeholder", text: { value: "热搜：海屿你", size: 14 }, box: { x: inp.box.x + 12, y: inp.box.y + 10, w: 90, h: 14 }, parent: inp.id, z: 4 });
    if (S.focused) add("caret", { kind: "line", role: "caret", box: { x: inp.box.x + 14 + S.text.length * 14, y: inp.box.y + 8, w: 1, h: 18 }, parent: inp.id, z: 5, anim: { kind: "blink", active: true } });
    add("glass", { kind: "icon", name: "搜索", box: { x: inp.box.x + inp.box.w - 30, y: inp.box.y + 7, w: 20, h: 20 }, parent: inp.id, z: 4 });
    add("wclose", { kind: "icon", name: "关闭", box: { x: W.x + W.w - 30, y: W.y + 20, w: 16, h: 16 }, parent: head.id, z: 3 });
    if (S.page === "results") {
      if (opt.delBtn && !S.deleted) add("del", { kind: "control", role: "button", name: "删除", box: { x: W.x + 1000, y: W.y + 80, w: 60, h: 24 }, parent: win.id, z: 3 });
      add("title", { kind: "text", role: "title", text: { value: opt.slowRead && !S.titleRead ? null : "搜索结果", size: 20 }, box: { x: W.x + 210, y: W.y + 80, w: 80, h: 20 }, parent: win.id, z: 2 });
      const list = add("list", { kind: "panel", role: "list", box: { x: W.x + 200, y: W.y + 150, w: 1000, h: 500 }, parent: win.id, z: 2 });
      songs.forEach((s, i) => {
        const y = W.y + 160 + i * 44, row = add("row" + i, { kind: "panel", role: "listitem", box: { x: W.x + 200, y, w: 1000, h: 40 }, parent: list.id, z: 3 });
        const g = gray.has(i);
        add("name" + i, { kind: "text", text: { value: s[0], size: 15 }, box: { x: W.x + 250, y: y + 12, w: 15 * s[0].length, h: 15 }, parent: row.id, z: 4, state: g ? { disabled: true } : {} });
        add("artist" + i, { kind: "text", text: { value: s[1], size: 14 }, box: { x: W.x + 490, y: y + 12, w: 14 * s[1].length, h: 14 }, parent: row.id, z: 4, state: g ? { disabled: true } : {} });
        add("album" + i, { kind: "text", text: { value: s[2], size: 14 }, box: { x: W.x + 650, y: y + 12, w: 14 * s[2].length, h: 14 }, parent: row.id, z: 4, state: g ? { disabled: true } : {} });
      });
    }
    if (S.popup) {
      const pb = { x: W.x + 400, y: W.y + 260, w: 400, h: 200 };
      const pop = add("pop", { kind: "panel", box: pb, parent: win.id, z: 9 });
      add("popt", { kind: "text", text: { value: S.popup, size: 16 }, box: { x: pb.x + 40, y: pb.y + 60, w: 200, h: 16 }, parent: pop.id, z: 10 });
      add("popx", { kind: "icon", name: "关闭", box: { x: pb.x + pb.w - 28, y: pb.y + 10, w: 14, h: 14 }, parent: pop.id, z: 10 });
    }
    return E;
  }
  let cur = build(); const log = [];
  const sigOf = () => cur.filter((e) => e.kind !== "window").map((e) => [e.id, (e.text && e.text.value) || e.name || "", e.box.x, e.box.y].join(":")).join("|") + "|" + S.front + "|" + (S.popup || "");
  let sig = sigOf();
  // 字过一会儿才认出来（真的世界引擎里识别器是异步的）
  if (opt.slowRead) later(opt.slowRead, () => { S.titleRead = true; refresh("r"); });
  function refresh(cause) {
    const next = build(), old = new Map(cur.map((e) => [e.id, e])), nw = new Map(next.map((e) => [e.id, e]));
    for (const e of next) { const o = old.get(e.id); if (!o) log.push({ op: "add", id: e.id, t, cause }); else if (JSON.stringify(o) !== JSON.stringify(e)) log.push({ op: "update", id: e.id, t, fields: ["text", "state", "box"].filter((f) => JSON.stringify(o[f]) !== JSON.stringify(e[f])), cause }); }
    for (const e of cur) if (!nw.has(e.id)) log.push({ op: "remove", id: e.id, t, box: e.box, kind: e.kind, cause });
    cur = next; sig = sigOf();
  }
  if (opt.popupAt) later(opt.popupAt, () => { S.popup = "开通会员，畅听百万曲库"; refresh("x"); });
  if (opt.flipAt) later(opt.flipAt, () => { S.page = "results"; S.focused = false; refresh("x"); });   // 页面自己变了（慢慢加载出来的）
  const at = (p) => cur.filter((e) => e.kind !== "window" && p.x >= e.box.x && p.x <= e.box.x + e.box.w && p.y >= e.box.y && p.y <= e.box.y + e.box.h).sort((a, b) => b.z - a.z)[0] || null;
  const keyOfId = (id) => [...ids.entries()].find(([, v]) => v === id)?.[0] || "";
  function onClick(p, o) {
    const e = at(p); const k = e ? keyOfId(e.id) : ""; S.clicks.push({ k, double: !!o.double, via: (o.alt && o.alt.via) || "" });
    if (k === "back") { S.page = S.page === "detail2" ? "detail2" : "home"; refresh("a"); return; }
    if (S.popup) { if (k === "popx") S.popup = null; refresh("a"); return; }
    if (k === "input" || k === "hot" || k === "q") {
      if (opt.ignorePlain && !(o.alt && o.alt.via === "post")) { S.plainIgnored++; return; }
      S.focused = true; refresh("a"); return;
    }
    if (k === "glass") { if (S.text) search(); return; }
    if (k === "del") { S.deleted = true; refresh("a"); return; }
    if (/^(name|artist|album|row)\d+$/.test(k) && o.double) {
      const i = +k.match(/\d+/)[0];
      if (gray.has(i)) { later(150, () => { S.popup = "歌曲暂无音源"; refresh("a"); }); return; }
      later(200, () => { S.playing = songs[i]; log.push({ op: "sound", kind: "start", source: "KuGou.exe", t, level: -18, what: "music" }); S.sounds = [{ source: "KuGou.exe", active: true, what: "music", since: t }]; });
      return;
    }
  }
  function search() { later(300, () => { S.page = "results"; S.focused = false; refresh("a"); }); }
  const env = {
    S, changeLog: log,
    now: () => t,
    world: () => ({ entities: cur, win: cur.find((e) => e.kind === "window" && e.state && e.state.focused) || null, screen: { w: 1920, h: 1080 }, sounds: S.sounds, overlay: S.popup ? cur.find((e) => keyOfId(e.id) === "pop").box : null, sig }),
    stopped: () => !!(opt.stopAfter && S.clicks.length >= opt.stopAfter),
    heard: () => opt.heardAt != null && t >= opt.heardAt,
    learn: (f) => { S.facts = (S.facts || []).concat([f]); },
    practice: (x) => { S.samples = (S.samples || []).concat([x]); },
    // 现在这个窗口里看得到什么（纯文本）：请大模型重新拆的时候带上
    page: async (within) => { const win = cur.find((e) => e.kind === "window" && (within && within.win != null ? e.id === within.win : e.state && e.state.focused)); if (!win) return ""; const b = win.box; return [`窗口：${win.name}`, ...cur.filter((e) => e.kind !== "window" && e.box.x >= b.x && e.box.y >= b.y && e.box.x < b.x + b.w && e.box.y < b.y + b.h && ((e.text && e.text.value) || e.name)).map((e) => `- ${(e.text && e.text.value) || e.name}`)].join("\n"); },
    changes: (t0) => log.filter((c) => c.t >= t0),
    wait: async (ms) => { const end = t + ms; due.sort((a, b) => a.at - b.at); if (due.length && due[0].at <= end) { t = Math.max(t, due[0].at); const d = due.shift(); d.fn(); } else t = end; },
    act: {
      open: async (app) => { S.opened = app; if (/网易云/.test(app)) return { ok: false, why: "这台电脑上没装" }; S.front = /微信/.test(app) ? "wechat" : "kugou"; refresh("a"); return { ok: true }; },
      focus: async (app) => { S.focuses.push(app); S.front = /微信|WeChat/i.test(app) ? "wechat" : "kugou"; refresh("a"); return { ok: true }; },
      // 点之前看一眼：点的地方不在锁定的窗口里就不点（第二道保险；模型本来就只看这个窗口）
      click: async (p, o = {}) => { const w = o.within && o.within.win != null ? cur.find((e) => e.id === o.within.win) : null; if (w && !(p.x >= w.box.x && p.y >= w.box.y && p.x <= w.box.x + w.box.w && p.y <= w.box.y + w.box.h)) { S.outside = (S.outside || 0) + 1; return { code: "OUT_OF_SCOPE", why: "点的地方不在锁定的窗口里" }; } onClick(p, o); if (opt.thiefAfter && S.clicks.length === opt.thiefAfter) { S.front = "wechat"; refresh("x"); } if (opt.childAfter && S.clicks.length === opt.childAfter) { S.child = true; S.front = "child"; refresh("a"); } return { ok: true, via: o.alt && o.alt.via }; },
      hover: async () => ({ ok: true }),
      drag: async () => ({ ok: true }),
      type: async (text) => { if (S.focused) { S.text = S.selAll ? text : S.text + text; S.selAll = false; S.typed += text; refresh("a"); } return { ok: true }; },
      keys: async (k) => { S.keys = (S.keys || []).concat(k); if (k === "ctrl+a" && S.focused) S.selAll = true; if (k === "enter" && S.focused && S.text) search(); if (k === "esc" && S.popup) { S.popup = null; refresh("a"); } return { ok: true }; },
      scroll: async () => ({ ok: true }),
      confirm: async (text) => { S.confirms = (S.confirms || []).concat(text); return opt.confirm !== false; },
      say: async (text) => { S.said = (S.said || []).concat(text); },
      ask: async () => opt.answer || "好",
      alt: async (what) => (opt.alts === false ? [] : what === "click" || what === "double" ? [{ name: "post", via: "post" }] : []),
      learn: (note) => { S.learned = (S.learned || []).concat(note); },
    },
    // 测试用的「假模型」：真的是本地视觉语言模型看画面认；这里照着这个小世界的样子按描述里的几个词认，只为测执行器
    locate: async (q, w) => {
      S.asked = (S.asked || 0) + 1; S.withins.push(q.within || null);
      // 只看锁定的那个窗口（真的执行方是按窗口句柄裁图给模型）
      const lockWin = q.within && q.within.win != null ? w.entities.find((e) => e.id === q.within.win) : null;
      const inLock = (e) => !lockWin || (e.box.x >= lockWin.box.x && e.box.y >= lockWin.box.y && e.box.x < lockWin.box.x + lockWin.box.w && e.box.y < lockWin.box.y + lockWin.box.h);
      const E = w.entities.filter((e) => e.kind !== "window" && inLock(e)), txt = (e) => (e.text && e.text.value) || e.name || "", d = String(q.desc || "");
      if (opt.outside && /那一行|搜索框/.test(d)) { const x = w.entities.find((e) => e.id === idOf("wxsearch")); return { ok: true, id: x.id, box: x.box, x: x.box.x + 10, y: x.box.y + 10 }; }
      if (/回到上一页|返回/.test(d)) { const b = E.find((e) => e.name === "返回"); return b ? { ok: true, id: b.id, box: b.box, x: b.box.x + 10, y: b.box.y + 10 } : { ok: false, code: "NOT_FOUND", why: "没有返回" }; }
      const at = (e) => (e ? { ok: true, id: e.id, box: e.box, x: e.box.x + (e.role === "input" ? e.box.w * 0.35 : e.box.w / 2), y: e.box.y + e.box.h / 2 } : { ok: false, code: "NOT_FOUND", why: "模型没认出来" });
      if (opt.noModel) return { ok: false, code: "NO_MODEL", why: "本地模型没装" };
      if (q.text && !d) return at(E.find((e) => q.text.is != null ? txt(e) === q.text.is : txt(e).includes(q.text.has)));
      if (/搜索框/.test(d)) return at(E.find((e) => e.role === "input"));
      if (/标题/.test(d)) return at(E.find((e) => e.role === "title"));
      if (/搜索结果/.test(d)) return at(E.find((e) => e.role === "list"));
      if (/弹窗.*关闭|关闭.*弹窗/.test(d)) return at(E.find((e) => e.name === "关闭" && w.overlay && e.box.y > w.overlay.y && e.box.y < w.overlay.y + w.overlay.h));
      const names = (d.match(/《([^》]+)》|「([^」]+)」/g) || []).map((x) => x.slice(1, -1)), who = (d.match(/歌手是(\S+?)的/) || [])[1];
      if (/那一行/.test(d)) {
        const rows = E.filter((e) => e.role === "listitem").filter((r) => { const ts = E.filter((t) => t.parent === r.id).map(txt); return names.every((n) => ts.includes(n)) && (!who || ts.includes(who)) && !(/不要 ?Live/i.test(d) && ts.some((t) => /Live/.test(t))); });
        const r = rows[q.nth && q.nth > 0 ? q.nth - 1 : 0];
        return r ? at(E.find((t) => t.parent === r.id && names.includes(txt(t))) || r) : at(null);
      }
      return at(E.find((e) => txt(e) && d.includes(txt(e))));
    },
    decide: async (g, w) => {
      S.decides = (S.decides || 0) + 1; S.reqs = (S.reqs || []).concat([{ goal: g.goal, history: g.history, frame: g.frame, within: g.within, modal: g.modal }]);
      if (opt.noModel) return { code: "NO_MODEL", why: "本地模型没装" };
      if (opt.hang && S.decides <= opt.hang) return new Promise(() => {});   // 卡住了，一直不回
      const ans = policy(g, w);                                              // 照问的那一帧想（想得慢的话，答出来时画面可能已经变了）
      return opt.think ? new Promise((res) => later(opt.think, () => res(ans))) : ans;
    },
  };
  function policy(g, w) {
    const E = w.entities, byKey = (k) => E.find((e) => e.id === ids.get(k)) || null, txt = (e) => (e.text && e.text.value) || e.name || "";
    if (g.modal) { const x = byKey("popx"); return x ? { action: { prim: "click", id: x.id } } : { action: { prim: "keys", keys: "esc" } }; }
    if (S.popup && !opt.ignorePopup) return { dismiss: true };
    if (opt.doneEarly) return { done: true };
    if (/标题/.test(g.goal)) { const t2 = byKey("title"); return t2 && txt(t2) ? { done: true, text: txt(t2) } : { action: { prim: "wait", sec: 0.2 } }; }
    if (/删除/.test(g.goal)) { const d = byKey("del"); return d ? { action: { prim: "click", id: d.id } } : { done: true }; }
    if (/设置/.test(g.goal)) return S.front === "child" ? { done: true } : { action: { prim: "click", id: byKey("wclose").id } };
    if (/乱点/.test(g.goal)) return { action: { prim: "click", x: WX.x + 100, y: WX.y + 100 } };
    if (/发呆/.test(g.goal)) return { action: { prim: "click", id: byKey("wclose") ? byKey("wclose").id : null, x: W.x + W.w - 300, y: W.y + 400 } };
    const name = (g.goal.match(/《([^》]+)》/) || [])[1], who = (g.goal.match(/放(\S+?)(?:唱)?的《/) || [])[1];
    if (!name) return { code: "NO_EFFECT", why: "不知道怎么做" };
    if (S.playing) return { done: true };
    if (S.page === "detail" || S.page === "detail2") return { action: { prim: "click", id: byKey("back").id } };
    if (S.page === "results") {
      // 经验在「这一帧」里写着（「双击过 2 次：弹出了一块」）：这样的先不点
      const bad = (e) => new RegExp(`#${e.id} [^\\n]*弹出了一块`).test(g.frame || "");
      const rows = songs.map((s2, i) => ({ s2, i, e: byKey("row" + i) })).filter(({ s2, e }) => e && s2[0] === name && (!who || s2[1] === who) && !(/不要 ?Live/i.test(g.goal) && /Live/.test(s2[0])));
      const pick = rows.find((r) => !bad(r.e));
      return pick ? { action: { prim: "double", id: pick.e.id } } : { code: "NO_EFFECT", why: "对得上的都试过了" };
    }
    if (!S.focused) return { action: { prim: "click", id: byKey("input").id } };
    if (!S.text) return { action: { prim: "type", text: `${name} ${who || ""}`.trim() } };
    return { action: { prim: "keys", keys: "enter" } };
  }
  return env;
}
module.exports = { create };
