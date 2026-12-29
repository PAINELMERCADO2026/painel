/* Números, moedas, porcentagens, datas e fusos no padrão brasileiro. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var AUSENTE = 'Indisponível';
  var FUSO = 'America/Sao_Paulo';

  // Aceita número ou texto com ponto decimal ("13.75"). O resto vira null, nunca 0 nem NaN.
  function paraNumero(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v === 'string' && /^-?\d{1,18}(\.\d{1,12})?$/.test(v.trim())) return Number(v);
    return null;
  }

  function formatar(v, opcoes) {
    var n = paraNumero(v);
    return n === null ? AUSENTE : new Intl.NumberFormat('pt-BR', opcoes).format(n);
  }

  function numero(v, casas) {
    var c = casas === undefined ? 2 : casas;
    return formatar(v, { minimumFractionDigits: c, maximumFractionDigits: c });
  }

  function moeda(v, codigo) {
    return formatar(v, { style: 'currency', currency: codigo || 'BRL' });
  }

  // 1.23 significa 1,23%. O sinal aparece sempre, menos no zero.
  function porcentagem(v, casas) {
    var c = casas === undefined ? 2 : casas;
    var t = formatar(v, { minimumFractionDigits: c, maximumFractionDigits: c, signDisplay: 'exceptZero' });
    return t === AUSENTE ? t : t + '%';
  }

  function variacao(v) {
    var n = paraNumero(v);
    if (n === null) return { texto: AUSENTE, direcao: 'ausente', seta: '' };
    var arredondado = Math.round(n * 100) / 100;
    var direcao = arredondado > 0 ? 'alta' : arredondado < 0 ? 'baixa' : 'estavel';
    return { texto: porcentagem(n), direcao: direcao, seta: { alta: '▲', baixa: '▼', estavel: '=' }[direcao] };
  }

  function paraData(v) {
    if (v === null || v === undefined || v === '') return null;
    var d = v instanceof Date ? v : new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function comFuso(v, opcoes, fuso) {
    var d = paraData(v);
    if (!d) return AUSENTE;
    opcoes.timeZone = fuso || FUSO;
    return new Intl.DateTimeFormat('pt-BR', opcoes).format(d);
  }

  function data(v, fuso) {
    // Data sem hora ("2026-12-29") não passa por fuso, para não voltar um dia.
    var m = typeof v === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    if (m) return paraData(v) ? m[3] + '/' + m[2] + '/' + m[1] : AUSENTE;
    return comFuso(v, { day: '2-digit', month: '2-digit', year: 'numeric' }, fuso);
  }

  function hora(v, fuso, segundos) {
    var o = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
    if (segundos) o.second = '2-digit';
    return comFuso(v, o, fuso);
  }

  function dataHora(v, fuso) {
    if (!paraData(v)) return AUSENTE;
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return data(v);
    return data(v, fuso) + ' ' + hora(v, fuso);
  }

  // Número digitado por uma pessoa: "50.000,50", "50000,5", "50000" ou "50000.5". Fora disso, null.
  function lerNumero(texto) {
    var t = String(texto).replace(/\s/g, '');
    if (t.length > 20) return null;
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
    if (/^\d+(,\d+)?$/.test(t)) return Number(t.replace(',', '.'));
    return /^\d+\.\d+$/.test(t) ? Number(t) : null;
  }

  P.formatos = { lerNumero: lerNumero,
    AUSENTE: AUSENTE, FUSO: FUSO, paraNumero: paraNumero, numero: numero, moeda: moeda,
    porcentagem: porcentagem, variacao: variacao, data: data, hora: hora, dataHora: dataHora
  };
})(typeof window !== 'undefined' ? window : globalThis);
