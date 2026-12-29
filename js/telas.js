/* Telas montáveis: mover, medir, esconder e ampliar blocos. Tudo fica só no navegador.
   Só em telas a partir de 768 px: no celular valem as abas. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var MAXIMO = 6, NOME = 30, ARQUIVO = 20000;
  var LARGURAS = [['4', 'Um terço'], ['6', 'Metade'], ['8', 'Dois terços'], ['12', 'Inteira']];
  var ALTURAS = [['2', 'Baixa'], ['3', 'Média'], ['4', 'Alta']]; // em degraus de 160 px: duas baixas empilhadas igualam uma alta
  var DENSIDADES = [['compacta', 'Compacta'], ['normal', 'Normal'], ['confortavel', 'Confortável']];
  var IDS = ['faixa', 'noticias', 'manchetes', 'eua', 'europa', 'brasil', 'mundo', 'moedas', 'grafico', 'indicadores', 'calendario', 'favoritos', 'alertas', 'conversor', 'mapa'];

  // 'grafico:8:4' é bloco, largura e altura. O que não está na lista fica escondido.
  function modelo(texto) { return texto.split(' ').map(function (x) { return x.split(':'); }); }
  var PRONTAS = [
    { id: 'padrao', nome: 'Padrão', blocos: modelo('faixa:12:2 noticias:8:3 manchetes:4:3 eua:6:3 europa:6:3 brasil:4:4 grafico:8:4 mundo:4:3 moedas:4:3 calendario:4:3 indicadores:12:3 favoritos:4:2 alertas:4:2 conversor:4:2 mapa:12:4') },
    { id: 'abertura', nome: 'Abertura', blocos: modelo('faixa:12:2 noticias:8:3 calendario:4:3 grafico:8:4 brasil:4:4 eua:6:3 indicadores:6:3') },
    { id: 'brasil', nome: 'Brasil', blocos: modelo('faixa:12:2 brasil:4:4 grafico:8:4 noticias:8:3 calendario:4:3 indicadores:8:3 moedas:4:3') },
    { id: 'europa', nome: 'Europa', blocos: modelo('faixa:12:2 europa:6:4 grafico:6:4 manchetes:4:3 moedas:4:3 calendario:4:3') }
  ];

  function opcao(lista, v) { return lista.some(function (x) { return x[0] === v; }); }
  function valeBlocos(l) {
    var vistos = {};
    return Array.isArray(l) && l.length > 0 && l.length <= IDS.length && l.every(function (b) {
      if (!Array.isArray(b) || b.length !== 3 || IDS.indexOf(b[0]) < 0 || vistos['b' + b[0]] || !opcao(LARGURAS, b[1]) || !opcao(ALTURAS, b[2])) return false;
      return (vistos['b' + b[0]] = true);
    });
  }
  function valeNome(n) { return typeof n === 'string' && n.length > 0 && n.length <= NOME && P.seguro.textoLimpo(n) === n; }
  function valeMinhas(l) {
    var ids = {};
    return Array.isArray(l) && l.length <= MAXIMO && l.every(function (t) {
      if (!t || typeof t !== 'object' || !/^t\d{1,15}$/.test(t.id) || ids[t.id] || !valeNome(t.nome) || !valeBlocos(t.blocos)) return false;
      return (ids[t.id] = true);
    });
  }
  function copia(blocos) { return blocos.map(function (b) { return b.slice(); }); }

  /* Lê um arquivo exportado. Devolve { erro } ou { telas: [{ nome, blocos }] }. */
  function lerArquivo(texto) {
    var d;
    if (typeof texto !== 'string' || texto.length > ARQUIVO) return { erro: 'O arquivo é grande demais.' };
    try { d = JSON.parse(texto); } catch (erro) { return { erro: 'O arquivo não é um JSON válido.' }; }
    if (!d || typeof d !== 'object' || d.painel !== 'painel-de-mercado' || d.versao !== 1 || !Array.isArray(d.telas)) return { erro: 'O arquivo não tem telas deste painel.' };
    if (!d.telas.length || d.telas.length > MAXIMO || !d.telas.every(function (t) { return t && valeNome(t.nome) && valeBlocos(t.blocos); })) return { erro: 'O arquivo tem telas inválidas.' };
    return { telas: d.telas.map(function (t) { return { nome: t.nome, blocos: copia(t.blocos) }; }) };
  }

  // Move sem recarregar o quadro onde o navegador permite. No Safari, o quadro recarrega.
  function levar(pai, no, antes) { if (pai.moveBefore) pai.moveBefore(no, antes); else pai.insertBefore(no, antes); }
  function ordenar(pai, filhos) {
    var ref = null;
    for (var i = filhos.length - 1; i >= 0; i--) {
      if (filhos[i].parentNode !== pai || filhos[i].nextElementSibling !== ref) levar(pai, filhos[i], ref);
      ref = filhos[i];
    }
  }

  function montar(area, painelEdicao) {
    var el = P.seguro.elemento, principal = document.getElementById('conteudo'), larga = raiz.matchMedia('(min-width: 768px)');
    var html = document.documentElement, fixa = document.getElementById('barra-fixa');
    var minhas = P.preferencias.ler('telas', [], valeMinhas).map(function (t) { return { id: t.id, nome: t.nome, blocos: copia(t.blocos) }; });
    var atual = P.preferencias.ler('tela', 'padrao', function (v) { return typeof v === 'string' && !!achar(v); });
    var editando = false, ampliado = null, arrastado = null, monitor = false, trava = null, partes = {};
    var ids = IDS.filter(function (id) { return !!P.blocos[id]; });

    // Guarda o lugar original de cada bloco, para o Padrão voltar exatamente como era.
    var casas = [principal].concat(Array.from(principal.querySelectorAll('.dupla, .colunas, .coluna, .ferramentas'))).map(function (pai) {
      return { pai: pai, filhos: Array.from(pai.children) };
    });
    var caixas = Array.from(principal.children).filter(function (n) { return n.tagName === 'DIV'; });
    var outros = Array.from(principal.children).filter(function (n) { return n.tagName === 'NOSCRIPT'; });

    function achar(id) { return PRONTAS.concat(minhas).filter(function (t) { return t.id === id; })[0] || null; }
    function minha() { return minhas.filter(function (t) { return t.id === atual; })[0] || null; }
    function titulo(id) { return P.blocos[id].elemento.querySelector('h2').textContent; }
    function secao(id) { return P.blocos[id].elemento; }
    function guardar() {
      if (!P.preferencias.gravar('telas', minhas)) recado.textContent = 'O navegador não permitiu salvar. A tela vale só até você fechar.';
    }
    function botao(texto, rotulo, acao, classe) {
      var b = el('button', { classe: classe, texto: texto, atributos: { type: 'button' } });
      if (rotulo) { b.setAttribute('aria-label', rotulo); b.title = rotulo; }
      b.addEventListener('click', acao);
      return b;
    }
    function escolha(rotulo, lista, acao) {
      var s = el('select', { atributos: { 'aria-label': rotulo } }, lista.map(function (o) { var x = el('option', { texto: o[1] }); x.value = o[0]; return x; }));
      s.addEventListener('change', function () { acao(s.value); });
      return s;
    }

    /* Arruma os blocos conforme a tela escolhida. */
    function arrumar() {
      var t = achar(atual), livre = larga.matches && atual !== 'padrao';
      principal.classList.toggle('montada', livre);
      if (!livre) casas.forEach(function (c) { ordenar(c.pai, c.filhos); });
      else ordenar(principal, outros.concat(t.blocos.filter(function (b) { return ids.indexOf(b[0]) >= 0; }).map(function (b) { return secao(b[0]); }), caixas));
      ids.forEach(function (id) {
        var b = t.blocos.filter(function (x) { return x[0] === id; })[0], s = secao(id);
        s.classList.toggle('escondido', livre && !b);
        if (livre && b) { s.setAttribute('data-largura', b[1]); s.setAttribute('data-altura', b[2]); } else { s.removeAttribute('data-largura'); s.removeAttribute('data-altura'); }
      });
      html.classList.toggle('organizando', editando);
      atualizarControles();
    }

    // Ampliar
    function medir() {
      html.style.setProperty('--fixo', Math.ceil(fixa.offsetHeight) + 4 + 'px');
      if (ampliado) html.style.setProperty('--topo-ampliado', Math.max(0, Math.round(fixa.getBoundingClientRect().bottom)) + 'px');
    }
    function ampliar(id) {
      if (!larga.matches || !P.blocos[id]) return false;
      if (editando) organizar(false);
      var volta = ampliado ? ampliado.rolagem : raiz.scrollY;
      if (ampliado) soltar();
      ampliado = { id: id, rolagem: volta };
      raiz.scrollTo({ top: 0, behavior: 'instant' });
      secao(id).classList.add('ampliado');
      html.classList.add('com-ampliado');
      // O que está atrás não recebe foco nem leitura de tela.
      ids.forEach(function (x) { secao(x).inert = x !== id; });
      document.querySelector('.rodape').inert = true;
      medir();
      atualizarControles();
      return true;
    }
    function soltar() {
      secao(ampliado.id).classList.remove('ampliado');
      html.classList.remove('com-ampliado');
      ids.forEach(function (x) { secao(x).inert = false; });
      document.querySelector('.rodape').inert = false;
    }
    function reduzir() {
      if (!ampliado) return;
      var a = ampliado;
      soltar();
      ampliado = null;
      atualizarControles();
      raiz.scrollTo({ top: a.rolagem, behavior: 'instant' });
      if (secao(a.id).classList.contains('escondido')) document.getElementById('conteudo').focus({ preventScroll: true });
      else partes[a.id].ampliar.focus({ preventScroll: true });
    }
    /* Um comando pediu este bloco. Com um bloco ampliado, troca por ele; se estiver escondido, abre ampliado. */
    function mostrar(id) {
      if (!larga.matches || !P.blocos[id]) return false;
      if ((ampliado && ampliado.id !== id) || (!ampliado && secao(id).classList.contains('escondido'))) return ampliar(id);
      return !!ampliado;
    }

    // Organizar
    function mudar(acao, texto) {
      var t = minha();
      if (!t) return;
      acao(t.blocos);
      guardar();
      arrumar();
      recado.textContent = texto(t.blocos);
    }
    function onde(l, id) { return l.map(function (b) { return b[0]; }).indexOf(id); }
    function posicao(id) { return function (l) { return titulo(id) + ': posição ' + (onde(l, id) + 1) + ' de ' + l.length + '.'; }; }
    function passo(id, n, foco) {
      mudar(function (l) { var i = onde(l, id), j = i + n; if (j >= 0 && j < l.length) l.splice(j, 0, l.splice(i, 1)[0]); }, posicao(id));
      var b = partes[id][foco].disabled ? partes[id][foco === 'antes' ? 'depois' : 'antes'] : partes[id][foco];
      b.focus({ preventScroll: true });
      secao(id).scrollIntoView({ block: 'nearest' });
    }
    function soltarSobre(id, alvo, depois) {
      if (id === alvo) return;
      mudar(function (l) { var b = l.splice(onde(l, id), 1)[0]; l.splice(onde(l, alvo) + (depois ? 1 : 0), 0, b); }, posicao(id));
    }
    function esconder(id) {
      if (minha().blocos.length < 2) { recado.textContent = 'A tela precisa de pelo menos um bloco.'; return; }
      mudar(function (l) { l.splice(onde(l, id), 1); }, function () { return titulo(id) + ' foi escondido. Para trazer de volta, use a lista acima.'; });
      var b = escondidos.querySelector('button');
      if (b) b.focus({ preventScroll: true });
    }
    function trazer(id) {
      mudar(function (l) { l.push([id, '4', '3']); }, posicao(id));
      secao(id).scrollIntoView({ block: 'center' });
      partes[id].antes.focus({ preventScroll: true });
    }
    function novoId() { var n = Date.now(); while (achar('t' + n)) n++; return 't' + n; }
    function nomeLivre(base) {
      var n = 1, usados = PRONTAS.concat(minhas).map(function (t) { return t.nome; });
      while (usados.indexOf(base + ' ' + n) >= 0) n++;
      return base + ' ' + n;
    }
    function organizar(liga) {
      if (liga && !larga.matches) return;
      if (liga && ampliado) reduzir();
      // As telas prontas não mudam: organizar uma delas cria uma cópia sua.
      if (liga && !minha()) {
        if (minhas.length >= MAXIMO) { P.barra.avisar('Você já tem ' + MAXIMO + ' telas. Escolha uma delas em Tela, clique em Organizar e apague a que não usa.'); return; }
        var t = { id: novoId(), nome: nomeLivre('Minha tela'), blocos: copia(achar(atual).blocos) };
        minhas.push(t);
        atual = t.id;
        P.preferencias.gravar('tela', atual);
        guardar();
      }
      editando = liga;
      recado.textContent = '';
      desistir();
      arrumar();
      if (liga) nome.focus({ preventScroll: true }); else btOrganizar.focus({ preventScroll: true });
    }
    function abrir(id) {
      if (!achar(id)) return false;
      if (ampliado) reduzir();
      atual = id;
      editando = false;
      P.preferencias.gravar('tela', id);
      arrumar();
      return true;
    }
    function abrirPorNome(texto) {
      var t = P.ativos.normal(texto), todas = PRONTAS.concat(minhas);
      var a = todas.filter(function (x) { return P.ativos.normal(x.nome) === t; })[0] || todas.filter(function (x) { return P.ativos.normal(x.nome).indexOf(t) === 0; })[0];
      if (!a) { P.barra.avisar('Tela não encontrada: ' + texto + '. Você tem: ' + todas.map(function (x) { return x.nome; }).join(', ') + '.'); return; }
      if (!larga.matches) { P.barra.avisar('As telas montáveis funcionam em telas maiores. No celular, use as abas.'); return; }
      abrir(a.id);
      raiz.scrollTo({ top: 0 });
    }

    // Monitor: tela cheia, sem botões, com a tela do computador acesa enquanto o navegador deixar.
    function acender() {
      if (!monitor || document.hidden || !raiz.navigator.wakeLock) return;
      raiz.navigator.wakeLock.request('screen').then(function (t) { if (monitor) trava = t; else t.release(); }, function () {});
    }
    function ligarMonitor(liga) {
      if (liga === monitor) return;
      monitor = liga;
      if (liga && editando) organizar(false);
      html.classList.toggle('monitor', liga);
      sair.hidden = !liga;
      if (liga) {
        if (!document.fullscreenElement && html.requestFullscreen) html.requestFullscreen().catch(function () {});
        acender();
        sair.focus({ preventScroll: true });
      } else {
        if (trava) { trava.release().catch(function () {}); trava = null; }
        if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
        btMonitor.focus({ preventScroll: true });
      }
      medir();
    }

    // Controles do topo
    var selTela = escolha('Tela', [], abrir);
    var btOrganizar = botao('Organizar', '', function () { organizar(!editando); });
    var selDensidade = escolha('Densidade', DENSIDADES, function (v) { P.preferencias.gravar('densidade', v); densidade(v); });
    var btMonitor = botao('Monitor', '', function () { ligarMonitor(true); });
    var sair = botao('Sair do monitor', '', function () { ligarMonitor(false); }, 'telas-sair');
    sair.hidden = true;
    area.replaceChildren(el('label', {}, [el('span', { texto: 'Tela' }), selTela]), btOrganizar, el('label', {}, [el('span', { texto: 'Densidade' }), selDensidade]), btMonitor);
    fixa.appendChild(sair);

    function densidade(v) { selDensidade.value = v; html.setAttribute('data-densidade', v); medir(); }

    // Painel de edição
    var recado = el('p', { classe: 'org-recado', atributos: { role: 'status' } });
    var nome = el('input', { atributos: { type: 'text', maxlength: String(NOME), 'aria-label': 'Nome da tela' } });
    nome.addEventListener('change', function () {
      var t = minha(), n = P.seguro.textoLimpo(nome.value, NOME);
      if (!t) return;
      if (!valeNome(n)) { nome.value = t.nome; recado.textContent = 'Escreva um nome com até ' + NOME + ' letras.'; return; }
      t.nome = n;
      guardar();
      atualizarControles();
      recado.textContent = 'Nome salvo.';
    });
    var escondidos = el('div', { classe: 'org-escondidos' });
    var certeza = false;
    var apagar = botao('Apagar esta tela', '', function () {
      // Dois cliques: apagar não tem volta.
      if (!certeza) { certeza = true; apagar.textContent = 'Clique de novo para apagar'; return; }
      var antiga = minha().nome;
      minhas = minhas.filter(function (t) { return t.id !== atual; });
      guardar();
      abrir('padrao');
      P.barra.avisar('A tela ' + antiga + ' foi apagada.');
      selTela.focus({ preventScroll: true });
    }, 'botao');
    function desistir() { certeza = false; apagar.textContent = 'Apagar esta tela'; }
    apagar.addEventListener('blur', desistir);
    var salvar = botao('Exportar telas', '', function () {
      P.seguro.baixar('telas-do-painel.json', 'application/json', JSON.stringify({ painel: 'painel-de-mercado', versao: 1, telas: minhas.map(function (t) { return { nome: t.nome, blocos: t.blocos }; }) }, null, 1) + '\n');
    }, 'botao');
    var arquivo = el('input', { classe: 'fer-arquivo', atributos: { type: 'file', accept: '.json,application/json', id: 'importar-telas' } });
    arquivo.addEventListener('change', function () {
      var f = arquivo.files[0];
      if (!f) return;
      if (f.size > ARQUIVO) { recado.textContent = 'O arquivo é grande demais.'; arquivo.value = ''; return; }
      f.text().then(function (texto) {
        var r = lerArquivo(texto);
        if (!r.erro && minhas.length + r.telas.length > MAXIMO) r = { erro: 'Não cabem: o limite é de ' + MAXIMO + ' telas e você já tem ' + minhas.length + '.' };
        if (r.erro) { recado.textContent = r.erro + ' Nada foi alterado.'; return; }
        r.telas.forEach(function (t) { minhas.push({ id: novoId(), nome: api.nomes().indexOf(t.nome) < 0 ? t.nome : nomeLivre(t.nome.slice(0, NOME - 3)), blocos: t.blocos }); });
        guardar();
        atualizarControles();
        recado.textContent = r.telas.length === 1 ? '1 tela importada. Escolha em Tela.' : r.telas.length + ' telas importadas. Escolha em Tela.';
      }, function () { recado.textContent = 'Não foi possível ler o arquivo.'; });
      arquivo.value = '';
    });
    painelEdicao.replaceChildren(el('div', { classe: 'org-linha' }, [el('label', {}, [el('span', { texto: 'Nome' }), nome]), botao('Concluir', '', function () { organizar(false); }, 'botao org-concluir'), apagar, salvar,
      arquivo, el('label', { classe: 'botao', texto: 'Importar telas', atributos: { for: 'importar-telas' } })]),
    el('p', { classe: 'org-dica', texto: 'Arraste um bloco pelo título ou use as setas dele. As mudanças são salvas na hora.' }), escondidos, recado);

    // Controles de cada bloco
    ids.forEach(function (id) {
      var s = secao(id), topo = s.querySelector('.bloco-topo'), n = titulo(id), p = partes[id] = {};
      p.antes = botao('←', 'Mover para trás: ' + n, function () { passo(id, -1, 'antes'); });
      p.depois = botao('→', 'Mover para a frente: ' + n, function () { passo(id, 1, 'depois'); });
      function medida(k) { return function (v) { mudar(function (l) { l[onde(l, id)][k] = v; }, function () { return n + ': tamanho salvo.'; }); }; }
      p.largura = escolha('Largura: ' + n, LARGURAS, medida(1));
      p.altura = escolha('Altura: ' + n, ALTURAS, medida(2));
      p.altura.hidden = id === 'faixa';
      p.editar = el('div', { classe: 'bloco-editar', atributos: { hidden: '' } }, [p.antes, p.depois, p.largura, p.altura, botao('×', 'Esconder: ' + n, function () { esconder(id); })]);
      p.ampliar = botao('⤢', '', function () { if (ampliado) reduzir(); else { ampliar(id); p.ampliar.focus({ preventScroll: true }); } }, 'bloco-ampliar');
      topo.append(p.editar, p.ampliar);
      topo.addEventListener('dragstart', function (e) {
        if (!editando) { e.preventDefault(); return; }
        arrastado = id;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', n);
        s.classList.add('arrastado');
      });
      topo.addEventListener('dragend', function () { arrastado = null; s.classList.remove('arrastado'); limparAlvos(); });
      function lado(e) { var r = s.getBoundingClientRect(); return s.getAttribute('data-largura') === '12' ? e.clientY > r.top + r.height / 2 : e.clientX > r.left + r.width / 2; }
      s.addEventListener('dragover', function (e) {
        if (!arrastado) return;
        e.preventDefault();
        limparAlvos();
        if (arrastado !== id) s.classList.add(lado(e) ? 'alvo-depois' : 'alvo-antes');
      });
      s.addEventListener('drop', function (e) {
        if (!arrastado) return;
        e.preventDefault();
        soltarSobre(arrastado, id, lado(e));
      });
    });
    function limparAlvos() { ids.forEach(function (x) { secao(x).classList.remove('alvo-antes', 'alvo-depois'); }); }

    function atualizarControles() {
      var t = achar(atual), usados = t.blocos.map(function (b) { return b[0]; });
      selTela.replaceChildren.apply(selTela, PRONTAS.concat(minhas).map(function (x) { var o = el('option', { texto: x.nome }); o.value = x.id; return o; }));
      selTela.value = atual;
      btOrganizar.setAttribute('aria-pressed', String(editando));
      painelEdicao.hidden = !editando;
      if (editando) nome.value = t.nome;
      ids.forEach(function (id) {
        var p = partes[id], i = usados.indexOf(id), cheio = !!ampliado && ampliado.id === id;
        p.editar.hidden = !editando;
        secao(id).querySelector('.bloco-topo').draggable = editando;
        if (i >= 0) { p.largura.value = t.blocos[i][1]; p.altura.value = t.blocos[i][2]; p.antes.disabled = i === 0; p.depois.disabled = i === usados.length - 1; }
        var r = (cheio ? 'Voltar ao tamanho normal: ' : 'Ampliar: ') + titulo(id);
        p.ampliar.textContent = cheio ? '✕ Fechar' : '⤢';
        p.ampliar.setAttribute('aria-label', r);
        p.ampliar.title = r;
        p.ampliar.hidden = editando;
      });
      var fora = ids.filter(function (id) { return usados.indexOf(id) < 0; });
      escondidos.hidden = !fora.length;
      escondidos.replaceChildren.apply(escondidos, [el('span', { texto: 'Escondidos:' })].concat(fora.map(function (id) { return botao('+ ' + titulo(id), 'Trazer de volta: ' + titulo(id), function () { trazer(id); }); })));
      medir();
    }

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (ampliado) reduzir(); else if (editando) organizar(false); else if (monitor) ligarMonitor(false);
    });
    document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement) ligarMonitor(false); medir(); });
    document.addEventListener('visibilitychange', acender);
    document.addEventListener('painel:apagado', function () { if (ampliado) reduzir(); minhas = []; atual = 'padrao'; editando = false; arrumar(); densidade('normal'); });
    larga.addEventListener('change', function () { if (!larga.matches) { if (ampliado) reduzir(); editando = false; } arrumar(); });
    raiz.addEventListener('resize', medir);
    if (raiz.ResizeObserver) new ResizeObserver(medir).observe(fixa);

    densidade(P.preferencias.ler('densidade', 'normal', function (v) { return opcao(DENSIDADES, v); }));
    arrumar();
    area.hidden = false;

    api.mostrar = mostrar;
    api.abrirPorNome = abrirPorNome;
    api.organizar = function () { if (larga.matches) organizar(true); else P.barra.avisar('Organizar a tela só funciona em telas maiores.'); };
    api.monitor = function () { ligarMonitor(!monitor); };
    api.ampliar = function (texto) {
      var t = P.ativos.normal(texto || 'grafico');
      var id = ids.filter(function (x) { return x.toUpperCase() === t; })[0] || ids.filter(function (x) { return P.ativos.normal(titulo(x)).indexOf(t) >= 0; })[0];
      if (!id) P.barra.avisar('Bloco não encontrado: ' + texto + '.');
      else if (!ampliar(id)) P.barra.avisar('Ampliar só funciona em telas maiores.');
      else partes[id].ampliar.focus({ preventScroll: true });
    };
    api.nomes = function () { return PRONTAS.concat(minhas).map(function (t) { return t.nome; }); };
  }

  // Antes de montar, ou se a montagem falhar, os comandos continuam sem as telas.
  function nada() { P.barra.avisar('As telas montáveis não estão disponíveis.'); }
  var api = P.telas = {
    montar: montar, PRONTAS: PRONTAS, IDS: IDS, valeMinhas: valeMinhas, valeBlocos: valeBlocos, lerArquivo: lerArquivo,
    mostrar: function () { return false; }, abrirPorNome: nada, organizar: nada, monitor: nada, ampliar: nada,
    nomes: function () { return PRONTAS.map(function (t) { return t.nome; }); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
