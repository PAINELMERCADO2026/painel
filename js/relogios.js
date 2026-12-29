/* Relógios e horário regular das bolsas. Feriados não são considerados. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var NY = 'America/New_York';

  function partes(instante, fuso) {
    var r = {};
    new Intl.DateTimeFormat('en-US', {
      timeZone: fuso, weekday: 'short', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', hourCycle: 'h23'
    }).formatToParts(instante).forEach(function (p) { r[p.type] = p.value; });
    return { semana: r.weekday, minutos: Number(r.hour) * 60 + Number(r.minute),
      utc: Date.UTC(r.year, r.month - 1, r.day, r.hour, r.minute) };
  }

  // A B3 fecha mais tarde quando os EUA estão fora do horário de verão (2 h de diferença).
  function fechamentoB3(instante) {
    var diferenca = partes(instante, P.formatos.FUSO).utc - partes(instante, NY).utc;
    return diferenca >= 2 * 3600000 ? 17 * 60 + 55 : 17 * 60;
  }

  var PRACAS = [
    { id: 'brasilia', cidade: 'Brasília', bolsa: 'B3', fuso: P.formatos.FUSO, abre: 600, fecha: fechamentoB3 },
    { id: 'novayork', cidade: 'Nova York', bolsa: 'NYSE', fuso: NY, abre: 570, fecha: function () { return 960; } },
    { id: 'londres', cidade: 'Londres', bolsa: 'LSE', fuso: 'Europe/London', abre: 480, fecha: function () { return 990; } }
  ];

  function pregaoAberto(praca, instante) {
    var p = partes(instante, praca.fuso);
    if (p.semana === 'Sat' || p.semana === 'Sun') return false;
    return p.minutos >= praca.abre && p.minutos < praca.fecha(instante);
  }

  function iniciar(alvo) {
    var el = P.seguro.elemento;
    var itens = PRACAS.map(function (praca) {
      var hora = el('span', { classe: 'relogio-hora' });
      var situacao = el('span', { classe: 'relogio-situacao' });
      alvo.appendChild(el('div', { classe: 'relogio' }, [
        el('span', { classe: 'relogio-cidade', texto: praca.cidade }), hora, situacao
      ]));
      return { praca: praca, hora: hora, situacao: situacao };
    });
    function atualizar() {
      var agora = new Date();
      itens.forEach(function (i) {
        var aberto = pregaoAberto(i.praca, agora);
        i.hora.textContent = P.formatos.hora(agora, i.praca.fuso);
        i.situacao.textContent = i.praca.bolsa + (aberto ? ': pregão aberto' : ': pregão fechado');
        i.situacao.classList.toggle('aberto', aberto);
      });
      setTimeout(atualizar, 60000 - Date.now() % 60000 + 50);
    }
    atualizar();
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) itens.forEach(function (i) { i.hora.textContent = P.formatos.hora(new Date(), i.praca.fuso); });
    });
  }

  P.relogios = { PRACAS: PRACAS, pregaoAberto: pregaoAberto, iniciar: iniciar };
})(typeof window !== 'undefined' ? window : globalThis);
