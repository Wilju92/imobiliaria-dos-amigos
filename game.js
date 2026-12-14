// Lógica do jogo (roda só no servidor). Valores em "mil reais".
const G = { roxo: 1, ceu: 1, rosa: 1, lar: 1, ver: 1, ama: 1, vde: 1, azu: 1 };
// Aluguel: [sem casa, 1, 2, 3, 4 casas, hotel]. Tabela própria do jogo.
const r5 = (v) => Math.max(5, Math.round(v / 5) * 5);
const P = (n, g, p) => {
  const base = Math.max(5, Math.round(p * 0.075));
  const h = p <= 120 ? 50 : p <= 200 ? 100 : p <= 280 ? 150 : 200;
  return { t: "p", n, g, p, h, rent: [base, ...[5, 15, 35, 43, 50].map((m) => r5(base * m))] };
};
const SR = { t: "sr", n: "Sorte ou Revés" };
const C = (n) => ({ t: "c", n, p: 180 });
const SP = [
  { t: "go", n: "Início" }, P("Av. Ipiranga", "roxo", 60), SR, P("Av. São João", "roxo", 60), { t: "tax", n: "Imposto de Renda", v: 200 }, C("Cia. Ferroviária"), P("Rua da Consolação", "ceu", 100), SR, P("Rua Augusta", "ceu", 100), P("Av. Paulista", "ceu", 120),
  { t: "jail", n: "Prisão" }, P("Higienópolis", "rosa", 140), C("Cia. de Energia"), P("Jardins", "rosa", 160), C("Cia. de Ônibus"), P("Moema", "lar", 180), SR, P("Vila Mariana", "lar", 180), P("Brooklin", "lar", 200), C("Cia. Aérea"),
  { t: "fer", n: "Feriado" }, P("Copacabana", "ver", 220), SR, P("Ipanema", "ver", 220), P("Leblon", "ver", 240), C("Cia. de Navegação"), P("Barra", "ama", 260), P("Botafogo", "ama", 260), C("Cia. de Saneamento"), P("Flamengo", "ama", 280),
  { t: "gojail", n: "Vá para a Prisão" }, P("Savassi", "vde", 300), P("Pampulha", "vde", 300), SR, P("Lourdes", "vde", 320), SR, P("Moinhos de Vento", "azu", 350), { t: "bonus", n: "Lucros e Dividendos", v: 200 }, P("Bela Vista", "azu", 350), P("Batel", "azu", 400),
];
const SHORT = ["Início", "Ipiranga", "Sorte Revés", "São João", "Imposto", "Ferroviária", "Consolação", "Sorte Revés", "Augusta", "Paulista",
  "Prisão", "Higienóp.", "Energia", "Jardins", "Ônibus", "Moema", "Sorte Revés", "V. Mariana", "Brooklin", "Aérea",
  "Feriado", "Copa", "Sorte Revés", "Ipanema", "Leblon", "Navegação", "Barra", "Botafogo", "Saneam.", "Flamengo",
  "Vá p/ Prisão", "Savassi", "Pampulha", "Sorte Revés", "Lourdes", "Sorte Revés", "Moinhos", "Lucros", "Bela Vista", "Batel"];
SP.forEach((s, i) => (s.a = SHORT[i]));
const OLD_CARDS = [
  [1, "Ganhou um bolão com os amigos", 100], [1, "Restituição do imposto", 50], [1, "Herança de uma tia distante", 150], [1, "Vendeu o carro velho", 80], [1, "Prêmio de melhor vizinho", 40], [1, "Bônus no trabalho", 120],
  [0, "Multa de trânsito", 30], [0, "Conserto do carro", 50], [0, "Consulta no dentista", 80], [0, "Churrasco saiu caro", 40], [0, "Celular caiu na piscina", 60], [0, "Reforma do telhado", 100],
];
// Cartas: k = sorte (s) ou revés (r); fx = efeito especial
const CARDS = [
  ...OLD_CARDS.map(([s, t, v]) => ({ k: s ? "s" : "r", t, v })),
  { k: "s", t: "Habeas Corpus: guarde esta carta e use para sair da Prisão sem pagar", fx: "hc" },
  { k: "s", t: "Habeas Corpus: guarde esta carta e use para sair da Prisão sem pagar", fx: "hc" },
  { k: "s", t: "Compra Livre: guarde esta carta e use na sua vez para comprar qualquer propriedade que ainda esteja com o Banco", fx: "cl" },
  { k: "s", t: "Compra Livre: guarde esta carta e use na sua vez para comprar qualquer propriedade que ainda esteja com o Banco", fx: "cl" },
  { k: "s", t: "Avance até o Início", fx: "go" },
  { k: "s", t: "Seu aniversário! Receba R$ 20 mil de cada jogador", v: 20, fx: "bday" },
  { k: "r", t: "Vá direto para a Prisão, sem passar pelo Início", fx: "jail" },
  { k: "r", t: "Esqueceu a carteira: volte 3 casas", fx: "back3" },
];
const CARD_NAMES = { hc: "Habeas Corpus", cl: "Compra Livre" };
const START = 2558, GO = 200, BRIBE = 50, NEG_MS = 120e3, BID_MS = 10e3, STEP = 10;
const groupOf = (g) => SP.map((s, i) => (s.g === g ? i : -1)).filter((i) => i >= 0);
const fmt = (v) => (v < 0 ? "-" : "") + "R$ " + (Math.abs(v) * 1000).toLocaleString("pt-BR");
const d6 = () => 1 + Math.floor(Math.random() * 6);

