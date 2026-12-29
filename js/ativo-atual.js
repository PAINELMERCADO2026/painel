/* Ativo em uso: um só para o gráfico, as notícias e a faixa do topo. Também decide quais manchetes citam o ativo. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var atual = null, ouvintes = [];

  function ler() {
    if (!atual) atual = P.ativos.achar(P.preferencias.ler('grafico-ativo', 'IBOV', function (v) { return typeof v === 'string' && !!P.ativos.achar(v); }));
    return atual;
  }
  // aba: 'grafico', 'analise', 'perfil' ou 'financas'. Sem aba, cada bloco mantém a sua.
  function definir(novo, aba) {
    if (novo.codigo === ler().codigo && !aba) return;
    atual = novo;
    P.preferencias.gravar('grafico-ativo', novo.codigo);
    // Um bloco com defeito não impede os outros de acompanhar.
    ouvintes.forEach(function (f) { try { f(novo, aba); } catch (erro) { if (raiz.console) raiz.console.error(erro); } });
  }

  // Palavras de busca que não são o nome mostrado na tela. Em minúsculas: aceita qualquer caixa.
  var TERMOS = {
    AXIA3: ['Axia', 'Eletrobras'], RADL3: ['RD Saúde', 'Raia Drogasil'], ITUB4: ['Itaú'], ITUB: ['Itaú'], SANB11: ['Santander'], AIR: ['Airbus'], ITX: ['Inditex', 'Zara'],
    IBOV: ['ibovespa'], 'WIN1!': ['ibovespa'], IBXX: ['ibrx'], SMLL: ['small caps'], IFIX: ['ifix', 'fundos imobiliários'], 'DI11!': ['selic', 'copom', 'juros'], EWZ: ['ewz'],
    USDBRL: ['dólar'], 'WDO1!': ['dólar'], DXY: ['dólar'], EURBRL: ['euro'], EURUSD: ['euro'], GBPBRL: ['libra esterlina'], GBPUSD: ['libra esterlina'], USDJPY: ['iene'], USDCNY: ['yuan'],
    SPXUSD: ['s&p 500'], NSXUSD: ['nasdaq'], DJI: ['dow jones'], US2000: ['russell 2000'], VIX: ['vix'], EU50: ['stoxx'], DE40: ['dax'], UKXGBP: ['ftse'], FR40: ['cac 40'], SP35: ['ibex'],
    IT40: ['ftse mib'], NL25: ['aex'], SW20: ['smi'], NKY: ['nikkei'], HSI: ['hang seng'], '000001': ['bolsa de xangai'], SHY: ['treasuries'], IEF: ['treasuries'], TLT: ['treasuries'],
    UKOIL: ['petróleo'], USOIL: ['petróleo'], GOLD: ['ouro'], SILVER: ['prata'], COPPER: ['cobre'], SOYBEAN: ['soja'], CORN: ['milho'],
    BTCUSDT: ['bitcoin'], BTCBRL: ['bitcoin'], ETHUSDT: ['ethereum'], SOLUSDT: ['solana']
  };
  // Nomes que também são outra coisa: [o que vem antes, o que vem depois] e não conta.
  var ENGANOS = {
    Vale: [/(^|\s)(no|do|o|ao|pelo|um) $/i, /^(-| (do|da|dos|das|de|a|o|tudo|lembrar|ressaltar|destacar|mais|para|transporte|refeicao)(\s|$))/i],
    Meta: [/(^|\s)(nova|primeira|segunda|uma) $/i, /^ (de|da|do|dos|das|e|era|sera|fica|para|fiscal|central|anual|continua|climatica|inflacionaria|global|nacional)(\s|$)/i],
    Visa: [null, /^ (a|ao|aos|o|os|ampliar|reduzir)(\s|$)/i],
    Equatorial: [/guine $/i, null], Vinci: [/(da|leonardo) $/i, null], Allianz: [null, /^ (parque|arena|stadium)/i],
    ouro: [/(medalhas?|medalhistas?|era|idade|anos|regra) (de|do) $/i, null], prata: [/(medalhas?|medalhistas?|bodas) de $/i, null]
  };
  function semAcento(t) { return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  /* Devolve a lista de palavras. Vazia quando o painel não sabe o nome, como em NYSE:F. */
  function termos(a) {
    if (Object.prototype.hasOwnProperty.call(TERMOS, a.codigo)) return TERMOS[a.codigo];
    if (!a.empresa || /^ação na bolsa /.test(a.nome)) return [];
    // 'Alphabet, Google' vira dois nomes. O que diferencia a bolsa ou o tipo de papel sai.
    return a.nome.replace(/\s*\(.*\)$/, '').replace(/ (PN|ON)$/, '').split(', ').filter(function (n) { return !/^(EUA|Alemanha|Frankfurt|Amsterdã)$/.test(n); });
  }
  function letra(c) { return !!c && /[A-Za-z0-9]/.test(c); }

  /* O título cita o ativo? Só palavra inteira. Nome próprio exige a mesma caixa, para "vale" não virar a empresa. */
  function cita(titulo, a) {
    var t = semAcento(titulo);
    return termos(a).some(function (x) {
      var nome = semAcento(x), solto = nome === nome.toLowerCase(), onde = solto ? t.toLowerCase() : t, i = -1;
      var engano = Object.prototype.hasOwnProperty.call(ENGANOS, nome) ? ENGANOS[nome] : [null, null];
      while ((i = onde.indexOf(nome, i + 1)) >= 0) {
        var antes = onde.slice(0, i), depois = onde.slice(i + nome.length);
        if (letra(antes.slice(-1)) || letra(depois[0])) continue;
        if ((engano[0] && engano[0].test(antes)) || (engano[1] && engano[1].test(depois))) continue;
        return true;
      }
      return false;
    });
  }

  // Faixa do topo: mostra o ativo e abre cada função dele.
  function montarFaixa(area) {
    var el = P.seguro.elemento, nome = el('strong'), resto = el('span');
    var botoes = P.comandos.FUNCOES.map(function (f) {
      var b = el('button', { atributos: { type: 'button', title: f[2] } }, [el('b', { texto: f[0] }), el('span', { texto: ' ' + f[1] })]);
      b.addEventListener('click', function () { P.acoes.executar({ acao: f[3], ativo: ler() }); });
      return b;
    });
    area.replaceChildren(el('p', {}, [nome, resto]), el('div', { classe: 'ativo-funcoes', atributos: { role: 'group', 'aria-label': 'Funções do ativo' } }, botoes));
    function mostrar(a) {
      nome.textContent = a.codigo;
      resto.textContent = a.nome;
      botoes.forEach(function (b, n) { b.hidden = P.comandos.FUNCOES[n][4] && !a.empresa; });
    }
    ouvintes.push(mostrar);
    mostrar(ler());
    area.hidden = false;
  }

  P.ativo = { atual: ler, definir: definir, aoMudar: function (f) { ouvintes.push(f); }, termos: termos, cita: cita, montarFaixa: montarFaixa };
})(typeof window !== 'undefined' ? window : globalThis);
