const express = require("express");
const http = require("http");
const path = require("path");
const crypto = require("crypto");
const { Server } = require("socket.io");
const { newGame, act, SP, START } = require("./game");

const COLORS = ["#e53935", "#fb8c00", "#fdd835", "#9ccc3a", "#2e7d32", "#00acc1", "#1e88e5", "#283593", "#8e24aa", "#ec407a", "#6d4c41", "#90a4ae", "#fafafa", "#212121"];
const app = express();
app.use(express.static(path.join(__dirname, "public")));
app.get("/tabuleiro.js", (_q, r) => r.type("js").send(`window.SP=${JSON.stringify(SP)};window.START=${START};`));
app.get("/healthz", (_q, r) => r.send("ok"));
const srv = http.createServer(app);
const io = new Server(srv);
const rooms = new Map();

const newCode = () => { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ"; let c; do c = Array.from({ length: 4 }, () => A[crypto.randomInt(A.length)]).join(""); while (rooms.has(c)); return c; };
const pub = (r) => ({ code: r.code, host: r.host, lobby: r.lobby.map(({ pid, name, color, online }) => ({ pid, name, color, online })), game: r.game });
const send = (r) => { r.touched = Date.now(); io.to(r.code).emit("estado", pub(r)); };
const clean = (s) => String(s || "").replace(/\s+/g, " ").trim().slice(0, 16);

function join(sock, r, token, name, color) {
  let me = r.lobby.find((p) => p.token === token);
  if (!me) {
    if (r.game) return { err: "A partida já começou nesta sala." };
    if (r.lobby.length >= 6) return { err: "A mesa está cheia (6 jogadores)." };
    name = clean(name);
    if (!name) return { err: "Digite um nome." };
    if (!COLORS.includes(color)) return { err: "Escolha a cor do seu pino." };
    if (r.lobby.some((p) => p.color === color)) return { err: "Essa cor já foi escolhida. Escolha outra." };
    if (r.lobby.some((p) => p.name.toLowerCase() === name.toLowerCase())) return { err: "Já tem alguém com esse nome." };
    me = { pid: crypto.randomUUID().slice(0, 8), token, name, color, online: 0 };
    r.lobby.push(me);
    if (!r.host) r.host = me.pid;
  }
  me.online++;
  sock.data = { code: r.code, pid: me.pid };
  sock.join(r.code);
  send(r);
  return { ok: true, code: r.code, pid: me.pid };
}

io.on("connection", (sock) => {
  const room = () => sock.data && rooms.get(sock.data.code);
  const ok = (cb, v) => typeof cb === "function" && cb(v || { ok: true });
  sock.on("ver", (d, cb) => { const r = rooms.get(String(d?.code || "").toUpperCase()); ok(cb, r ? { ok: true, room: pub(r) } : { err: "Sala não encontrada." }); });
  sock.on("criar", (d, cb) => {
    if (room()) return ok(cb, { err: "Você já está numa sala." });
    const r = { code: newCode(), host: null, lobby: [], game: null, touched: Date.now() };
    rooms.set(r.code, r);
    const res = join(sock, r, String(d?.token || ""), d?.name, d?.color);
    if (res.err) rooms.delete(r.code);
    ok(cb, res);
  });
  sock.on("entrar", (d, cb) => {
    if (room()) return ok(cb, { err: "Você já está numa sala." });
    const r = rooms.get(String(d?.code || "").toUpperCase());
    if (!r) return ok(cb, { err: "Sala não encontrada. Confira o código." });
    ok(cb, join(sock, r, String(d?.token || ""), d?.name, d?.color));
  });
  sock.on("sair", (_d, cb) => {
    const r = room(); if (!r) return ok(cb);
    const me = r.lobby.find((p) => p.pid === sock.data.pid);
    sock.leave(r.code); sock.data = null;
    if (me && !r.game) { r.lobby = r.lobby.filter((p) => p !== me); if (r.host === me.pid) r.host = r.lobby[0]?.pid || null; }
    else if (me) me.online = Math.max(0, me.online - 1);
    if (!r.lobby.length) rooms.delete(r.code); else send(r);
    ok(cb);
  });
  sock.on("remover", (d, cb) => {
    const r = room(); if (!r || r.game || r.host !== sock.data.pid || d?.pid === r.host) return ok(cb, { err: "Não pode." });
    const gone = r.lobby.find((p) => p.pid === d?.pid);
    r.lobby = r.lobby.filter((p) => p !== gone);
    if (gone) for (const s of io.sockets.sockets.values()) if (s.data?.pid === gone.pid) { s.leave(r.code); s.data = null; s.emit("removido"); }
    send(r); ok(cb);
  });
  sock.on("comecar", (_d, cb) => {
    const r = room(); if (!r || r.host !== sock.data.pid) return ok(cb, { err: "Só quem criou a sala pode começar." });
    if (r.lobby.length < 2) return ok(cb, { err: "São precisos pelo menos 2 jogadores." });
    r.game = newGame(r.lobby); send(r); ok(cb);
  });
  sock.on("nova", (_d, cb) => {
    const r = room(); if (!r || r.host !== sock.data.pid) return ok(cb, { err: "Só quem criou a sala pode reiniciar." });
    r.game = null; send(r); ok(cb);
  });
  sock.on("acao", (d, cb) => {
    const r = room(); if (!r?.game) return ok(cb, { err: "Sem partida." });
    const idx = r.game.players.findIndex((p) => p.pid === sock.data.pid);
    if (idx < 0) return ok(cb, { err: "Você não está nesta partida." });
    if (d?.a === "force") { const c = r.lobby.find((p) => p.pid === r.game.players[r.game.turn].pid); if (c?.online) return ok(cb, { err: "Esse jogador está conectado." }); }
    const err = act(r.game, idx, d?.a, d?.guess);
    if (err) return ok(cb, { err });
    send(r); ok(cb);
  });
  sock.on("disconnect", () => {
    const r = room(); if (!r) return;
    const me = r.lobby.find((p) => p.pid === sock.data.pid);
    if (me) me.online = Math.max(0, me.online - 1);
    send(r);
  });
});

// apaga salas paradas há mais de 12 horas
setInterval(() => { const lim = Date.now() - 12 * 3600e3; for (const [c, r] of rooms) if (r.touched < lim && !r.lobby.some((p) => p.online)) rooms.delete(c); }, 600e3);

const PORT = process.env.PORT || 3000;
srv.listen(PORT, () => console.log("Imobiliária dos Amigos rodando na porta " + PORT));
