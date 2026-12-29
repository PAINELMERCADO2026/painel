/* Barra de comandos, ajuda, avisos e tela cheia. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};

  var HISTORICO = 20;

  function ligarBarra(campo, lista, recado) {
    var el = P.seguro.elemento, itens = [], escolhido = -1, posicao = -1;
    // Últimos comandos que funcionaram, do mais novo para o mais antigo. Ficam só neste navegador.
    var historico = P.preferencias.ler('historico', [], function (l) {
      return Array.isArray(l) && l.length <= HISTORICO && l.every(function (t) { return typeof t === 'string' && t.length > 0 && t.length <= 80; });
    }).slice();
    document.addEventListener('painel:apagado', function () { historico = []; });
    function lembrar(texto) {
      var t = P.ativos.normal(texto);
      historico = [t].concat(historico.filter(function (x) { return x !== t; })).slice(0, HISTORICO);
      P.preferencias.gravar('historico', historico);
    }
    // passo 1 volta no tempo, -1 avança. Devolve false se não há para onde ir.
    function navegar(passo) {
      var n = posicao + passo;
      if (n < -1 || n >= historico.length) return posicao >= 0;
      posicao = n;
      campo.value = n < 0 ? '' : historico[n];
      if (n < 0) mostrar(); else fechar();
      campo.setSelectionRange(campo.value.length, campo.value.length);
      return true;
    }

    function fechar() {
      lista.hidden = true;
      itens = [];
      escolhido = -1;
      campo.setAttribute('aria-expanded', 'false');
      campo.removeAttribute('aria-activedescendant');
    }
    function marcar(n) {
      escolhido = n;
      Array.from(lista.children).forEach(function (li, k) { li.setAttribute('aria-selected', String(k === n)); });
      if (n >= 0) { campo.setAttribute('aria-activedescendant', 'sug-' + n); lista.children[n].scrollIntoView({ block: 'nearest' }); } else campo.removeAttribute('aria-activedescendant');
    }
    function mostrar() {
      itens = P.comandos.sugerir(campo.value);
      lista.replaceChildren.apply(lista, itens.map(function (s, n) {
        var li = el('li', { atributos: { role: 'option', id: 'sug-' + n, 'aria-selected': 'false' } }, [el('strong', { texto: s.texto }), el('span', { texto: s.explicacao })]);
        li.addEventListener('mousedown', function (e) { e.preventDefault(); usar(s.texto); });
        return li;
      }));
      lista.hidden = !itens.length;
      campo.setAttribute('aria-expanded', String(!!itens.length));
      marcar(-1);
    }
    function usar(texto) {
      // Comando que pede ativo: completa e espera o resto.
      var c = P.comandos.COMANDOS.filter(function (x) { return x[0] === texto && x[1] === 'ativo'; })[0];
      if (c) { campo.value = texto + ' '; campo.focus(); mostrar(); return; }
      executar(texto);
    }
    function executar(texto) {
      var r = P.comandos.interpretar(texto);
      fechar();
      recado.replaceChildren();
      if (r.erro) {
        var b = el('button', { classe: 'com-sugestao', texto: r.sugestao, atributos: { type: 'button' } });
        b.addEventListener('click', function () { usar(r.sugestao); });
        recado.append(r.erro + ' Tente: ', b);
        campo.focus();
        campo.select();
        return;
      }
      lembrar(texto);
      posicao = -1;
      campo.value = '';
      campo.blur();
      P.acoes.executar(r);
    }

    campo.addEventListener('input', function () { posicao = -1; recado.replaceChildren(); mostrar(); });
    campo.addEventListener('focus', mostrar);
    campo.addEventListener('blur', function () { posicao = -1; fechar(); });
    campo.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        // Campo vazio, ou já no histórico: as setas andam pelos últimos comandos.
        if (escolhido < 0 && (posicao >= 0 || (e.key === 'ArrowUp' && !campo.value)) && navegar(e.key === 'ArrowUp' ? 1 : -1)) return;
        if (lista.hidden) mostrar();
        if (itens.length) marcar(e.key === 'ArrowDown' ? (escolhido + 1) % itens.length : (escolhido <= 0 ? itens.length : escolhido) - 1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (escolhido >= 0) usar(itens[escolhido].texto); else executar(campo.value);
      } else if (e.key === 'Tab' && escolhido >= 0) {
        e.preventDefault();
        campo.value = itens[escolhido].texto + ' ';
        mostrar();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        campo.value = '';
        recado.replaceChildren();
        campo.blur();
      }
    });
    document.addEventListener('keydown', function (e) {
      var digitando = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable;
      var livre = !digitando && !e.ctrlKey && !e.metaKey && !e.altKey && umaTecla();
      if (livre && /^[0-9]$/.test(e.key) && !document.querySelector('dialog[open]')) {
        var tecla = document.querySelector('#teclas button[data-tecla="' + e.key + '"]');
        if (tecla) { e.preventDefault(); tecla.click(); }
        return;
      }
      var atalho = (e.key === '/' && livre) || ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k');
      if (!atalho || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      campo.focus();
    });
  }

  // Quem usa voz ou esbarra no teclado pode desligar os atalhos de uma tecla só.
  function umaTecla() { return P.preferencias.ler('uma-tecla', true, function (v) { return typeof v === 'boolean'; }); }

  function ajuda() {
    var el = P.seguro.elemento, d = document.getElementById('ajuda');
    if (!d.firstChild) {
      var fechar = el('button', { classe: 'botao', texto: 'Fechar', atributos: { type: 'button' } });
      fechar.addEventListener('click', function () { d.close(); });
      var marca = el('input', { atributos: { type: 'checkbox', id: 'uma-tecla' } });
      marca.checked = umaTecla();
      marca.addEventListener('change', function () { P.preferencias.gravar('uma-tecla', marca.checked); });
      var linhas = [['PETR4', '', 'Digite o código ou o nome de um ativo para abrir o gráfico']]
        .concat(P.comandos.FUNCOES.map(function (f) { return ['PETR4 ' + f[0], '', f[2] + '. Só ' + f[0] + ' usa o ativo do topo']; }))
        .concat([['NYSE:F', '', 'Abre qualquer ação, mesmo fora das listas: a bolsa, dois pontos e o código. Bolsas: NYSE, NASDAQ, EURONEXT, XETR, BME, MIL, SIX e BMFBOVESPA']], P.comandos.COMANDOS);
      d.append(el('h2', { texto: 'Comandos', atributos: { id: 'ajuda-titulo' } }),
        el('p', { texto: 'Abra a barra com / ou Ctrl+K. Esc fecha. Com a barra vazia, a seta para cima traz os últimos comandos. Os números de 0 a 9 abrem os blocos, como mostram os botões do topo. Se o atalho não responder, clique fora do gráfico antes: os componentes do TradingView prendem o teclado.' }),
        el('label', { classe: 'ajuda-opcao' }, [marca, el('span', { texto: ' Usar atalhos de uma tecla: / e números' })]),
        el('table', {}, [el('tbody', {}, linhas.map(function (c) {
          return el('tr', {}, [el('th', { texto: c[0] + (c[1] === 'ativo' ? ' PETR4' : ''), atributos: { scope: 'row' } }), el('td', { texto: c[2] })]);
        }))]), fechar);
    }
    d.showModal();
  }

  function avisar(texto) {
    var el = P.seguro.elemento, area = document.getElementById('avisos');
    var fechar = el('button', { classe: 'botao', texto: 'Entendi', atributos: { type: 'button' } });
    var a = el('div', { classe: 'aviso' }, [el('p', { texto: texto }), fechar]);
    fechar.addEventListener('click', function () { a.remove(); });
    while (area.children.length > 4) area.firstChild.remove();
    area.appendChild(a);
  }

  function telaCheia() {
    var p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen ? document.documentElement.requestFullscreen() : Promise.reject();
    p.catch(function () { avisar('Este navegador não permitiu a tela cheia.'); });
  }

  P.barra = { ligar: ligarBarra, ajuda: ajuda, avisar: avisar, telaCheia: telaCheia };
})(typeof window !== 'undefined' ? window : globalThis);
