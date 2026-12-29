const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
require(path.join(__dirname, '..', 'js', 'simbolos.js'));
const S = globalThis.Painel.simbolos;
const itens = S.todos().flatMap((g) => g.itens.map((i) => ({ ...i, atraso: g.atraso })));
const codigos = itens.map((i) => i.simbolo);

// Confere o formato, não a lista exata: trocar um ativo não pode parar a publicação.
test('todo ativo tem nome e símbolo bem escritos, e nenhum grupo está vazio', () => {
  for (const i of itens) {
    assert.match(i.simbolo, /^([A-Z_]+:)?[A-Z0-9_]+!?$/, i.simbolo);
    assert.ok(i.nome.trim().length > 1, i.simbolo);
  }
  for (const g of S.todos()) assert.ok(g.itens.length || g.componente, g.nome);
});
test('tudo da B3 tem selo de 15 minutos, inclusive o mapa', () => {
  const b3 = itens.filter((i) => i.simbolo.startsWith('BMFBOVESPA:'));
  assert.ok(b3.length);
  for (const i of b3) assert.equal(i.atraso, 'Atraso de 15 min', i.simbolo);
  assert.equal(S.mapa.find((m) => m.conjunto === 'IBOV').atraso, 'Atraso de 15 min');
});
test('nenhum contrato com vencimento fixo', () => {
  for (const c of codigos) assert.doesNotMatch(c, /:(WIN|IND|WDO|DOL|DI1)[FGHJKMNQUVXZ]\d{2,4}$/, c);
  for (const i of S.brasil.find((g) => g.id === 'futuros').itens) assert.match(i.simbolo, /1!$/);
});
test('dólar de mercado não se confunde com a PTAX', () => {
  const g = S.brasil.find((x) => x.id === 'cambio');
  assert.match(g.nota, /Não é a PTAX/);
  for (const i of g.itens) { assert.match(i.nome, /de mercado/); assert.doesNotMatch(i.nome, /PTAX/); }
});
test('Brasil abre nos índices e identificadores não se repetem', () => {
  assert.equal(S.brasil[0].id, 'indices');
  for (const l of [S.brasil, S.eua, S.europa, S.mundo, S.moedas, S.mapa]) assert.equal(new Set(l.map((g) => g.id)).size, l.length);
});
