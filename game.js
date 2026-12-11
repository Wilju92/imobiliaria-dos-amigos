// Lógica do jogo (roda só no servidor). Valores em "mil reais".
const G = { roxo: 1, ceu: 1, rosa: 1, lar: 1, ver: 1, ama: 1, vde: 1, azu: 1 };
const P = (n, g, p) => ({ t: "p", n, g, p, r: Math.round(p / 10) });
const SR = { t: "sr", n: "Sorte ou Revés" };
const C = (n) => ({ t: "c", n, p: 180 });
const SP = [
  { t: "go", n: "Início" }, P("Av. Ipiranga", "roxo", 60), SR, P("Av. São João", "roxo", 60), { t: "tax", n: "Imposto de Renda", v: 200 }, C("Cia. Ferroviária"), P("Rua da Consolação", "ceu", 100), SR, P("Rua Augusta", "ceu", 100), P("Av. Paulista", "ceu", 120),
  { t: "jail", n: "Prisão" }, P("Higienópolis", "rosa", 140), C("Cia. de Energia"), P("Jardins", "rosa", 160), C("Cia. de Ônibus"), P("Moema", "lar", 180), SR, P("Vila Mariana", "lar", 180), P("Brooklin", "lar", 200), C("Cia. Aérea"),
  { t: "fer", n: "Feriado" }, P("Copacabana", "ver", 220), SR, P("Ipanema", "ver", 220), P("Leblon", "ver", 240), C("Cia. de Navegação"), P("Barra", "ama", 260), P("Botafogo", "ama", 260), C("Cia. de Saneamento"), P("Flamengo", "ama", 280),
  { t: "gojail", n: "Vá para a Prisão" }, P("Savassi", "vde", 300), P("Pampulha", "vde", 300), SR, P("Lourdes", "vde", 320), SR, P("Moinhos de Vento", "azu", 350), { t: "bonus", n: "Lucros e Dividendos", v: 200 }, P("Bela Vista", "azu", 350), P("Batel", "azu", 400),
];
const CARDS = [
  [1, "Ganhou um bolão com os amigos", 100], [1, "Restituição do imposto", 50], [1, "Herança de uma tia distante", 150], [1, "Vendeu o carro velho", 80], [1, "Prêmio de melhor vizinho", 40], [1, "Bônus no trabalho", 120],
  [0, "Multa de trânsito", 30], [0, "Conserto do carro", 50], [0, "Consulta no dentista", 80], [0, "Churrasco saiu caro", 40], [0, "Celular caiu na piscina", 60], [0, "Reforma do telhado", 100],
];
const START = 2558, GO = 200, BRIBE = 50;
const fmt = (v) => (v < 0 ? "-" : "") + "R$ " + (Math.abs(v) * 1000).toLocaleString("pt-BR");
const d6 = () => 1 + Math.floor(Math.random() * 6);

