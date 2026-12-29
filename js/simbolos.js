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

  // 'AAPL=Apple KO=Coca-Cola' vira uma lista de ativos da mesma bolsa. No nome, "_" é espaço.
  function lote(bolsa, texto) {
    return texto.split(' ').map(function (x) { var p = x.split('='); return s(p[1].replace(/_/g, ' '), bolsa + ':' + p[0]); });
  }
  function mapaDe(conjunto, nome, atraso) { return { id: conjunto.toLowerCase(), nome: nome, conjunto: conjunto, atraso: atraso, itens: [] }; }
  function pais(mercado, nome, atraso) {
    return { id: mercado, nome: nome, componente: 'screener', mercado: mercado, atraso: atraso, itens: [],
      nota: 'Todas as ações listadas neste país' + (atraso === DIA ? ', com valores do último fechamento.' : ', com atraso de 15 min.') + ' A lista completa gratuita não existe para França, Holanda e Reino Unido.' };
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
      // Composição desde 29/06/2026, quando a Alphabet substituiu a Verizon.
      tabela('dow', 'Dow Jones 30', D15, 'As 30 empresas do índice. Role a tabela para ver todas.', [
        ['Tecnologia', lote('NASDAQ', 'AAPL=Apple MSFT=Microsoft NVDA=Nvidia GOOGL=Alphabet,_Google AMZN=Amazon CSCO=Cisco').concat(lote('NYSE', 'IBM=IBM CRM=Salesforce'))],
        ['Finanças', lote('NYSE', 'JPM=JPMorgan GS=Goldman_Sachs V=Visa AXP=American_Express TRV=Travelers')],
        ['Consumo', lote('NYSE', "HD=Home_Depot MCD=McDonald's PG=Procter_&_Gamble DIS=Disney KO=Coca-Cola NKE=Nike").concat(lote('NASDAQ', 'WMT=Walmart'))],
        ['Saúde', lote('NYSE', 'UNH=UnitedHealth JNJ=Johnson_&_Johnson MRK=Merck,_EUA').concat(lote('NASDAQ', 'AMGN=Amgen'))],
        ['Indústria e energia', lote('NYSE', 'CAT=Caterpillar BA=Boeing CVX=Chevron MMM=3M SHW=Sherwin-Williams').concat(lote('NASDAQ', 'HON=Honeywell'))]
      ]),
      tabela('outras', 'Outras gigantes', D15, '', [
        ['Tecnologia', lote('NASDAQ', 'META=Meta TSLA=Tesla AVGO=Broadcom AMD=AMD NFLX=Netflix')],
        ['Bancos, saúde e energia', lote('NYSE', 'BAC=Bank_of_America LLY=Eli_Lilly XOM=ExxonMobil')]
      ]),
      { id: 'todas', nome: 'Todas as ações', fonte: 'tradingview', componente: 'screener', mercado: 'america', atraso: DIA, itens: [],
        nota: 'Mais de 8 mil ações da NYSE, Nasdaq e outras bolsas dos EUA, com valores do último fechamento. Em Filtros dá para buscar e filtrar.' }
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
      // Composição de 22/12/2026. A revisão da Euronext de 10/12/2026 não mudou o índice.
      tabela('cac', 'CAC 40', D15, 'As 40 empresas do índice francês, em euros. Role a tabela para ver todas.', [
        ['França', lote('EURONEXT', "MC=LVMH OR=L'Oréal RMS=Hermès TTE=TotalEnergies AIR=Airbus SU=Schneider_Electric SAF=Safran SAN=Sanofi AI=Air_Liquide BNP=BNP_Paribas " +
          'CS=AXA EL=EssilorLuxottica ENGI=Engie DG=Vinci HO=Thales GLE=Société_Générale ACA=Crédit_Agricole ORA=Orange BN=Danone MT=ArcelorMittal ' +
          'STMPA=STMicroelectronics LR=Legrand SGO=Saint-Gobain DSY=Dassault_Systèmes VIE=Veolia PUB=Publicis ML=Michelin CAP=Capgemini KER=Kering EN=Bouygues ' +
          'ENX=Euronext RI=Pernod_Ricard ERF=Eurofins BVI=Bureau_Veritas URW=Unibail-Rodamco-Westfield AC=Accor FGR=Eiffage CA=Carrefour STLAP=Stellantis RNO=Renault')]
      ]),
      // Composição de 22/12/2026, já com a revisão da STOXX válida desde 21/12/2026.
      tabela('dax', 'DAX 40', DIA, 'As 40 empresas do índice alemão, em euros, com valores do último fechamento. Role a tabela para ver todas.', [
        ['Alemanha', lote('XETR', 'SAP=SAP SIE=Siemens ALV=Allianz AIR=Airbus,_Frankfurt DTE=Deutsche_Telekom ENR=Siemens_Energy MUV2=Munich_Re DHL=DHL IFX=Infineon DB1=Deutsche_Börse ' +
          'DBK=Deutsche_Bank BAYN=Bayer SHL=Siemens_Healthineers EOAN=E.ON RWE=RWE BAS=BASF RHM=Rheinmetall MBG=Mercedes-Benz BMW=BMW DTG=Daimler_Truck ' +
          'HNR1=Hannover_Re CBK=Commerzbank HEI=Heidelberg_Materials FRE=Fresenius ADS=Adidas HOT=Hochtief MRK=Merck,_Alemanha MTX=MTU_Aero_Engines BEI=Beiersdorf CON=Continental ' +
          'VNA=Vonovia VOW3=Volkswagen SY1=Symrise HEN3=Henkel G1A=GEA FME=Fresenius_Medical_Care QIA=Qiagen BNR=Brenntag ZAL=Zalando G24=Scout24')]
      ]),
      // Composição desde 21/09/2026. Mistura bolsas com atrasos diferentes, por isso não tem um selo único.
      { id: 'stoxx', nome: 'Euro Stoxx 50', fonte: 'tradingview', componente: 'tabela', misto: true,
        nota: 'As 50 empresas do índice da zona do euro. Ao lado do preço, D indica atraso de 15 min e E, valor do último fechamento.',
        secoes: [
          { nome: 'França', itens: lote('EURONEXT', "MC=LVMH TTE=TotalEnergies OR=L'Oréal SAN=Sanofi SU=Schneider_Electric AI=Air_Liquide AIR=Airbus RMS=Hermès DG=Vinci BNP=BNP_Paribas SAF=Safran EL=EssilorLuxottica CS=AXA BN=Danone SGO=Saint-Gobain ENGI=Engie") },
          { nome: 'Alemanha', itens: lote('XETR', 'SAP=SAP SIE=Siemens ALV=Allianz DTE=Deutsche_Telekom ENR=Siemens_Energy MBG=Mercedes-Benz BAYN=Bayer IFX=Infineon MUV2=Munich_Re DHL=DHL BAS=BASF BMW=BMW DB1=Deutsche_Börse DBK=Deutsche_Bank ADS=Adidas RHM=Rheinmetall') },
          { nome: 'Holanda e Bélgica', itens: lote('EURONEXT', 'ASML=ASML PRX=Prosus INGA=ING ADYEN=Adyen AD=Ahold_Delhaize ABI=AB_InBev ARGX=argenx') },
          { nome: 'Espanha', itens: lote('BME', 'IBE=Iberdrola SAN=Santander BBVA=BBVA ITX=Inditex,_dona_da_Zara') },
          { nome: 'Itália', itens: lote('MIL', 'ENEL=Enel ISP=Intesa_Sanpaolo UCG=UniCredit ENI=Eni RACE=Ferrari') },
          { nome: 'Finlândia', itens: lote('OMXHEX', 'NDA_FI=Nordea NOKIA=Nokia') }
        ], itens: [] },
      { id: 'paises', nome: 'Outros países', fonte: 'tradingview', rotulo: 'País', subgrupos: [
        tabela('reino-unido', 'Reino Unido, em Nova York', D15, 'Preços em dólares. ADR é um recibo de ações de empresa estrangeira. A bolsa de Londres não libera as cotações para componentes gratuitos.', [
          ['Reino Unido', lote('NYSE', 'SHEL=Shell_(ADR) AZN=AstraZeneca HSBC=HSBC_(ADR) BP=BP_(ADR) UL=Unilever_(ADR) BCS=Barclays_(ADR) GSK=GSK_(ADR) RIO=Rio_Tinto_(ADR) DEO=Diageo_(ADR) ' +
            'BTI=British_American_Tobacco_(ADR) NGG=National_Grid_(ADR) LYG=Lloyds_(ADR) NWG=NatWest_(ADR) RELX=RELX_(ADR) HLN=Haleon_(ADR) SNN=Smith_&_Nephew_(ADR) IHG=InterContinental_Hotels_(ADR) ' +
            'PUK=Prudential_(ADR) PSO=Pearson_(ADR) WPP=WPP_(ADR)').concat(lote('NASDAQ', 'VOD=Vodafone_(ADR) CCEP=Coca-Cola_Europacific ARM=Arm_(ADR)'))]
        ]),
        tabela('holanda', 'Holanda', D15, 'Preços em euros.', [
          ['Amsterdã', lote('EURONEXT', 'ASML=ASML SHELL=Shell,_Amsterdã UNA=Unilever,_Amsterdã PRX=Prosus REN=RELX,_Amsterdã INGA=ING ADYEN=Adyen AD=Ahold_Delhaize WKL=Wolters_Kluwer UMG=Universal_Music ' +
            'ASM=ASM_International HEIA=Heineken PHIA=Philips KPN=KPN ABN=ABN_Amro DSFIR=dsm-firmenich NN=NN_Group AKZA=AkzoNobel BESI=BE_Semiconductor AGN=Aegon ASRNL=ASR EXO=Exor IMCD=IMCD WDP=WDP CVC=CVC RAND=Randstad MICC=Magnum_Ice_Cream')]
        ]),
        tabela('iberia', 'Espanha, Bélgica e Finlândia', D15, 'Preços em euros.', [
          ['Madri', lote('BME', 'ITX=Inditex,_dona_da_Zara IBE=Iberdrola SAN=Santander BBVA=BBVA')],
          ['Bruxelas', lote('EURONEXT', 'ABI=AB_InBev ARGX=argenx')],
          ['Helsinque', lote('OMXHEX', 'NOKIA=Nokia NDA_FI=Nordea')]
        ]),
        tabela('italia', 'Itália e Suíça', DIA, 'Valores do último fechamento. Itália em euros, Suíça em francos suíços.', [
          ['Milão', lote('MIL', 'UCG=UniCredit ISP=Intesa_Sanpaolo ENEL=Enel ENI=Eni RACE=Ferrari PRY=Prysmian G=Generali')],
          ['Zurique', lote('SIX', 'NESN=Nestlé NOVN=Novartis')]
        ])
      ] },
      // Um país desconhecido faz o TradingView mostrar as ações dos EUA sem avisar: confira na tela ao trocar.
      { id: 'todas', nome: 'Todas as ações', fonte: 'tradingview', rotulo: 'País', subgrupos: [
        pais('germany', 'Alemanha', DIA), pais('italy', 'Itália', DIA), pais('spain', 'Espanha', D15), pais('switzerland', 'Suíça', DIA), pais('denmark', 'Dinamarca', D15),
        pais('finland', 'Finlândia', D15), pais('poland', 'Polônia', DIA), pais('austria', 'Áustria', DIA), pais('greece', 'Grécia', D15), pais('hungary', 'Hungria', D15)
      ] }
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
    // Todos conferidos em 29/12/2026. Recusados: França, Reino Unido, Holanda, Japão, China continental e Coreia do Sul.
    mapa: [
      { id: 'eua', nome: 'EUA', fonte: 'tradingview', atraso: DIA, conjunto: 'SPX500', nota: 'As empresas do S&P 500, com a variação do último fechamento.' },
      { id: 'brasil', nome: 'Brasil', fonte: 'tradingview', atraso: D15, conjunto: 'IBOV', nota: 'As empresas do Ibovespa.' },
      { id: 'europa', nome: 'Europa', fonte: 'tradingview', rotulo: 'País', nota: 'O mapa gratuito não tem França, Reino Unido e Holanda. As cotações do CAC 40 e das maiores britânicas e holandesas estão no bloco Europa.', subgrupos: [
        mapaDe('DAX', 'Alemanha, DAX', DIA), mapaDe('SIXSMI', 'Suíça, SMI', DIA), mapaDe('FTSEMIB', 'Itália, FTSE MIB', DIA), mapaDe('IBEX35', 'Espanha, IBEX 35', D15),
        mapaDe('OMXS30', 'Suécia, OMX 30', D15), mapaDe('OMXCOPOMXC25', 'Dinamarca, OMX 25', D15), mapaDe('HELSINKI25', 'Finlândia, Helsinque 25', D15),
        mapaDe('GPWWIG20', 'Polônia, WIG20', DIA), mapaDe('ATHEXFTSE', 'Grécia, FTSE/ATHEX', D15)
      ] },
      { id: 'asia', nome: 'Ásia', fonte: 'tradingview', rotulo: 'Mercado', nota: 'O mapa gratuito não tem Japão, China continental e Coreia do Sul.', subgrupos: [
        mapaDe('HSTECH', 'Hong Kong, tecnologia chinesa', DIA), mapaDe('HSCEI', 'Hong Kong, grandes empresas chinesas', DIA),
        mapaDe('SENSEX', 'Índia, Sensex', DIA), mapaDe('IDX30', 'Indonésia, IDX 30', DIA)
      ] }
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
        if (g.misto) return; // os mesmos ativos já estão nos outros grupos, com o atraso certo
        if (!g.subgrupos) { r.push(g); return; }
        g.subgrupos.forEach(function (x) { r.push({ id: x.id, nome: x.nome, fonte: g.fonte, atraso: x.atraso || g.atraso, componente: x.componente, itens: x.itens }); });
      });
    });
    return r;
  };
})(typeof window !== 'undefined' ? window : globalThis);
