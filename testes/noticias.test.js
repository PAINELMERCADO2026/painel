const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const raiz = path.join(__dirname, '..');
for (const m of ['formatos', 'seguro', 'noticias']) require(path.join(raiz, 'js', m + '.js'));
const N = globalThis.Painel.noticias;
const demo = () => JSON.parse(fs.readFileSync(path.join(raiz, 'dados-demo/noticias.json'), 'utf8'));
const T = Date.parse('2000-01-03T15:00:00Z');

test('arquivo de notícias: bom passa, adulterado perde só o item ruim', () => {
  assert.equal(N.conferir(demo()).itens.length, 7);
  for (const [c, v] of [['url', 'javascript:alert(1)'], ['url', 'http://www.bcb.gov.br/'], ['url', 'https://exemplo.com/'], ['titulo', ''], ['publicado', 'x'], ['pontos', '9'], ['criterios', null], ['tambem', [{ titulo: 'a', fonte: 'b', url: 'data:,x', publicado: '2000-01-01T00:00:00Z' }]]]) {
    const d = demo();
    d.itens[0][c] = v;
    assert.equal(N.conferir(d).itens.length, 6, c);
  }
  for (const r of [null, {}, { versao: 1 }, { ...demo(), gerado_em: 'x' }]) assert.equal(N.conferir(r), null);
});
test('filtro, ordem e validade de 48 horas', () => {
  const i = N.conferir(demo()).itens;
  assert.deepEqual(N.escolher(i, 'todas', 'relevancia', T).map((x) => x.pontos), [95, 62, 60, 27, 20, 5, 0]);
  const h = N.escolher(i, 'todas', 'horario', T).map((x) => x.publicado);
  assert.deepEqual(h, [...h].sort().reverse());
  assert.equal(N.escolher(i, 'cripto', 'relevancia', T).length, 1);
  assert.equal(N.escolher(i, 'todas', 'relevancia', T + 49 * 3600000).length, 0);
});
test('idade e motivo', () => {
  assert.equal(N.idade('2000-01-03T14:40:00Z', T), 'há 20 min');
  assert.equal(N.idade('2000-01-03T12:30:00Z', T), 'há 2 h');
  assert.equal(N.idade('2000-01-03T15:05:00Z', T), 'agora');
  assert.equal(N.motivo(demo().itens[0]), 'Juros, Comunicado oficial, 2 fontes');
  assert.equal(N.motivo({ criterios: [] }), 'Sem critério de relevância');
});
test('sites aceitos na tela são os mesmos da coleta', () => {
  const py = fs.readFileSync(path.join(raiz, 'coleta/noticias.py'), 'utf8');
  const js = fs.readFileSync(path.join(raiz, 'js/noticias.js'), 'utf8');
  for (const [, s] of py.matchAll(/site="([^"]+)"/g)) assert.ok(js.includes(`'${s}'`), s);
});
