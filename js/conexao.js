/* Conexão única com a Binance: só recebe dados públicos. Não mexe na tela. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var ENDERECO = 'wss://data-stream.binance.vision/stream?streams=';
  var RENOVAR = 23 * 3600000;   // a Binance encerra a conexão em 24 h
  var SILENCIO = 60000;         // sem mensagens por 1 min: conexão morta
  var ESPERA_MAXIMA = 60000;

  function espera(tentativa, sorteio) {
    var teto = Math.min(ESPERA_MAXIMA, 1000 * Math.pow(2, Math.min(tentativa, 10)));
    return Math.round(teto / 2 + sorteio * teto / 2);
  }

  function positivo(v) {
    var n = P.formatos.paraNumero(v);
    return n !== null && n > 0 && n < 1e12 ? n : null;
  }

  // Devolve { par, preco, variacao, horario } ou null se algo estiver fora do esperado.
  function validar(texto, pares) {
    if (typeof texto !== 'string' || texto.length > 5000) return null;
    var m;
    try { m = JSON.parse(texto); } catch (erro) { return null; }
    var d = m && m.data;
    if (!d || d.e !== '24hrMiniTicker' || pares.indexOf(d.s) < 0) return null;
    if (m.stream !== d.s.toLowerCase() + '@miniTicker') return null;
    var preco = positivo(d.c), abertura = positivo(d.o);
    if (preco === null || abertura === null) return null;
    if (typeof d.E !== 'number' || d.E < 1.5e12 || d.E > 4e12) return null;
    return { par: d.s, preco: preco, variacao: (preco / abertura - 1) * 100, horario: d.E };
  }

  /* aoReceber(cotacao); aoMudar(situacao, esperaEmMs): conectando, conectado, caiu, pausado */
  function criar(pares, aoReceber, aoMudar) {
    var ws = null, tentativa = 0, ativo = false;
    var tReconectar = null, tRenovar = null, tSilencio = null;
    var url = ENDERECO + pares.map(function (p) { return p.toLowerCase() + '@miniTicker'; }).join('/');

    function limpar() {
      clearTimeout(tReconectar); clearTimeout(tRenovar); clearTimeout(tSilencio);
      if (!ws) return;
      var antigo = ws;
      ws = null;
      antigo.onopen = antigo.onmessage = antigo.onerror = antigo.onclose = null;
      try { antigo.close(); } catch (erro) { /* já encerrada */ }
    }
    function vigiar() {
      clearTimeout(tSilencio);
      tSilencio = setTimeout(cair, SILENCIO);
    }
    function cair() {
      if (!ativo) return;
      limpar();
      var ms = espera(tentativa++, Math.random());
      aoMudar('caiu', ms);
      tReconectar = setTimeout(conectar, ms);
    }
    function conectar() {
      if (!ativo) return;
      limpar();
      aoMudar('conectando');
      try { ws = new raiz.WebSocket(url); } catch (erro) { cair(); return; }
      vigiar();
      tRenovar = setTimeout(conectar, RENOVAR);
      ws.onmessage = function (e) {
        if (typeof e.data === 'string' && e.data.indexOf('"serverShutdown"') >= 0) { cair(); return; }
        var c = validar(e.data, pares);
        if (!c) return;
        vigiar();
        if (tentativa !== 0 || !ws.recebeu) { tentativa = 0; ws.recebeu = true; aoMudar('conectado'); }
        aoReceber(c);
      };
      ws.onclose = ws.onerror = cair;
    }
    return {
      iniciar: function () { if (!ativo) { ativo = true; tentativa = 0; conectar(); } },
      pausar: function () { if (ativo) { ativo = false; limpar(); aoMudar('pausado'); } },
      ativa: function () { return ativo; }
    };
  }

  P.conexao = { criar: criar, validar: validar, espera: espera };
})(typeof window !== 'undefined' ? window : globalThis);
