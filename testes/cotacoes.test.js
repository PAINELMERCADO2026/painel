const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
for (const m of ['formatos', 'simbolos', 'conexao']) require(path.join(__dirname, '..', 'js', m + '.js'));
const { simbolos: S, conexao: C } = globalThis.Painel;
const grupos = S.todos();

test('alternativa nunca usa o nome do ativo original', () => {
  for (const g of grupos) for (const i of g.itens) {
    if (/^(FOREXCOM|CAPITALCOM|CMCMARKETS|TVC|OANDA|PEPPERSTONE):/.test(i.simbolo)) assert.match(i.nome, /\(CFD\)/, i.simbolo);
    if (/:(SHY|IEF|TLT|SPY|QQQ|IWM|VIXY)$/.test(i.simbolo)) assert.match(i.nome, /ETF/, i.simbolo);
    if (i.referencia) assert.notEqual(i.nome, i.referencia);
  }
});
test('atraso declarado em cada grupo e nenhum símbolo recusado em uso', () => {
  for (const g of grupos) {
    assert.ok(['Tempo real', 'Atraso de 15 min', 'Diário'].includes(g.atraso));
    for (const i of g.itens) {
      assert.ok(!S.recusados.includes(i.simbolo), i.simbolo);
      if (/^(NASDAQ|NYSE|AMEX|BMFBOVESPA|EURONEXT|BME|OMXHEX):/.test(i.simbolo)) assert.equal(g.atraso, 'Atraso de 15 min');
      if (/^(INDEX|SSE|XETR|SIX|MIL):/.test(i.simbolo)) assert.equal(g.atraso, 'Diário');
    }
  }
});

const msg = (o = {}, stream = 'btcusdt@miniTicker') => JSON.stringify({ stream, data: { e: '24hrMiniTicker', E: 1798556491016, s: 'BTCUSDT', c: '110.00', o: '100.00', ...o } });
test('mensagem da Binance: boa passa, estranha é recusada', () => {
  const c = C.validar(msg(), ['BTCUSDT']);
  assert.equal(c.preco, 110);
  assert.ok(Math.abs(c.variacao - 10) < 1e-9);
  const ruins = ['', '{', 'null', '[]', msg({ c: '<b>1</b>' }), msg({ c: '-1' }), msg({ c: '0' }), msg({ o: null }), msg({ c: '9999999999999' }),
    msg({ s: 'XXX' }), msg({ E: 'hoje' }), msg({ E: 5 }), msg({ e: 'trade' }), msg({}, 'ethusdt@miniTicker'), ' '.repeat(6000), null];
  for (const r of ruins) assert.equal(C.validar(r, ['BTCUSDT']), null, String(r).slice(0, 80));
});
test('espera cresce, varia e nunca passa de 60 s', () => {
  assert.deepEqual([0, 1, 2, 3].map((t) => C.espera(t, 1)), [1000, 2000, 4000, 8000]);
  assert.equal(C.espera(50, 1), 60000);
  assert.equal(C.espera(50, 0), 30000);
});

function simular(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const abertas = [];
  globalThis.WebSocket = class {
    constructor(url) { this.url = url; this.aberta = true; abertas.push(this); }
    close() { this.aberta = false; }
  };
  const precos = [], situacoes = [];
  const c = C.criar(['BTCUSDT', 'ETHUSDT'], (x) => precos.push(x.preco), (s) => situacoes.push(s));
  return { abertas, precos, situacoes, c, vivas: () => abertas.filter((w) => w.aberta).length, ultima: () => abertas.at(-1) };
}
test('uma só conexão, com recuperação após queda', (t) => {
  const s = simular(t);
  s.c.iniciar(); s.c.iniciar();
  assert.equal(s.abertas.length, 1);
  assert.match(s.ultima().url, /^wss:\/\/data-stream\.binance\.vision\/stream\?streams=btcusdt@miniTicker\/ethusdt@miniTicker$/);
  s.ultima().onmessage({ data: msg() });
  s.ultima().onclose({});
  assert.equal(s.situacoes.at(-1), 'caiu');
  t.mock.timers.tick(1000);
  assert.equal(s.abertas.length, 2);
  s.ultima().onmessage({ data: msg({ c: '120' }) });
  assert.deepEqual(s.precos, [110, 120]);
  assert.equal(s.situacoes.at(-1), 'conectado');
  assert.equal(s.vivas(), 1);
});
test('erro seguido de fechamento conta como uma queda só', (t) => {
  const s = simular(t);
  s.c.iniciar();
  const w = s.ultima(), fechar = w.onclose;
  w.onerror({});
  assert.equal(w.onclose, null);
  assert.ok(fechar);
  t.mock.timers.tick(1000);
  assert.equal(s.abertas.length, 2);
});
test('silêncio de 1 min reconecta; renovação ocorre antes de 24 h', (t) => {
  const s = simular(t);
  s.c.iniciar();
  s.ultima().onmessage({ data: msg() });
  t.mock.timers.tick(60000);
  assert.equal(s.situacoes.at(-1), 'caiu');
  t.mock.timers.tick(1000);
  const antes = s.abertas.length;
  for (let min = 0; min < 23 * 60 + 1; min++) { s.ultima().onmessage({ data: msg() }); t.mock.timers.tick(60000 - 1); }
  assert.equal(s.abertas.length, antes + 1);
  assert.equal(s.vivas(), 1);
});
test('pausa fecha tudo e não reconecta; aviso de desligamento reconecta', (t) => {
  const s = simular(t);
  s.c.iniciar();
  s.ultima().onmessage({ data: '{"stream":"!serverShutdown","data":{"e":"serverShutdown","E":1770123456789}}' });
  assert.equal(s.situacoes.at(-1), 'caiu');
  t.mock.timers.tick(1000);
  s.c.pausar();
  t.mock.timers.tick(48 * 3600000);
  assert.equal(s.vivas(), 0);
  assert.equal(s.abertas.length, 2);
  s.c.iniciar();
  assert.equal(s.vivas(), 1);
});
