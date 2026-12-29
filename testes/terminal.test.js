const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const mem = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), key: (i) => [...mem.keys()][i], get length() { return mem.size; } } });
globalThis.matchMedia = () => ({ matches: false });
for (const m of ['formatos', 'seguro', 'preferencias', 'simbolos', 'ativos', 'comandos', 'favoritos', 'alertas', 'indicadores', 'conversor', 'acoes']) require(path.join(__dirname, '..', 'js', m + '.js'));
const P = globalThis.Painel, C = P.comandos;

test('todo comando da lista é entendido e tem ação', () => {
  for (const [nome, arg] of C.COMANDOS) {
    const r = C.interpretar(arg === 'ativo' ? nome + ' PETR4' : nome);
    assert.equal(r.acao, nome);
    assert.equal(typeof P.acoes.ACOES[r.acao], 'function', nome);
  }
});
test('ativo por código, nome e apelido, com ou sem acento e maiúsculas', () => {
  for (const [t, c] of [['PETR4', 'PETR4'], ['petr4', 'PETR4'], ['  Petr4 ', 'PETR4'], ['dólar', 'USDBRL'], ['Bitcoin', 'BTCUSDT'], ['win1', 'WIN1!'], ['Lojas Renner', 'LREN3'], ['ELET3', 'AXIA3'], ['IBOVESPA', 'IBOV']]) {
    const r = C.interpretar(t);
    assert.equal(r.acao, 'ATIVO', t);
    assert.equal(r.ativo.codigo, c);
  }
  assert.equal(C.interpretar('notícias petrobrás').texto, 'PETROBRAS');
  assert.equal(C.interpretar('calendário').acao, 'AGENDA');
});
test('desconhecido sugere o mais parecido, e a sugestão sempre funciona', () => {
  for (const [t, s] of [['PETR5', 'PETR4'], ['NOTISIAS', 'NOTICIAS'], ['AJUDDA', 'AJUDA'], ['EMPRESA PETR9', 'EMPRESA PETR4'], ['FAV', 'FAV PETR4'], ['BRASIL X', 'BRASIL'], ['EMPRESA IBOV', 'IBOV']]) assert.equal(C.interpretar(t).sugestao, s, t);
  for (const t of ['', ' ', '???', '<img src=x onerror=alert(1)>', '__proto__', 'constructor', 'toString', 'hasOwnProperty x', 'FAV constructor', 'A'.repeat(5000), '日本', 'EMPRESA', null, undefined, 'alert(1)']) {
    const r = C.interpretar(t);
    assert.ok(r.erro && r.sugestao, String(t).slice(0, 20));
    assert.ok(C.interpretar(r.sugestao).acao, r.sugestao);
    assert.ok(Array.isArray(C.sugerir(t)));
  }
});
test('sugestões ao digitar', () => {
  assert.deepEqual(C.sugerir('NOT').map((x) => x.texto), ['NOTICIAS']);
  assert.ok(C.sugerir('petro').some((x) => x.texto === 'PETR4'));
  assert.ok(C.sugerir('fav pe').every((x) => x.texto.startsWith('FAV ')));
  assert.ok(!C.sugerir('empresa ').some((x) => /IBOV/.test(x.texto)));
  assert.ok(C.sugerir('a').length <= 8);
});
test('todo ativo tem código único e símbolo de gráfico', () => {
  const c = P.ativos.lista.map((a) => a.codigo);
  assert.equal(new Set(c).size, c.length);
  for (const a of P.ativos.lista) assert.match(a.tv, /^[A-Z_]+:[A-Z0-9!_]+$/);
  assert.ok(P.ativos.lista.some((a) => a.empresa) && P.ativos.lista.some((a) => a.cripto));
});
test('favoritos: inclui, ordena, limita e exporta', () => {
  const F = P.favoritos;
  assert.equal(F.alternar('PETR4'), 'incluido');
  F.alternar('VALE3'); F.alternar('IBOV');
  F.mover('IBOV', -1);
  F.mover('PETR4', -1);
  assert.deepEqual(F.atual(), ['PETR4', 'IBOV', 'VALE3']);
  const copia = F.exportar();
  assert.equal(F.alternar('IBOV'), 'removido');
  assert.equal(F.importar(copia), null);
  assert.deepEqual(F.atual(), ['PETR4', 'IBOV', 'VALE3']);
  for (const a of P.ativos.lista) if (F.atual().length < 30 && !F.atual().includes(a.codigo)) F.alternar(a.codigo);
  assert.equal(F.atual().length, 30);
  assert.equal(F.alternar(P.ativos.lista.find((a) => !F.atual().includes(a.codigo)).codigo), 'cheio');
});
test('favoritos: arquivo corrompido ou malicioso é recusado sem mudar nada', () => {
  const F = P.favoritos, antes = [...F.atual()], doc = (f, o = {}) => JSON.stringify({ painel: 'painel-de-mercado', versao: 1, favoritos: f, ...o });
  for (const r of ['', '{', 'null', '[]', '{"favoritos":["PETR4"]}', doc('PETR4'), doc(['<script>']), doc(['PETR4', 'PETR4']), doc(['PETR4', 5]), doc([{ toString: 1 }]), doc(['__proto__']), doc(['PETR4'], { versao: 2 }), doc(Array(31).fill('PETR4')), 'x'.repeat(9000), '{"__proto__":{"a":1}}']) {
    assert.equal(typeof F.importar(r), 'string', r.slice(0, 40));
  }
  assert.deepEqual(F.atual(), antes);
});
test('alertas só para cripto e só com valores válidos', () => {
  const A = P.alertas, bom = { par: 'BTCUSDT', sentido: 'acima', valor: 50000, disparado: null };
  assert.ok(A.valido(bom));
  for (const o of [{ par: 'PETR4' }, { par: 'IBOV' }, { sentido: 'x' }, { valor: -1 }, { valor: '5' }, { valor: NaN }, { disparado: 'x' }]) assert.ok(!A.valido({ ...bom, ...o }), JSON.stringify(o));
  assert.ok(A.atingiu(bom, 50000) && A.atingiu(bom, 50001) && !A.atingiu(bom, 49999));
  assert.ok(A.atingiu({ ...bom, sentido: 'abaixo' }, 49999) && !A.atingiu({ ...bom, sentido: 'abaixo' }, 50001));
  assert.ok(!A.atingiu({ ...bom, disparado: 1798556491016 }, 60000));
  assert.ok(!A.listaValida(Array(11).fill(bom)));
});
test('conversor com a PTAX e números digitados', () => {
  const t = { BRL: { taxa: 1 }, USD: { taxa: 5.6691 }, EUR: { taxa: 6.0529 } };
  assert.ok(Math.abs(P.conversor.converter(100, 'USD', 'BRL', t) - 566.91) < 1e-9);
  assert.ok(Math.abs(P.conversor.converter(100, 'EUR', 'USD', t) - 605.29 / 5.6691) < 1e-9);
  assert.equal(P.conversor.converter(1, 'XXX', 'BRL', t), null);
  assert.equal(P.conversor.converter(null, 'USD', 'BRL', t), null);
  for (const [x, v] of [['1.000,50', 1000.5], ['50.000', 50000], ['1000', 1000], ['0,5', 0.5], ['10.5', 10.5], ['1.234.567', 1234567], ['abc', null], ['-1', null], ['1,2,3', null], ['', null], ['1e9', null]]) assert.equal(P.formatos.lerNumero(x), v, x);
});
test('apagar meus dados leva favoritos, alertas e preferências', () => {
  P.preferencias.gravar('alertas', []); P.preferencias.gravar('aba', 'x'); mem.set('de-outro-site', '1');
  assert.ok(P.preferencias.apagarTudo() >= 3);
  assert.deepEqual([...mem.keys()], ['de-outro-site']);
});

