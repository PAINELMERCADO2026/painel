/* Interpreta a barra de comandos. Só aceita comandos desta lista e ativos do catálogo. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};

  // [comando, argumento, explicação]. Argumento: '' nenhum, 'ativo' obrigatório, 'texto' opcional.
  var COMANDOS = [
    ['BRASIL', '', 'Abre as cotações do Brasil'], ['EUA', '', 'Abre as cotações dos Estados Unidos'], ['EUROPA', '', 'Abre as cotações da Europa'],
    ['MUNDO', '', 'Abre Ásia e juros dos EUA'], ['MOEDAS', '', 'Abre moedas e commodities'],
    ['CRIPTO', '', 'Abre as cotações de cripto'], ['ALTAS', '', 'Mostra as maiores altas e baixas da B3'], ['MAPA', '', 'Abre o mapa de calor'],
    ['GRAFICO', '', 'Vai para o gráfico principal'], ['EMPRESA', 'ativo', 'Mostra perfil e dados da empresa. Exemplo: EMPRESA PETR4'],
    ['ANALISE', 'ativo', 'Mostra a análise técnica automática. Exemplo: ANALISE PETR4'],
    ['FAV', 'ativo', 'Põe ou tira dos favoritos. Exemplo: FAV PETR4'], ['FAVORITOS', '', 'Abre os favoritos'], ['ALERTAS', '', 'Abre os alertas de cripto'],
    ['CONVERSOR', '', 'Abre o conversor de moedas'], ['NOTICIAS', 'texto', 'Abre as notícias. Com uma palavra, filtra: NOTICIAS PETROBRAS'],
    ['AGENDA', '', 'Abre o calendário'], ['INDICADORES', '', 'Abre os indicadores'], ['TELA', '', 'Liga ou desliga a tela cheia'], ['AJUDA', '', 'Lista os comandos']
  ];
  var SINONIMOS = { NOTICIA: 'NOTICIAS', CALENDARIO: 'AGENDA', FAVORITO: 'FAV', ALERTA: 'ALERTAS', INDICADOR: 'INDICADORES', BAIXAS: 'ALTAS', HELP: 'AJUDA', MERCADOS: 'BRASIL' };
  var porNome = new Map(COMANDOS.map(function (c) { return [c[0], c]; }));

  function comando(palavra) {
    return porNome.get(Object.prototype.hasOwnProperty.call(SINONIMOS, palavra) ? SINONIMOS[palavra] : palavra) || null;
  }

  function distancia(a, b) {
    var linha = Array.from({ length: b.length + 1 }, function (_, k) { return k; });
    for (var i = 1; i <= a.length; i++) {
      var diagonal = linha[0];
      linha[0] = i;
      for (var j = 1; j <= b.length; j++) {
        var acima = linha[j];
        linha[j] = Math.min(acima + 1, linha[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
        diagonal = acima;
      }
    }
    return linha[b.length];
  }
  function parecido(texto, opcoes) {
    var melhor = opcoes[0], menor = Infinity;
    opcoes.forEach(function (o) { var d = distancia(texto.slice(0, 30), o); if (d < menor) { menor = d; melhor = o; } });
    return melhor;
  }
  function codigos() { return P.ativos.lista.map(function (a) { return a.codigo; }).concat(P.ativos.apelidos); }

  /* Devolve { acao, ativo, texto } ou { erro, sugestao }. Nunca lança erro. */
  function interpretar(entrada) {
    var t = P.ativos.normal(entrada || '');
    if (!t) return { erro: 'Digite um comando. AJUDA mostra a lista.', sugestao: 'AJUDA' };
    var espaco = t.indexOf(' '), primeira = espaco < 0 ? t : t.slice(0, espaco), resto = espaco < 0 ? '' : t.slice(espaco + 1);
    var c = comando(primeira);
    if (c && (c[1] || !resto)) {
      if (c[1] !== 'ativo') return { acao: c[0], texto: resto.slice(0, 60) };
      if (!resto) return { erro: 'Falta o ativo.', sugestao: c[0] + ' PETR4' };
      var a = P.ativos.achar(resto);
      if (!a) return { erro: 'Ativo não encontrado: ' + resto + '.', sugestao: c[0] + ' ' + P.ativos.achar(parecido(resto, codigos())).codigo };
      if (c[0] === 'EMPRESA' && !a.empresa) return { erro: a.nome + ' não é uma empresa.', sugestao: a.codigo };
      return { acao: c[0], ativo: a };
    }
    var ativo = P.ativos.achar(t);
    if (ativo) return { acao: 'ATIVO', ativo: ativo };
    if (c) return { erro: c[0] + ' não aceita complemento.', sugestao: c[0] };
    return { erro: 'Comando não encontrado.', sugestao: parecido(t, COMANDOS.map(function (x) { return x[0]; }).concat(codigos())) };
  }

  /* Até 8 sugestões: [{ texto, explicacao }] */
  function sugerir(entrada) {
    var t = P.ativos.normal(entrada || '');
    var partes = /^(\S+) ?(.*)$/.exec(t), c = partes && /\s/.test(String(entrada)) ? comando(partes[1]) : null;
    function ativos(busca, prefixo, soEmpresa) {
      var comeca = [], contem = [];
      P.ativos.lista.forEach(function (a) {
        if (soEmpresa && !a.empresa) return;
        var r = { texto: prefixo + a.codigo, explicacao: a.nome };
        if (a.codigo.indexOf(busca) === 0) comeca.push(r);
        else if (busca.length > 1 && P.ativos.normal(a.nome).indexOf(busca) >= 0) contem.push(r);
      });
      return comeca.concat(contem);
    }
    if (c && c[1] === 'ativo') return ativos(partes[2], c[0] + ' ', c[0] === 'EMPRESA').slice(0, 8);
    var r = COMANDOS.filter(function (x) { return x[0].indexOf(t) === 0; }).map(function (x) { return { texto: x[0], explicacao: x[2] }; });
    return (t ? r.concat(ativos(t, '')) : r).slice(0, 8);
  }

  P.comandos = { COMANDOS: COMANDOS, interpretar: interpretar, sugerir: sugerir };
})(typeof window !== 'undefined' ? window : globalThis);
