const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const raiz = path.join(__dirname, '..');
for (const m of ['formatos', 'seguro', 'calendario']) require(path.join(raiz, 'js', m + '.js'));
const K = globalThis.Painel.calendario;
const demo = () => JSON.parse(fs.readFileSync(path.join(raiz, 'dados-demo/calendario.json'), 'utf8'));
const ev = (inicio, importancia = 'alta', o = {}) => ({ id: 'x1', titulo: 'T', instituicao: 'IBGE', inicio, importancia, url: 'https://www.ibge.gov.br/', ...o });

test('dia é sempre o de Brasília, inclusive na virada do ano', () => {
  assert.equal(K.diaBrasilia(Date.parse('2027-01-01T02:59:00Z')), '2026-12-31');
  assert.equal(K.diaBrasilia(Date.parse('2027-01-01T03:00:00Z')), '2027-01-01');
  assert.equal(K.tituloDia('2027-01-01', '2026-12-31'), 'Amanhã, sexta-feira, 01/01/2027');
  assert.equal(K.tituloDia('2026-12-31', '2026-12-31'), 'Hoje, quinta-feira, 31/12/2026');
});
test('hoje, semana e mês atravessam o ano', () => {
  const e = ['2026-12-31T12:00:00Z', '2027-01-01T12:00:00Z', '2027-01-06T12:00:00Z', '2027-01-07T12:00:00Z', '2027-01-30T12:00:00Z', '2027-01-31T12:00:00Z'].map((i) => ev(i));
  const t = Date.parse('2026-12-31T20:00:00Z'), n = (p) => K.escolher(e, p, 'baixa', t).length;
  assert.deepEqual([n('hoje'), n('semana'), n('mes')], [1, 3, 5]);
  assert.equal(K.escolher(e, 'hoje', 'baixa', Date.parse('2027-01-01T12:00:00Z'))[0].inicio, '2027-01-01T12:00:00Z');
  assert.equal(K.escolher(e, 'hoje', 'baixa', Date.parse('2027-01-03T12:00:00Z')).length, 0);
});
test('filtro de importância e próximo importante', () => {
  const e = [ev('2027-01-02T12:00:00Z', 'media'), ev('2027-01-03T12:00:00Z', 'baixa'), ev('2027-01-04T12:00:00Z'), ev('2027-01-01T12:00:00Z')], t = Date.parse('2027-01-01T13:00:00Z');
  assert.deepEqual(['alta', 'media', 'baixa'].map((m) => K.escolher(e, 'semana', m, t).length), [2, 3, 4]);
  assert.equal(K.proximo(e, t).inicio, '2027-01-04T12:00:00Z');
  assert.equal(K.proximo([], t), null);
  assert.equal(K.falta(2 * 86400000 + 23 * 3600000), '2 dias e 23 h');
  assert.equal(K.falta(3600000 + 60000), '1 h e 1 min');
  assert.equal(K.falta(30000), '1 min');
});
test('.ics com horário certo, caracteres tratados e linhas curtas', () => {
  const t = K.ics([ev('2027-01-27T21:30:00Z', 'alta', { titulo: 'Decisão; juros, "Selic" \\ teste\nBEGIN:VEVENT ' + 'ção'.repeat(40), a_partir: true })], Date.parse('2026-12-29T15:00:00Z'));
  assert.match(t, /DTSTART:20270127T213000Z\r\n/); // 18h30 em Brasília
  assert.match(t, /DTSTAMP:20261229T150000Z\r\n/);
  assert.equal(t.match(/^BEGIN:VEVENT/gm).length, 1);
  assert.match(t.replace(/\r\n /g, ''), /SUMMARY:Decisão\\; juros\\, "Selic" \\\\ teste BEGIN:VEVENT ção/);
  for (const l of t.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l);
  assert.doesNotMatch(t.replace(/\r\n/g, ''), /[\r\n]/);
});
test('arquivo de calendário: item ruim é descartado', () => {
  const total = demo().eventos.length;
  assert.equal(K.conferir(demo()).eventos.length, total);
  for (const [c, v] of [['url', 'javascript:x'], ['url', 'https://exemplo.com/'], ['inicio', 'x'], ['importancia', 'x'], ['titulo', ''], ['id', 'A B']]) {
    const d = demo();
    d.eventos[0][c] = v;
    assert.equal(K.conferir(d).eventos.length, total - 1, c);
  }
  assert.equal(K.conferir({ versao: 1 }), null);
});
