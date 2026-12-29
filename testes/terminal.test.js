const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const mem = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), key: (i) => [...mem.keys()][i], get length() { return mem.size; } } });
globalThis.matchMedia = () => ({ matches: false });
for (const m of ['formatos', 'seguro', 'preferencias', 'simbolos', 'ativos', 'ativo-atual', 'comparador', 'comandos', 'favoritos', 'alertas', 'indicadores', 'conversor', 'acoes', 'telas']) require(path.join(__dirname, '..', 'js', m + '.js'));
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

test('ativo e função na mesma linha', () => {
  for (const [t, acao, c] of [['PETR4 G', 'ATIVO', 'PETR4'], ['petr4 n', 'ATIVO_NOTICIAS', 'PETR4'], ['PETR4 F', 'ATIVO_FINANCAS', 'PETR4'], ['AAPL A', 'ANALISE', 'AAPL'], ['Lojas Renner E', 'EMPRESA', 'LREN3'],
    ['NYSE:F N', 'ATIVO_NOTICIAS', 'NYSE:F'], ['G N', 'ATIVO_NOTICIAS', 'G'], ['MIL:G', 'ATIVO', 'G'], ['Generali', 'ATIVO', 'G'], ['dólar n', 'ATIVO_NOTICIAS', 'USDBRL']]) {
    const r = C.interpretar(t);
    assert.equal(r.acao, acao, t);
    assert.equal(r.ativo.codigo, c, t);
    assert.equal(typeof P.acoes.ACOES[r.acao], 'function', t);
  }
  assert.equal(C.interpretar('IBOV F').sugestao, 'IBOV G');
  assert.equal(C.interpretar('PETR5 N').sugestao, 'PETR4 N');
  assert.equal(C.interpretar('NOTICIAS N').texto, 'N');
  assert.ok(C.interpretar('PETR4 Z').erro && C.interpretar('BRASIL N').erro);
});
test('letra sozinha usa o ativo em uso', () => {
  P.ativo.definir(P.ativos.achar('VALE3'));
  assert.equal(C.interpretar('N').ativo.codigo, 'VALE3');
  P.ativo.definir(P.ativos.achar('IBOV'));
  assert.ok(C.interpretar('F').erro);
  assert.equal(C.interpretar('G').ativo.codigo, 'IBOV');
});
test('todo ativo funciona com todas as funções que valem para ele, e toda sugestão funciona', () => {
  for (const a of P.ativos.lista) for (const f of C.FUNCOES) {
    const r = C.interpretar(a.codigo + ' ' + f[0]);
    if (f[4] && !a.empresa) assert.ok(r.erro, a.codigo); else assert.equal(r.ativo, a, a.codigo + ' ' + f[0]);
  }
  assert.deepEqual(C.sugerir('PETR4 ').map((x) => x.texto), ['PETR4 G', 'PETR4 N', 'PETR4 A', 'PETR4 C', 'PETR4 F', 'PETR4 E']);
  assert.deepEqual(C.sugerir('petr4 n').map((x) => x.texto), ['PETR4 N']);
  assert.ok(!C.sugerir('IBOV ').some((x) => / [FE]$/.test(x.texto)));
  for (const t of ['G', 'N', 'V', 'PETR4', 'A', 'M', 'BRASIL', 'MER', 'NYSE:F', 'GEN']) for (const x of C.sugerir(t)) {
    const r = C.interpretar(x.texto);
    assert.ok(r.acao || C.COMANDOS.some((c) => c[0] === x.texto && c[1] === 'ativo'), t + ' > ' + x.texto);
    if (/Generali$/.test(x.explicacao)) assert.equal(r.ativo.codigo, 'G');
  }
});
test('manchetes do ativo: palavra inteira, sem confundir nomes comuns', () => {
  const cita = (t, c) => P.ativo.cita(t, P.ativos.achar(c));
  for (const [t, c] of [['Petrobras anuncia plano', 'PETR4'], ['Lucro da PETROBRAS e da Vale', 'VALE3'], ['Vale anuncia dividendos', 'VALE3'], ['Itaú lucra mais', 'ITUB4'], ['Eletrobras muda de nome', 'AXIA3'],
    ['Dólar fecha em queda', 'USDBRL'], ['Copom mantém a Selic', 'DI11!'], ['Preço do ouro bate recorde', 'GOLD'], ['Google e Meta são multadas', 'META'], ['Google é multada', 'GOOGL'], ['Bitcoin sobe', 'BTCBRL'], ['S&P 500 cai', 'SPXUSD']]) assert.ok(cita(t, c), t);
  for (const [t, c] of [['Bolsa vale mais', 'VALE3'], ['Vale do Aço tem chuva forte', 'VALE3'], ['Chuva no Vale assusta', 'VALE3'], ['Vale a pena investir?', 'VALE3'], ['Vale-refeição muda', 'VALE3'], ['Meta de inflação é mantida', 'META'],
    ['Meta fiscal será revista', 'META'], ['Projeto visa ampliar crédito', 'V'], ['Brasil ganha medalha de ouro', 'GOLD'], ['Guiné Equatorial assina acordo', 'EQTL3'], ['Amazônia tem recorde', 'AMZN'], ['Petrobrasileiros', 'PETR4'],
    ['Europa cresce', 'EURBRL'], ['Governo anuncia plano', 'PETR4'], ['Tesouro tem perda', 'GOLD']]) assert.ok(!cita(t, c), t);
  assert.equal(P.ativo.cita('Ford anuncia', P.ativos.achar('NYSE:F')), false);
  for (const a of P.ativos.lista) {
    const x = P.ativo.termos(a);
    assert.ok(x.length && x.every((n) => n.length > 1 && !/[()]/.test(n)), a.codigo + ': ' + x);
  }
});
test('trocar o ativo avisa os blocos uma vez, mesmo que um deles falhe', () => {
  const vistos = [], erro = console.error;
  console.error = () => {};
  P.ativo.aoMudar(() => { throw new Error('defeito'); });
  P.ativo.aoMudar((a, aba) => vistos.push(a.codigo + ':' + (aba || '')));
  P.ativo.definir(P.ativos.achar('PETR4'));
  P.ativo.definir(P.ativos.achar('PETR4'));
  P.ativo.definir(P.ativos.achar('PETR4'), 'financas');
  console.error = erro;
  assert.deepEqual(vistos, ['PETR4:', 'PETR4:financas']);
  assert.equal(P.preferencias.ler('grafico-ativo'), 'PETR4');
});

