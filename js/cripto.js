/* Tabela de cripto em tempo real, alimentada por conexao.js. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var FONTE = { fonte: 'Binance', url: 'https://www.binance.com/', tipo: 'Tempo real' };

  /* Uma só conexão para a tabela e os alertas.
     a: { receber(cotacao), mudar(situacao, ms), segundoPlano }. Devolve a função que cancela.
     Com a página oculta, só continua ligada se alguém pedir segundoPlano (alertas ativos). */
  var assinantes = [], conexao = null, situacaoAtual = null;
  function avisarTodos(nome, a, b) { assinantes.slice().forEach(function (x) { x[nome](a, b); }); }
  function regular() {
    var deve = assinantes.length > 0 && (!document.hidden || assinantes.some(function (a) { return a.segundoPlano; }));
    if (!conexao) {
      if (!deve) return;
      var pares = P.ativos.lista.filter(function (a) { return a.cripto; }).map(function (a) { return a.codigo; });
      conexao = P.conexao.criar(pares, function (c) { avisarTodos('receber', c); }, function (s, ms) { situacaoAtual = s; avisarTodos('mudar', s, ms); });
      document.addEventListener('visibilitychange', regular);
      raiz.addEventListener('online', reiniciar);
    }
    if (deve) conexao.iniciar(); else conexao.pausar();
  }
  function reiniciar() { if (conexao && conexao.ativa()) { conexao.pausar(); conexao.iniciar(); } else regular(); }
  function assinar(a) {
    assinantes.push(a);
    var ligada = conexao && conexao.ativa();
    regular();
    if (ligada) a.mudar(situacaoAtual, 1000);
    return function () { assinantes = assinantes.filter(function (x) { return x !== a; }); regular(); };
  }

  function montar(bloco, grupo) {
    var el = P.seguro.elemento, f = P.formatos;
    var linhas = {}, tabela = null, encerrado = false;

    function estado(nome, extra) {
      var d = { fonte: FONTE.fonte, url: FONTE.url, tipo: FONTE.tipo };
      Object.keys(extra || {}).forEach(function (k) { d[k] = extra[k]; });
      bloco.definirEstado(nome, d);
    }

    function novaTabela() {
      linhas = {};
      return el('table', { classe: 'cotacoes' }, [
        el('thead', {}, [el('tr', {}, [
          el('th', { texto: 'Ativo', atributos: { scope: 'col' } }),
          el('th', { classe: 'numero', texto: 'Preço', atributos: { scope: 'col' } }),
          el('th', { classe: 'numero', texto: '24 h', atributos: { scope: 'col' } })])]),
        el('tbody', {}, grupo.itens.map(function (i) {
          var l = { preco: el('td', { classe: 'numero', texto: 'Aguardando' }), variacao: el('td', { classe: 'numero' }), anterior: null };
          linhas[i.simbolo] = l;
          return el('tr', {}, [el('th', { texto: i.nome, atributos: { scope: 'row' } }), l.preco, l.variacao]);
        }))
      ]);
    }

    function receber(c) {
      if (encerrado) return;
      if (!tabela) { tabela = novaTabela(); estado('dados', { conteudo: tabela, horario: c.horario }); }
      var l = linhas[c.par], v = f.variacao(c.variacao);
      l.preco.textContent = f.numero(c.preco);
      l.variacao.textContent = v.seta + ' ' + v.texto;
      l.variacao.className = 'numero ' + v.direcao;
      if (l.anterior !== null && l.anterior !== c.preco) {
        var classe = c.preco > l.anterior ? 'subiu' : 'desceu';
        l.preco.classList.remove('subiu', 'desceu');
        void l.preco.offsetWidth; // reinicia a animação
        l.preco.classList.add(classe);
      }
      l.anterior = c.preco;
      bloco.definirHorario(c.horario);
    }

    // Conexão perdida: os preços saem da tela, para não parecerem atuais.
    function mudar(situacao, ms) {
      if (encerrado || situacao === 'conectado') return;
      if (situacao === 'conectando') { if (tabela || !bloco.elemento.classList.contains('estado-erro')) { tabela = null; estado('carregando'); } return; }
      tabela = null;
      if (situacao === 'pausado') { estado('carregando', { mensagem: 'Em pausa' }); return; }
      estado('erro', {
        mensagem: 'Sem conexão com a Binance.',
        detalhe: raiz.navigator.onLine === false ? 'Você está sem internet. O painel tenta de novo sozinho.'
          : 'Nova tentativa em ' + Math.max(1, Math.round(ms / 1000)) + ' s.',
        tentar: reiniciar
      });
    }

    var cancelar = assinar({ receber: receber, mudar: mudar, segundoPlano: false });
    return { parar: function () { encerrado = true; cancelar(); } };
  }

  P.cripto = { montar: montar, assinar: assinar };
})(typeof window !== 'undefined' ? window : globalThis);