function newGame(lobby) {
  const order = [...lobby].sort(() => Math.random() - 0.5);
  const g = {
    players: order.map((p) => ({ pid: p.pid, name: p.name, color: p.color, pos: 0, money: START, jail: false, out: false, cards: [], lock: 0 })),
    own: {}, houses: {}, deck: [], anns: [], annId: 0, mort: {}, round: 1, loans: [], offers: [], desist: null, over: null, loanId: 0, built: 0, neg: null, turn: 0, pot: 0, phase: "roll", dice: [1, 1], dbl: 0, again: false, log: [], msg: "", seq: 0,
  };
  log(g, `Partida começou! Ordem: ${order.map((p) => p.name).join(", ")}.`);
  g.msg = `Vez de ${g.players[0].name}. Role os dados!`;
  return g;
}
// aviso que aparece na tela de todos por 5 segundos
function ann(g, kind, title, text, color) { g.anns.push({ id: ++g.annId, kind, title, text, color: color || null }); g.anns = g.anns.slice(-4); }
function draw(g) {
  if (!g.deck.length) {
    const held = g.players.flatMap((p) => p.cards);
    const idx = CARDS.map((_, i) => i).filter((i) => { const fx = CARDS[i].fx; if (fx !== "hc" && fx !== "cl") return true; const k = held.indexOf(fx); if (k >= 0) { held.splice(k, 1); return false; } return true; });
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    g.deck = idx;
  }
  return CARDS[g.deck.pop()];
}
function log(g, t) { g.log.unshift(t); g.log = g.log.slice(0, 40); }
const cur = (g) => g.players[g.turn];
function rentOf(g, i, sum) {
  const s = SP[i], o = g.own[i];
  if (g.mort[i]) return 0;
  if (s.t === "c") { const n = Object.keys(g.own).filter((k) => SP[k].t === "c" && g.own[k] === o).length; return sum * 5 * n; }
  const h = g.houses[i] || 0;
  if (h) return s.rent[h];
  const all = groupOf(s.g).every((k) => g.own[k] === o);
  return all ? s.rent[0] * 2 : s.rent[0];
}
function move(g, n) {
  const p = cur(g);
  for (let k = 0; k < n; k++) { p.pos = (p.pos + 1) % 40; if (p.pos === 0) { p.money += GO; log(g, `${p.name} passou pelo Início e recebeu ${fmt(GO)}.`); } }
}
function sendJail(g, p) { p.pos = 10; p.jail = true; p.jailTries = 0; g.dbl = 0; }
function land(g, sum, dbl) {
  const p = cur(g), s = SP[p.pos];
  g.again = dbl;
  if (s.t === "p" || s.t === "c") {
    const o = g.own[p.pos];
    if (o === undefined) { g.phase = "buy"; g.msg = `${p.name} parou em ${s.n}. Está à venda por ${fmt(s.p)}.`; ann(g, "prop", s.n, `${p.name} parou aqui. À venda por ${fmt(s.p)}.`, s.g); return; }
    if (o !== g.turn && g.players[o].jail) { g.msg = `${g.players[o].name} está preso e não recebe aluguel de ${s.n}.`; log(g, g.msg); ann(g, "jail", s.n, g.msg, s.g); }
    else if (o !== g.turn && g.mort[p.pos]) { g.msg = `${s.n} está hipotecada: ${p.name} não paga aluguel.`; log(g, g.msg); ann(g, "sorte", s.n, g.msg, s.g); }
    else if (o !== g.turn) { const r = rentOf(g, p.pos, sum), ow = g.players[o]; p.money -= r; ow.money += r; g.msg = `${p.name} pagou ${fmt(r)} de aluguel a ${ow.name}.`; log(g, g.msg); ann(g, "rent", s.n, g.msg, s.g); }
    else g.msg = `${p.name} está em casa, em ${s.n}.`;
  } else if (s.t === "sr") {
    const c = draw(g), S = c.k === "s";
    let txt;
    if (c.fx === "hc" || c.fx === "cl") { p.cards.push(c.fx); txt = `${p.name} ganhou a carta ${CARD_NAMES[c.fx]}.`; }
    else if (c.fx === "go") { p.pos = 0; p.money += GO; txt = `${p.name} avançou até o Início e recebeu ${fmt(GO)}.`; }
    else if (c.fx === "bday") { let t = 0; g.players.forEach((q, k) => { if (k !== g.turn && !q.out) { q.money -= c.v; t += c.v; } }); p.money += t; txt = `${p.name} recebeu ${fmt(t)} dos outros jogadores.`; }
    else if (c.fx === "jail") { sendJail(g, p); g.again = false; txt = `${p.name} foi para a Prisão.`; }
    else if (c.fx === "back3") { p.pos = (p.pos + 37) % 40; txt = `${p.name} voltou para ${SP[p.pos].n}.`; }
    else if (S) { p.money += c.v; txt = `${p.name} recebe ${fmt(c.v)}.`; }
    else { p.money -= c.v; g.pot += c.v; txt = `${p.name} paga ${fmt(c.v)}, que vai para o Feriado.`; }
    g.msg = `${S ? "Sorte" : "Revés"}! ${c.t}. ${txt}`; log(g, g.msg);
    ann(g, S ? "sorte" : "reves", S ? "Sorte!" : "Revés!", `${c.t}. ${txt}`);
    if (c.fx === "back3") return land(g, sum, dbl);
  } else if (s.t === "fer") {
    if (g.pot > 0) { p.money += g.pot; g.msg = `Feriado! ${p.name} recebeu o acumulado de ${fmt(g.pot)}.`; g.pot = 0; } else g.msg = "Feriado! O acumulado está vazio.";
    log(g, g.msg); ann(g, "fer", "Feriado!", g.msg.replace("Feriado! ", ""));
  } else if (s.t === "tax") { p.money -= s.v; g.msg = `${p.name} pagou ${fmt(s.v)} de Imposto de Renda.`; log(g, g.msg); ann(g, "reves", "Imposto de Renda", g.msg); }
  else if (s.t === "bonus") { p.money += s.v; g.msg = `${p.name} recebeu ${fmt(s.v)} de Lucros e Dividendos.`; log(g, g.msg); ann(g, "sorte", "Lucros e Dividendos", g.msg); }
  else if (s.t === "gojail") { sendJail(g, p); g.again = false; g.msg = `${p.name} foi para a Prisão!`; log(g, g.msg); ann(g, "jail", "Prisão!", g.msg); }
  else g.msg = s.t === "jail" ? `${p.name} está só de visita na Prisão.` : `${p.name} está no Início.`;
  finish(g);
}
function finish(g) {
  const p = cur(g);
  if (g.again && !p.jail) { g.phase = "roll"; g.msg += " Tirou dupla, joga de novo!"; } else g.phase = "end";
}
function nextTurn(g) {
  g.dbl = 0; g.again = false; g.built = 0; let n = g.turn;
  do n = (n + 1) % g.players.length; while (g.players[n].out);
  if (n <= g.turn) g.round++;
  g.turn = n; const p = cur(g);
  g.phase = p.jail ? "jail" : "roll";
  g.msg = p.jail ? `${p.name} está preso. Cante a soma dos dados para tentar fugir.` : `Vez de ${p.name}. Role os dados!`;
}
// a: roll | buy | skip | esc | next | force (passar a vez de quem caiu)
function act(g, idx, a, guess) {
  const p = cur(g);
  if (g.over) return "A partida acabou.";
  if (g.neg) return "Jogo pausado: há uma negociação em andamento.";
  if (a === "force") { if (idx === g.turn) return "Não pode."; log(g, `A vez de ${p.name} foi passada (sem conexão).`); if (g.phase === "buy") g.phase = "end"; nextTurn(g); g.seq++; return; }
  if (idx !== g.turn) return "Não é a sua vez.";
  if (a === "roll" && g.phase === "roll") {
    if (p.money < 0) return "Você está com saldo negativo. Acerte as contas antes de jogar de novo.";
    const d = [d6(), d6()], sum = d[0] + d[1], dbl = d[0] === d[1];
    g.dice = d;
    if (dbl && ++g.dbl === 3) { log(g, `${p.name} tirou 3 duplas seguidas e foi preso!`); g.msg = `${p.name} tirou 3 duplas seguidas e foi para a Prisão!`; sendJail(g, p); g.again = false; ann(g, "jail", "Prisão!", g.msg); finish(g); }
    else { log(g, `${p.name} tirou ${d[0]} + ${d[1]} = ${sum}${dbl ? " (dupla!)" : ""}.`); move(g, sum); land(g, sum, dbl); }
  } else if (a === "buy" && g.phase === "buy") {
    const s = SP[p.pos]; if (p.money < s.p) return "Dinheiro insuficiente.";
    p.money -= s.p; g.own[p.pos] = g.turn; g.msg = `${p.name} comprou ${s.n}!`; log(g, g.msg); ann(g, "prop", "Vendido!", `${p.name} comprou ${s.n} por ${fmt(s.p)}.`, s.g); finish(g);
  } else if (a === "skip" && g.phase === "buy") { g.msg = `${p.name} não comprou ${SP[p.pos].n}.`; finish(g); }
  else if (a === "esc" && g.phase === "jail") {
    const n = Math.max(2, Math.min(12, Math.round(+guess) || 7));
    const d = [d6(), d6()], sum = d[0] + d[1]; g.dice = d;
    const out = (title, text) => { p.jail = false; p.jailTries = 0; log(g, text); ann(g, "sorte", title, text); move(g, sum); land(g, sum, false); g.again = false; if (g.phase === "roll") g.phase = "end"; g.msg = `${title} ` + g.msg; };
    p.jailTries = (p.jailTries || 0) + 1;
    if (sum === n) { p.money -= BRIBE; out("Fugiu!", `${p.name} cantou ${n}, saiu ${sum} e fugiu pagando ${fmt(BRIBE)} de propina.`); }
    else if (d[0] === d[1]) out("Dupla!", `${p.name} tirou dupla (${d[0]} + ${d[1]}) e saiu da Prisão.`);
    else if (p.jailTries >= 3) { p.money -= BRIBE; out("Cumpriu a pena", `${p.name} completou 3 rodadas preso, pagou ${fmt(BRIBE)} e saiu.`); }
    else { g.msg = `${p.name} cantou ${n}, mas saiu ${sum}. Continua preso (tentativa ${p.jailTries} de 3).`; log(g, g.msg); g.phase = "end"; }
  } else if (a === "hc" && g.phase === "jail") {
    const k = p.cards.indexOf("hc"); if (k < 0) return "Você não tem Habeas Corpus.";
    p.cards.splice(k, 1); p.jail = false; p.jailTries = 0; g.phase = "roll";
    g.msg = `${p.name} usou o Habeas Corpus e está livre. Role os dados!`; log(g, g.msg); ann(g, "sorte", "Habeas Corpus", `${p.name} saiu da Prisão.`);
  } else if (a === "next" && g.phase === "end") {
    if (p.money < 0) return "Você está devendo ao Banco. Venda casas, hipoteque propriedades, faça um leilão, peça um empréstimo ou desista antes de passar a vez.";
    nextTurn(g);
  }
  else return "Ação inválida agora.";
  g.seq++;
}

