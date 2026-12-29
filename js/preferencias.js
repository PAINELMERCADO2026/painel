/* Preferências guardadas só no navegador do visitante. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var PREFIXO = 'painel-mercado:';

  // "valido" confere o que foi lido: conteúdo estranho cai no valor padrão.
  function ler(chave, padrao, valido) {
    try {
      var bruto = raiz.localStorage.getItem(PREFIXO + chave);
      if (bruto === null) return padrao;
      var v = JSON.parse(bruto);
      return !valido || valido(v) ? v : padrao;
    } catch (erro) { return padrao; }
  }

  function gravar(chave, valor) {
    try {
      raiz.localStorage.setItem(PREFIXO + chave, JSON.stringify(valor));
      return true;
    } catch (erro) { return false; }
  }

  // Apaga só o que é deste painel. Devolve a quantidade, ou -1 se o navegador bloquear.
  function apagarTudo() {
    try {
      var chaves = [];
      for (var i = 0; i < raiz.localStorage.length; i++) {
        var c = raiz.localStorage.key(i);
        if (c.indexOf(PREFIXO) === 0) chaves.push(c);
      }
      chaves.forEach(function (c) { raiz.localStorage.removeItem(c); });
      return chaves.length;
    } catch (erro) { return -1; }
  }

  P.preferencias = { ler: ler, gravar: gravar, apagarTudo: apagarTudo };
})(typeof window !== 'undefined' ? window : globalThis);
