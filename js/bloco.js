/* Bloco padrão do painel: título, tipo de dado, fonte, horário e cinco estados. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var ESTADOS = ['carregando', 'dados', 'vazio', 'erro', 'desatualizado'];
  var TIPOS = ['Tempo real', 'Atraso de 15 min', 'Diário', 'Mensal'];
  var PADRAO = {
    carregando: 'Carregando…',
    vazio: 'Indisponível',
    erro: 'Não foi possível carregar.',
    desatualizado: 'Desatualizado: a fonte não respondeu. Este é o último valor recebido.'
  };

  function criar(alvo, config) {
    var el = P.seguro.elemento;
    var idTitulo = 'titulo-' + config.id;
    var selo = el('span', { classe: 'bloco-tipo' });
    var aviso = el('p', { classe: 'bloco-aviso' });
    var barra = el('div', { classe: 'bloco-barra', atributos: { hidden: '' } });
    var horario = el('span');
    var corpo = el('div', { classe: 'bloco-corpo' });
    var rodape = el('footer', { classe: 'bloco-rodape' });

    alvo.classList.add('bloco');
    alvo.setAttribute('aria-labelledby', idTitulo);
    alvo.replaceChildren(
      el('header', { classe: 'bloco-topo' }, [
        el('h2', { texto: config.titulo, atributos: { id: idTitulo } }), selo
      ]), barra, aviso, corpo, rodape);

    function definirHorario(h) {
      var t = 'Dado de ' + P.formatos.dataHora(h) + ' (Brasília)';
      if (horario.textContent !== t) horario.textContent = t;
    }

    /* d: { mensagem, detalhe, conteudo, fonte, url, horario, notaHorario, tipo, tentar } */
    function definirEstado(estado, d) {
      if (ESTADOS.indexOf(estado) < 0) throw new Error('Estado desconhecido: ' + estado);
      d = d || {};
      if (d.tipo && TIPOS.indexOf(d.tipo) < 0) throw new Error('Tipo de dado desconhecido: ' + d.tipo);
      var temDado = estado === 'dados' || estado === 'desatualizado';

      ESTADOS.forEach(function (e) { alvo.classList.toggle('estado-' + e, e === estado); });
      alvo.setAttribute('data-estado', estado);
      alvo.setAttribute('aria-busy', String(estado === 'carregando'));
      selo.textContent = d.tipo || '';
      selo.hidden = !d.tipo;

      aviso.hidden = estado !== 'desatualizado';
      aviso.textContent = aviso.hidden ? '' : d.mensagem || PADRAO.desatualizado;

      if (temDado) {
        corpo.replaceChildren(d.conteudo || el('p', { texto: PADRAO.vazio }));
      } else {
        var partes = [el('p', { classe: 'estado-mensagem', texto: d.mensagem || PADRAO[estado] })];
        if (d.detalhe) partes.push(el('p', { classe: 'estado-detalhe', texto: d.detalhe }));
        if (estado === 'erro' && typeof d.tentar === 'function') {
          var botao = el('button', { classe: 'botao', texto: 'Tentar de novo', atributos: { type: 'button' } });
          botao.addEventListener('click', d.tentar);
          partes.push(botao);
        }
        corpo.replaceChildren(el('div', { classe: 'estado-caixa' }, partes));
      }

      var fonte = el('span', { texto: d.url ? 'Fonte:' : 'Fonte: ' + (d.fonte || 'nenhuma ligada') });
      if (d.url) fonte.append(' ', P.seguro.link(d.url, d.fonte));
      rodape.replaceChildren(fonte);
      if (temDado) {
        if (d.horario) definirHorario(d.horario);
        else horario.textContent = d.notaHorario || 'Horário do dado indisponível';
        rodape.appendChild(horario);
      }
    }

    definirEstado('carregando');
    return { elemento: alvo, barra: barra, definirEstado: definirEstado, definirHorario: definirHorario };
  }

  P.bloco = { criar: criar, ESTADOS: ESTADOS, TIPOS: TIPOS };
})(typeof window !== 'undefined' ? window : globalThis);
