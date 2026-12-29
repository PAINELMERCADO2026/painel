/* Alertas de preço, só para cripto: é a única cotação que o painel recebe diretamente. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var MAXIMO = 10;

  function pares() { return P.ativos.lista.filter(function (a) { return a.cripto; }); }
  function valido(a) {
    return !!a && typeof a === 'object' && pares().some(function (p) { return p.codigo === a.par; }) && (a.sentido === 'acima' || a.sentido === 'abaixo') &&
      typeof a.valor === 'number' && a.valor > 0 && a.valor < 1e12 && (a.disparado === null || (typeof a.disparado === 'number' && a.disparado > 1e12 && a.disparado < 4e12));
  }
  function listaValida(l) { return Array.isArray(l) && l.length <= MAXIMO && l.every(valido); }
  function atingiu(a, preco) { return a.disparado === null && (a.sentido === 'acima' ? preco >= a.valor : preco <= a.valor); }
  function frase(a) { return P.ativos.achar(a.par).nome + (a.sentido === 'acima' ? ' subir até ' : ' cair até ') + P.formatos.numero(a.valor); }

  function montar(bloco) {
    var el = P.seguro.elemento, lista = P.preferencias.ler('alertas', [], listaValida).slice(), precos = {}, cancelar = null, situacao = '';
    var notificar = P.preferencias.ler('alertas-notificar', false, function (v) { return typeof v === 'boolean'; });
    var recado = el('p', { classe: 'fer-recado', atributos: { role: 'status' } });

    function opcoes(itens) { return itens.map(function (o) { var x = el('option', { texto: o[1] }); x.value = o[0]; return x; }); }
    var par = el('select', {}, opcoes(pares().map(function (a) { return [a.codigo, a.nome]; })));
    var sentido = el('select', {}, opcoes([['acima', 'subir até'], ['abaixo', 'cair até']]));
    var valor = el('input', { atributos: { type: 'text', inputmode: 'decimal', maxlength: '20', placeholder: 'Preço' } });
    var criar = el('button', { classe: 'botao', texto: 'Criar alerta', atributos: { type: 'button' } });
    criar.addEventListener('click', incluir);
    valor.addEventListener('keydown', function (e) { if (e.key === 'Enter') incluir(); });
    var aviso = el('button', { classe: 'botao', atributos: { type: 'button' } });
    aviso.addEventListener('click', function () {
      if (notificar) { definirNotificar(false); return; }
      if (!('Notification' in raiz)) { recado.textContent = 'Este navegador não tem notificações. O aviso aparece só na página.'; return; }
      raiz.Notification.requestPermission().then(function (r) {
        definirNotificar(r === 'granted');
        if (r !== 'granted') recado.textContent = 'O navegador não permitiu notificações. O aviso aparece só na página.';
      });
    });
    function definirNotificar(v) { notificar = v; P.preferencias.gravar('alertas-notificar', v); rotular(); }
    function rotular() { aviso.textContent = notificar ? 'Desligar notificação' : 'Ligar notificação do navegador'; }
    bloco.barra.replaceChildren(el('div', { classe: 'fer-campos' }, [
      el('label', {}, [el('span', { texto: 'Avisar se' }), par]), el('label', {}, [el('span', { texto: 'o preço' }), sentido]), el('label', {}, [el('span', { texto: 'este valor' }), valor]), criar
    ]), recado, el('p', { classe: 'bloco-nota', texto: 'Só funciona com esta página aberta. Fechou a página ou o aparelho dormiu, o alerta não toca.' }));
    bloco.barra.hidden = false;
    rotular();

    function guardar() { P.preferencias.gravar('alertas', lista); }
    function incluir() {
      var v = P.formatos.lerNumero(valor.value), a = { par: par.value, sentido: sentido.value, valor: v, disparado: null };
      if (!v || !valido(a)) { recado.textContent = 'Digite um preço válido, como 50.000,00.'; valor.focus(); return; }
      if (lista.length >= MAXIMO) { recado.textContent = 'O limite é de ' + MAXIMO + ' alertas. Remova um antes.'; return; }
      if (precos[a.par] && atingiu(a, precos[a.par])) { recado.textContent = 'O preço já passou desse valor. Agora: ' + P.formatos.numero(precos[a.par]) + '.'; return; }
      lista.push(a);
      valor.value = '';
      recado.textContent = 'Alerta criado: ' + frase(a) + '.';
      guardar(); ligar(); mostrar();
    }

    // Com alerta ativo, a conexão continua em segundo plano. Sem alerta, não há conexão.
    function ligar() {
      var ativos = lista.some(function (a) { return a.disparado === null; });
      if (ativos && !cancelar) {
        cancelar = P.cripto.assinar({ segundoPlano: true, receber: receber, mudar: function (s) { situacao = s; if (s === 'caiu') precos = {}; mostrar(); } });
      } else if (!ativos && cancelar) { cancelar(); cancelar = null; situacao = ''; precos = {}; }
    }
    function receber(c) {
      var novo = precos[c.par] === undefined;
      precos[c.par] = c.preco;
      lista.forEach(function (a) { if (a.par === c.par && atingiu(a, c.preco)) { disparar(a, c); novo = true; } });
      if (novo) mostrar();
    }
    function disparar(a, c) {
      a.disparado = c.horario;
      guardar();
      var texto = 'Alerta: ' + P.ativos.achar(a.par).nome + ' chegou a ' + P.formatos.numero(c.preco) + '. Você pediu aviso se ' + (a.sentido === 'acima' ? 'subisse até ' : 'caísse até ') + P.formatos.numero(a.valor) + '.';
      P.acoes.avisar(texto);
      if (notificar && 'Notification' in raiz && raiz.Notification.permission === 'granted') {
        try { new raiz.Notification('Painel de Mercado', { body: texto }); } catch (erro) { /* alguns celulares não aceitam; o aviso na tela já apareceu */ }
      }
      setTimeout(ligar, 0);
    }

    function mostrar() {
      var ativos = lista.filter(function (a) { return a.disparado === null; }).length;
      var linhas = lista.map(function (a, n) {
        var tirar = el('button', { texto: '×', atributos: { type: 'button', 'aria-label': 'Remover alerta: ' + frase(a) } });
        tirar.addEventListener('click', function () { lista.splice(n, 1); guardar(); ligar(); mostrar(); });
        return el('li', {}, [el('span', { texto: frase(a) }), el('span', { classe: a.disparado ? 'fer-tocou' : 'fer-suave', texto: a.disparado ? 'Tocou em ' + P.formatos.dataHora(a.disparado) : 'Ativo' }), el('span', { classe: 'fer-ordem' }, [tirar])]);
      });
      var estado = !ativos ? 'Nenhum alerta ativo' : situacao === 'conectado' ? 'Acompanhando ' + ativos : situacao === 'caiu' ? 'Sem conexão: os alertas estão parados' : 'Conectando…';
      bloco.definirEstado(lista.length ? 'dados' : 'vazio', { fonte: 'Binance', url: 'https://www.binance.com/', tipo: 'Tempo real', mensagem: 'Nenhum alerta', detalhe: 'Disponível só para cripto.', notaHorario: estado,
        conteudo: el('div', {}, [el('p', { classe: situacao === 'caiu' && ativos ? 'not-aviso' : 'fer-suave fer-estado', texto: estado }), el('ul', { classe: 'fer-lista' }, linhas), el('div', { classe: 'fer-botoes' }, [aviso])]) });
    }
    document.addEventListener('painel:apagado', function () { lista = []; notificar = false; rotular(); ligar(); mostrar(); });
    ligar();
    mostrar();
  }

  P.alertas = { montar: montar, valido: valido, listaValida: listaValida, atingiu: atingiu };
})(typeof window !== 'undefined' ? window : globalThis);
