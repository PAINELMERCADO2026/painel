/* Gráfico principal, perfil, finanças e análise técnica do ativo escolhido. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var ABAS = [['grafico', 'Gráfico'], ['analise', 'Análise técnica'], ['perfil', 'Empresa'], ['financas', 'Finanças']];

  function montar(bloco) {
    var el = P.seguro.elemento, tv = null, aba = 'grafico', botoes = {};
    var ativo = P.ativos.achar(P.preferencias.ler('grafico-ativo', 'IBOV', function (v) { return typeof v === 'string' && !!P.ativos.achar(v); }));
    var nome = el('p', { classe: 'graf-nome' }), nota = el('p', { classe: 'bloco-nota' });
    var estrela = el('button', { classe: 'graf-estrela', atributos: { type: 'button' } });
    estrela.addEventListener('click', function () { P.acoes.favoritar(ativo); });
    var nav = el('div', { classe: 'grupos', atributos: { role: 'group', 'aria-label': 'O que mostrar' } }, ABAS.map(function (a) {
      var b = botoes[a[0]] = el('button', { texto: a[1], atributos: { type: 'button' } });
      b.addEventListener('click', function () { abrir(ativo, a[0]); });
      return b;
    }));
    bloco.barra.replaceChildren(el('div', { classe: 'graf-topo' }, [nome, estrela]), nav, nota);
    bloco.barra.hidden = false;

    function marcar() {
      var tem = P.favoritos.atual().indexOf(ativo.codigo) >= 0;
      estrela.textContent = tem ? '★ Favorito' : '☆ Favoritar';
      estrela.setAttribute('aria-pressed', String(tem));
    }
    function abrir(novo, qual) {
      ativo = novo;
      aba = (qual === 'perfil' || qual === 'financas') && !ativo.empresa ? 'grafico' : qual;
      P.preferencias.gravar('grafico-ativo', ativo.codigo);
      nome.textContent = ativo.codigo + ', ' + ativo.nome;
      marcar();
      ABAS.forEach(function (a) {
        botoes[a[0]].setAttribute('aria-pressed', String(a[0] === aba));
        botoes[a[0]].hidden = !ativo.empresa && (a[0] === 'perfil' || a[0] === 'financas');
      });
      nota.textContent = aba === 'analise' ? 'Cálculo automático do TradingView a partir dos preços. Não é recomendação de compra ou venda.'
        : aba === 'grafico' && /1!$/.test(ativo.codigo) ? 'Contrato contínuo: o gráfico pode dar saltos quando troca de vencimento.' : '';
      nota.hidden = !nota.textContent;
      if (tv) tv.parar();
      tv = P.tradingview[aba](bloco, ativo);
    }
    P.favoritos.aoMudar(marcar);
    abrir(ativo, aba);
    return { abrir: abrir };
  }

  P.grafico = { montar: montar };
})(typeof window !== 'undefined' ? window : globalThis);
