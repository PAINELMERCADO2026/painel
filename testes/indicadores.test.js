const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const raiz = path.join(__dirname, '..');
for (const m of ['formatos', 'seguro', 'dados', 'indicadores']) require(path.join(raiz, 'js', m + '.js'));
const I = globalThis.Painel.indicadores;
const demo = () => JSON.parse(fs.readFileSync(path.join(raiz, 'dados-demo/indicadores.json'), 'utf8'));
const base = { valor: 13.75, anterior: 14, anterior_referencia: '2026-11-01', unidade: '% a.a.', casas: 2, variacao: 'pp', frequencia: 'Diário', referencia: '2026-12-01', validade_dias: 5, situacao: 'ok' };

test('arquivo de exemplo é aceito e o defeituoso é recusado', () => {
  assert.equal(I.conferir(demo()).itens.length, demo().itens.length);
  for (const r of [null, {}, [], { versao: 2 }, { versao: 1, itens: [], gerado_em: '2026-01-01T00:00:00Z' }, { ...demo(), gerado_em: 'x' }]) assert.equal(I.conferir(r), null);
});
test('item adulterado é descartado sem derrubar os outros', () => {
  for (const [c, v] of [['valor', '13'], ['valor', null], ['url', 'javascript:alert(1)'], ['url', 'https://exemplo.com/'], ['referencia', 'x'], ['casas', 99], ['frequencia', {}], ['comparado_com', {}], ['ano', {}], ['historico', [['x', 1]]], ['nome', '']]) {
    const d = demo();
    d.itens[0][c] = v;
    assert.equal(I.conferir(d).itens.length, demo().itens.length - 1, c);
  }
});
test('dado envelhece mesmo se a coleta parar', () => {
  assert.equal(I.situacao(base, Date.parse('2026-12-03T12:00:00Z')), 'ok');
  assert.equal(I.situacao(base, Date.parse('2026-12-20T12:00:00Z')), 'desatualizado');
  assert.equal(I.situacao({ ...base, valor: null }, 0), 'erro');
});
test('variação em pontos percentuais e em porcentagem', () => {
  assert.equal(I.mudanca(base).texto, '▼ -0,25 p.p.');
  assert.equal(I.mudanca({ ...base, unidade: 'R$', variacao: 'pct', valor: 5.5, anterior: 5 }).texto, '▲ +10,00%');
  assert.equal(I.mudanca({ ...base, anterior: 13.75 }).texto, '= sem mudança');
  assert.equal(I.mudanca({ ...base, anterior: null }), null);
});
test('textos de valor e período', () => {
  assert.equal(I.valor(13.75, base), '13,75% a.a.');
  assert.equal(I.valor(5.6691, { unidade: 'R$', casas: 4 }), 'R$ 5,6691');
  assert.equal(I.periodo('2026-11-01', 'Mensal'), 'nov/2026');
  assert.equal(I.periodo('2026-12-28', 'Diário'), '28/12/2026');
});
test('o exemplo fictício não vai ao ar', () => {
  const w = fs.readFileSync(path.join(raiz, '.github/workflows/atualizar.yml'), 'utf8');
  assert.doesNotMatch(w, /dados-demo|previa/);
  assert.doesNotMatch(fs.readFileSync(path.join(raiz, 'index.html'), 'utf8'), /demo-indicadores|dados-demo/);
});

test('arquivo lento, cortado ou fora do ar vira erro claro, nunca espera sem fim', async () => {
  const antes = globalThis.fetch, prazo = globalThis.setTimeout;
  const erro = (f) => { globalThis.fetch = f; return globalThis.Painel.dados.buscar('x.json', (d) => d).then(() => 'ok', (e) => e.message); };
  try {
    assert.equal(await erro(async () => ({ ok: true, status: 200, text: async () => { throw new TypeError('network error'); } })), 'Sem conexão com o site.');
    assert.equal(await erro(async () => ({ ok: true, status: 200, text: async () => '{' })), 'O arquivo de dados está com defeito.');
    globalThis.setTimeout = (f) => prazo(f, 5);
    assert.equal(await erro((u, o) => new Promise((_, r) => o.signal.addEventListener('abort', () => r(new Error('x'))))), 'O site demorou demais para responder.');
  } finally { globalThis.fetch = antes; globalThis.setTimeout = prazo; }
});
