/* Monta a tela e liga cada bloco à sua fonte. */
(function () {
  'use strict';
  var P = window.Painel;
  var BLOCOS = [
    { id: 'faixa', titulo: 'Faixa de cotações' },
    { id: 'mapa', titulo: 'Mapa de calor' },
    { id: 'brasil', titulo: 'Brasil' },
    { id: 'eua', titulo: 'Estados Unidos' },
    { id: 'europa', titulo: 'Europa' },
    { id: 'mundo', titulo: 'Ásia e juros' },
    { id: 'moedas', titulo: 'Moedas e commodities' },
    { id: 'grafico', titulo: 'Gráfico principal' },
    { id: 'favoritos', titulo: 'Favoritos' },
    { id: 'alertas', titulo: 'Alertas de cripto' },
    { id: 'conversor', titulo: 'Conversor de moedas' },
    { id: 'indicadores', titulo: 'Indicadores' },
    { id: 'noticias', titulo: 'Últimas notícias' },
    { id: 'manchetes', titulo: 'Mercados internacionais' },
    { id: 'calendario', titulo: 'Calendário' }
  ];

  P.blocos = {};
  BLOCOS.forEach(function (c) {
    var alvo = document.getElementById('bloco-' + c.id);
    if (!alvo) return;
    // Um bloco com defeito não derruba os outros.
    try {
      P.blocos[c.id] = P.bloco.criar(alvo, c);
    } catch (erro) {
      alvo.textContent = c.titulo + ': não foi possível montar este bloco.';
    }
  });
  // Cotações. Cada bloco é ligado em separado.
  function ligar(id, montar) {
    if (!P.blocos[id]) return;
    try { P.controles[id] = montar(P.blocos[id]); } catch (erro) {
      P.blocos[id].definirEstado('erro', { mensagem: 'Este bloco falhou.', detalhe: 'Os outros continuam funcionando.' });
    }
  }
  ligar('faixa', function (b) {
    // A faixa se move o tempo todo: quem pediu menos movimento escolhe se quer ver.
    var parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!parado) { P.tradingview.faixa(b, P.simbolos.faixa); return; }
    var botao = P.seguro.elemento('button', { classe: 'botao', texto: 'Mostrar a faixa em movimento', atributos: { type: 'button' } });
    botao.addEventListener('click', function () { b.barra.hidden = true; P.tradingview.faixa(b, P.simbolos.faixa); });
    b.barra.replaceChildren(botao);
    b.barra.hidden = false;
    b.definirEstado('vazio', { mensagem: 'Faixa parada', detalhe: 'Seu dispositivo pede menos movimento.', fonte: 'TradingView' });
  });
  ligar('brasil', function (b) { return P.grupos.montar(b, 'brasil', P.simbolos.brasil); });
  ligar('eua', function (b) { return P.grupos.montar(b, 'eua', P.simbolos.eua); });
  ligar('europa', function (b) { return P.grupos.montar(b, 'europa', P.simbolos.europa); });
  ligar('mundo', function (b) { return P.grupos.montar(b, 'mundo', P.simbolos.mundo); });
  ligar('moedas', function (b) { return P.grupos.montar(b, 'moedas', P.simbolos.moedas); });
  ligar('mapa', function (b) { return P.grupos.montar(b, 'mapa', P.simbolos.mapa); });

  // Indicadores.
  ligar('indicadores', function (b) { P.indicadores.montar(b); });

  // Notícias.
  ligar('noticias', function (b) { return P.noticias.ligar(b); });
  ligar('manchetes', function (b) {
    b.barra.replaceChildren(P.seguro.elemento('p', { classe: 'bloco-nota', texto: 'Manchetes do TradingView, em inglês. A escolha é deles.' }));
    b.barra.hidden = false;
    return P.tradingview.noticias(b);
  });

  // Calendário.
  ligar('calendario', function (b) { P.calendario.ligar(b); });

  // Funções de terminal.
  ligar('grafico', function (b) { return P.grafico.montar(b); });
  ligar('favoritos', function (b) { P.favoritos.montar(b); });
  ligar('alertas', function (b) { P.alertas.montar(b); });
  ligar('conversor', function (b) { P.conversor.montar(b); });
  P.barra.ligar(document.getElementById('comando'), document.getElementById('comando-lista'), document.getElementById('comando-recado'));
  document.getElementById('botao-ajuda').addEventListener('click', P.barra.ajuda);
  document.getElementById('botao-tela').addEventListener('click', P.barra.telaCheia);

  // Se a faixa do ativo falhar, ela fica escondida e o resto do painel segue.
  try { P.ativo.montarFaixa(document.getElementById('ativo-atual')); } catch (erro) { console.error(erro); }

  // Telas montáveis, depois de todos os blocos prontos. Se falhar, vale a disposição padrão.
  try { P.telas.montar(document.getElementById('telas'), document.getElementById('organizar')); } catch (erro) { console.error(erro); }

  // Teclas de função: cada botão executa o comando de mesmo nome.
  document.getElementById('teclas').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-comando]');
    if (b) P.acoes.executar(P.comandos.interpretar(b.dataset.comando));
  });

  P.relogios.iniciar(document.getElementById('relogios'));
  P.abas.iniciar(document.getElementById('abas'));
})();
