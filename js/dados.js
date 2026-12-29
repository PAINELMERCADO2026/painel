/* Leitura dos arquivos JSON gerados pela coleta. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};

  var LIMITE = 20000;

  // Promessa com o documento conferido, ou um erro com texto pronto para a tela.
  function buscar(arquivo, conferir) {
    var corte = new AbortController(), tarde = false;
    var prazo = setTimeout(function () { tarde = true; corte.abort(); }, LIMITE);
    function semRede() { throw new Error(tarde ? 'O site demorou demais para responder.' : 'Sem conexão com o site.'); }
    return raiz.fetch(arquivo, { cache: 'no-cache', credentials: 'omit', signal: corte.signal }).then(function (r) {
      if (r.status === 404) throw new Error('A primeira coleta ainda não foi feita.');
      if (!r.ok) throw new Error('O arquivo de dados não respondeu.');
      return r.text().catch(semRede);
    }, semRede).finally(function () { clearTimeout(prazo); }).then(function (t) {
      var d = null;
      try { d = t.length < 1e6 ? conferir(JSON.parse(t)) : null; } catch (erro) { /* tratado abaixo */ }
      if (!d) throw new Error('O arquivo de dados está com defeito.');
      return d;
    });
  }

  P.dados = { buscar: buscar };
})(typeof window !== 'undefined' ? window : globalThis);
