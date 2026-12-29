/* Gráfico principal, perfil, finanças e análise técnica do ativo escolhido. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var ABAS = [['grafico', 'Gráfico'], ['comparar', 'Comparar'], ['analise', 'Análise técnica'], ['perfil', 'Empresa'], ['financas', 'Finanças']];

  function montar(bloco) {
    var el = P.seguro.elemento, tv = null, aba = 'grafico', botoes = {};
    var ativo = P.ativo.atual();
    var nome = el('p', { classe: 'graf-nome' }), nota = el('p', { classe: 'bloco-nota' });
    var estrela = el('button', { classe: 'graf-estrela', atributos: { type: 'button' } });
    estrela.addEventListener('click', function () { P.acoes.favoritar(ativo); });
    var nav = el('div', { classe: 'grupos', atributos: { role: 'group', 'aria-label': 'O que mostrar' } }, ABAS.map(function (a) {
      var b = botoes[a[0]] = el('button', { texto: a[1], atributos: { type: 'button' } });
      b.addEventListener('click', function () { abrir(ativo, a[0]); });
      return b;
    }));
    var comparador = P.comparador.montar(function () { abrir(ativo, 'comparar'); });
    bloco.barra.replaceChildren(el('div', { classe: 'graf-topo' }, [nome, estrela]), nav, comparador.caixa, nota);
    bloco.barra.hidden = false;

    function marcar() {
      var tem = P.favoritos.atual().indexOf(ativo.codigo) >= 0;
      estrela.textContent = tem ? '★ Favorito' : '☆ Favoritar';
      estrela.setAttribute('aria-pressed', String(tem));
    }
    function abrir(novo, qual) {
      ativo = novo;
      aba = (qual === 'perfil' || qual === 'financas') && !ativo.empresa ? 'grafico' : qual;
      nome.textContent = ativo.codigo + ', ' + ativo.nome;
      marcar();
      ABAS.forEach(function (a) {
        botoes[a[0]].setAttribute('aria-pressed', String(a[0] === aba));
        botoes[a[0]].hidden = !ativo.empresa && (a[0] === 'perfil' || a[0] === 'financas');
      });
      nota.textContent = aba === 'analise' ? 'Cálculo automático do TradingView a partir dos preços. Não é recomendação de compra ou venda.'
        : aba === 'comparar' ? 'Variação em % desde o começo do período escolhido. Cada ativo na sua moeda, sem ajuste de câmbio. Os desenhos podem se perder ao trocar de ativo ou fechar a página.'
        : aba === 'grafico' && /1!$/.test(ativo.codigo) ? 'Contrato contínuo: o gráfico pode dar saltos quando troca de vencimento.' : '';
      nota.hidden = !nota.textContent;
      if (tv) tv.parar();
      comparador.caixa.hidden = aba !== 'comparar';
      if (aba === 'comparar') comparador.mostrar(ativo);
      var outros = aba === 'comparar' ? P.comparador.pares(ativo) : [];
      if (aba === 'comparar' && !outros.length) {
        tv = null;
        bloco.definirEstado('vazio', { fonte: 'TradingView', mensagem: 'Escolha com o que comparar', detalhe: 'Inclua um ativo acima ou digite, por exemplo, ' + ativo.codigo + ' ' + (ativo.codigo === 'IBOV' ? 'SPXUSD' : 'IBOV') + ' na barra de comandos.' });
        return;
      }
      tv = aba === 'comparar' ? P.tradingview.comparar(bloco, [ativo].concat(outros)) : P.tradingview[aba](bloco, ativo);
    }
    P.favoritos.aoMudar(marcar);
    P.ativo.aoMudar(function (novo, qual) { abrir(novo, qual || aba); });
    abrir(ativo, aba);
  }

  P.grafico = { montar: montar };
})(typeof window !== 'undefined' ? window : globalThis);
