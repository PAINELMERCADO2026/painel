/* Componentes do TradingView em iframe. As cotações ficam isoladas no quadro;
   só o carregador, que cria o quadro, roda nesta página. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var CARREGADOR = 'https://s3.tradingview.com/external-embedding/embed-widget-';
  var LIMITE = 20000;
  var montados = [];

  /* bloco: bloco do painel. o: { componente, config, altura, atraso, descricao, densa }
     Devolve { parar }. Só carrega quando chega perto da área visível. */
  function montar(bloco, o) {
    var el = P.seguro.elemento;
    var parado = false, observador = null, prazo = null, vigia = null, tentativa = 0;
    var item = { recarregar: aguardar, semRede: semRede, parar: parar };

    function soltar() { if (vigia) { vigia.disconnect(); vigia = null; } }
    function falhar(detalhe) {
      if (parado) return;
      soltar();
      clearTimeout(prazo);
      bloco.definirEstado('erro', { fonte: 'TradingView', tipo: o.atraso, mensagem: 'Não foi possível carregar o componente do TradingView.', detalhe: detalhe, tentar: carregar });
    }
    // O iframe sai da tela para não deixar um valor antigo parecendo atual.
    function semRede() {
      if (observador) { observador.disconnect(); observador = null; }
      tentativa++;
      falhar('Você está sem internet. O painel tenta de novo quando a conexão voltar.');
    }

    function carregar() {
      if (parado) return;
      clearTimeout(prazo);
      if (raiz.navigator.onLine === false) { semRede(); return; }
      var esta = ++tentativa; // aviso de um carregamento antigo é ignorado
      var espera = el('p', { classe: 'tv-espera', texto: 'Carregando…' });
      var destino = el('div', { classe: 'tradingview-widget-container__widget' });
      var caixa = el('div', { classe: 'tradingview-widget-container' }, [destino]);
      var area = el('div', { classe: o.densa ? 'tv-area tv-densa' : 'tv-area' }, [espera, caixa]);
      area.style.height = o.altura + 'px';

      var script = document.createElement('script');
      script.src = CARREGADOR + o.componente + '.js';
      script.async = true;
      script.textContent = JSON.stringify(o.config);
      script.addEventListener('error', function () {
        if (esta !== tentativa) return;
        soltar();
        falhar('O TradingView não respondeu ou foi bloqueado por uma extensão do navegador.');
      });
      // O carregador cria o iframe; só então o bloco deixa de esperar.
      soltar();
      vigia = new MutationObserver(function () {
        var quadro = caixa.querySelector('iframe');
        if (!quadro) return;
        soltar();
        quadro.title = o.descricao;
        quadro.addEventListener('load', function () {
          if (esta === tentativa) clearTimeout(prazo);
          espera.remove();
          area.setAttribute('data-pronto', 'sim');
          // Um pequeno ajuste faz o componente medir a altura de novo: às vezes ele corta a lista.
          setTimeout(function () { area.style.height = o.altura + 1 + 'px'; area.setAttribute('data-ajuste', 'sim'); }, 2000);
        });
      });
      vigia.observe(caixa, { childList: true, subtree: true });
      prazo = setTimeout(function () { falhar('O TradingView demorou demais para responder.'); }, LIMITE);

      bloco.definirEstado('dados', {
        fonte: 'TradingView', url: 'https://www.tradingview.com/', tipo: o.atraso, conteudo: area,
        notaHorario: 'Aberto às ' + P.formatos.hora(new Date()) + ' (Brasília)'
      });
      caixa.appendChild(script);
    }

    function aguardar() {
      if (parado) return;
      if (observador) observador.disconnect();
      if (raiz.navigator.onLine === false) { semRede(); return; }
      bloco.definirEstado('carregando', { fonte: 'TradingView', tipo: o.atraso });
      if (!raiz.IntersectionObserver) { carregar(); return; }
      observador = new IntersectionObserver(function (entradas) {
        if (!entradas.some(function (e) { return e.isIntersecting; })) return;
        observador.disconnect();
        observador = null;
        carregar();
      }, { rootMargin: '200px' });
      observador.observe(bloco.elemento);
    }

    function parar() {
      parado = true;
      tentativa++;
      soltar();
      clearTimeout(prazo);
      if (observador) observador.disconnect();
      montados = montados.filter(function (m) { return m !== item; });
    }

    montados.push(item);
    aguardar();
    return item;
  }

  function lista(bloco, grupo, alturaMaxima) {
    return montar(bloco, {
      componente: 'market-overview', atraso: grupo.atraso, altura: Math.min(grupo.itens.length * 60 + 24, alturaMaxima || Infinity),
      descricao: 'Cotações: ' + grupo.nome,
      config: {
        title: grupo.nome,
        tabs: [{ title: grupo.nome, title_raw: grupo.nome, symbols: grupo.itens.map(function (i) { return { s: i.simbolo, d: i.nome }; }) }],
        width: '100%', height: '100%', showChart: false, showFloatingTooltip: false, showSymbolLogo: false,
        isTransparent: true, colorTheme: 'dark', locale: 'br'
      }
    });
  }

  /* Tabela com último, variação, abertura, máxima, mínima e fechamento anterior.
     No celular as colunas não cabem: usa a lista simples. */
  var REDUCAO = 0.8, ALTURA_TABELA = 520;
  function tabela(bloco, grupo) {
    var itens = grupo.secoes.reduce(function (r, x) { return r.concat(x.itens); }, []);
    if (raiz.matchMedia('(max-width: 767px)').matches) return lista(bloco, { nome: grupo.nome, atraso: grupo.atraso, itens: itens }, 744);
    var linhas = itens.length + (grupo.secoes.length > 1 ? grupo.secoes.length : 0);
    return montar(bloco, {
      componente: 'market-quotes', atraso: grupo.atraso, densa: true, descricao: 'Tabela de cotações: ' + grupo.nome,
      altura: Math.min(Math.ceil((92 + 36 * linhas) * REDUCAO), ALTURA_TABELA),
      config: {
        symbolsGroups: grupo.secoes.map(function (x) {
          return { name: x.nome, symbols: x.itens.map(function (i) { return { name: i.simbolo, displayName: i.nome }; }) };
        }),
        width: '100%', height: '100%', showSymbolLogo: false, isTransparent: true, colorTheme: 'dark', locale: 'br'
      }
    });
  }

  // Todas as ações de um país, com busca e filtros do próprio TradingView.
  function todas(bloco, grupo) {
    return montar(bloco, {
      componente: 'screener', atraso: grupo.atraso, densa: true, altura: ALTURA_TABELA, descricao: 'Todas as ações: ' + grupo.nome,
      config: { width: '100%', height: '100%', defaultColumn: 'overview', defaultScreen: 'most_capitalized', market: grupo.mercado,
        showToolbar: true, isTransparent: true, colorTheme: 'dark', locale: 'br' }
    });
  }

  function faixa(bloco, grupo) {
    return montar(bloco, {
      componente: 'ticker-tape', atraso: grupo.atraso, altura: 84, descricao: 'Faixa de cotações',
      config: {
        symbols: grupo.itens.map(function (i) { return { proName: i.simbolo, description: i.nome }; }),
        showSymbolLogo: false, isTransparent: true, displayMode: 'compact', colorTheme: 'dark', locale: 'br'
      }
    });
  }

  function mapa(bloco, grupo) {
    return montar(bloco, {
      componente: 'stock-heatmap', atraso: grupo.atraso, altura: 480, descricao: 'Mapa de calor: ' + grupo.nome,
      config: {
        exchanges: [], dataSource: grupo.conjunto, grouping: 'sector', blockSize: 'market_cap_basic', blockColor: 'change',
        locale: 'br', symbolUrl: '', colorTheme: 'dark', hasTopBar: false, isDataSetEnabled: false, isZoomEnabled: false,
        hasSymbolTooltip: true, width: '100%', height: '100%'
      }
    });
  }

  function altas(bloco, grupo) {
    return montar(bloco, {
      componente: 'hotlists', atraso: grupo.atraso, altura: 380, descricao: 'Maiores altas e baixas da B3',
      config: { exchange: grupo.bolsa, dateRange: '1D', showChart: false, largeChartUrl: '', showSymbolLogo: false, showFloatingTooltip: false,
        isTransparent: true, colorTheme: 'dark', locale: 'br', width: '100%', height: '100%' }
    });
  }

  // A barra de desenho fica fora do celular, onde ocuparia o espaço do gráfico.
  function configGrafico(ativo, estilo) {
    return { autosize: true, symbol: ativo.tv, interval: 'D', timezone: P.formatos.FUSO, theme: 'dark', style: estilo, locale: 'br',
      hide_side_toolbar: raiz.matchMedia('(max-width: 767px)').matches, withdateranges: true,
      allow_symbol_change: false, calendar: false, support_host: 'https://www.tradingview.com' };
  }
  function grafico(bloco, ativo) {
    return montar(bloco, { componente: 'advanced-chart', atraso: ativo.atraso, altura: 520, descricao: 'Gráfico: ' + ativo.nome, config: configGrafico(ativo, '1') });
  }

  /* Vários ativos em porcentagem. O TradingView não deixa escolher as cores: uma forma de incluir sai em laranja,
     a outra em azul (testado em 29/12/2026). Alternar as duas dá três cores com até três ativos. */
  function comparar(bloco, ativos) {
    var c = configGrafico(ativos[0], '2'), outros = ativos.slice(1);
    var iguais = ativos.every(function (a) { return a.atraso === ativos[0].atraso; });
    c.range = '12M';
    c.hide_volume = true;
    c.studies = outros.filter(function (a, n) { return n % 2 === 0; }).map(function (a) { return { id: 'Compare@tv-basicstudies', inputs: { symbol: a.tv, source: 'close' } }; });
    c.compareSymbols = outros.filter(function (a, n) { return n % 2 === 1; }).map(function (a) { return { symbol: a.tv, position: 'SameScale' }; });
    return montar(bloco, { componente: 'advanced-chart', atraso: iguais ? ativos[0].atraso : undefined, altura: 520,
      descricao: 'Comparação em porcentagem: ' + ativos.map(function (a) { return a.nome; }).join(', '), config: c });
  }

  // Perfil, finanças e análise usam a mesma configuração básica.
  function ficha(componente, altura, titulo, comAtraso, extra) {
    return function (bloco, ativo) {
      var c = { symbol: ativo.tv, isTransparent: true, colorTheme: 'dark', locale: 'br', width: '100%', height: '100%' };
      Object.keys(extra).forEach(function (k) { c[k] = extra[k]; });
      return montar(bloco, { componente: componente, altura: altura, atraso: comAtraso ? ativo.atraso : undefined, descricao: titulo + ': ' + ativo.nome, config: c });
    };
  }
  var perfil = ficha('symbol-profile', 460, 'Perfil', false, {});
  var financas = ficha('financials', 460, 'Dados financeiros', false, { displayMode: 'regular', largeChartUrl: '' });
  var analise = ficha('technical-analysis', 460, 'Análise técnica', true, { interval: '1D', showIntervalTabs: true, displayMode: 'single' });

  // Só o idioma inglês traz manchetes: em português o componente mostra erro (testado em 29/12/2026).
  function noticias(bloco) {
    return montar(bloco, {
      componente: 'timeline', altura: 330, descricao: 'Manchetes internacionais do TradingView, em inglês',
      config: { feedMode: 'all_symbols', displayMode: 'regular', isTransparent: true, colorTheme: 'dark', locale: 'en', width: '100%', height: '100%' }
    });
  }

  function eventos(bloco) {
    return montar(bloco, {
      componente: 'events', altura: 600, descricao: 'Calendário econômico mundial',
      config: { importanceFilter: '0,1', countryFilter: 'br,us,eu,gb,cn,jp', isTransparent: true, colorTheme: 'dark', locale: 'br', width: '100%', height: '100%' }
    });
  }

  if (raiz.addEventListener) {
    raiz.addEventListener('offline', function () { montados.slice().forEach(function (m) { m.semRede(); }); });
    raiz.addEventListener('online', function () { montados.slice().forEach(function (m) { m.recarregar(); }); });
  }

  P.tradingview = { tabela: tabela, todas: todas, lista: lista, faixa: faixa, mapa: mapa, noticias: noticias, eventos: eventos, altas: altas, grafico: grafico, comparar: comparar, perfil: perfil, financas: financas, analise: analise };
})(typeof window !== 'undefined' ? window : globalThis);
