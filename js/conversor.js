/* Conversor de moedas com a PTAX de venda do Banco Central. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var FONTE = { fonte: 'Banco Central do Brasil, PTAX', url: 'https://www.bcb.gov.br/estabilidadefinanceira/historicocotacoes', tipo: 'Diário' };

  /* taxas: { BRL: {taxa:1}, USD: {taxa, data}, ... } em reais por unidade. */
  function converter(valor, de, para, taxas) {
    if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0 || !taxas[de] || !taxas[para]) return null;
    return valor * taxas[de].taxa / taxas[para].taxa;
  }

  function extrair(itens, agora) {
    var t = { BRL: { nome: 'Real', taxa: 1, data: null, velha: false } };
    itens.forEach(function (i) {
      var codigo = i.id === 'ptax_dolar' ? 'USD' : i.grupo === 'ptax' ? i.id.slice(5).toUpperCase() : null;
      if (codigo && i.valor > 0) t[codigo] = { nome: codigo === 'USD' ? 'Dólar dos EUA' : i.nome, taxa: i.valor, data: i.referencia, velha: P.indicadores.situacao(i, agora) !== 'ok' };
    });
    return t;
  }

  function montar(bloco) {
    var el = P.seguro.elemento, demo = false, taxas = null;

    function desenhar() {
      var codigos = Object.keys(taxas);
      function seletor(atual) {
        var s = el('select', {}, codigos.map(function (c) { var o = el('option', { texto: c + ', ' + taxas[c].nome }); o.value = c; return o; }));
        s.value = atual;
        s.addEventListener('change', calcular);
        return s;
      }
      var valor = el('input', { atributos: { type: 'text', inputmode: 'decimal', maxlength: '20' } });
      valor.value = '100';
      valor.addEventListener('input', calcular);
      var de = seletor('USD'), para = seletor('BRL');
      var trocar = el('button', { classe: 'botao', texto: 'Inverter', atributos: { type: 'button' } });
      trocar.addEventListener('click', function () { var x = de.value; de.value = para.value; para.value = x; calcular(); });
      var resultado = el('p', { classe: 'conv-resultado', atributos: { role: 'status' } }), detalhe = el('p', { classe: 'fer-suave' });

      function calcular() {
        var v = P.formatos.lerNumero(valor.value), r = v === null ? null : converter(v, de.value, para.value, taxas);
        if (r === null) { resultado.textContent = 'Digite um valor, como 1.000,50.'; detalhe.textContent = ''; return; }
        resultado.textContent = P.formatos.numero(v) + ' ' + de.value + ' = ' + P.formatos.numero(r, r > 0 && r < 0.1 ? 6 : 2) + ' ' + para.value;
        var usadas = [de.value, para.value].filter(function (c, n, l) { return c !== 'BRL' && l.indexOf(c) === n; });
        detalhe.textContent = usadas.map(function (c) { return '1 ' + c + ' = R$ ' + P.formatos.numero(taxas[c].taxa, c === 'JPY' ? 5 : 4) + ', PTAX de venda de ' + P.formatos.data(taxas[c].data) + (taxas[c].velha ? ' (desatualizada)' : ''); }).join('. ');
      }
      bloco.definirEstado('dados', { fonte: demo ? 'fictícia' : FONTE.fonte, url: demo ? null : FONTE.url, tipo: FONTE.tipo, notaHorario: 'Taxa de ' + P.formatos.data(taxas.USD ? taxas.USD.data : null),
        conteudo: el('div', {}, [demo ? el('p', { classe: 'faixa-demo', texto: 'DEMONSTRAÇÃO: VALORES FICTÍCIOS' }) : null,
          el('div', { classe: 'fer-campos' }, [el('label', {}, [el('span', { texto: 'Valor' }), valor]), el('label', {}, [el('span', { texto: 'De' }), de]), el('label', {}, [el('span', { texto: 'Para' }), para]), trocar]),
          el('div', { classe: 'conv-saida' }, [resultado, detalhe, el('p', { classe: 'fer-suave', texto: 'Bancos e casas de câmbio cobram outras taxas e impostos.' })])]) });
      calcular();
    }

    function receber(d, agora) {
      var novas = extrair(d.itens, agora);
      if (Object.keys(novas).length < 2) { falhar('As taxas ainda não foram coletadas.'); return; }
      // Não redesenha à toa, para não apagar o que a pessoa digitou.
      if (taxas && JSON.stringify(taxas) === JSON.stringify(novas)) return;
      taxas = novas;
      desenhar();
    }
    function falhar(m) { if (!taxas) bloco.definirEstado('erro', { fonte: FONTE.fonte, tipo: FONTE.tipo, mensagem: 'Conversor indisponível.', detalhe: m, tentar: buscar }); }
    function buscar() {
      if (raiz.location.protocol === 'file:') { bloco.definirEstado('vazio', { fonte: FONTE.fonte, mensagem: 'Indisponível neste arquivo', detalhe: 'O conversor funciona no site publicado, onde a coleta automática roda.' }); return; }
      if (!taxas) bloco.definirEstado('carregando', { fonte: FONTE.fonte, tipo: FONTE.tipo });
      P.dados.buscar('dados/indicadores.json', P.indicadores.conferir).then(function (d) { receber(d, Date.now()); }, function (e) { falhar(e.message); });
    }
    var exemplo = document.getElementById('demo-indicadores');
    if (exemplo) { demo = true; var d = P.indicadores.conferir(JSON.parse(exemplo.textContent)); receber(d, d.gerado); return; }
    buscar();
    setInterval(function () { if (!document.hidden) buscar(); }, 15 * 60000);
  }

  P.conversor = { montar: montar, converter: converter, extrair: extrair };
})(typeof window !== 'undefined' ? window : globalThis);