/* ---------- Casas ---------- */
function canBuild(g, idx, i) {
  const s = SP[i], p = g.players[idx];
  if (!s || s.t !== "p") return "Só dá para construir em ruas.";
  if (g.neg) return "Jogo pausado: há uma negociação em andamento.";
  if (idx !== g.turn) return "Você só constrói na sua vez.";
  if (g.own[i] !== idx) return "Essa rua não é sua.";
  const grp = groupOf(s.g);
  const mine = grp.filter((k) => g.own[k] === idx).length;
  if (mine < 2) return `Você precisa ter pelo menos 2 ruas deste grupo (${grp.map((k) => SP[k].n).join(", ")}).`;
  if ((g.houses[i] || 0) >= 5) return "Essa rua já tem hotel.";
  if (SP[p.pos].g !== s.g) return `Para construir aqui, você precisa estar parado em uma rua do grupo (${grp.map((k) => SP[k].n).join(", ")}).`;
  if (grp.some((k) => g.mort[k])) return "Pague a hipoteca das ruas desse grupo antes de construir.";
  if (g.round < g.players[idx].lock) return "Você vendeu casas ao Banco: só pode construir de novo na próxima rodada.";
  const lim = mine;
  if (g.built >= lim) return `Com ${mine} ruas deste grupo, o limite é ${lim} construções por turno.`;
  if (p.money < s.h) return "Dinheiro insuficiente.";
  return null;
}
function build(g, idx, i) {
  const err = canBuild(g, idx, i); if (err) return err;
  const s = SP[i], p = g.players[idx];
  p.money -= s.h; g.houses[i] = (g.houses[i] || 0) + 1; g.built++;
  log(g, `${p.name} construiu ${g.houses[i] === 5 ? "um hotel" : "uma casa"} em ${s.n} (${fmt(s.h)}).`);
  g.seq++;
}
function sellHouse(g, idx, i) {
  const s = SP[i], p = g.players[idx];
  if (!s || s.t !== "p" || g.own[i] !== idx) return "Essa rua não é sua.";
  if (!g.houses[i]) return "Essa rua não tem casas.";
  if (g.neg) return "Jogo pausado: há uma negociação em andamento.";
  const v = Math.round(s.h / 2);
  g.houses[i]--; if (!g.houses[i]) delete g.houses[i];
  p.money += v; p.lock = g.round + 1;
  log(g, `${p.name} vendeu uma construção de ${s.n} ao Banco por ${fmt(v)}. Só pode construir de novo na próxima rodada.`);
  g.seq++;
}

