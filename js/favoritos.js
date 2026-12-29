/* Lista de favoritos, guardada só no navegador. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var MAXIMO = 30, ouvintes = [], lista = null;

  // Só códigos do catálogo, sem repetição, até 30. Qualquer outra coisa é recusada.
  function valida(l) {
    return Array.isArray(l) && l.length <= MAXIMO && l.every(function (c) { return typeof c === 'string' && c.length <= 20 && P.ativos.lista.some(function (a) { return a.codigo === c; }); }) &&
      new Set(l).size === l.length;
  }
  function atual() {
    if (!lista) lista = P.preferencias.ler('favoritos', [], valida).slice();
    return lista;
  }
  function mudar(nova) {
    lista = nova;
    P.preferencias.gravar('favoritos', nova);
    ouvintes.forEach(function (f) { f(nova); });
  }

  /* Devolve 'incluido', 'removido' ou 'cheio'. */
  function alternar(codigo) {
    var l = atual();
    if (l.indexOf(codigo) >= 0) { mudar(l.filter(function (c) { return c !== codigo; })); return 'removido'; }
    if (l.length >= MAXIMO) return 'cheio';
    mudar(l.concat(codigo));
    return 'incluido';
  }
  function mover(codigo, passo) {
    var l = atual().slice(), de = l.indexOf(codigo), para = de + passo;
    if (de < 0 || para < 0 || para >= l.length) return;
    l.splice(para, 0, l.splice(de, 1)[0]);
    mudar(l);
  }
  function exportar() { return JSON.stringify({ painel: 'painel-de-mercado', versao: 1, favoritos: atual() }, null, 2) + '\n'; }

  /* Devolve null se deu certo, ou o motivo da recusa. A lista atual só muda se o arquivo inteiro for válido. */
  function importar(texto) {
    var d;
    if (typeof texto !== 'string' || texto.length > 5000) return 'O arquivo é grande demais.';
    try { d = JSON.parse(texto); } catch (erro) { return 'O arquivo não é um JSON válido.'; }
    if (!d || typeof d !== 'object' || d.painel !== 'painel-de-mercado' || d.versao !== 1) return 'O arquivo não é uma lista de favoritos deste painel.';
    if (!valida(d.favoritos)) return 'O arquivo tem ativos desconhecidos, repetidos ou mais de ' + MAXIMO + ' itens.';
    mudar(d.favoritos.slice());
    return null;
  }

  function montar(bloco) {
    var el = P.seguro.elemento, editando = false, tv = null, foco = null;
    var recado = el('p', { classe: 'fer-recado', atributos: { role: 'status' } });
    var editar = el('button', { classe: 'botao', texto: 'Organizar', atributos: { type: 'button', 'aria-pressed': 'false' } });
    editar.addEventListener('click', function () { editando = !editando; mostrar(); });
    var salvar = el('button', { classe: 'botao', texto: 'Exportar', atributos: { type: 'button' } });
    salvar.addEventListener('click', function () { P.seguro.baixar('favoritos.json', 'application/json', exportar()); });
    var arquivo = el('input', { classe: 'fer-arquivo', atributos: { type: 'file', accept: '.json,application/json', id: 'importar-favoritos' } });
    arquivo.addEventListener('change', function () {
      var f = arquivo.files[0];
      if (!f) return;
      if (f.size > 5000) { recado.textContent = 'O arquivo é grande demais.'; arquivo.value = ''; return; }
      f.text().then(function (t) {
        var motivo = importar(t);
        recado.textContent = motivo ? motivo + ' Nada foi alterado.' : 'Favoritos importados.';
      }, function () { recado.textContent = 'Não foi possível ler o arquivo.'; });
      arquivo.value = '';
    });
    bloco.barra.replaceChildren(el('div', { classe: 'fer-botoes' }, [editar, salvar, arquivo, el('label', { classe: 'botao', texto: 'Importar', atributos: { for: 'importar-favoritos' } })]), recado);
    bloco.barra.hidden = false;

    function linha(codigo, n, total) {
      var a = P.ativos.achar(codigo);
      function botao(texto, rotulo, acao, desligado) {
        var b = el('button', { texto: texto, atributos: { type: 'button', 'aria-label': rotulo + ' ' + a.nome, 'data-foco': rotulo + codigo } });
        b.disabled = desligado;
        b.addEventListener('click', function () { foco = rotulo + codigo; acao(); });
        return b;
      }
      return el('li', {}, [
        botao(codigo, 'Abrir', function () { P.acoes.abrirAtivo(a); }), el('span', { texto: a.nome }), el('span', { classe: 'fer-suave', texto: a.atraso }),
        el('span', { classe: 'fer-ordem' }, [botao('↑', 'Subir', function () { mover(codigo, -1); }, n === 0), botao('↓', 'Descer', function () { mover(codigo, 1); }, n === total - 1),
          botao('×', 'Remover', function () { alternar(codigo); }, false)])
      ]);
    }

    function mostrar() {
      var l = atual();
      if (tv) { tv.parar(); tv = null; }
      editar.setAttribute('aria-pressed', String(editando));
      editar.textContent = editando ? 'Ver cotações' : 'Organizar';
      if (!l.length) {
        bloco.definirEstado('vazio', { fonte: 'seu navegador', mensagem: 'Nenhum favorito ainda', detalhe: 'Use a estrela no gráfico ou digite FAV PETR4 na barra de comandos.' });
      } else if (editando) {
        bloco.definirEstado('dados', { fonte: 'seu navegador', notaHorario: l.length + ' de ' + MAXIMO,
          conteudo: el('ul', { classe: 'fer-lista' }, l.map(function (c, n) { return linha(c, n, l.length); })) });
        var alvo = foco && bloco.elemento.querySelector('[data-foco="' + foco + '"]');
        if (alvo && alvo.disabled) alvo = alvo.parentNode.querySelector('button:not(:disabled)');
        if (alvo) alvo.focus();
      } else {
        // O selo fica de fora porque o atraso muda de um ativo para outro: o componente marca cada um.
        tv = P.tradingview.lista(bloco, { nome: 'Favoritos', itens: l.map(function (c) { var a = P.ativos.achar(c); return { nome: a.nome, simbolo: a.tv }; }) });
      }
      foco = null;
    }
    ouvintes.push(mostrar);
    document.addEventListener('painel:apagado', function () { lista = []; ouvintes.forEach(function (f) { f(lista); }); });
    mostrar();
  }

  P.favoritos = { montar: montar, atual: atual, alternar: alternar, mover: mover, exportar: exportar, importar: importar, valida: valida, aoMudar: function (f) { ouvintes.push(f); } };
})(typeof window !== 'undefined' ? window : globalThis);