test('ação fora das listas abre pelo código completo, e só em bolsa conhecida', () => {
  const r = C.interpretar('nyse:f');
  assert.equal(r.ativo.tv, 'NYSE:F');
  assert.equal(r.ativo.atraso, 'Atraso de 15 min');
  assert.equal(P.ativos.achar('XETR:MRK').nome, 'Merck, Alemanha');
  assert.equal(P.ativos.achar('MRK').tv, 'NYSE:MRK');
  for (const t of ['JAVASCRIPT:ALERT', 'CONSTRUCTOR:X', 'NYSE:', 'NYSE:A B', 'HTTPS://X.COM']) assert.ok(C.interpretar(t).erro, t);
});
test('índices completos: CAC 40, DAX 40, Dow 30 e Euro Stoxx 50 sem repetição', () => {
  const S = P.simbolos, g = (l, id) => l.find((x) => x.id === id);
  for (const [x, n] of [[g(S.europa, 'cac'), 40], [g(S.europa, 'dax'), 40], [g(S.eua, 'dow'), 30], [g(S.europa, 'stoxx'), 50]]) {
    const c = x.secoes.flatMap((y) => y.itens.map((i) => i.simbolo));
    // Folga para trocas de empresa entre uma revisão do índice e outra.
    assert.ok(Math.abs(c.length - n) <= 2, x.nome);
    assert.equal(new Set(c).size, c.length, x.nome);
  }
  for (const y of g(S.europa, 'stoxx').secoes) for (const i of y.itens) assert.ok(P.ativos.lista.some((a) => a.tv === i.simbolo), i.simbolo);
});