function freeBuy(g, idx, i) {
  const s = SP[i], p = g.players[idx];
  if (g.neg) return "Jogo pausado: há uma negociação em andamento.";
  if (idx !== g.turn) return "Use a Compra Livre na sua vez.";
  const k = p.cards.indexOf("cl"); if (k < 0) return "Você não tem a carta Compra Livre.";
  if (!s || (s.t !== "p" && s.t !== "c")) return "Escolha uma rua ou companhia.";
  if (g.own[i] !== undefined) return "Essa propriedade já tem dono.";
  if (p.money < s.p) return "Dinheiro insuficiente.";
  p.cards.splice(k, 1); p.money -= s.p; g.own[i] = idx;
  if (g.phase === "buy" && SP[p.pos] === s) finish(g);
  g.msg = `${p.name} usou a Compra Livre e comprou ${s.n}!`; log(g, g.msg); ann(g, "prop", "Compra Livre", `${p.name} comprou ${s.n} por ${fmt(s.p)}.`, s.g);
  g.seq++;
}

/* ---------- Hipoteca no Banco ---------- */
const MORT = (i) => Math.round(SP[i].p / 2), UNMORT = (i) => Math.round(SP[i].p * 0.55);
function mortgageProp(g, idx, i) {
  const s = SP[i], p = g.players[idx];
  if (g.over) return "A partida acabou.";
  if (g.neg) return "Jogo pausado: há uma negociação em andamento.";
  if (!s || g.own[i] !== idx) return "Essa propriedade não é sua.";
  if (g.mort[i]) return "Essa propriedade já está hipotecada.";
  if (s.g && groupOf(s.g).some((k) => g.houses[k])) return "Venda as casas desse grupo ao Banco antes de hipotecar.";
  g.mort[i] = true; p.money += MORT(i);
  g.msg = `${p.name} hipotecou ${s.n} e recebeu ${fmt(MORT(i))} do Banco.`; log(g, g.msg); ann(g, "reves", "Hipoteca", g.msg, s.g); g.seq++;
}
function unmortgageProp(g, idx, i) {
  const s = SP[i], p = g.players[idx];
  if (g.neg) return "Jogo pausado: há uma negociação em andamento.";
  if (!s || g.own[i] !== idx) return "Essa propriedade não é sua.";
  if (!g.mort[i]) return "Essa propriedade não está hipotecada.";
  if (p.money < UNMORT(i)) return "Dinheiro insuficiente.";
  delete g.mort[i]; p.money -= UNMORT(i);
  log(g, `${p.name} pagou a hipoteca de ${s.n} (${fmt(UNMORT(i))}).`); g.seq++;
}