function newGame(lobby) {
  const order = [...lobby].sort(() => Math.random() - 0.5);
  const g = {
    players: order.map((p) => ({ pid: p.pid, name: p.name, color: p.color, pos: 0, money: START, jail: false, out: false })),
    own: {}, turn: 0, pot: 0, phase: "roll", dice: [1, 1], dbl: 0, again: false, log: [], msg: "", seq: 0,
  };
  log(g, `Partida começou! Ordem: ${order.map((p) => p.name).join(", ")}.`);
  g.msg = `Vez de ${g.players[0].name}. Role os dados!`;
  return g;
}
function log(g, t) { g.log.unshift(t); g.log = g.log.slice(0, 40); }
const cur = (g) => g.players[g.turn];
function rentOf(g, i, sum) {
  const s = SP[i], o = g.own[i];
  if (s.t === "c") { const n = Object.keys(g.own).filter((k) => SP[k].t === "c" && g.own[k] === o).length; return sum * 5 * n; }
  const all = SP.every((x, k) => x.g !== s.g || g.own[k] === o);
  return all ? s.r * 2 : s.r;
}
function move(g, n) {
  const p = cur(g);
  for (let k = 0; k < n; k++) { p.pos = (p.pos + 1) % 40; if (p.pos === 0) { p.money += GO; log(g, `${p.name} passou pelo Início e recebeu ${fmt(GO)}.`); } }
}
function sendJail(g, p) { p.pos = 10; p.jail = true; g.dbl = 0; }
function land(g, sum, dbl) {
  const p = cur(g), s = SP[p.pos];
  g.again = dbl;
  if (s.t === "p" || s.t === "c") {
    const o = g.own[p.pos];
    if (o === undefined) { g.phase = "buy"; g.msg = `${p.name} parou em ${s.n}. Está à venda por ${fmt(s.p)}.`; return; }
    if (o !== g.turn) { const r = rentOf(g, p.pos, sum), ow = g.players[o]; p.money -= r; ow.money += r; g.msg = `${p.name} pagou ${fmt(r)} de aluguel a ${ow.name}.`; log(g, g.msg); }
    else g.msg = `${p.name} está em casa, em ${s.n}.`;
  } else if (s.t === "sr") {
    const c = CARDS[Math.floor(Math.random() * CARDS.length)];
    if (c[0]) { p.money += c[2]; g.msg = `Sorte! ${c[1]}: ${p.name} recebe ${fmt(c[2])}.`; }
    else { p.money -= c[2]; g.pot += c[2]; g.msg = `Revés! ${c[1]}: ${p.name} paga ${fmt(c[2])}, que vai para o Feriado.`; }
    log(g, g.msg);
  } else if (s.t === "fer") {
    if (g.pot > 0) { p.money += g.pot; g.msg = `Feriado! ${p.name} recebeu o acumulado de ${fmt(g.pot)}.`; g.pot = 0; } else g.msg = "Feriado! O acumulado está vazio.";
    log(g, g.msg);
  } else if (s.t === "tax") { p.money -= s.v; g.msg = `${p.name} pagou ${fmt(s.v)} de Imposto de Renda.`; log(g, g.msg); }
  else if (s.t === "bonus") { p.money += s.v; g.msg = `${p.name} recebeu ${fmt(s.v)} de Lucros e Dividendos.`; log(g, g.msg); }
  else if (s.t === "gojail") { sendJail(g, p); g.again = false; g.msg = `${p.name} foi para a Prisão!`; log(g, g.msg); }
  else g.msg = s.t === "jail" ? `${p.name} está só de visita na Prisão.` : `${p.name} está no Início.`;
  finish(g);
}
function finish(g) {
  const p = cur(g);
  if (g.again && !p.jail) { g.phase = "roll"; g.msg += " Tirou dupla, joga de novo!"; } else g.phase = "end";
}
function nextTurn(g) {
  g.dbl = 0; g.again = false; let n = g.turn;
  do n = (n + 1) % g.players.length; while (g.players[n].out);
  g.turn = n; const p = cur(g);
  g.phase = p.jail ? "jail" : "roll";
  g.msg = p.jail ? `${p.name} está preso. Cante a soma dos dados para tentar fugir.` : `Vez de ${p.name}. Role os dados!`;
}
// a: roll | buy | skip | esc | next | force (passar a vez de quem caiu)
function act(g, idx, a, guess) {
  const p = cur(g);
  if (a === "force") { if (idx === g.turn) return "Não pode."; log(g, `A vez de ${p.name} foi passada (sem conexão).`); if (g.phase === "buy") g.phase = "end"; nextTurn(g); g.seq++; return; }
  if (idx !== g.turn) return "Não é a sua vez.";
  if (a === "roll" && g.phase === "roll") {
    const d = [d6(), d6()], sum = d[0] + d[1], dbl = d[0] === d[1];
    g.dice = d;
    if (dbl && ++g.dbl === 3) { log(g, `${p.name} tirou 3 duplas seguidas e foi preso!`); g.msg = `${p.name} tirou 3 duplas seguidas e foi para a Prisão!`; sendJail(g, p); g.again = false; finish(g); }
    else { log(g, `${p.name} tirou ${d[0]} + ${d[1]} = ${sum}${dbl ? " (dupla!)" : ""}.`); move(g, sum); land(g, sum, dbl); }
  } else if (a === "buy" && g.phase === "buy") {
    const s = SP[p.pos]; if (p.money < s.p) return "Dinheiro insuficiente.";
    p.money -= s.p; g.own[p.pos] = g.turn; g.msg = `${p.name} comprou ${s.n}!`; log(g, g.msg); finish(g);
  } else if (a === "skip" && g.phase === "buy") { g.msg = `${p.name} não comprou ${SP[p.pos].n}.`; finish(g); }
  else if (a === "esc" && g.phase === "jail") {
    const n = Math.max(2, Math.min(12, Math.round(+guess) || 7));
    const d = [d6(), d6()], sum = d[0] + d[1]; g.dice = d;
    if (sum === n) { p.money -= BRIBE; p.jail = false; log(g, `${p.name} cantou ${n}, saiu ${sum} e fugiu pagando ${fmt(BRIBE)} de propina.`); move(g, sum); land(g, sum, false); g.msg = `Fugiu! ` + g.msg; }
    else { g.msg = `${p.name} cantou ${n}, mas saiu ${sum}. Continua preso.`; log(g, g.msg); g.phase = "end"; }
  } else if (a === "next" && g.phase === "end") nextTurn(g);
  else return "Ação inválida agora.";
  g.seq++;
}
module.exports = { SP, START, newGame, act };
