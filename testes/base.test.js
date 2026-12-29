// Rodar na pasta do projeto: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const raiz = path.join(__dirname, '..');
for (const m of ['formatos', 'seguro', 'preferencias', 'relogios']) require(path.join(raiz, 'js', m + '.js'));
const { formatos: f, seguro: s, preferencias: p, relogios: r } = globalThis.Painel;
const nb = (t) => t.replace(/\u00a0/g, ' ');

test('números no padrão brasileiro', () => {
  assert.equal(f.numero(1234.5), '1.234,50');
  assert.equal(f.numero('13.75'), '13,75');
  assert.equal(f.numero(0), '0,00');
  assert.equal(nb(f.moeda(1234.5)), 'R$ 1.234,50');
});
test('valor ausente nunca vira 0 nem NaN', () => {
  for (const v of [null, undefined, '', ' ', NaN, Infinity, 'abc', '1,5', true, [], {}]) {
    assert.equal(f.numero(v), 'Indisponível');
    assert.equal(f.porcentagem(v), 'Indisponível');
    assert.equal(f.moeda(v), 'Indisponível');
  }
});
test('porcentagem e direção', () => {
  assert.equal(f.porcentagem(1.23), '+1,23%');
  assert.equal(f.porcentagem(-1.23), '-1,23%');
  assert.equal(f.porcentagem(0), '0,00%');
  assert.equal(f.porcentagem(-0.001), '0,00%');
  assert.equal(f.variacao(-0.001).direcao, 'estavel');
  assert.equal(f.variacao(-2).seta, '▼');
});
test('datas e fusos', () => {
  assert.equal(f.data('2026-12-29'), '29/12/2026');
  assert.equal(f.dataHora('2027-01-01T01:30:00Z'), '31/12/2026 22:30');
  assert.equal(f.hora('2026-07-01T15:00:00Z', 'America/New_York'), '11:00');
  assert.equal(f.hora('2026-12-01T15:00:00Z', 'America/New_York'), '10:00');
  assert.equal(f.hora('2026-12-29T03:00:00Z'), '00:00');
  assert.equal(f.data('ontem'), 'Indisponível');
  assert.equal(f.data(null), 'Indisponível');
});
test('links: só https', () => {
  assert.equal(s.urlSegura('https://www.bcb.gov.br/'), 'https://www.bcb.gov.br/');
  for (const u of ['http://a.com', 'javascript:alert(1)', 'data:text/html,x', '//a.com', '', null, 'https://u:s@a.com']) {
    assert.equal(s.urlSegura(u), null);
  }
});
test('texto externo é limpo e limitado', () => {
  assert.equal(s.textoLimpo('a\u0000b\u202ec'), 'a b c');
  assert.equal(s.textoLimpo('x'.repeat(900)).length, 500);
  assert.equal(s.textoLimpo(null), '');
});
test('preferências funcionam sem localStorage', () => {
  const antes = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('bloqueado'); } });
  assert.equal(p.ler('aba', 'mercados'), 'mercados');
  assert.equal(p.gravar('aba', 'x'), false);
  assert.equal(p.apagarTudo(), -1);
  if (antes) Object.defineProperty(globalThis, 'localStorage', antes); else delete globalThis.localStorage;
});
test('horário regular das bolsas, com e sem horário de verão', () => {
  const [b3, ny, lon] = r.PRACAS;
  const em = (x, t) => r.pregaoAberto(x, new Date(t));
  assert.equal(em(b3, '2026-12-29T20:54:00Z'), true);   // 17:54, inverno nos EUA
  assert.equal(em(b3, '2026-12-29T20:55:00Z'), false);
  assert.equal(em(b3, '2026-07-01T19:59:00Z'), true);   // 16:59, verão nos EUA
  assert.equal(em(b3, '2026-07-01T20:00:00Z'), false);
  assert.equal(em(b3, '2026-12-27T15:00:00Z'), false);  // domingo
  assert.equal(em(ny, '2026-12-29T14:29:00Z'), false);
  assert.equal(em(ny, '2026-12-29T14:30:00Z'), true);
  assert.equal(em(lon, '2026-07-01T07:00:00Z'), true);
  assert.equal(em(lon, '2026-12-29T16:30:00Z'), false);
});
test('código próprio sem recursos proibidos', () => {
  const proibido = /\beval\s*\(|new Function|innerHTML|outerHTML|insertAdjacentHTML|document\.write|http:\/\/(?!www\.w3\.org)/;
  const arquivos = fs.readdirSync(path.join(raiz, 'js')).map((n) => 'js/' + n)
    .concat(fs.readdirSync(raiz).filter((n) => n.endsWith('.html') && n !== 'previa.html'));
  for (const a of arquivos) {
    const t = fs.readFileSync(path.join(raiz, a), 'utf8');
    assert.doesNotMatch(t, proibido, a);
    if (a.endsWith('.html')) {
      assert.match(t, /object-src 'none'; base-uri 'none'; form-action 'none'/, a);
      assert.doesNotMatch(t, /unsafe-|\son[a-z]+=|<style|\sstyle=/, a);
    }
  }
});