/* ---------- Negociação e leilão ---------- */
const okVal = (v) => Number.isInteger(v) && v >= STEP && v % STEP === 0;
function negStart(g, idx, i, value, now) {
  const s = SP[i], b = g.players[idx], o = g.own[i];
  value = Math.round(+value);
  if (g.neg) return "Já existe uma negociação em andamento.";
  if (!s || (s.t !== "p" && s.t !== "c") || o === undefined) return "Essa propriedade não tem dono.";
  if (o === idx) return "Essa propriedade já é sua.";
  if (g.over) return "A partida acabou.";
  if (b.out) return "Você saiu da partida.";
  if (b.jail || g.players[o].jail) return "Ninguém preso pode negociar.";
  if (s.g && groupOf(s.g).some((k) => g.houses[k])) return "O dono precisa vender as casas desse grupo antes de negociar.";
  if (!okVal(value)) return "A oferta precisa ser em múltiplos de R$ 10 mil.";
  if (value > b.money) return "Você não tem esse dinheiro.";
  g.neg = { stage: "deal", i, buyer: idx, owner: o, value, by: idx, deadline: now + NEG_MS };
  g.msg = `Jogo pausado: ${b.name} quer comprar ${s.n} de ${g.players[o].name} por ${fmt(value)}.`;
  log(g, g.msg); g.seq++;
}
function auctionStart(g, idx, i, value, now) {
  const s = SP[i], o = g.players[idx];
  value = Math.round(+value);
  if (g.over) return "A partida acabou.";
  if (g.neg) return "Já existe uma negociação em andamento.";
  if (g.own[i] !== idx) return "Essa propriedade não é sua.";
  if (o.jail) return "Quem está preso não pode negociar.";
  if (s.g && groupOf(s.g).some((k) => g.houses[k])) return "Venda as casas desse grupo antes de leiloar.";
  if (!okVal(value)) return "O lance inicial precisa ser em múltiplos de R$ 10 mil.";
  g.neg = { stage: "leilao", i, owner: idx, buyer: null, leader: null, value, deadline: now + 2 * BID_MS };
  g.msg = `Jogo pausado: ${o.name} abriu leilão de ${s.n}, lance inicial ${fmt(value)}.`;
  log(g, g.msg); ann(g, "prop", "Leilão!", `${o.name} está leiloando ${s.n}. Lance inicial: ${fmt(value)}.`, s.g); g.seq++;
}
function negReply(g, idx, kind, value, now) {
  const n = g.neg; if (!n) return "Não há negociação.";
  const s = SP[n.i], B = g.players[n.buyer], O = g.players[n.owner];
  if (n.stage === "deal") {
    if (idx !== n.buyer && idx !== n.owner) return "Você não participa desta negociação.";
    if (kind === "cancel") { g.neg = null; g.msg = `${g.players[idx].name} desistiu do acordo por ${s.n}. O jogo continua.`; log(g, g.msg); g.seq++; return; }
    if (kind === "counter") {
      value = Math.round(+value);
      if (!okVal(value)) return "O valor precisa ser em múltiplos de R$ 10 mil.";
      if (value > B.money) return `${B.name} não tem esse dinheiro.`;
      n.value = value; n.by = idx; log(g, `${g.players[idx].name} propôs ${fmt(value)} por ${s.n}.`); g.seq++; return;
    }
    if (kind === "accept") {
      if (idx === n.by) return "Espere a outra pessoa responder.";
      n.stage = "leilao"; n.leader = n.buyer; n.deadline = now + BID_MS;
      g.msg = `Acordo fechado em ${fmt(n.value)}! Leilão aberto: quem quiser pode cobrir a oferta.`;
      log(g, `${B.name} e ${O.name} fecharam ${s.n} por ${fmt(n.value)}. Começou o leilão.`); g.seq++; return;
    }
    return "Ação inválida.";
  }
  if (kind === "bid") {
    const p = g.players[idx]; value = Math.round(+value);
    if (idx === n.owner) return "O dono não pode dar lance.";
    if (p.out) return "Você saiu da partida.";
    if (p.jail) return "Quem está preso não pode dar lance.";
    const min = n.leader === null ? n.value : n.value + STEP;
    if (!okVal(value) || value < min) return `O lance mínimo é ${fmt(min)}.`;
    if (value > p.money) return "Você não tem esse dinheiro.";
    n.value = value; n.leader = idx; n.deadline = now + BID_MS;
    log(g, `${p.name} deu lance de ${fmt(value)} por ${s.n}.`); g.seq++; return;
  }
  return "Ação inválida.";
}
// chamado pelo servidor quando o tempo acaba
function negTimeout(g) {
  const n = g.neg; if (!n) return;
  const s = SP[n.i];
  if (n.stage === "deal") { g.msg = `O tempo da negociação por ${s.n} acabou sem acordo. O jogo continua.`; log(g, g.msg); }
  else if (n.leader === null) { g.msg = `Ninguém deu lance por ${s.n}. Continua com ${g.players[n.owner].name}.`; log(g, g.msg); }
  else {
    const W = g.players[n.leader], O = g.players[n.owner];
    W.money -= n.value; O.money += n.value; g.own[n.i] = n.leader;
    g.msg = `Leilão encerrado: ${W.name} comprou ${s.n} de ${O.name} por ${fmt(n.value)}.`; log(g, g.msg); ann(g, "prop", "Leilão encerrado", g.msg.replace("Leilão encerrado: ", ""), s.g);
  }
  g.neg = null; g.seq++;
}
/* ---------- Empréstimos entre jogadores (o Banco não empresta) ---------- */
const alive = (g, i) => g.players[i] && !g.players[i].out;
function loanOffer(g, idx, to, amount, repay, note) {
  amount = Math.round(+amount); repay = Math.round(+repay); to = +to;
  const L = g.players[idx], B = g.players[to];
  if (g.over) return "A partida acabou.";
  if (!alive(g, to) || to === idx) return "Escolha outro jogador.";
  if (L.jail || B.jail) return "Ninguém preso pode negociar.";
  if (!okVal(amount)) return "O valor precisa ser em múltiplos de R$ 10 mil.";
  if (!(repay >= 0) || repay % STEP) return "O valor a devolver precisa ser em múltiplos de R$ 10 mil.";
  if (amount > L.money) return "Você não tem esse dinheiro.";
  if (g.offers.some((o) => o.lender === idx && o.borrower === to)) return "Você já tem uma oferta esperando resposta desse jogador.";
  const o = { id: ++g.loanId, lender: idx, borrower: to, amount, repay, note: String(note || "").slice(0, 120) };
  g.offers.push(o);
  log(g, `${L.name} ofereceu um empréstimo de ${fmt(amount)} a ${B.name}, para devolver ${fmt(repay)}.`); g.seq++;
}
function loanReply(g, idx, id, kind) {
  const k = g.offers.findIndex((o) => o.id === +id); if (k < 0) return "Essa oferta não existe mais.";
  const o = g.offers[k], L = g.players[o.lender], B = g.players[o.borrower];
  if (kind === "cancel") { if (idx !== o.lender && idx !== o.borrower) return "Não pode."; g.offers.splice(k, 1); log(g, `A oferta de empréstimo de ${L.name} a ${B.name} foi recusada.`); g.seq++; return; }
  if (kind !== "accept" || idx !== o.borrower) return "Só quem recebe a oferta pode aceitar.";
  if (L.jail || B.jail) return "Ninguém preso pode negociar.";
  if (L.money < o.amount) return `${L.name} não tem mais esse dinheiro.`;
  g.offers.splice(k, 1);
  L.money -= o.amount; B.money += o.amount;
  g.loans.push({ id: o.id, lender: o.lender, borrower: o.borrower, amount: o.amount, due: o.repay, note: o.note });
  g.msg = `${B.name} pegou ${fmt(o.amount)} emprestado com ${L.name}.`; log(g, g.msg); ann(g, "sorte", "Empréstimo", `${g.msg} Vai devolver ${fmt(o.repay)}.`); g.seq++;
}
function loanPay(g, idx, id, value) {
  const l = g.loans.find((x) => x.id === +id); if (!l) return "Esse empréstimo não existe.";
  if (l.borrower !== idx) return "Só quem deve pode pagar.";
  value = Math.round(+value); const p = g.players[idx];
  if (!(value > 0) || value > l.due) return `Pague entre R$ 1 mil e ${fmt(l.due)}.`;
  if (value > p.money) return "Você não tem esse dinheiro.";
  p.money -= value; l.due -= value;
  const to = l.lender === "bank" ? "o Banco" : g.players[l.lender].name;
  if (l.lender !== "bank") g.players[l.lender].money += value;
  log(g, `${p.name} pagou ${fmt(value)} do empréstimo a ${to}${l.due ? `; faltam ${fmt(l.due)}` : " e quitou a dívida"}.`);
  if (!l.due) g.loans = g.loans.filter((x) => x !== l);
  g.seq++;
}

