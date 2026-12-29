/* Todos os ativos do painel. Altere aqui, e só aqui.
   nome: como aparece na tela, sempre com o tipo real (CFD, ETF).
   simbolo: código no TradingView ou par na Binance.
   referencia: ativo que a pessoa procura, quando o exibido é uma alternativa.
   reserva: símbolo para trocar se o atual parar de funcionar.
   Conferidos na tela em 29/12/2026. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var RT = 'Tempo real', D15 = 'Atraso de 15 min', DIA = 'Diário';
  var NOTA_CFD = 'CFD é um contrato que acompanha o ativo. O valor pode diferir um pouco do oficial.';

  function s(nome, simbolo, extra) {
    var r = { nome: nome, simbolo: simbolo };
    Object.keys(extra || {}).forEach(function (k) { r[k] = extra[k]; });
    return r;
  }

  var sp = s('S&P 500 (CFD)', 'FOREXCOM:SPXUSD', { referencia: 'S&P 500', reserva: 'AMEX:SPY' });
  var ndx = s('Nasdaq 100 (CFD)', 'FOREXCOM:NSXUSD', { referencia: 'Nasdaq 100', reserva: 'NASDAQ:QQQ' });
  var dji = s('Dow Jones (CFD)', 'FOREXCOM:DJI', { referencia: 'Dow Jones' });
  var vix = s('VIX, volatilidade (CFD)', 'CAPITALCOM:VIX', { referencia: 'VIX', reserva: 'AMEX:VIXY' });
  var eur = s('Euro em dólar', 'FX:EURUSD');
  var dxy = s('Índice do dólar, DXY (CFD)', 'CAPITALCOM:DXY', { referencia: 'DXY', reserva: 'INDEX:DXY' });
  var brent = s('Petróleo Brent (CFD)', 'TVC:UKOIL', { referencia: 'Petróleo Brent' });
  var ouro = s('Ouro (CFD)', 'TVC:GOLD', { referencia: 'Ouro', reserva: 'CMCMARKETS:GOLD' });

  var usdbrl = s('Dólar de mercado, em reais', 'FX_IDC:USDBRL');
  // Ações da B3: o prefixo garante a bolsa certa.
  function b3(lista) {
    return lista.map(function (i) { return s(i[1], 'BMFBOVESPA:' + i[0]); });
  }

  function tabela(id, nome, atraso, nota, secoes) {
    return { id: id, nome: nome, fonte: 'tradingview', componente: 'tabela', atraso: atraso, nota: nota,
      secoes: secoes.map(function (x) { return { nome: x[0], itens: x[1] }; }),
      itens: secoes.reduce(function (r, x) { return r.concat(x[1]); }, []) };
  }

  P.simbolos = {
    faixa: { id: 'faixa', nome: 'Faixa', fonte: 'tradingview', atraso: RT, itens: [usdbrl, sp, ndx, dji, vix, eur, dxy, brent, ouro] },
    brasil: [
      { id: 'indices', nome: 'Índices', fonte: 'tradingview', atraso: D15, itens: b3([
        ['IBOV', 'Ibovespa'], ['IBXX', 'IBrX 100'], ['SMLL', 'Small Caps'], ['IFIX', 'IFIX, fundos imobiliários']]) },
      { id: 'cambio', nome: 'Câmbio', fonte: 'tradingview', atraso: RT,
        nota: 'Cotação de mercado. Não é a PTAX, a taxa oficial do Banco Central, que está em Indicadores.', itens: [
        usdbrl, s('Euro de mercado, em reais', 'FX_IDC:EURBRL'), s('Libra de mercado, em reais', 'FX_IDC:GBPBRL')
      ] },
      { id: 'acoes', nome: 'Ações', fonte: 'tradingview', atraso: D15, rotulo: 'Setor', subgrupos: [
        { id: 'petroleo', nome: 'Petróleo', itens: b3([['PETR4', 'Petrobras PN'], ['PETR3', 'Petrobras ON'], ['PRIO3', 'Prio']]) },
        { id: 'mineracao', nome: 'Mineração e siderurgia', itens: b3([['VALE3', 'Vale'], ['GGBR4', 'Gerdau'], ['CSNA3', 'CSN']]) },
        { id: 'bancos', nome: 'Bancos e bolsa', itens: b3([['ITUB4', 'Itaú Unibanco'], ['BBDC4', 'Bradesco'], ['BBAS3', 'Banco do Brasil'],
          ['SANB11', 'Santander Brasil'], ['B3SA3', 'B3']]) },
        { id: 'consumo', nome: 'Consumo', itens: b3([['ABEV3', 'Ambev'], ['MGLU3', 'Magazine Luiza'], ['LREN3', 'Lojas Renner']]) },
        { id: 'energia', nome: 'Energia e saneamento', itens: b3([['AXIA3', 'Axia Energia, antiga Eletrobras'], ['EQTL3', 'Equatorial'], ['SBSP3', 'Sabesp']]) },
        { id: 'industria', nome: 'Indústria e saúde', itens: b3([['WEGE3', 'WEG'], ['RDOR3', "Rede D'Or"], ['RADL3', 'RD Saúde, Raia Drogasil']]) }
      ] },
      { id: 'altas', nome: 'Altas e baixas', fonte: 'tradingview', atraso: D15, componente: 'hotlists', bolsa: 'BMFBOVESPA',
        nota: 'Lista automática do TradingView com as ações da B3 que mais sobem, caem e movimentam dinheiro no dia.', itens: [] },
      // O final "1!" é o contrato contínuo: troca de vencimento sozinho. Nunca use um código com data, como WINQ26.
      { id: 'futuros', nome: 'Futuros', fonte: 'tradingview', atraso: D15,
        nota: 'O dólar futuro é cotado em reais por mil dólares. O DI mostra a taxa de juros ao ano, em %.', itens: b3([
        ['WIN1!', 'Ibovespa futuro (mini, contínuo)'], ['WDO1!', 'Dólar futuro (mini, contínuo)'], ['DI11!', 'Juros, DI futuro (contínuo)']]) },
      { id: 'exterior', nome: 'Exterior', fonte: 'tradingview', atraso: D15,
        nota: 'Negociados nos EUA, em dólar. ADR é um recibo de ações de empresa estrangeira.', itens: [
        s('EWZ (ETF de ações do Brasil)', 'AMEX:EWZ'), s('Petrobras ON (ADR)', 'NYSE:PBR'), s('Vale (ADR)', 'NYSE:VALE'), s('Itaú Unibanco (ADR)', 'NYSE:ITUB')
      ] }
    ],
    // Tabelas densas: cada seção vira um subtítulo. Conferidas na tela em 29/12/2026.
    eua: [
      tabela('indices', 'Índices', RT, NOTA_CFD, [
        ['Bolsas', [sp, ndx, dji, s('Russell 2000 (CFD)', 'FOREXCOM:US2000', { referencia: 'Russell 2000', reserva: 'AMEX:IWM' }), vix]],
        ['Dólar', [dxy, eur]]
      ]),
      tabela('tecnologia', 'Tecnologia', D15, '', [
        ['Tecnologia', [s('Apple', 'NASDAQ:AAPL'), s('Microsoft', 'NASDAQ:MSFT'), s('Nvidia', 'NASDAQ:NVDA'), s('Alphabet, Google', 'NASDAQ:GOOGL'),
          s('Amazon', 'NASDAQ:AMZN'), s('Meta', 'NASDAQ:META'), s('Tesla', 'NASDAQ:TSLA'), s('Broadcom', 'NASDAQ:AVGO'), s('AMD', 'NASDAQ:AMD'), s('Netflix', 'NASDAQ:NFLX')]]
      ]),
      tabela('setores', 'Bancos e saúde', D15, '', [
        ['Bancos e pagamentos', [s('JPMorgan', 'NYSE:JPM'), s('Bank of America', 'NYSE:BAC'), s('Goldman Sachs', 'NYSE:GS'), s('Visa', 'NYSE:V')]],
        ['Saúde', [s('Eli Lilly', 'NYSE:LLY'), s('Johnson & Johnson', 'NYSE:JNJ')]]
      ]),
      tabela('consumo', 'Consumo e energia', D15, '', [
        ['Consumo', [s('Walmart', 'NASDAQ:WMT'), s('Coca-Cola', 'NYSE:KO'), s('Disney', 'NYSE:DIS')]],
        ['Energia e indústria', [s('ExxonMobil', 'NYSE:XOM'), s('Chevron', 'NYSE:CVX'), s('Boeing', 'NYSE:BA')]]
      ])
    ],
    europa: [
      tabela('indices', 'Índices', RT, NOTA_CFD, [
        ['Bolsas', [
          s('Euro Stoxx 50 (CFD)', 'CAPITALCOM:EU50', { referencia: 'Euro Stoxx 50', reserva: 'OANDA:EU50EUR' }),
          s('DAX, Alemanha (CFD)', 'CAPITALCOM:DE40', { referencia: 'DAX', reserva: 'FOREXCOM:GRXEUR' }),
          s('FTSE 100, Reino Unido (CFD)', 'FOREXCOM:UKXGBP', { referencia: 'FTSE 100', reserva: 'OANDA:UK100GBP' }),
          s('CAC 40, França (CFD)', 'CAPITALCOM:FR40', { referencia: 'CAC 40', reserva: 'FOREXCOM:FRXEUR' }),
          s('IBEX 35, Espanha (CFD)', 'CAPITALCOM:SP35', { referencia: 'IBEX 35', reserva: 'PEPPERSTONE:SPA35' }),
          s('FTSE MIB, Itália (CFD)', 'CAPITALCOM:IT40', { referencia: 'FTSE MIB' }),
          s('AEX, Holanda (CFD)', 'CAPITALCOM:NL25', { referencia: 'AEX', reserva: 'OANDA:NL25EUR' }),
          s('SMI, Suíça (CFD)', 'CAPITALCOM:SW20', { referencia: 'SMI', reserva: 'OANDA:CH20CHF' })
        ]]
      ]),
      tabela('euronext', 'Paris, Amsterdã, Madri', D15, 'Preços em euros.', [
        ['Paris', [s('LVMH', 'EURONEXT:MC'), s('TotalEnergies', 'EURONEXT:TTE'), s('Airbus', 'EURONEXT:AIR')]],
        ['Amsterdã', [s('ASML', 'EURONEXT:ASML')]],
        ['Madri', [s('Santander', 'BME:SAN'), s('Inditex, dona da Zara', 'BME:ITX')]]
      ]),
      tabela('frankfurt', 'Frankfurt, Zurique, Milão', DIA, 'Valores do último fechamento. Frankfurt e Milão em euros, Zurique em francos suíços.', [
        ['Frankfurt', [s('SAP', 'XETR:SAP'), s('Siemens', 'XETR:SIE'), s('Allianz', 'XETR:ALV'), s('Volkswagen', 'XETR:VOW3')]],
        ['Zurique', [s('Nestlé', 'SIX:NESN'), s('Novartis', 'SIX:NOVN')]],
        ['Milão', [s('Eni', 'MIL:ENI'), s('Ferrari', 'MIL:RACE')]]
      ]),
      tabela('novayork', 'Europeias em Nova York', D15, 'Preços em dólares. ADR é um recibo de ações de empresa estrangeira. A bolsa de Londres não libera as cotações para componentes gratuitos.', [
        ['Reino Unido', [s('Shell (ADR)', 'NYSE:SHEL'), s('AstraZeneca', 'NYSE:AZN'), s('HSBC (ADR)', 'NYSE:HSBC'), s('BP (ADR)', 'NYSE:BP'), s('Unilever (ADR)', 'NYSE:UL'), s('Barclays (ADR)', 'NYSE:BCS')]],
        ['Suíça e Dinamarca', [s('UBS', 'NYSE:UBS'), s('Novo Nordisk (ADR)', 'NYSE:NVO')]]
      ])
    ],
    mundo: [
      { id: 'asia', nome: 'Ásia', fonte: 'tradingview', atraso: DIA, nota: 'Valores do último fechamento de cada bolsa.', itens: [
        s('Nikkei 225, Japão', 'INDEX:NKY'), s('Hang Seng, Hong Kong', 'INDEX:HSI'), s('Xangai Composto, China', 'SSE:000001')
      ] },
      { id: 'juros', nome: 'Juros dos EUA', fonte: 'tradingview', atraso: D15,
        nota: 'São preços de fundos (ETF) de títulos dos EUA, não a taxa. Em geral, o preço cai quando o juro sobe. As taxas oficiais estão em Indicadores.', itens: [
        s('ETF de títulos de 1 a 3 anos', 'NASDAQ:SHY', { referencia: 'Treasury de 2 anos' }),
        s('ETF de títulos de 7 a 10 anos', 'NASDAQ:IEF', { referencia: 'Treasury de 10 anos' }),
        s('ETF de títulos acima de 20 anos', 'NASDAQ:TLT', { referencia: 'Treasury de 30 anos' })
      ] }
    ],
    moedas: [
      { id: 'moedas', nome: 'Moedas', fonte: 'tradingview', atraso: RT, itens: [
        eur, s('Libra em dólar', 'FX:GBPUSD'), s('Dólar em ienes', 'FX:USDJPY'), s('Dólar em yuans', 'FX_IDC:USDCNY', { reserva: 'FX:USDCNH' }), dxy
      ] },
      { id: 'commodities', nome: 'Commodities', fonte: 'tradingview', atraso: RT, nota: NOTA_CFD, itens: [
        brent, s('Petróleo WTI (CFD)', 'TVC:USOIL', { referencia: 'Petróleo WTI' }), ouro,
        s('Prata (CFD)', 'TVC:SILVER', { referencia: 'Prata', reserva: 'CMCMARKETS:SILVER' }),
        s('Cobre (CFD)', 'CMCMARKETS:COPPER', { referencia: 'Cobre' }),
        s('Soja (CFD)', 'CMCMARKETS:SOYBEAN', { referencia: 'Soja', reserva: 'BMFBOVESPA:SJC1!' }),
        s('Milho (CFD)', 'CMCMARKETS:CORN', { referencia: 'Milho', reserva: 'BMFBOVESPA:CCM1!' })
      ] },
      { id: 'cripto', nome: 'Cripto', fonte: 'binance', atraso: RT,
        nota: 'USDT é uma criptomoeda criada para acompanhar o dólar. A variação é das últimas 24 horas.', itens: [
        s('Bitcoin em USDT', 'BTCUSDT'), s('Ethereum em USDT', 'ETHUSDT'), s('Solana em USDT', 'SOLUSDT'), s('Bitcoin em reais', 'BTCBRL')
      ] }
    ],
    // Um conjunto desconhecido faz o TradingView mostrar o S&P 500 sem avisar: confira na tela ao trocar.
    mapa: [
      { id: 'brasil', nome: 'Brasil, Ibovespa', fonte: 'tradingview', atraso: D15, conjunto: 'IBOV' },
      { id: 'eua', nome: 'EUA, S&P 500', fonte: 'tradingview', atraso: DIA, conjunto: 'SPX500' }
    ],
    // Testados em 29/12/2026 e recusados ou vazios nos componentes gratuitos.
    recusados: ['SP:SPX', 'NASDAQ:NDX', 'DJ:DJI', 'TVC:RUT', 'TVC:VIX', 'TVC:SX5E', 'TVC:UKX', 'TVC:NI225', 'TVC:HSI', 'TVC:SHCOMP',
      'TVC:DXY', 'TVC:US02Y', 'TVC:US10Y', 'TVC:US30Y', 'SGX:FEF1!', 'COMEX:TIO1!',
      'FOREXCOM:ESXEUR', 'OANDA:ES35EUR', 'PEPPERSTONE:IT40', 'PEPPERSTONE:SUI20', 'LSE:SHEL', 'LSE:AZN', 'LSE:HSBA', 'NYSE:WMT', 'NASDAQ:AZN']
  };

  // Lista plana de grupos com itens, já com o atraso de cada um.
  P.simbolos.todos = function () {
    var r = [P.simbolos.faixa];
    ['brasil', 'eua', 'europa', 'mundo', 'moedas'].forEach(function (k) {
      P.simbolos[k].forEach(function (g) {
        if (!g.subgrupos) { r.push(g); return; }
        g.subgrupos.forEach(function (x) { r.push({ id: x.id, nome: x.nome, fonte: g.fonte, atraso: g.atraso, itens: x.itens }); });
      });
    });
    return r;
  };
})(typeof window !== 'undefined' ? window : globalThis);
