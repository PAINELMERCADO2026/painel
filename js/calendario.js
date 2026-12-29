/* Agenda Brasil: lê dados/calendario.json, gerado pela coleta. Tudo em horário de Brasília. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var ARQUIVO = 'dados/calendario.json', FONTE = 'IBGE, Banco Central e Federal Reserve';
  var RELER = 5 * 60000, COLETA_PARADA = 24 * 3600000, DIA = 86400000;
  var SITES = ['www.ibge.gov.br', 'www.bcb.gov.br', 'www.federalreserve.gov'];
  var NOMES = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };
  var AVISO_DEMO = 'DEMONSTRAÇÃO: VALORES FICTÍCIOS';

  function txt(v, n) { return typeof v === 'string' && v.length > 0 && v.length <= n; }
  function momento(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(v) && !Number.isNaN(Date.parse(v)); }
  function site(v) { var u = P.seguro.urlSegura(v); return u !== null && SITES.indexOf(new URL(u).hostname) >= 0; }

  function conferir(doc) {
    if (!doc || doc.versao !== 1 || !momento(doc.gerado_em) || !Array.isArray(doc.eventos) || doc.eventos.length > 500 || !Array.isArray(doc.fontes)) return null;
    return {
      gerado: Date.parse(doc.gerado_em),
      conferido: /^\d{4}-\d{2}-\d{2}$/.test(doc.conferido_em) ? doc.conferido_em : null,
      fontes: doc.fontes.filter(function (f) { return f && txt(f.nome, 60) && txt(f.situacao, 10); }),
      eventos: doc.eventos.filter(function (e) {
        return !!e && /^[a-z0-9_]{1,60}$/.test(e.id) && txt(e.titulo, 180) && txt(e.instituicao, 60) && momento(e.inicio) && !!NOMES[e.importancia] && site(e.url);
      })
    };
  }

  // "2026-12-31" no calendário de Brasília, seja qual for o fuso do aparelho.
  function diaBrasilia(t) {
    var d = P.formatos.data(new Date(t));
    return d.slice(6) + '-' + d.slice(3, 5) + '-' + d.slice(0, 2);
  }
  function somarDias(dia, n) { return new Date(Date.parse(dia + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10); }

  var PERIODOS = { hoje: 0, semana: 6, mes: 30 };
  function escolher(eventos, periodo, minimo, agora) {
    var de = diaBrasilia(agora), ate = somarDias(de, PERIODOS[periodo]);
    var aceitas = { alta: ['alta'], media: ['alta', 'media'], baixa: ['alta', 'media', 'baixa'] }[minimo];
    return eventos.filter(function (e) {
      var d = diaBrasilia(Date.parse(e.inicio));
      return d >= de && d <= ate && aceitas.indexOf(e.importancia) >= 0;
    }).sort(function (a, b) { return a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0; });
  }

  function falta(ms) {
    var min = Math.max(0, Math.ceil(ms / 60000)), d = Math.floor(min / 1440), h = Math.floor(min % 1440 / 60), m = min % 60;
    if (d) return d + (d === 1 ? ' dia' : ' dias') + (h ? ' e ' + h + ' h' : '');
    if (h) return h + ' h' + (m ? ' e ' + m + ' min' : '');
    return m + ' min';
  }

  function proximo(eventos, agora) {
    return eventos.filter(function (e) { return e.importancia === 'alta' && Date.parse(e.inicio) > agora; })
      .sort(function (a, b) { return Date.parse(a.inicio) - Date.parse(b.inicio); })[0] || null;
  }

  // ---------- arquivo .ics ----------

  function escapar(t) { return P.seguro.textoLimpo(t, 500).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,'); }

  // O padrão limita cada linha a 75 bytes; a continuação começa com espaço.
  function dobrar(linha) {
    var saida = '', bytes = 0;
    Array.from(linha).forEach(function (c) {
      var n = new TextEncoder().encode(c).length;
      if (bytes + n > 74) { saida += '\r\n '; bytes = 1; }
      saida += c;
      bytes += n;
    });
    return saida;
  }

  function ics(eventos, agora) {
    function carimbo(t) { return new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); }
    var l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Painel de Mercado//Agenda//PT-BR', 'CALSCALE:GREGORIAN'];
    eventos.forEach(function (e) {
      var notas = [e.instituicao];
      if (e.a_partir) notas.push('O horário é a partir do qual a divulgação pode ocorrer.');
      if (e.provisoria) notas.push('Data provisória, sujeita a confirmação.');
      l.push('BEGIN:VEVENT', 'UID:' + e.id + '@painel-de-mercado', 'DTSTAMP:' + carimbo(agora), 'DTSTART:' + carimbo(e.inicio), 'DURATION:PT30M',
        'SUMMARY:' + escapar(e.titulo), 'DESCRIPTION:' + escapar(notas.join(' ')), 'URL:' + P.seguro.urlSegura(e.url), 'TRANSP:TRANSPARENT', 'END:VEVENT');
    });
    return l.concat('END:VCALENDAR').map(dobrar).join('\r\n') + '\r\n';
  }

  // ---------- tela ----------

  function linha(e) {
    var el = P.seguro.elemento;
    var adicionar = el('button', { classe: 'ag-ics', texto: '+ Meu calendário', atributos: { type: 'button', 'aria-label': 'Adicionar ao meu calendário: ' + e.titulo } });
    adicionar.addEventListener('click', function () { P.seguro.baixar('evento.ics', 'text/calendar', ics([e], Date.now())); });
    return el('li', { classe: 'ag', atributos: { 'data-inicio': e.inicio } }, [
      el('p', { classe: 'ag-hora' }, [el('time', { texto: P.formatos.hora(e.inicio), atributos: { datetime: e.inicio } }), e.a_partir ? el('span', { texto: 'em diante' }) : null]),
      el('div', { classe: 'ag-texto' }, [
        el('h4', {}, [P.seguro.link(e.url, e.titulo)]),
        el('p', { classe: 'not-meta' }, [el('span', { classe: 'ag-imp ag-' + e.importancia, texto: 'Importância ' + NOMES[e.importancia].toLowerCase() }),
          el('span', { texto: e.instituicao }), e.provisoria ? el('span', { texto: 'data provisória' }) : null, el('span', { classe: 'ag-passou', texto: 'Já ocorreu', atributos: { hidden: '' } })]),
        adicionar
      ])
    ]);
  }

  function tituloDia(dia, hoje) {
    var semana = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' }).format(new Date(dia + 'T12:00:00Z'));
    return (dia === hoje ? 'Hoje, ' : dia === somarDias(hoje, 1) ? 'Amanhã, ' : '') + semana + ', ' + P.formatos.data(dia);
  }

  function montar(bloco, area) {
    var el = P.seguro.elemento, dados = null, demo = false, relogio = null, minuto = null, corpo = null, contagem = null, diaMostrado = null, botoes = {};
    var periodo = P.preferencias.ler('agenda-periodo', 'semana', function (v) { return PERIODOS[v] !== undefined; });
    var minimo = P.preferencias.ler('agenda-importancia', 'media', function (v) { return !!NOMES[v]; });
    function agora() { return demo ? dados.gerado : Date.now(); }

    var importancia = el('select', {}, [['alta', 'Só alta'], ['media', 'Alta e média'], ['baixa', 'Todas']].map(function (o) { var x = el('option', { texto: o[1] }); x.value = o[0]; return x; }));
    importancia.value = minimo;
    importancia.addEventListener('change', function () { minimo = importancia.value; P.preferencias.gravar('agenda-importancia', minimo); mostrar(); });
    var periodos = el('div', { classe: 'grupos', atributos: { role: 'group', 'aria-label': 'Período' } }, [['hoje', 'Hoje'], ['semana', 'Semana'], ['mes', 'Mês']].map(function (o) {
      var b = botoes[o[0]] = el('button', { texto: o[1], atributos: { type: 'button' } });
      b.addEventListener('click', function () { periodo = o[0]; P.preferencias.gravar('agenda-periodo', periodo); mostrar(); });
      return b;
    }));
    area.replaceChildren(el('div', { classe: 'ag-filtros' }, [periodos, el('div', { classe: 'subgrupo' }, [el('label', {}, [el('span', { texto: 'Importância' }), importancia])])]));

    function atualizarMinuto() {
      if (!dados || !corpo) return;
      var t = agora();
      if (diaBrasilia(t) !== diaMostrado) { mostrar(); return; } // virou o dia
      corpo.querySelectorAll('.ag').forEach(function (li) {
        var passou = Date.parse(li.dataset.inicio) <= t;
        li.classList.toggle('ag-passado', passou);
        li.querySelector('.ag-passou').hidden = !passou;
      });
      var p = proximo(dados.eventos, t);
      contagem.textContent = p ? 'Próximo importante: ' + p.titulo + ', em ' + falta(Date.parse(p.inicio) - t) + '.' : 'Nenhum evento importante nos próximos 45 dias.';
    }

    function mostrar() {
      if (!dados) return;
      var t = agora(), hoje = diaMostrado = diaBrasilia(t), parada = !demo && t - dados.gerado > COLETA_PARADA;
      Object.keys(botoes).forEach(function (k) { botoes[k].setAttribute('aria-pressed', String(k === periodo)); });
      var lista = escolher(dados.eventos, periodo, minimo, t), dias = [], partes = [];
      lista.forEach(function (e) { var d = diaBrasilia(Date.parse(e.inicio)); if (dias.indexOf(d) < 0) dias.push(d); });
      contagem = el('p', { classe: 'ag-contagem' });
      partes.push(demo ? el('p', { classe: 'faixa-demo', texto: AVISO_DEMO }) : null, contagem);
      var fora = demo ? [] : dados.fontes.filter(function (f) { return f.situacao !== 'ok'; });
      if (fora.length) partes.push(el('p', { classe: 'not-aviso', texto: 'Pode haver eventos faltando: ' + fora.map(function (f) { return f.nome + (txt(f.motivo, 120) ? ' (' + f.motivo + ')' : ''); }).join(', ') + '.' }));
      partes.push(el('p', { classe: 'ag-intervalo', texto: periodo === 'hoje' ? P.formatos.data(hoje) : 'De ' + P.formatos.data(hoje) + ' a ' + P.formatos.data(somarDias(hoje, PERIODOS[periodo])) }));
      if (!lista.length) partes.push(el('p', { classe: 'not-vazia', texto: 'Nenhum evento encontrado.' }));
      dias.forEach(function (d) {
        partes.push(el('h3', { classe: 'ag-dia', texto: tituloDia(d, hoje) }), el('ul', { classe: 'not-lista' }, lista.filter(function (e) { return diaBrasilia(Date.parse(e.inicio)) === d; }).map(linha)));
      });
      if (lista.length > 1) {
        var todos = el('button', { classe: 'botao ag-todos', texto: 'Adicionar estes ' + lista.length + ' eventos ao meu calendário', atributos: { type: 'button' } });
        todos.addEventListener('click', function () { P.seguro.baixar('agenda.ics', 'text/calendar', ics(lista, Date.now())); });
        partes.push(todos);
      }
      if (dados.conferido) partes.push(el('p', { classe: 'bloco-nota', texto: 'Datas do Copom e do Fed conferidas em ' + P.formatos.data(dados.conferido) + '.' }));
      corpo = el('div', { classe: 'noticias', atributos: { tabindex: '0', role: 'region', 'aria-label': 'Agenda de divulgações' } }, partes);
      bloco.definirEstado(parada ? 'desatualizado' : 'dados', {
        fonte: demo ? 'fictícia' : FONTE, conteudo: corpo,
        mensagem: 'Desatualizado: a coleta automática não roda desde ' + P.formatos.dataHora(dados.gerado) + ' (Brasília).',
        notaHorario: (demo ? 'Exemplo de ' : 'Coletado em ') + P.formatos.dataHora(dados.gerado) + ' (Brasília)'
      });
      atualizarMinuto();
    }

    function buscar() {
      if (raiz.location.protocol === 'file:') {
        bloco.definirEstado('vazio', { fonte: FONTE, mensagem: 'Indisponível neste arquivo', detalhe: 'A agenda aparece no site publicado, onde a coleta automática roda.' });
        return;
      }
      P.dados.buscar(ARQUIVO, conferir).then(function (d) {
        if (!relogio) return;
        // Só redesenha se algo mudou, para não mexer na rolagem de quem está lendo.
        var igual = dados && JSON.stringify([d.eventos, d.fontes]) === JSON.stringify([dados.eventos, dados.fontes]);
        var posicao = corpo ? corpo.scrollTop : 0;
        dados = d;
        if (igual && Date.now() - d.gerado < COLETA_PARADA) return;
        mostrar();
        corpo.scrollTop = posicao;
      }, function (erro) {
        if (!relogio || dados) return;
        bloco.definirEstado('erro', { fonte: FONTE, mensagem: 'Agenda indisponível.', detalhe: erro.message, tentar: buscar });
      });
    }
    function voltou() { if (!document.hidden) { atualizarMinuto(); buscar(); } }

    var exemplo = document.getElementById('demo-calendario');
    if (exemplo) {
      demo = true;
      dados = conferir(JSON.parse(exemplo.textContent));
      mostrar();
      return { parar: function () {} };
    }
    bloco.definirEstado('carregando', { fonte: FONTE });
    relogio = setInterval(voltou, RELER);
    minuto = setInterval(atualizarMinuto, 30000);
    document.addEventListener('visibilitychange', voltou);
    buscar();
    return { parar: function () { clearInterval(relogio); clearInterval(minuto); relogio = null; document.removeEventListener('visibilitychange', voltou); } };
  }

  function ligar(bloco) {
    P.grupos.origens(bloco, 'Origem do calendário', [
      ['Agenda Brasil', function (area) { return montar(bloco, area); }],
      ['Mundo (TradingView)', function (area) {
        var agora = Date.now(), coincide = P.formatos.dataHora(agora) === P.formatos.dataHora(agora, Intl.DateTimeFormat().resolvedOptions().timeZone);
        area.replaceChildren(P.seguro.elemento('p', { classe: coincide ? 'bloco-nota' : 'not-aviso', texto: 'Brasil, EUA, zona do euro, Reino Unido, China e Japão, com importância alta e média. P é a projeção e A, o valor anterior. ' +
          (coincide ? 'Os horários seguem o relógio do seu aparelho, que agora coincide com o de Brasília.' : 'Atenção: aqui os horários seguem o relógio do seu aparelho, que não está no horário de Brasília.') }));
        return P.tradingview.eventos(bloco);
      }]
    ]);
  }

  P.calendario = { ligar: ligar, conferir: conferir, escolher: escolher, proximo: proximo, falta: falta, ics: ics, diaBrasilia: diaBrasilia, tituloDia: tituloDia };
})(typeof window !== 'undefined' ? window : globalThis);
