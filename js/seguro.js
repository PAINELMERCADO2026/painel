/* Criação de elementos sem interpretar HTML vindo de fora. */
(function (raiz) {
  'use strict';
  var P = raiz.Painel = raiz.Painel || {};
  var ATRIBUTOS = /^(id|type|role|title|scope|colspan|hidden|tabindex|datetime|disabled|for|accept|maxlength|inputmode|placeholder|aria-[a-z]+|data-[a-z-]+)$/;

  function textoLimpo(v, maximo) {
    if (v === null || v === undefined) return '';
    // Remove caracteres de controle e os que invertem a direção do texto.
    var t = String(v).replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/g, ' ').trim();
    var m = maximo || 500;
    return t.length > m ? t.slice(0, m - 1) + '…' : t;
  }

  function elemento(tag, opcoes, filhos) {
    var o = opcoes || {};
    if (/^(script|style|iframe|object|embed|link|meta|base|a)$/i.test(tag)) {
      throw new Error('Elemento não permitido aqui: ' + tag);
    }
    var e = document.createElement(tag);
    if (o.classe) e.className = o.classe;
    if (o.texto !== undefined) e.textContent = textoLimpo(o.texto, o.maximo);
    Object.keys(o.atributos || {}).forEach(function (nome) {
      if (!ATRIBUTOS.test(nome)) throw new Error('Atributo não permitido: ' + nome);
      e.setAttribute(nome, o.atributos[nome]);
    });
    (filhos || []).forEach(function (f) { if (f) e.appendChild(f); });
    return e;
  }

  // Devolve o endereço normalizado ou null. Só aceita https, sem usuário e senha embutidos.
  function urlSegura(v) {
    if (typeof v !== 'string' || v.length > 2000) return null;
    try {
      var u = new URL(v);
      return u.protocol === 'https:' && !u.username && !u.password ? u.href : null;
    } catch (erro) { return null; }
  }

  // Endereço recusado vira texto simples, sem link.
  function link(url, texto) {
    var destino = urlSegura(url);
    if (!destino) return elemento('span', { texto: texto });
    var a = document.createElement('a');
    a.href = destino;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = textoLimpo(texto);
    return a;
  }

  // Gera um arquivo no próprio navegador. Nada é enviado.
  function baixar(nome, tipo, texto) {
    var endereco = URL.createObjectURL(new Blob([texto], { type: tipo + ';charset=utf-8' }));
    var a = document.createElement('a');
    a.href = endereco;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(endereco); }, 10000);
  }

  P.seguro = { baixar: baixar, textoLimpo: textoLimpo, elemento: elemento, urlSegura: urlSegura, link: link };
})(typeof window !== 'undefined' ? window : globalThis);
