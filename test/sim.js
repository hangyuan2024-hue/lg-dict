// 测试用的小世界：一个像酷狗的软件，按 lg.world/1 的样子交出实体和变化，按点击、打字、按键改自己的样子。
//   时间是假的（一下就走完）：wait(ms) 直接把时钟拨到下一件事或 ms 以后
"use strict";
function create(opt = {}) {
  let t = 1000, seqId = 10;
  const ids = new Map(), idOf = (k) => { if (!ids.has(k)) ids.set(k, ++seqId); return ids.get(k); };
  const S = { focused: false, text: "", page: opt.page || "home", playing: null, popup: null, clicks: [], plainIgnored: 0, typed: "", sounds: [] };
  const songs = opt.songs || [["晴天", "刘瑞琦", "晴天"], ["晴天", "周杰伦", "叶惠美"], ["晴天 (Live)", "周杰伦", "地表最强"], ["稻香", "周杰伦", "魔杰座"]];
  const gray = new Set(opt.gray || []);
  const due = []; const later = (ms, fn) => due.push({ at: t + ms, fn });
  const W = { x: 100, y: 80, w: 1200, h: 760 };
  function build() {
    const E = [];
    const add = (k, e) => { const x = { id: idOf(k), ...e }; E.push(x); return x; };
    const win = add("win", { kind: "window", name: "酷狗音乐", box: W, parent: 1, z: 1, ext: { app: "KuGou" }, state: { focused: true } });
    const head = add("head", { kind: "panel", role: "header", box: { x: W.x, y: W.y, w: W.w, h: 60 }, parent: win.id, z: 2 });
    const inp = add("input", { kind: "control", role: "input", box: { x: W.x + 420, y: W.y + 13, w: 300, h: 34 }, parent: head.id, z: 3, state: S.focused ? { focused: true } : {} });
    if (S.text) add("q", { kind: "text", text: { value: S.text, size: 14 }, box: { x: inp.box.x + 12, y: inp.box.y + 10, w: 80, h: 14 }, parent: inp.id, z: 4 });
    else if (!S.focused) add("hot", { kind: "text", role: "placeholder", text: { value: "热搜：海屿你", size: 14 }, box: { x: inp.box.x + 12, y: inp.box.y + 10, w: 90, h: 14 }, parent: inp.id, z: 4 });
    if (S.focused) add("caret", { kind: "line", role: "caret", box: { x: inp.box.x + 14 + S.text.length * 14, y: inp.box.y + 8, w: 1, h: 18 }, parent: inp.id, z: 5, anim: { kind: "blink", active: true } });
    add("glass", { kind: "icon", name: "搜索", box: { x: inp.box.x + inp.box.w - 30, y: inp.box.y + 7, w: 20, h: 20 }, parent: inp.id, z: 4 });
    add("wclose", { kind: "icon", name: "关闭", box: { x: W.x + W.w - 30, y: W.y + 20, w: 16, h: 16 }, parent: head.id, z: 3 });
    if (S.page === "results") {
      add("title", { kind: "text", role: "title", text: { value: "搜索结果", size: 20 }, box: { x: W.x + 210, y: W.y + 80, w: 80, h: 20 }, parent: win.id, z: 2 });
      const list = add("list", { kind: "panel", role: "list", box: { x: W.x + 200, y: W.y + 150, w: 1000, h: 500 }, parent: win.id, z: 2 });
      songs.forEach((s, i) => {
        const y = W.y + 160 + i * 44, row = add("row" + i, { kind: "panel", role: "listitem", box: { x: W.x + 200, y, w: 1000, h: 40 }, parent: list.id, z: 3 });
        const g = gray.has(i);
        add("name" + i, { kind: "text", text: { value: s[0], size: 15 }, box: { x: W.x + 250, y: y + 12, w: 15 * s[0].length, h: 15 }, parent: row.id, z: 4, state: g ? { disabled: true } : {} });
        add("artist" + i, { kind: "text", text: { value: s[1], size: 14 }, box: { x: W.x + 490, y: y + 12, w: 14 * s[1].length, h: 14 }, parent: row.id, z: 4 });
        add("album" + i, { kind: "text", text: { value: s[2], size: 14 }, box: { x: W.x + 650, y: y + 12, w: 14 * s[2].length, h: 14 }, parent: row.id, z: 4 });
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
  function refresh(cause) {
    const next = build(), old = new Map(cur.map((e) => [e.id, e])), nw = new Map(next.map((e) => [e.id, e]));
    for (const e of next) { const o = old.get(e.id); if (!o) log.push({ op: "add", id: e.id, t, cause }); else if (JSON.stringify(o) !== JSON.stringify(e)) log.push({ op: "update", id: e.id, t, fields: ["text", "state", "box"].filter((f) => JSON.stringify(o[f]) !== JSON.stringify(e[f])), cause }); }
    for (const e of cur) if (!nw.has(e.id)) log.push({ op: "remove", id: e.id, t, box: e.box, kind: e.kind, cause });
    cur = next;
  }
  const at = (p) => cur.filter((e) => e.kind !== "window" && p.x >= e.box.x && p.x <= e.box.x + e.box.w && p.y >= e.box.y && p.y <= e.box.y + e.box.h).sort((a, b) => b.z - a.z)[0] || null;
  const keyOfId = (id) => [...ids.entries()].find(([, v]) => v === id)?.[0] || "";
  function onClick(p, o) {
    const e = at(p); const k = e ? keyOfId(e.id) : ""; S.clicks.push({ k, double: !!o.double, via: (o.alt && o.alt.via) || "" });
    if (S.popup) { if (k === "popx") S.popup = null; refresh("a"); return; }
    if (k === "input" || k === "hot" || k === "q") {
      if (opt.ignorePlain && !(o.alt && o.alt.via === "post")) { S.plainIgnored++; return; }
      S.focused = true; refresh("a"); return;
    }
    if (k === "glass") { if (S.text) search(); return; }
    if (/^(name|artist|album|row)\d+$/.test(k) && o.double) {
      const i = +k.match(/\d+/)[0];
      if (gray.has(i)) { later(150, () => { S.popup = "歌曲暂无音源"; refresh("a"); }); return; }
      later(200, () => { S.playing = songs[i]; log.push({ op: "sound", kind: "start", source: "KuGou.exe", t, level: -18, what: "music" }); S.sounds = [{ source: "KuGou.exe", active: true, what: "music" }]; });
      return;
    }
  }
  function search() { later(300, () => { S.page = "results"; S.focused = false; refresh("a"); }); }
  const env = {
    S, changeLog: log,
    now: () => t,
    world: () => ({ entities: cur, win: cur.find((e) => e.kind === "window"), screen: { w: 1920, h: 1080 }, sounds: S.sounds, overlay: S.popup ? cur.find((e) => keyOfId(e.id) === "pop").box : null }),
    changes: (t0) => log.filter((c) => c.t >= t0),
    wait: async (ms) => { const end = t + ms; due.sort((a, b) => a.at - b.at); if (due.length && due[0].at <= end) { t = Math.max(t, due[0].at); const d = due.shift(); d.fn(); } else t = end; },
    act: {
      open: async (app) => { S.opened = app; return { ok: true }; },
      focus: async () => ({ ok: true }),
      click: async (p, o = {}) => { onClick(p, o); return { ok: true, via: o.alt && o.alt.via }; },
      hover: async () => ({ ok: true }),
      drag: async () => ({ ok: true }),
      type: async (text) => { if (S.focused) { S.text += text; S.typed += text; refresh("a"); } return { ok: true }; },
      keys: async (k) => { S.keys = (S.keys || []).concat(k); if (k === "enter" && S.focused && S.text) search(); if (k === "esc" && S.popup) { S.popup = null; refresh("a"); } return { ok: true }; },
      scroll: async () => ({ ok: true }),
      confirm: async (text) => { S.confirms = (S.confirms || []).concat(text); return opt.confirm !== false; },
      say: async (text) => { S.said = (S.said || []).concat(text); },
      ask: async () => opt.answer || "好",
      alt: async (what) => (opt.alts === false ? [] : what === "click" || what === "double" ? [{ name: "post", via: "post" }] : []),
      learn: (note) => { S.learned = (S.learned || []).concat(note); },
    },
    // 测试用的「假模型」：真的是本地视觉语言模型看画面认；这里照着这个小世界的样子按描述里的几个词认，只为测执行器
    locate: async (q, w) => {
      S.asked = (S.asked || 0) + 1;
      const E = w.entities, txt = (e) => (e.text && e.text.value) || e.name || "", d = String(q.desc || "");
      const at = (e) => (e ? { ok: true, id: e.id, box: e.box, x: e.box.x + (e.role === "input" ? e.box.w * 0.35 : e.box.w / 2), y: e.box.y + e.box.h / 2 } : { ok: false, code: "NOT_FOUND", why: "模型没认出来" });
      if (opt.noModel) return { ok: false, code: "NO_MODEL", why: "本地模型没装" };
      if (q.text && !d) return at(E.find((e) => q.text.is != null ? txt(e) === q.text.is : txt(e).includes(q.text.has)));
      if (/搜索框/.test(d)) return at(E.find((e) => e.role === "input"));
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
      if (/关掉.*弹窗/.test(g.goal)) { if (!w.overlay) return { done: true }; const x = w.entities.find((e) => e.name === "关闭" && e.box.y > w.overlay.y && e.box.y < w.overlay.y + w.overlay.h); return x ? { action: { prim: "click", x: x.box.x + 5, y: x.box.y + 5, id: x.id, label: "关闭" } } : { action: { prim: "keys", keys: "esc" } }; }
      return { done: true };
    },
  };
  return env;
}
module.exports = { create };
