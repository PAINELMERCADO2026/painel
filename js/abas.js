/* Abas do celular. Em telas maiores todos os blocos ficam visíveis. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};

  var abrir = function () {};

  function iniciar(nav) {
    var botoes = Array.from(nav.querySelectorAll('button[data-aba]'));
    var nomes = botoes.map(function (b) { return b.dataset.aba; });
    function escolher(nome) {
      botoes.forEach(function (b) {
        if (b.dataset.aba === nome) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
      });
      document.querySelectorAll('[data-na-aba]').forEach(function (s) {
        s.classList.toggle('fora-da-aba', s.dataset.naAba !== nome);
      });
    }
    abrir = function (nome) {
      if (nomes.indexOf(nome) < 0) return;
      escolher(nome);
      P.preferencias.gravar('aba', nome);
    };
    botoes.forEach(function (b) { b.addEventListener('click', function () { abrir(b.dataset.aba); }); });
    escolher(P.preferencias.ler('aba', nomes[0], function (v) { return nomes.indexOf(v) >= 0; }));
  }

  P.abas = { iniciar: iniciar, abrir: function (nome) { abrir(nome); } };
})(typeof window !== 'undefined' ? window : globalThis);
