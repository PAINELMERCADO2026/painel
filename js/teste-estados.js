/* Página de teste: cinco estados, formatos e texto malicioso. Valores fictícios. */
(function () {
  'use strict';
  var P = window.Painel, el = P.seguro.elemento, f = P.formatos;
  var alvo = document.getElementById('teste-blocos');
  if (!alvo) return;

  function tabela(titulos, linhas) {
    return el('table', {}, [
      el('thead', {}, [el('tr', {}, titulos.map(function (t) { return el('th', { texto: t, atributos: { scope: 'col' } }); }))]),
      el('tbody', {}, linhas)
    ]);
  }
  function linhaAtivo(nome, valor, variacao) {
    var v = f.variacao(variacao);
    return el('tr', {}, [
      el('th', { texto: nome, atributos: { scope: 'row' } }),
      el('td', { classe: 'numero', texto: f.numero(valor) }),
      el('td', { classe: 'numero ' + v.direcao, texto: (v.seta + ' ' + v.texto).trim() })
    ]);
  }
  function exemplo() {
    return tabela(['Ativo', 'Valor', 'Variação'], [
      linhaAtivo('Exemplo A', 1111.11, 1.11), linhaAtivo('Exemplo B', 2222.22, -2.22),
      linhaAtivo('Exemplo C', 3333.33, 0), linhaAtivo('Exemplo D', null, null)
    ]);
  }

  var casos = {
    carregando: {},
    dados: { tipo: 'Diário', fonte: 'Fictícia', horario: '2000-01-01T12:00:00Z' },
    vazio: { mensagem: 'Indisponível', detalhe: 'A fonte respondeu, mas sem valores.', fonte: 'Fictícia' },
    erro: { mensagem: 'Não foi possível carregar.', detalhe: 'A fonte não respondeu em 20 segundos.', fonte: 'Fictícia' },
    desatualizado: { tipo: 'Diário', fonte: 'Fictícia', horario: '2000-01-01T12:00:00Z' }
  };
  var nomes = { carregando: 'Carregando', dados: 'Com dados', vazio: 'Sem dados', erro: 'Erro', desatualizado: 'Desatualizado' };
  P.bloco.ESTADOS.forEach(function (estado) {
    var s = el('section');
    alvo.appendChild(s);
    var b = P.bloco.criar(s, { id: 'teste-' + estado, titulo: nomes[estado] });
    var d = casos[estado];
    if (estado === 'dados' || estado === 'desatualizado') d.conteudo = exemplo();
    if (estado === 'erro') d.tentar = function () {
      b.definirEstado('carregando');
      setTimeout(function () { b.definirEstado('erro', d); }, 800);
    };
    b.definirEstado(estado, d);
  });

  var malicioso = '<img src=x onerror=alert(1)>';
  var conferencias = [
    ['1234.5', f.numero(1234.5), '1.234,50'],
    ['-0.5 em %', f.porcentagem(-0.5), '-0,50%'],
    ['valor ausente', f.numero(null), 'Indisponível'],
    ['NaN', f.numero(NaN), 'Indisponível'],
    ['texto malicioso', malicioso, malicioso],
    ['link javascript:', String(P.seguro.urlSegura('javascript:alert(1)')), 'null']
  ];
  document.getElementById('teste-formatos').appendChild(tabela(['Entrada', 'Na tela', 'Esperado', 'Resultado'],
    conferencias.map(function (c) {
      return el('tr', {}, [el('th', { texto: c[0], atributos: { scope: 'row' } }), el('td', { texto: c[1] }),
        el('td', { texto: c[2] }), el('td', { texto: c[1] === c[2] ? 'Certo' : 'ERRADO' })]);
    })));
})();
