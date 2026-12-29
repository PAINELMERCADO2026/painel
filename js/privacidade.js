/* Botão "Apagar meus dados deste navegador". */
(function () {
  'use strict';
  var botao = document.getElementById('apagar-dados');
  if (!botao) return;
  botao.addEventListener('click', function () {
    var n = window.Painel.preferencias.apagarTudo();
    // Se o painel estiver nesta mesma página, esquece também o que está na memória.
    if (n >= 0) document.dispatchEvent(new Event('painel:apagado'));
    document.getElementById('apagar-resultado').textContent =
      n < 0 ? 'O navegador bloqueou o acesso. Limpe os dados do site nas configurações dele.'
        : n === 0 ? 'Não havia nada guardado.' : 'Pronto. Favoritos, alertas, telas e preferências foram apagados. Se o painel estiver aberto em outra aba, recarregue-a.';
  });
})();
