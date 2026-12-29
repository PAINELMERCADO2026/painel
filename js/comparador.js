/* Comparador: o ativo em uso contra até quatro outros, em porcentagem, no mesmo gráfico. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var MAXIMO = 4, RAPIDOS = ['IBOV', 'USDBRL', 'SPXUSD', 'GOLD'];
  var lista = null;

  // Códigos conhecidos, sem repetição, até quatro.
  function valida(l) {
    return Array.isArray(l) && l.length <= MAXIMO && new Set(l).size === l.length &&
      l.every(function (c) { return typeof c === 'string' && c.length <= 24 && (P.ativos.achar(c) || {}).codigo === c; });
  }
  function guardados() {
    if (!lista) lista = P.preferencias.ler('comparar', ['IBOV'], valida).slice();
    return lista;
  }
  function definir(codigos) {
    if (!valida(codigos)) return false;
    lista = codigos.slice();
    P.preferencias.gravar('comparar', lista);
    return true;
  }
  // O ativo principal nunca é comparado com ele mesmo.
  function pares(base) { return guardados().filter(function (c) { return c !== base.codigo; }).map(P.ativos.achar); }

  /* Devolve null se deu certo, ou o motivo. */
  function incluir(texto, base) {
    var a = P.ativos.achar(texto), l = pares(base).map(function (x) { return x.codigo; });
    if (!a) return 'Ativo não encontrado: ' + P.ativos.normal(texto) + '.';
    if (a.codigo === base.codigo || l.indexOf(a.codigo) >= 0) return a.codigo + ' já está no gráfico.';
    if (l.length >= MAXIMO) return 'São até ' + (MAXIMO + 1) + ' ativos. Tire um antes.';
    definir(l.concat(a.codigo));
    return null;
  }
  function tirar(codigo) { definir(guardados().filter(function (c) { return c !== codigo; })); }

  // Barra com os ativos, usada pelo bloco do gráfico. aoMudar redesenha o gráfico.
  function montar(aoMudar) {
    var el = P.seguro.elemento, base = null;
    var fichas = el('ul', { classe: 'cmp-fichas' }), rapidos = el('div', { classe: 'cmp-rapidos' });
    var recado = el('p', { classe: 'fer-recado', atributos: { role: 'status' } });
    var opcoes = el('datalist', { atributos: { id: 'cmp-ativos' } }, P.ativos.lista.map(function (a) { var o = el('option', { texto: a.nome }); o.value = a.codigo; return o; }));
    var campo = el('input', { atributos: { type: 'text', maxlength: '40', placeholder: 'Código ou nome', 'aria-label': 'Ativo para comparar' } });
    campo.setAttribute('list', 'cmp-ativos');
    campo.autocomplete = 'off';
    function por(texto) {
      var motivo = incluir(texto, base);
      recado.textContent = motivo || '';
      if (motivo) return;
      campo.value = '';
      aoMudar();
    }
    campo.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); if (campo.value.trim()) por(campo.value); } });
    var mais = el('button', { classe: 'botao', texto: 'Incluir', atributos: { type: 'button' } });
    mais.addEventListener('click', function () { if (campo.value.trim()) por(campo.value); campo.focus(); });
    var caixa = el('div', { classe: 'cmp' }, [fichas, el('div', { classe: 'cmp-linha' }, [campo, mais, rapidos, opcoes]), recado]);

    function mostrar(novo) {
      base = novo;
      var l = pares(base);
      fichas.replaceChildren.apply(fichas, [base].concat(l).map(function (a, n) {
        var filhos = [el('strong', { texto: a.codigo }), el('span', { classe: 'cmp-nome', texto: a.nome }), el('span', { texto: a.atraso })];
        if (n) {
          var b = el('button', { texto: '×', atributos: { type: 'button', 'aria-label': 'Tirar ' + a.nome } });
          b.addEventListener('click', function () { tirar(a.codigo); recado.textContent = a.codigo + ' saiu.'; aoMudar(); campo.focus(); });
          filhos.push(b);
        }
        return el('li', {}, filhos);
      }));
      var usados = [base].concat(l).map(function (a) { return a.codigo; }), cheio = l.length >= MAXIMO;
      campo.disabled = mais.disabled = cheio;
      rapidos.hidden = cheio;
      rapidos.replaceChildren.apply(rapidos, RAPIDOS.filter(function (c) { return usados.indexOf(c) < 0; }).map(function (c) {
        var b = el('button', { texto: '+ ' + c, atributos: { type: 'button', title: P.ativos.achar(c).nome } });
        b.addEventListener('click', function () { por(c); campo.focus(); });
        return b;
      }));
    }
    return { caixa: caixa, mostrar: mostrar };
  }

  if (raiz.document) raiz.document.addEventListener('painel:apagado', function () { lista = null; });

  P.comparador = { MAXIMO: MAXIMO, valida: valida, definir: definir, pares: pares, incluir: incluir, tirar: tirar, montar: montar };
})(typeof window !== 'undefined' ? window : globalThis);