/* ---------- Desistência ---------- */
const mortgage = (i) => Math.round(SP[i].p / 2);
function holdings(g, idx) { return Object.keys(g.own).map(Number).filter((i) => g.own[i] === idx); }
function boardValue(g, idx) { return holdings(g, idx).reduce((t, i) => t + SP[i].p + (g.houses[i] || 0) * (SP[i].h || 0), 0); }
function bankValue(g, idx) { return holdings(g, idx).reduce((t, i) => t + (g.mort[i] ? 0 : mortgage(i)) + Math.round((g.houses[i] || 0) * (SP[i].h || 0) / 2), 0); }
function eliminate(g, idx, why) {
  const p = g.players[idx]; p.out = true; p.jail = false;
  // dívidas com quem saiu passam a ser pagas ao Banco
  for (const l of g.loans) if (l.lender === idx) { l.lender = "bank"; log(g, `${g.players[l.borrower].name} agora deve ${fmt(l.due)} ao Banco (credor desistiu).`); }
  // o que ele devia é pago com o que sobrou, se houver
  for (const l of g.loans.filter((x) => x.borrower === idx)) {
    const pay = Math.max(0, Math.min(p.money, l.due));
    if (pay && l.lender !== "bank") g.players[l.lender].money += pay;
    p.money -= pay; log(g, `${l.lender === "bank" ? "O Banco" : g.players[l.lender].name} recebeu ${fmt(pay)} de ${fmt(l.due)} que ${p.name} devia.`);
  }
  g.loans = g.loans.filter((x) => x.borrower !== idx);
  g.offers = g.offers.filter((o) => o.lender !== idx && o.borrower !== idx);
  p.cards = [];
  g.msg = why; log(g, why); ann(g, "jail", "Desistência", why);
  const left = g.players.map((q, k) => k).filter((k) => !g.players[k].out);
  if (left.length === 1) { g.over = left[0]; g.phase = "over"; const W = g.players[left[0]]; g.msg = `${W.name} venceu a partida!`; log(g, g.msg); ann(g, "sorte", "Fim de jogo", `${W.name} venceu a partida!`); }
  else if (g.turn === idx) { g.phase = "end"; nextTurn(g); }
}
function desist(g, idx, mode, to) {
  const p = g.players[idx]; if (p.out) return "Você já saiu."; if (g.over) return "A partida acabou.";
  if (g.neg && (g.neg.owner === idx || g.neg.buyer === idx || g.neg.leader === idx)) return "Termine a negociação em andamento antes.";
  if (mode === "banco") {
    const v = bankValue(g, idx); p.money += v;
    for (const i of holdings(g, idx)) { delete g.own[i]; delete g.houses[i]; delete g.mort[i]; }
    g.desist = null;
    eliminate(g, idx, `${p.name} desistiu e vendeu tudo ao Banco pela hipoteca (${fmt(v)}).`);
  } else if (mode === "jogador") {
    to = +to; if (!alive(g, to) || to === idx) return "Escolha um adversário.";
    if (g.desist) return "Já existe uma proposta de desistência esperando resposta.";
    g.desist = { from: idx, to, value: boardValue(g, idx) };
    log(g, `${p.name} quer desistir e vender tudo a ${g.players[to].name} por ${fmt(g.desist.value)}.`);
  } else return "Escolha como desistir.";
  g.seq++;
}
function desistReply(g, idx, kind) {
  const d = g.desist; if (!d) return "Não há proposta.";
  if (kind === "cancel") { if (idx !== d.from && idx !== d.to) return "Não pode."; g.desist = null; log(g, "A proposta de desistência foi recusada."); g.seq++; return; }
  if (idx !== d.to) return "Só o adversário escolhido pode aceitar.";
  const B = g.players[d.to], P = g.players[d.from];
  if (B.money < d.value) return "Você não tem dinheiro para comprar tudo.";
  B.money -= d.value; P.money += d.value;
  for (const i of holdings(g, d.from)) g.own[i] = d.to;
  g.desist = null;
  eliminate(g, d.from, `${P.name} desistiu e vendeu tudo a ${B.name} por ${fmt(d.value)}.`);
  g.seq++;
}

module.exports = { mortgageProp, unmortgageProp, auctionStart, loanOffer, loanReply, loanPay, desist, desistReply, boardValue, bankValue, SP, START, newGame, act, build, sellHouse, freeBuy, negStart, negReply, negTimeout };
