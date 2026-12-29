/* Indicadores econômicos: lê dados/indicadores.json, gerado pela coleta. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var ARQUIVO = 'dados/indicadores.json';
  var RELER = 5 * 60000;
  var COLETA_PARADA = 24 * 3600000;
  var DIA = /^\d{4}-\d{2}-\d{2}$/;
  var SITES = ['www3.bcb.gov.br', 'www.bcb.gov.br', 'home.treasury.gov'];
  var MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var AVISO_DEMO = 'DEMONSTRAÇÃO: VALORES FICTÍCIOS';

  // ---------- leitura e conferência ----------

  function num(v) { return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e9; }
  function opcional(v) { return v === null || v === undefined || txt(v); }
  function txt(v) { return typeof v === 'string' && v.length > 0 && v.length <= 120; }
  function dia(v) { return typeof v === 'string' && DIA.test(v) && !Number.isNaN(Date.parse(v)); }
  function site(v) {
    var u = P.seguro.urlSegura(v);
    return u !== null && SITES.indexOf(new URL(u).hostname) >= 0;
  }

  function itemValido(i) {
    if (!i || typeof i !== 'object' || !txt(i.id) || !txt(i.nome) || !txt(i.unidade) || !txt(i.fonte) || !site(i.url)) return false;
    if (!Number.isInteger(i.casas) || i.casas < 0 || i.casas > 6 || !num(i.validade_dias)) return false;
    if (!txt(i.frequencia) || !opcional(i.comparado_com) || (i.ano !== undefined && !Number.isInteger(i.ano))) return false;
    if (i.valor === null) return i.situacao === 'erro';
    if (!num(i.valor) || !dia(i.referencia)) return false;
    if (i.anterior !== null && (!num(i.anterior) || !dia(i.anterior_referencia))) return false;
    return Array.isArray(i.historico) && i.historico.length <= 60 &&
      i.historico.every(function (p) { return Array.isArray(p) && dia(p[0]) && num(p[1]); });
  }

  // Um item estranho é descartado sem derrubar os outros.
  function conferir(doc) {
    if (!doc || doc.versao !== 1 || !Array.isArray(doc.itens) || doc.itens.length > 100) return null;
    var gerado = Date.parse(doc.gerado_em);
    if (Number.isNaN(gerado)) return null;
    var itens = doc.itens.filter(itemValido);
    return itens.length ? { gerado: gerado, itens: itens } : null;
  }

  // A coleta pode parar. Por isso a idade é conferida de novo aqui, com a data de hoje.
  function situacao(i, agora) {
    if (i.valor === null) return 'erro';
    if (i.situacao === 'desatualizado') return 'desatualizado';
    return (agora - Date.parse(i.referencia)) / 86400000 > i.validade_dias + 1 ? 'desatualizado' : 'ok';
  }

  // ---------- textos ----------

  function periodo(data, frequencia) {
    return frequencia === 'Mensal' ? MESES[Number(data.slice(5, 7)) - 1] + '/' + data.slice(0, 4) : P.formatos.data(data);
  }

  function valor(v, i) {
    var n = P.formatos.numero(v, i.casas);
    if (n === P.formatos.AUSENTE || i.unidade === 'índice') return n;
    if (i.unidade === 'R$') return 'R$ ' + n;
    return n + (i.unidade.charAt(0) === '%' ? '' : ' ') + i.unidade;
  }

  // Subir ou cair não é bom nem ruim por si só: seta e sinal, sem verde nem vermelho.
  function mudanca(i) {
    if (i.anterior === null) return null;
    var relativa = i.variacao === 'pct';
    if (relativa && i.anterior === 0) return null;
    var d = relativa ? (i.valor / i.anterior - 1) * 100 : i.valor - i.anterior;
    var casas = relativa ? 2 : i.casas;
    var zero = Math.abs(d) < 0.5 * Math.pow(10, -casas);
    var n = P.formatos.numero(Math.abs(d), casas) + (relativa ? '%' : ' p.p.');
    return {
      texto: zero ? '= sem mudança' : (d > 0 ? '▲ +' : '▼ -') + n,
      base: (i.comparado_com || 'leitura anterior') + ': ' + valor(i.anterior, i) + ', ' + periodo(i.anterior_referencia, i.frequencia)
    };
  }

  // ---------- minigráfico ----------

  var L = 96, A = 30, M = 4;
  function svg(nome, atributos) {
    var e = document.createElementNS('http://www.w3.org/2000/svg', nome);
    Object.keys(atributos).forEach(function (k) { e.setAttribute(k, atributos[k]); });
    return e;
  }

  function pontos(historico) {
    var t = historico.map(function (p) { return Date.parse(p[0]); }), v = historico.map(function (p) { return p[1]; });
    var t0 = t[0], dt = t[t.length - 1] - t0 || 1, min = Math.min.apply(null, v), dv = Math.max.apply(null, v) - min;
    return historico.map(function (p, k) {
      return [M + (t[k] - t0) / dt * (L - 2 * M), dv ? A - M - (v[k] - min) / dv * (A - 2 * M) : A / 2];
    });
  }

  function mini(i, leitura) {
    var h = i.historico;
    if (h.length < 3) return null;
    var xy = pontos(h), degraus = i.comparado_com === 'antes da última mudança';
    var d = xy.map(function (p, k) {
      var x = p[0].toFixed(1), y = p[1].toFixed(1);
      return k === 0 ? 'M' + x + ' ' + y : degraus ? 'H' + x + 'V' + y : 'L' + x + ' ' + y;
    }).join('');
    var ultimo = xy.length - 1;
    var marca = svg('circle', { r: 3, class: 'mini-ponto' });
    var g = svg('svg', { viewBox: '0 0 ' + L + ' ' + A, width: L, height: A, class: 'mini', role: 'img', tabindex: '0' });
    g.setAttribute('aria-label', i.nome + ', histórico de ' + periodo(h[0][0], i.frequencia) + ' (' + valor(h[0][1], i) + ') a ' +
      periodo(h[ultimo][0], i.frequencia) + ' (' + valor(h[ultimo][1], i) + '). Use as setas para ler cada ponto.');
    g.append(svg('path', { d: d, class: 'mini-linha' }), marca);
    var atual = ultimo, original = leitura.textContent;
    function mostrar(k) {
      atual = Math.max(0, Math.min(ultimo, k));
      marca.setAttribute('cx', xy[atual][0]);
      marca.setAttribute('cy', xy[atual][1]);
      leitura.textContent = periodo(h[atual][0], i.frequencia) + ': ' + valor(h[atual][1], i);
    }
    function voltar() { mostrar(ultimo); leitura.textContent = original; }
    g.addEventListener('pointermove', function (e) {
      var r = g.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * L, melhor = 0;
      xy.forEach(function (p, k) { if (Math.abs(p[0] - x) < Math.abs(xy[melhor][0] - x)) melhor = k; });
      mostrar(melhor);
    });
    g.addEventListener('pointerleave', voltar);
    g.addEventListener('blur', voltar);
    g.addEventListener('keydown', function (e) {
      var passo = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (passo) { e.preventDefault(); mostrar(atual + passo); }
    });
    voltar();
    return g;
  }

  // ---------- partes da tela ----------

  function etiqueta(sit) {
    return sit === 'desatualizado' ? P.seguro.elemento('span', { classe: 'ind-velho', texto: 'Desatualizado' }) : null;
  }

  function cartao(i, agora) {
    var el = P.seguro.elemento, sit = situacao(i, agora);
    var titulo = el('h3', { texto: i.nome });
    if (sit === 'erro') {
      return el('article', { classe: 'ind' }, [titulo, el('p', { classe: 'ind-valor ausente', texto: 'Indisponível' }),
        el('p', { classe: 'ind-base', texto: 'Motivo: ' + (i.motivo || 'não informado') }),
        el('p', { classe: 'ind-fonte' }, [P.seguro.link(i.url, i.fonte)])]);
    }
    var m = mudanca(i);
    var base = el('p', { classe: 'ind-base', texto: m ? m.base : 'Sem leitura anterior para comparar' });
    var filhos = [titulo,
      el('div', { classe: 'ind-linha' }, [el('p', { classe: 'ind-valor', texto: valor(i.valor, i) }), mini(i, base)]),
      m ? el('p', { classe: 'ind-mudanca', texto: m.texto }) : null, base,
      el('p', { classe: 'ind-ref' }, [el('span', { texto: i.frequencia + ', ' + periodo(i.referencia, i.frequencia) }), etiqueta(sit)]),
      el('p', { classe: 'ind-fonte' }, [P.seguro.link(i.url, i.fonte)])];
    if (i.calculo && num(i.calculo.selic) && num(i.calculo.ipca) && dia(i.calculo.selic_referencia) && dia(i.calculo.ipca_referencia)) {
      var c = i.calculo, f = P.formatos;
      filhos.push(el('details', {}, [el('summary', { texto: 'Como é calculado' }),
        el('p', { texto: '((1 + Selic) ÷ (1 + IPCA esperado) - 1) × 100' }),
        el('p', { texto: 'Selic: ' + f.numero(c.selic) + '%, de ' + f.data(c.selic_referencia) }),
        el('p', { texto: 'IPCA esperado em 12 meses (Focus): ' + f.numero(c.ipca) + '%, de ' + f.data(c.ipca_referencia) })]));
    }
    return el('article', { classe: 'ind' }, filhos);
  }

  function celula(i, agora) {
    var el = P.seguro.elemento;
    if (!i || i.valor === null) return el('td', { classe: 'numero ausente', texto: 'Indisponível' });
    var m = mudanca(i);
    return el('td', { classe: 'numero' }, [el('span', { classe: 'ind-forte', texto: valor(i.valor, i) }),
      el('span', { classe: 'ind-sub', texto: m ? m.texto : 'sem comparação' }),
      el('span', { classe: 'ind-sub', texto: 'de ' + P.formatos.data(i.referencia) }), etiqueta(situacao(i, agora))]);
  }

  function tabelaFocus(itens, agora) {
    var el = P.seguro.elemento, anos = [], linhas = [];
    itens.forEach(function (i) {
      if (anos.indexOf(i.ano) < 0) anos.push(i.ano);
      if (linhas.indexOf(i.nome) < 0) linhas.push(i.nome);
    });
    return el('table', { classe: 'ind-tabela' }, [
      el('thead', {}, [el('tr', {}, [el('th', { texto: 'Projeção', atributos: { scope: 'col' } })].concat(anos.map(function (a) {
        return el('th', { classe: 'numero', texto: String(a), atributos: { scope: 'col' } });
      })))]),
      el('tbody', {}, linhas.map(function (n) {
        return el('tr', {}, [el('th', { texto: n, atributos: { scope: 'row' } })].concat(anos.map(function (a) {
          return celula(itens.filter(function (i) { return i.nome === n && i.ano === a; })[0], agora);
        })));
      }))]);
  }

  function tabelaEua(itens, agora) {
    var el = P.seguro.elemento;
    return el('table', { classe: 'ind-tabela' }, [
      el('thead', {}, [el('tr', {}, [el('th', { texto: 'Prazo', atributos: { scope: 'col' } }), el('th', { classe: 'numero', texto: 'Taxa ao ano', atributos: { scope: 'col' } })])]),
      el('tbody', {}, itens.map(function (i) { return el('tr', {}, [el('th', { texto: i.nome, atributos: { scope: 'row' } }), celula(i, agora)]); }))]);
  }

  function secao(titulo, nota, corpo, fonte) {
    var el = P.seguro.elemento;
    return el('section', { classe: 'ind-secao' }, [el('h3', { texto: titulo }), nota ? el('p', { classe: 'ind-nota', texto: nota }) : null, corpo,
      fonte ? el('p', { classe: 'ind-fonte' }, [el('span', { texto: 'Fonte: ' }), P.seguro.link(fonte.url, fonte.fonte)]) : null]);
  }

  var SIGLAS = [
    ['Selic', 'juro básico do Brasil, definido pelo Copom, o comitê do Banco Central'],
    ['CDI', 'juro dos empréstimos de um dia entre bancos; serve de referência para muitas aplicações'],
    ['IPCA', 'inflação oficial, medida pelo IBGE'],
    ['IGP-M', 'inflação medida pela FGV, usada em alguns contratos de aluguel'],
    ['IBC-Br', 'índice mensal do Banco Central que acompanha a atividade econômica'],
    ['PNAD', 'pesquisa do IBGE que mede o desemprego'],
    ['PTAX', 'média das cotações do dólar no dia, calculada pelo Banco Central'],
    ['Focus', 'pesquisa do Banco Central com as previsões de bancos e consultorias'],
    ['PIB', 'soma de tudo o que o país produz'],
    ['p.p.', 'ponto percentual; de 10% para 11%, a alta é de 1 ponto'],
    ['a.a.', 'ao ano']
  ];
  function siglas() {
    var el = P.seguro.elemento;
    return el('details', { classe: 'ind-siglas' }, [el('summary', { texto: 'O que significam as siglas' }),
      el('ul', {}, SIGLAS.map(function (s) { return el('li', {}, [el('strong', { texto: s[0] }), el('span', { texto: ': ' + s[1] + '.' })]); }))]);
  }

  function desenhar(dados, agora, demo) {
    var el = P.seguro.elemento;
    function grupo(g) { return dados.itens.filter(function (i) { return i.grupo === g; }); }
    var brasil = grupo('brasil'), focus = grupo('focus'), eua = grupo('eua');
    return el('div', { classe: 'indicadores' }, [
      demo ? el('p', { classe: 'faixa-demo', texto: AVISO_DEMO }) : null,
      brasil.length ? el('div', { classe: 'ind-grade' }, brasil.map(function (i) { return cartao(i, agora); })) : null,
      el('div', { classe: 'ind-duas' }, [
        focus.length ? secao('Projeções do mercado (Focus)', 'Mediana das previsões. A mudança é sobre uma semana antes.', tabelaFocus(focus, agora), focus[0]) : null,
        eua.length ? secao('Juros dos EUA', 'Taxas oficiais dos títulos. A mudança é sobre o dia útil anterior.', tabelaEua(eua, agora), eua[0]) : null
      ]),
      siglas()
    ]);
  }

  // ---------- ligação com o bloco ----------

  function montar(bloco) {
    var ultimo = null, FONTE = 'Banco Central e Tesouro dos EUA';

    function mostrar(dados, demo) {
      var agora = demo ? dados.gerado : Date.now();
      var parada = !demo && agora - dados.gerado > COLETA_PARADA;
      bloco.definirEstado(parada ? 'desatualizado' : 'dados', {
        fonte: demo ? 'fictícia' : FONTE, conteudo: desenhar(dados, agora, demo),
        mensagem: 'Desatualizado: a coleta automática não roda desde ' + P.formatos.dataHora(dados.gerado) + ' (Brasília).',
        notaHorario: (demo ? 'Exemplo de ' : 'Coletado em ') + P.formatos.dataHora(dados.gerado) + ' (Brasília)'
      });
    }

    function falhar(detalhe) {
      if (ultimo) { mostrar(ultimo, false); return; } // mantém o que já estava na tela, com a data original
      bloco.definirEstado('erro', { fonte: FONTE, mensagem: 'Indicadores indisponíveis.', detalhe: detalhe, tentar: buscar });
    }

    function buscar() {
      if (raiz.location.protocol === 'file:') {
        bloco.definirEstado('vazio', { fonte: FONTE, mensagem: 'Indisponível neste arquivo', detalhe: 'Os indicadores aparecem no site publicado, onde a coleta automática roda.' });
        return;
      }
      if (!ultimo) bloco.definirEstado('carregando', { fonte: FONTE });
      P.dados.buscar(ARQUIVO, conferir).then(function (dados) {
        if (ultimo && ultimo.gerado === dados.gerado && Date.now() - dados.gerado < COLETA_PARADA) return;
        ultimo = dados;
        mostrar(dados, false);
      }, function (erro) { falhar(erro.message); });
    }

    // Só a prévia traz este trecho. No site publicado ele não existe.
    var exemplo = document.getElementById('demo-indicadores');
    if (exemplo) { mostrar(conferir(JSON.parse(exemplo.textContent)), true); return; }
    buscar();
    setInterval(function () { if (!document.hidden) buscar(); }, RELER);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) buscar(); });
  }

  P.indicadores = { montar: montar, conferir: conferir, situacao: situacao, mudanca: mudanca, valor: valor, periodo: periodo };
})(typeof window !== 'undefined' ? window : globalThis);
