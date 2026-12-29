/* Notícias selecionadas: lê dados/noticias.json, gerado pela coleta. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var ARQUIVO = 'dados/noticias.json';
  var RELER = 5 * 60000, VALIDADE = 48 * 3600000, COLETA_PARADA = 6 * 3600000;
  var SITES = ['agenciabrasil.ebc.com.br', 'www12.senado.leg.br', 'www.bcb.gov.br', 'agenciadenoticias.ibge.gov.br', 'www.federalreserve.gov', 'www.ecb.europa.eu'];
  var FILTROS = [['todas', 'Todas'], ['brasil', 'Brasil'], ['mundo', 'Internacional'], ['economia', 'Economia'], ['empresas', 'Empresas'], ['cripto', 'Cripto']];
  var AVISO_DEMO = 'DEMONSTRAÇÃO: VALORES FICTÍCIOS';

  function txt(v, n) { return typeof v === 'string' && v.length > 0 && v.length <= n; }
  function momento(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(v) && !Number.isNaN(Date.parse(v)); }
  function site(v) { var u = P.seguro.urlSegura(v); return u !== null && SITES.indexOf(new URL(u).hostname) >= 0; }
  function manchete(i) { return !!i && txt(i.titulo, 220) && txt(i.fonte, 60) && site(i.url) && momento(i.publicado); }

  function itemValido(i) {
    return manchete(i) && Number.isInteger(i.pontos) && typeof i.destaque === 'boolean' && Array.isArray(i.categorias) &&
      Array.isArray(i.criterios) && i.criterios.length <= 10 && i.criterios.every(function (c) { return Array.isArray(c) && txt(c[0], 60) && Number.isInteger(c[1]); }) &&
      Array.isArray(i.tambem) && i.tambem.length <= 10 && i.tambem.every(manchete);
  }

  function conferir(doc) {
    if (!doc || doc.versao !== 1 || !Array.isArray(doc.itens) || doc.itens.length > 200 || !Array.isArray(doc.fontes) || !momento(doc.gerado_em)) return null;
    return {
      gerado: Date.parse(doc.gerado_em),
      itens: doc.itens.filter(itemValido),
      fontes: doc.fontes.filter(function (f) { return f && txt(f.nome, 60) && (f.situacao === 'ok' || f.situacao === 'erro'); })
    };
  }

  // A idade é conferida de novo aqui, porque a coleta pode ter parado.
  function simples(t) { return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(); }

  // filtro 'ativo': só manchetes que citam o ativo recebido.
  function escolher(itens, filtro, ordem, agora, busca, ativo) {
    var r = itens.filter(function (i) {
      if (busca && simples(i.titulo + ' ' + i.fonte).indexOf(busca) < 0) return false;
      if (agora - Date.parse(i.publicado) > VALIDADE) return false;
      return filtro === 'ativo' ? P.ativo.cita(i.titulo, ativo) : (filtro === 'todas' || i.categorias.indexOf(filtro) >= 0);
    });
    r.sort(function (a, b) {
      var tempo = Date.parse(b.publicado) - Date.parse(a.publicado);
      return ordem === 'horario' ? tempo : b.pontos - a.pontos || tempo;
    });
    return r;
  }

  function idade(publicado, agora) {
    var min = Math.max(0, Math.round((agora - Date.parse(publicado)) / 60000));
    return min < 1 ? 'agora' : min < 60 ? 'há ' + min + ' min' : min < 2880 ? 'há ' + Math.floor(min / 60) + ' h' : 'há ' + Math.floor(min / 1440) + ' dias';
  }

  function motivo(i) {
    var m = i.criterios.filter(function (c) { return !/^Menos de/.test(c[0]); }).map(function (c) { return c[0]; });
    return m.length ? m.join(', ') : i.criterios.length ? 'Publicada há pouco' : 'Sem critério de relevância';
  }

  // Uma linha por manchete, como em um terminal: número, hora, título e fonte.
  function compacta(i, n, agora) {
    var el = P.seguro.elemento, f = P.formatos, hoje = f.data(agora) === f.data(i.publicado);
    var quando = el('time', { texto: hoje ? f.hora(new Date(i.publicado)) : f.data(i.publicado).slice(0, 5), atributos: { datetime: i.publicado, title: f.dataHora(i.publicado) + ' (Brasília)' } });
    var titulo = el('h3', {}, [P.seguro.link(i.url, i.titulo)]);
    titulo.title = i.titulo;
    if (i.idioma === 'en') titulo.lang = 'en';
    return el('li', { classe: i.destaque ? 'nl nl-forte' : 'nl' }, [el('span', { classe: 'nl-numero', texto: String(n + 1) }), quando, titulo,
      el('span', { classe: 'nl-fonte', texto: i.fonte + (i.tambem.length ? ' +' + i.tambem.length : '') })]);
  }

  function linha(i, agora) {
    var el = P.seguro.elemento;
    var quando = el('time', { texto: idade(i.publicado, agora), atributos: { datetime: i.publicado, title: P.formatos.dataHora(i.publicado) + ' (Brasília)' } });
    var topo = el('p', { classe: 'not-meta' }, [
      i.destaque ? el('span', { classe: 'not-destaque', texto: 'Destaque' }) : null,
      el('span', { texto: i.fonte }), quando, i.idioma === 'en' ? el('span', { texto: 'em inglês' }) : null
    ]);
    var titulo = el('h3', {}, [P.seguro.link(i.url, i.titulo)]);
    if (i.idioma === 'en') titulo.lang = 'en';
    var filhos = [topo, titulo];
    if (i.tambem.length) {
      var t = el('p', { classe: 'not-meta' }, [el('span', { texto: 'Também em:' })]);
      i.tambem.forEach(function (x) { t.appendChild(P.seguro.link(x.url, x.fonte)); });
      filhos.push(t);
    }
    filhos.push(el('details', {}, [
      el('summary', { texto: motivo(i) + ' · ' + i.pontos + (i.pontos === 1 ? ' ponto' : ' pontos') }),
      el('ul', {}, i.criterios.length ? i.criterios.map(function (c) { return el('li', { texto: c[0] + ': +' + c[1] }); }) : [el('li', { texto: 'Nenhum critério atendido' })])
    ]));
    return el('li', { classe: i.destaque ? 'not not-forte' : 'not' }, filhos);
  }

  function avisoFontes(fontes) {
    var fora = [];
    fontes.forEach(function (f) { if (f.situacao === 'erro' && fora.indexOf(f.nome) < 0) fora.push(f.nome); });
    return fora.length ? P.seguro.elemento('p', { classe: 'not-aviso', texto: 'Com falha na última coleta: ' + fora.join(', ') + '. As outras fontes continuam.' }) : null;
  }

  /* Devolve { parar }. area: onde ficam os filtros, dentro da barra do bloco. */
  function montar(bloco, area) {
    var el = P.seguro.elemento, FONTE = 'Agência Brasil, Agência Senado e órgãos oficiais';
    var dados = null, espera = null, demo = false, busca = '', relogio = null, lista = null;
    var nomes = FILTROS.map(function (f) { return f[0]; });
    var filtro = P.preferencias.ler('noticias-filtro', 'todas', function (v) { return nomes.indexOf(v) >= 0; });
    var ordem = P.preferencias.ler('noticias-ordem', 'horario', function (v) { return v === 'relevancia' || v === 'horario'; });

    function seletor(rotulo, opcoes, atual, aoMudar) {
      var s = el('select', {}, opcoes.map(function (o) { var x = el('option', { texto: o[1] }); x.value = o[0]; return x; }));
      s.value = atual;
      s.addEventListener('change', function () { aoMudar(s.value); mostrar(); });
      return el('label', {}, [el('span', { texto: rotulo }), s]);
    }
    var chip = el('button', { classe: 'botao not-novas', atributos: { type: 'button', hidden: '' } });
    chip.addEventListener('click', function () { buscarTexto(''); });
    function buscarTexto(t) {
      busca = simples(String(t || '')).trim();
      chip.textContent = 'Buscando “' + busca + '”. Limpar';
      chip.hidden = !busca;
      if (busca) { filtro = 'todas'; marcar(); }
      mostrar();
    }
    var novas = el('button', { classe: 'botao not-novas', texto: 'Há manchetes novas. Mostrar', atributos: { type: 'button', hidden: '' } });
    novas.addEventListener('click', function () { dados = espera; mostrar(); });
    var abas = FILTROS.map(function (f) {
      var b = el('button', { texto: f[1], atributos: { type: 'button' } });
      b.addEventListener('click', function () { filtro = f[0]; P.preferencias.gravar('noticias-filtro', filtro); marcar(); mostrar(); });
      return b;
    });
    function marcar() { abas.forEach(function (b, n) { b.setAttribute('aria-pressed', String(FILTROS[n][0] === filtro)); }); abaAtivo.setAttribute('aria-pressed', String(filtro === 'ativo')); }
    // Aba do ativo em uso: acompanha o gráfico sem tirar a pessoa da lista que ela está lendo.
    var abaAtivo = el('button', { atributos: { type: 'button' } });
    abaAtivo.addEventListener('click', abrirAtivo);
    function abrirAtivo() { filtro = 'ativo'; busca = ''; chip.hidden = true; marcar(); mostrar(); }
    function contarAtivo() {
      var a = P.ativo.atual(), n = dados ? escolher(dados.itens, 'ativo', ordem, demo ? dados.gerado : Date.now(), '', a).length : 0;
      abaAtivo.textContent = a.codigo + ' (' + n + ')';
      abaAtivo.title = 'Manchetes que citam ' + a.nome;
    }
    P.ativo.aoMudar(function () { contarAtivo(); if (filtro === 'ativo') mostrar(); });
    function vazia() {
      var a = P.ativo.atual();
      if (busca) return 'Nenhuma manchete carregada com “' + busca + '”.';
      if (filtro === 'todas') return 'Nenhuma notícia nas últimas 48 horas.';
      if (filtro !== 'ativo') return 'Nenhuma notícia deste assunto nas últimas 48 horas.';
      return P.ativo.termos(a).length ? 'Nenhuma manchete cita ' + a.nome + ' nas últimas 48 horas. O painel reúne só fontes públicas, que falam pouco de empresas.'
        : 'O painel não sabe o nome de ' + a.codigo + '. Busque pelo nome, como em NOTICIAS PETROBRAS.';
    }
    marcar();
    contarAtivo();
    area.replaceChildren(el('div', { classe: 'not-barra' }, [
      el('div', { classe: 'grupos', atributos: { role: 'group', 'aria-label': 'Assunto' } }, abas.concat(abaAtivo)),
      el('div', { classe: 'subgrupo' }, [seletor('Ordem', [['horario', 'Mais recentes'], ['relevancia', 'Relevância']], ordem, function (v) { ordem = v; P.preferencias.gravar('noticias-ordem', v); })])
    ]), novas, chip);
    area.hidden = false;

    function mostrar() {
      if (!dados) return;
      espera = null;
      novas.hidden = true;
      var agora = demo ? dados.gerado : Date.now(), parada = !demo && agora - dados.gerado > COLETA_PARADA;
      var itens = escolher(dados.itens, filtro, ordem, agora, busca, P.ativo.atual());
      contarAtivo();
      lista = el('ul', { classe: 'not-lista' }, itens.map(function (i, n) { return ordem === 'horario' ? compacta(i, n, agora) : linha(i, agora); }));
      bloco.definirEstado(parada ? 'desatualizado' : 'dados', {
        fonte: demo ? 'fictícia' : FONTE,
        mensagem: 'Desatualizado: a coleta automática não roda desde ' + P.formatos.dataHora(dados.gerado) + ' (Brasília).',
        notaHorario: 'Em amarelo, os destaques. ' + (demo ? 'Exemplo de ' : 'Coletado em ') + P.formatos.dataHora(dados.gerado) + ' (Brasília)',
        conteudo: el('div', { classe: 'noticias', atributos: { tabindex: '0', role: 'region', 'aria-label': 'Lista de notícias' } }, [
          demo ? el('p', { classe: 'faixa-demo', texto: AVISO_DEMO }) : null, demo ? null : avisoFontes(dados.fontes),
          itens.length ? lista : el('p', { classe: 'not-vazia', texto: vazia() })
        ])
      });
    }

    // Quem está lendo não pode perder o lugar: rolou, abriu um detalhe ou está com o foco na lista.
    function lendo() {
      if (!lista || !lista.isConnected) return false;
      var caixa = lista.parentNode;
      return caixa.scrollTop > 0 || caixa.getBoundingClientRect().top < 0 || caixa.contains(document.activeElement) || !!caixa.querySelector('details[open]');
    }

    function receber(novos) {
      if (dados && novos.gerado === dados.gerado && Date.now() - dados.gerado < COLETA_PARADA) return;
      var antes = dados ? dados.itens.map(function (i) { return i.url; }) : [];
      var temNova = novos.itens.some(function (i) { return antes.indexOf(i.url) < 0; });
      if (dados && lendo()) {
        if (temNova) { espera = novos; novas.hidden = false; }
        return;
      }
      dados = novos;
      mostrar();
    }

    function buscar() {
      if (raiz.location.protocol === 'file:') {
        bloco.definirEstado('vazio', { fonte: FONTE, mensagem: 'Indisponível neste arquivo', detalhe: 'As notícias aparecem no site publicado, onde a coleta automática roda.' });
        return;
      }
      P.dados.buscar(ARQUIVO, conferir).then(function (d) { if (relogio) receber(d); }, function (erro) {
        if (!relogio) return;
        if (dados) { if (!lendo()) mostrar(); return; }
        bloco.definirEstado('erro', { fonte: FONTE, mensagem: 'Notícias indisponíveis.', detalhe: erro.message, tentar: buscar });
      });
    }
    function voltou() { if (!document.hidden) buscar(); }

    var exemplo = document.getElementById('demo-noticias');
    if (exemplo) {
      demo = true;
      dados = conferir(JSON.parse(exemplo.textContent));
      mostrar();
      return { parar: function () {}, buscarTexto: buscarTexto, abrirAtivo: abrirAtivo };
    }
    bloco.definirEstado('carregando', { fonte: FONTE });
    relogio = setInterval(voltou, RELER);
    document.addEventListener('visibilitychange', voltou);
    buscar();
    return { buscarTexto: buscarTexto, abrirAtivo: abrirAtivo, parar: function () { clearInterval(relogio); relogio = null; document.removeEventListener('visibilitychange', voltou); } };
  }

  function ligar(bloco) { return montar(bloco, bloco.barra); }

  P.noticias = { ligar: ligar, conferir: conferir, escolher: escolher, idade: idade, motivo: motivo };
})(typeof window !== 'undefined' ? window : globalThis);
