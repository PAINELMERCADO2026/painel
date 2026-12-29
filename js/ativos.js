/* Catálogo para a barra de comandos, o gráfico e os favoritos. Tudo vem de simbolos.js. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  // Ação da B3 (termina em número), dos EUA ou da Europa que não seja fundo.
  var EMPRESAS = /^(BMFBOVESPA:[A-Z0-9]{4}\d{1,2}|(NASDAQ|NYSE|EURONEXT|BME|XETR|SIX|MIL|OMXHEX):[A-Z0-9_]+)$/;
  // Outros jeitos de chamar o mesmo ativo.
  var APELIDOS = {
    IBOVESPA: 'IBOV', DOLAR: 'USDBRL', EURO: 'EURBRL', LIBRA: 'GBPBRL', BITCOIN: 'BTCUSDT', BTC: 'BTCUSDT', ETHEREUM: 'ETHUSDT', ETH: 'ETHUSDT',
    SOLANA: 'SOLUSDT', SOL: 'SOLUSDT', OURO: 'GOLD', PRATA: 'SILVER', COBRE: 'COPPER', SOJA: 'SOYBEAN', MILHO: 'CORN', PETROLEO: 'UKOIL', BRENT: 'UKOIL',
    DAX: 'DE40', FTSE: 'UKXGBP', CAC: 'FR40', IBEX: 'SP35', STOXX: 'EU50', GOOGLE: 'GOOGL',
    WTI: 'USOIL', SP500: 'SPXUSD', NASDAQ: 'NSXUSD', ELET3: 'AXIA3', WIN: 'WIN1!', WDO: 'WDO1!', DI: 'DI11!', DXY: 'DXY'
  };

  // Maiúsculas, sem acento e só com caracteres que aparecem em códigos e nomes.
  function normal(t) {
    return String(t).slice(0, 80).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9!.: ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  var lista = [], porCodigo = new Map();
  P.simbolos.todos().forEach(function (g) {
    g.itens.forEach(function (i) {
      var cripto = g.fonte === 'binance', codigo = i.simbolo.split(':').pop().replace('_', '');
      // Mesmo código em outra bolsa, como MRK nos EUA e na Alemanha: usa o código completo.
      if (porCodigo.has(codigo) && porCodigo.get(codigo).tv !== i.simbolo) codigo = i.simbolo;
      if (porCodigo.has(codigo)) return;
      var a = { codigo: codigo, nome: i.nome, tv: cripto ? 'BINANCE:' + i.simbolo : i.simbolo, atraso: g.atraso, cripto: cripto, empresa: EMPRESAS.test(i.simbolo) && !/ETF/.test(i.nome) };
      lista.push(a);
      porCodigo.set(codigo, a);
    });
  });
  var porNome = new Map(lista.map(function (a) { return [normal(a.nome), a]; }));

  // Ações fora do catálogo: bolsa e código, como NYSE:F. O atraso é o que cada bolsa mostrou nos testes.
  var BOLSAS = { NYSE: 'Atraso de 15 min', NASDAQ: 'Atraso de 15 min', AMEX: 'Atraso de 15 min', BMFBOVESPA: 'Atraso de 15 min', EURONEXT: 'Atraso de 15 min', BME: 'Atraso de 15 min',
    XETR: 'Diário', SIX: 'Diário', MIL: 'Diário' };
  function avulso(t) {
    var m = /^([A-Z]+):([A-Z0-9.]{1,12})$/.exec(t);
    if (!m || !Object.prototype.hasOwnProperty.call(BOLSAS, m[1])) return null;
    return { codigo: t, nome: 'ação na bolsa ' + m[1], tv: t, atraso: BOLSAS[m[1]], cripto: false, empresa: true };
  }

  // Aceita código, apelido, nome completo ou código sem o "!" final.
  function achar(texto) {
    var t = normal(texto);
    var apelido = Object.prototype.hasOwnProperty.call(APELIDOS, t) ? APELIDOS[t] : t;
    return porCodigo.get(apelido) || porCodigo.get(t + '!') || porNome.get(t) || lista.filter(function (a) { return a.tv === t; })[0] || avulso(t);
  }

  P.ativos = { lista: lista, achar: achar, normal: normal, apelidos: Object.keys(APELIDOS) };
})(typeof window !== 'undefined' ? window : globalThis);
