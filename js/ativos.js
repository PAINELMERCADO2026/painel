/* Catálogo para a barra de comandos, o gráfico e os favoritos. Tudo vem de simbolos.js. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  // Ação da B3 (termina em número), dos EUA ou da Europa que não seja fundo.
  var EMPRESAS = /^(BMFBOVESPA:[A-Z0-9]{4}\d{1,2}|(NASDAQ|NYSE|EURONEXT|BME|XETR|SIX|MIL):[A-Z0-9]+)$/;
  // Outros jeitos de chamar o mesmo ativo.
  var APELIDOS = {
    IBOVESPA: 'IBOV', DOLAR: 'USDBRL', EURO: 'EURBRL', LIBRA: 'GBPBRL', BITCOIN: 'BTCUSDT', BTC: 'BTCUSDT', ETHEREUM: 'ETHUSDT', ETH: 'ETHUSDT',
    SOLANA: 'SOLUSDT', SOL: 'SOLUSDT', OURO: 'GOLD', PRATA: 'SILVER', COBRE: 'COPPER', SOJA: 'SOYBEAN', MILHO: 'CORN', PETROLEO: 'UKOIL', BRENT: 'UKOIL',
    DAX: 'DE40', FTSE: 'UKXGBP', CAC: 'FR40', IBEX: 'SP35', STOXX: 'EU50', GOOGLE: 'GOOGL',
    WTI: 'USOIL', SP500: 'SPXUSD', NASDAQ: 'NSXUSD', ELET3: 'AXIA3', WIN: 'WIN1!', WDO: 'WDO1!', DI: 'DI11!', DXY: 'DXY'
  };

  // Maiúsculas, sem acento e só com caracteres que aparecem em códigos e nomes.
  function normal(t) {
    return String(t).slice(0, 80).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9!. ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  var lista = [], porCodigo = new Map();
  P.simbolos.todos().forEach(function (g) {
    g.itens.forEach(function (i) {
      var cripto = g.fonte === 'binance', codigo = i.simbolo.split(':').pop();
      if (porCodigo.has(codigo)) return;
      var a = { codigo: codigo, nome: i.nome, tv: cripto ? 'BINANCE:' + i.simbolo : i.simbolo, atraso: g.atraso, cripto: cripto, empresa: EMPRESAS.test(i.simbolo) && !/ETF/.test(i.nome) };
      lista.push(a);
      porCodigo.set(codigo, a);
    });
  });
  var porNome = new Map(lista.map(function (a) { return [normal(a.nome), a]; }));

  // Aceita código, apelido, nome completo ou código sem o "!" final.
  function achar(texto) {
    var t = normal(texto);
    var apelido = Object.prototype.hasOwnProperty.call(APELIDOS, t) ? APELIDOS[t] : t;
    return porCodigo.get(apelido) || porCodigo.get(t + '!') || porNome.get(t) || null;
  }

  P.ativos = { lista: lista, achar: achar, normal: normal, apelidos: Object.keys(APELIDOS) };
})(typeof window !== 'undefined' ? window : globalThis);
