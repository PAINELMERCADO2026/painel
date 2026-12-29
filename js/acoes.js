/* O que cada comando faz. Os blocos são registrados por painel.js. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var C = P.controles = {};

  function ir(id, aba) {
    if (aba) P.abas.abrir(aba);
    var alvo = document.getElementById('bloco-' + id);
    var cheio = P.telas.mostrar(id);
    alvo.setAttribute('tabindex', '-1');
    alvo.focus({ preventScroll: true });
    if (cheio) return;
    alvo.scrollIntoView({ block: 'start', behavior: raiz.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function abrirAtivo(a, qual) {
    ir('grafico', 'grafico');
    P.ativo.definir(a, qual || 'grafico');
  }
  function favoritar(a) {
    var r = P.favoritos.alternar(a.codigo);
    if (r === 'cheio') P.barra.avisar('A lista tem o máximo de 30 favoritos. Remova um antes de incluir ' + a.nome + '.');
    return r;
  }
  function grupo(id, bloco, qual) {
    ir(bloco, 'mercados');
    if (C[bloco] && qual) C[bloco].abrir(qual);
  }

  var ACOES = {
    ATIVO: function (r) { abrirAtivo(r.ativo); },
    GRAFICO: function () { ir('grafico', 'grafico'); },
    EMPRESA: function (r) { abrirAtivo(r.ativo, 'perfil'); },
    ANALISE: function (r) { abrirAtivo(r.ativo, 'analise'); },
    ATIVO_FINANCAS: function (r) { abrirAtivo(r.ativo, 'financas'); },
    ATIVO_NOTICIAS: function (r) { P.ativo.definir(r.ativo); ir('noticias', 'noticias'); if (C.noticias) C.noticias.abrirAtivo(); },
    // Com ativos: o primeiro vira o ativo em uso. Sem ativos: abre a comparação que já estava montada.
    COMPARAR: function (r) {
      if (!r.ativos) { abrirAtivo(r.ativo || P.ativo.atual(), 'comparar'); return; }
      P.comparador.definir(r.ativos.slice(1).map(function (a) { return a.codigo; }));
      abrirAtivo(r.ativos[0], 'comparar');
    },
    FAV: function (r) {
      var x = favoritar(r.ativo);
      if (x !== 'cheio') document.getElementById('comando-recado').textContent = r.ativo.nome + (x === 'incluido' ? ' entrou nos favoritos.' : ' saiu dos favoritos.');
    },
    FAVORITOS: function () { ir('favoritos', 'mercados'); },
    ALERTAS: function () { ir('alertas', 'mercados'); },
    CONVERSOR: function () { ir('conversor', 'mercados'); },
    BRASIL: function () { grupo('BRASIL', 'brasil'); },
    EUA: function () { grupo('EUA', 'eua'); },
    EUROPA: function () { grupo('EUROPA', 'europa'); },
    MUNDO: function () { grupo('MUNDO', 'mundo'); },
    MOEDAS: function () { grupo('MOEDAS', 'moedas', 'moedas'); },
    CRIPTO: function () { grupo('CRIPTO', 'moedas', 'cripto'); },
    ALTAS: function () { grupo('ALTAS', 'brasil', 'altas'); },
    MAPA: function () { grupo('MAPA', 'mapa'); },
    NOTICIAS: function (r) { ir('noticias', 'noticias'); if (C.noticias) C.noticias.buscarTexto(r.texto); },
    AGENDA: function () { ir('calendario', 'calendario'); },
    INDICADORES: function () { ir('indicadores', 'indicadores'); },
    TELA: function (r) { if (r.texto) P.telas.abrirPorNome(r.texto); else P.barra.telaCheia(); },
    ORGANIZAR: function () { P.telas.organizar(); },
    AMPLIAR: function (r) { P.telas.ampliar(r.texto); },
    MONITOR: function () { P.telas.monitor(); },
    AJUDA: function () { P.barra.ajuda(); }
  };

  P.acoes = {
    ACOES: ACOES, abrirAtivo: abrirAtivo, favoritar: favoritar,
    avisar: function (t) { P.barra.avisar(t); },
    executar: function (r) { if (Object.prototype.hasOwnProperty.call(ACOES, r.acao)) ACOES[r.acao](r); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