test('telas prontas são válidas e as salvas são conferidas', () => {
  const T = P.telas, tela = (o = {}) => ({ id: 't1', nome: 'Minha', blocos: [['grafico', '8', '4']], ...o });
  assert.equal(new Set(T.IDS).size, T.IDS.length);
  for (const t of T.PRONTAS) assert.ok(T.valeBlocos(t.blocos), t.nome);
  assert.equal(T.PRONTAS[0].blocos.length, T.IDS.length);
  const html = require('node:fs').readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  for (const id of T.IDS) assert.ok(html.includes('id="bloco-' + id + '"'), id);
  assert.equal((html.match(/id="bloco-/g) || []).length, T.IDS.length);
  assert.ok(T.valeMinhas([]) && T.valeMinhas([tela()]));
  for (const l of [null, {}, 'x', [null], [tela(), tela()], [tela({ id: 'padrao' })], [tela({ id: '__proto__' })], [tela({ nome: '' })], [tela({ nome: 'x'.repeat(31) })], [tela({ nome: 5 })], [tela({ blocos: [] })],
    [tela({ blocos: [['xxx', '4', '3']] })], [tela({ blocos: [['constructor', '4', '3']] })], [tela({ blocos: [['mapa', '5', '3']] })], [tela({ blocos: [['mapa', '4', 3]] })], [tela({ blocos: [['mapa', '4', '3'], ['mapa', '4', '3']] })],
    Array.from({ length: 7 }, (_, i) => tela({ id: 't' + i }))]) assert.ok(!T.valeMinhas(l), JSON.stringify(l));
});
test('arquivo de telas: só entra se for inteiro válido', () => {
  const doc = (telas, o = {}) => JSON.stringify({ painel: 'painel-de-mercado', versao: 1, telas, ...o }), boa = { nome: 'A', blocos: [['mapa', '12', '4']] };
  assert.deepEqual(P.telas.lerArquivo(doc([boa])).telas, [boa]);
  assert.deepEqual(P.telas.lerArquivo(doc([{ ...boa, id: 'padrao', extra: 1 }])).telas, [boa]);
  for (const r of ['', '{', 'null', '[]', doc([]), doc([boa, { nome: '<b>', blocos: [] }]), doc([boa], { versao: 2 }), doc([boa], { painel: 'x' }), doc(Array(7).fill(boa)), 'x'.repeat(30000), doc([null])]) assert.ok(P.telas.lerArquivo(r).erro, r.slice(0, 40));
});
test('comando TELA abre por nome e sugere as telas', () => {
  assert.equal(C.interpretar('tela brasil').texto, 'BRASIL');
  assert.equal(C.interpretar('TELA').texto, '');
  assert.deepEqual(C.sugerir('TELA ').map((x) => x.texto), ['TELA PADRAO', 'TELA ABERTURA', 'TELA BRASIL', 'TELA EUROPA']);
  assert.deepEqual(C.sugerir('tela e').map((x) => x.texto), ['TELA EUROPA']);
  assert.equal(C.interpretar('ampliar mapa').texto, 'MAPA');
});

test('dois a cinco ativos na mesma linha viram comparação', () => {
  const cod = (t) => (C.interpretar(t).ativos || []).map((a) => a.codigo);
  for (const [t, l] of [['PETR4 VALE3', ['PETR4', 'VALE3']], ['petr4, vale3, ibov', ['PETR4', 'VALE3', 'IBOV']], ['PETR4 x AAPL', ['PETR4', 'AAPL']], ['Lojas Renner Magazine Luiza', ['LREN3', 'MGLU3']],
    ['Banco do Brasil ITUB4', ['BBAS3', 'ITUB4']], ['PETR4 V', ['PETR4', 'V']], ['NYSE:F AAPL', ['NYSE:F', 'AAPL']], ['dolar bitcoin ouro', ['USDBRL', 'BTCUSDT', 'GOLD']], ['PETR4 VALE3 PETR4', ['PETR4', 'VALE3']],
    ['comparar PETR4 VALE3', ['PETR4', 'VALE3']], ['PETR4 VALE3 ITUB4 AAPL MC', ['PETR4', 'VALE3', 'ITUB4', 'AAPL', 'MC']]]) { assert.equal(C.interpretar(t).acao, 'COMPARAR', t); assert.deepEqual(cod(t), l, t); }
  assert.equal(C.interpretar('PETR4 PETR4').acao, 'ATIVO');
  assert.equal(C.interpretar('Banco do Brasil').acao, 'ATIVO');
  assert.equal(C.interpretar('PETR4 C').acao, 'COMPARAR');
  P.ativo.definir(P.ativos.achar('VALE3'));
  assert.deepEqual(cod('COMPARAR IBOV'), ['VALE3', 'IBOV']);
  assert.equal(C.interpretar('COMPARAR').acao, 'COMPARAR');
  for (const [t, s] of [['PETR4 VALE9', 'PETR4 VALE3'], ['PETR5 VALE3', 'VALE3 PETR4'], ['PETR4 VALE3 ITUB4 AAPL MC IBOV', 'PETR4 VALE3 ITUB4 AAPL MC']]) {
    const r = C.interpretar(t);
    assert.ok(r.erro, t);
    assert.equal(r.sugestao, s, t);
    assert.equal(C.interpretar(s).acao, 'COMPARAR');
  }
  assert.ok(C.sugerir('PETR4 VAL').some((x) => x.texto === 'PETR4 VALE3'));
  assert.ok(C.sugerir('PETR4 VALE3 ib').some((x) => x.texto === 'PETR4 VALE3 IBOV'));
});
test('lista de comparação: limite, repetição e conteúdo estranho', () => {
  const K = P.comparador, base = P.ativos.achar('PETR4');
  for (const l of [null, 'x', ['PETR4', 'PETR4'], ['<b>'], [1], ['__proto__'], ['IBOV', 'V', 'MC', 'AAPL', 'VALE3']]) assert.ok(!K.valida(l), JSON.stringify(l));
  assert.ok(K.definir([]));
  for (const c of ['VALE3', 'ibov', 'NYSE:F', 'ouro']) assert.equal(K.incluir(c, base), null, c);
  assert.match(K.incluir('AAPL', base), /até 5/);
  K.tirar('IBOV');
  assert.match(K.incluir('PETR4', base), /já está/);
  assert.match(K.incluir('VALE3', base), /já está/);
  assert.match(K.incluir('ZZZZ', base), /não encontrado/);
  assert.deepEqual(K.pares(P.ativos.achar('VALE3')).map((a) => a.codigo), ['NYSE:F', 'GOLD']);
});
