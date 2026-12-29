/* Carrega cada símbolo sozinho para a pessoa marcar o que falhou. */
(function () {
  'use strict';
  var P = window.Painel, el = P.seguro.elemento, vistos = {}, falhas = {};
  var alvo = document.getElementById('lista-simbolos'), saida = document.getElementById('relatorio');

  function relatar() {
    var nomes = Object.keys(falhas).filter(function (k) { return falhas[k]; });
    saida.textContent = nomes.length ? 'CORRIGIR: símbolos com erro: ' + nomes.join(', ') : 'Nenhum erro marcado.';
  }
  function cartao(item, atraso, reserva) {
    if (vistos[item.simbolo]) return;
    vistos[item.simbolo] = true;
    var secao = el('section');
    var id = 'erro-' + Object.keys(vistos).length;
    var caixa = el('input', { atributos: { type: 'checkbox', id: id } });
    caixa.addEventListener('change', function () { falhas[item.simbolo] = caixa.checked; relatar(); });
    var rotulo = el('label', { classe: 'marcar' }, [caixa, el('span', { texto: 'Mostra erro ou fica vazio' })]);
    alvo.appendChild(el('div', {}, [secao, rotulo]));
    var bloco = P.bloco.criar(secao, { id: 's-' + id, titulo: item.simbolo + (reserva ? ' (reserva)' : '') });
    P.tradingview.lista(bloco, { nome: item.nome, atraso: atraso, itens: [item] });
  }
  var grupos = P.simbolos.todos().filter(function (g) { return g.fonte === 'tradingview'; });
  grupos.forEach(function (g) { g.itens.forEach(function (i) { cartao(i, g.atraso); }); });
  // O atraso das reservas varia: o próprio componente indica com D (atraso) ou E (fechamento).
  grupos.forEach(function (g) { g.itens.forEach(function (i) { if (i.reserva) cartao({ nome: 'Reserva de ' + (i.referencia || i.nome), simbolo: i.reserva }, undefined, true); }); });
  relatar();
})();
