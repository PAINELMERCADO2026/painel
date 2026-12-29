/* Botões de grupo no topo de um bloco. Só o grupo escolhido fica carregado. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};

  function montar(bloco, chave, grupos) {
    var el = P.seguro.elemento, atual = null, botoes = {};
    var nota = el('p', { classe: 'bloco-nota' });
    var sub = el('div', { classe: 'subgrupo' });
    var nav = el('div', { classe: 'grupos', atributos: { role: 'group', 'aria-label': 'Grupos' } }, grupos.map(function (g) {
      var b = el('button', { texto: g.nome, atributos: { type: 'button' } });
      b.addEventListener('click', function () { escolher(g); P.preferencias.gravar('grupo-' + chave, g.id); });
      botoes[g.id] = b;
      return b;
    }));
    bloco.barra.replaceChildren(nav, sub, nota);
    bloco.barra.hidden = false;

    function carregar(g) {
      if (atual) atual.parar();
      atual = g.fonte === 'binance' ? P.cripto.montar(bloco, g)
        : g.componente === 'screener' ? P.tradingview.todas(bloco, g) : g.secoes ? P.tradingview.tabela(bloco, g) : g.conjunto ? P.tradingview.mapa(bloco, g) : g.componente === 'hotlists' ? P.tradingview.altas(bloco, g) : P.tradingview.lista(bloco, g);
    }

    // Grupo com subdivisão, como ações por setor, ganha uma lista de escolha.
    function subdividir(g) {
      var memoria = 'sub-' + chave + '-' + g.id;
      var selecao = el('select', {}, g.subgrupos.map(function (x) {
        var opcao = el('option', { texto: x.nome });
        opcao.value = x.id;
        return opcao;
      }));
      function abrir() {
        var x = g.subgrupos.filter(function (y) { return y.id === selecao.value; })[0];
        nota.textContent = x.nota || g.nota || '';
        nota.hidden = !nota.textContent;
        carregar({ nome: x.nome, fonte: g.fonte, atraso: x.atraso || g.atraso, itens: x.itens, secoes: x.secoes, componente: x.componente, mercado: x.mercado, conjunto: x.conjunto });
      }
      selecao.value = P.preferencias.ler(memoria, g.subgrupos[0].id, function (v) {
        return g.subgrupos.some(function (x) { return x.id === v; });
      });
      selecao.addEventListener('change', function () { P.preferencias.gravar(memoria, selecao.value); abrir(); });
      sub.replaceChildren(el('label', {}, [el('span', { texto: g.rotulo }), selecao]));
      abrir();
    }

    function escolher(g) {
      grupos.forEach(function (x) { botoes[x.id].setAttribute('aria-pressed', String(x === g)); });
      nota.textContent = g.nota || '';
      nota.hidden = !g.nota;
      sub.hidden = !g.subgrupos;
      if (g.subgrupos) subdividir(g); else carregar(g);
    }
    var salvo = P.preferencias.ler('grupo-' + chave, grupos[0].id);
    function porId(id) { return grupos.filter(function (g) { return g.id === id; })[0]; }
    escolher(porId(salvo) || grupos[0]);
    return { abrir: function (id) { if (porId(id)) escolher(porId(id)); } };
  }

  /* Alterna entre origens diferentes no mesmo bloco. abas: [[nome, abrir(area)]]; abrir devolve { parar }. */
  function origens(bloco, rotulo, abas) {
    var el = P.seguro.elemento, atual = null, area = el('div'), botoes = [];
    function abrir(n) {
      if (atual) atual.parar();
      botoes.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === n)); });
      atual = abas[n][1](area);
    }
    botoes = abas.map(function (a, n) {
      var b = el('button', { texto: a[0], atributos: { type: 'button' } });
      b.addEventListener('click', function () { abrir(n); });
      return b;
    });
    bloco.barra.replaceChildren(el('div', { classe: 'grupos', atributos: { role: 'group', 'aria-label': rotulo } }, botoes), area);
    bloco.barra.hidden = false;
    abrir(0);
    return { abrir: abrir };
  }

  P.grupos = { montar: montar, origens: origens };
})(typeof window !== 'undefined' ? window : globalThis);
