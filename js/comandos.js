/* Interpreta a barra de comandos. Só aceita comandos desta lista e ativos do catálogo. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};

  // [comando, argumento, explicação]. Argumento: '' nenhum, 'ativo' obrigatório, 'texto' opcional.
  var COMANDOS = [
    ['BRASIL', '', 'Abre as cotações do Brasil'], ['EUA', '', 'Abre as cotações dos Estados Unidos'], ['EUROPA', '', 'Abre as cotações da Europa'],
    ['MUNDO', '', 'Abre Ásia e juros dos EUA'], ['MOEDAS', '', 'Abre moedas e commodities'],
    ['CRIPTO', '', 'Abre as cotações de cripto'], ['ALTAS', '', 'Mostra as maiores altas e baixas da B3'], ['MAPA', '', 'Abre o mapa de calor'],
    ['GRAFICO', '', 'Vai para o gráfico principal'], ['COMPARAR', 'texto', 'Compara até 5 ativos em %. Exemplo: PETR4 VALE3 IBOV, sem precisar escrever COMPARAR'], ['EMPRESA', 'ativo', 'Mostra perfil e dados da empresa. Exemplo: EMPRESA PETR4'],
    ['ANALISE', 'ativo', 'Mostra a análise técnica automática. Exemplo: ANALISE PETR4'],
    ['FAV', 'ativo', 'Põe ou tira dos favoritos. Exemplo: FAV PETR4'], ['FAVORITOS', '', 'Abre os favoritos'], ['ALERTAS', '', 'Abre os alertas de cripto'],
    ['CONVERSOR', '', 'Abre o conversor de moedas'], ['NOTICIAS', 'texto', 'Abre as notícias. Com uma palavra, filtra: NOTICIAS PETROBRAS'],
    ['AGENDA', '', 'Abre o calendário'], ['INDICADORES', '', 'Abre os indicadores'], ['TELA', 'texto', 'Abre uma tela: TELA BRASIL. Sozinho, liga ou desliga a tela cheia'],
    ['ORGANIZAR', '', 'Move, mede e esconde os blocos'], ['AMPLIAR', 'texto', 'Amplia um bloco: AMPLIAR MAPA. Sozinho, amplia o gráfico. Esc volta'],
    ['MONITOR', '', 'Tela cheia sem botões, para deixar aberta'], ['AJUDA', '', 'Lista os comandos']
  ];
  // [letra, nome, explicação, ação, só empresa]. Vale depois do ativo, como PETR4 N, ou sozinha para o ativo em uso.
  var FUNCOES = [
    ['G', 'Gráfico', 'Gráfico do ativo', 'ATIVO', false], ['N', 'Notícias', 'Notícias que citam o ativo', 'ATIVO_NOTICIAS', false],
    ['A', 'Análise', 'Análise técnica automática', 'ANALISE', false], ['C', 'Comparar', 'Compara com outros ativos, em porcentagem', 'COMPARAR', false], ['F', 'Finanças', 'Dados financeiros da empresa', 'ATIVO_FINANCAS', true],
    ['E', 'Empresa', 'Perfil da empresa', 'EMPRESA', true]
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

  function funcao(letra) { return FUNCOES.filter(function (f) { return f[0] === letra; })[0] || null; }
  function usarFuncao(f, a) {
    return f[4] && !a.empresa ? { erro: a.nome + ' não é uma empresa.', sugestao: a.codigo + ' G' } : { acao: f[3], ativo: a };
  }

  /* 'PETR4 LOJAS RENNER IBOV' vira três ativos. Cada um pode ter várias palavras; X e VS são ignorados. */
  function separar(t) {
    var palavras = t.split(' ').filter(function (p) { return p !== 'X' && p !== 'VS'; }), achados = [], faltam = [];
    for (var i = 0; i < palavras.length;) {
      var a = null, n = Math.min(5, palavras.length - i);
      for (; n > 0; n--) { a = P.ativos.achar(palavras.slice(i, i + n).join(' ')); if (a) break; }
      if (!a) { faltam.push(palavras[i]); i++; continue; }
      if (!achados.some(function (x) { return x.codigo === a.codigo; })) achados.push(a);
      i += n;
    }
    return { achados: achados, faltam: faltam };
  }
  function comparacao(t) {
    var r = separar(t), limite = P.comparador.MAXIMO + 1;
    if (!r.achados.length) return null;
    function linha(l) { return l.map(function (a) { return a.codigo; }).join(' '); }
    if (r.faltam.length) {
      var perto = P.ativos.achar(parecido(r.faltam[0], codigos()));
      return { erro: 'Ativo não encontrado: ' + r.faltam[0] + '.', sugestao: r.achados.indexOf(perto) >= 0 ? linha(r.achados.slice(0, limite)) : linha(r.achados.slice(0, limite - 1).concat(perto)) };
    }
    if (r.achados.length > limite) return { erro: 'São até ' + limite + ' ativos por vez.', sugestao: linha(r.achados.slice(0, limite)) };
    return r.achados.length === 1 ? { acao: 'ATIVO', ativo: r.achados[0] } : { acao: 'COMPARAR', ativos: r.achados };
  }

  /* Devolve { acao, ativo, texto } ou { erro, sugestao }. Nunca lança erro. */
  function interpretar(entrada) {
    var t = P.ativos.normal(entrada || '');
    if (!t) return { erro: 'Digite um comando. AJUDA mostra a lista.', sugestao: 'AJUDA' };
    var espaco = t.indexOf(' '), primeira = espaco < 0 ? t : t.slice(0, espaco), resto = espaco < 0 ? '' : t.slice(espaco + 1);
    var c = comando(primeira);
    if (c && (c[1] || !resto)) {
      if (c[0] === 'COMPARAR' && resto) {
        var k = comparacao(resto) || { erro: 'Ativo não encontrado: ' + resto + '.', sugestao: 'PETR4 IBOV' };
        // Só um: compara com o ativo em uso.
        if (k.acao !== 'ATIVO') return k;
        return k.ativo.codigo === P.ativo.atual().codigo ? { acao: 'COMPARAR', ativo: k.ativo } : { acao: 'COMPARAR', ativos: [P.ativo.atual(), k.ativo] };
      }
      if (c[1] !== 'ativo') return { acao: c[0], texto: resto.slice(0, 60) };
      if (!resto) return { erro: 'Falta o ativo.', sugestao: c[0] + ' PETR4' };
      var a = P.ativos.achar(resto);
      if (!a) return { erro: 'Ativo não encontrado: ' + resto + '.', sugestao: c[0] + ' ' + P.ativos.achar(parecido(resto, codigos())).codigo };
      if (c[0] === 'EMPRESA' && !a.empresa) return { erro: a.nome + ' não é uma empresa.', sugestao: a.codigo };
      return { acao: c[0], ativo: a };
    }
    // Uma letra sozinha age sobre o ativo em uso. A Generali, de código G, abre por MIL:G ou pelo nome.
    if (funcao(t)) return usarFuncao(funcao(t), P.ativo.atual());
    var ativo = P.ativos.achar(t), final = / ([A-Z])$/.exec(t), f = final && funcao(final[1]);
    if (!ativo && f) {
      var alvo = P.ativos.achar(t.slice(0, -2));
      if (alvo) return usarFuncao(f, alvo);
      var perto = P.ativos.achar(parecido(t.slice(0, -2), codigos()));
      return { erro: 'Ativo não encontrado: ' + t.slice(0, -2) + '.', sugestao: perto.codigo + ' ' + (f[4] && !perto.empresa ? 'G' : f[0]) };
    }
    if (ativo) return { acao: 'ATIVO', ativo: ativo };
    var varios = !c && t.indexOf(' ') > 0 && comparacao(t);
    if (varios) return varios;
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
        var r = { texto: prefixo + (!prefixo && funcao(a.codigo) ? a.tv : a.codigo), explicacao: a.nome };
        if (a.codigo.indexOf(busca) === 0) comeca.push(r);
        else if (busca.length > 1 && P.ativos.normal(a.nome).indexOf(busca) >= 0) contem.push(r);
      });
      return comeca.concat(contem);
    }
    if (c && c[1] === 'ativo') return ativos(partes[2], c[0] + ' ', c[0] === 'EMPRESA').slice(0, 8);
    if (c && c[0] === 'TELA') return P.telas.nomes().map(function (n) { return { texto: 'TELA ' + P.ativos.normal(n), explicacao: 'Abre a tela ' + n }; }).filter(function (x) { return x.texto.indexOf('TELA ' + partes[2]) === 0; }).slice(0, 8);
    // Ativo já escrito, com ou sem a letra: oferece as funções dele.
    var m = /^(.+?)(?: ([A-Z]?))?$/.exec(t), dono = t && !funcao(t) && (P.ativos.achar(t) || (m[2] && P.ativos.achar(m[1])));
    if (dono) {
      var letra = P.ativos.achar(t) ? '' : m[2];
      var prontas = FUNCOES.filter(function (f) { return (!letra || f[0] === letra) && (!f[4] || dono.empresa); })
        .map(function (f) { return { texto: dono.codigo + ' ' + f[0], explicacao: f[1] + ': ' + dono.nome }; });
      if (letra ? prontas.length : / $/.test(String(entrada))) return prontas;
      if (!letra) return prontas.concat(ativos(t, '').filter(function (x) { return x.texto !== dono.codigo; })).slice(0, 8);
    }
    // Do segundo ativo em diante: completa a comparação.
    var corte = t.lastIndexOf(' '), antes = !c && corte > 0 ? separar(t.slice(0, corte)) : null;
    if (antes && antes.achados.length && !antes.faltam.length && antes.achados.length <= P.comparador.MAXIMO) {
      var frente = antes.achados.map(function (a) { return a.codigo; }), dois = ativos(t.slice(corte + 1), '').filter(function (x) { return frente.indexOf(x.texto) < 0; });
      if (dois.length) return dois.slice(0, 8).map(function (x) { return { texto: frente.join(' ') + ' ' + x.texto, explicacao: 'Compara com ' + x.explicacao }; });
    }
    var soltas = funcao(t) ? [{ texto: t, explicacao: funcao(t)[1] + ' de ' + P.ativo.atual().codigo }] : [];
    var r = COMANDOS.filter(function (x) { return x[0].indexOf(t) === 0; }).map(function (x) { return { texto: x[0], explicacao: x[2] }; });
    return (t ? soltas.concat(r, ativos(t, '')) : r).slice(0, 8);
  }

  P.comandos = { COMANDOS: COMANDOS, FUNCOES: FUNCOES, interpretar: interpretar, sugerir: sugerir };
})(typeof window !== 'undefined' ? window : globalThis);
