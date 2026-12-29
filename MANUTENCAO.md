# Como manter o painel

O painel se atualiza sozinho. Este guia serve para quando algo parar ou você quiser mudar alguma coisa.

## Todo mês: uma olhada

1. Abra o painel.
2. Em Indicadores, veja o horário "Coletado em".
3. Se for de hoje, está tudo certo.

## A atualização de 15 minutos é uma meta

O GitHub pode atrasar ou pular execuções agendadas quando está cheio. Atraso de uma hora, de vez em quando, é normal. As cotações do TradingView e da Binance não dependem disso.

## Saber se a coleta parou

O painel avisa sozinho: depois de 24 horas sem coleta, os blocos mostram "Desatualizado". Para ver o motivo:

1. No repositório, clique em **Actions**.
2. Clique em **Atualizar e publicar**.
3. Veja a lista. Verde deu certo e vermelho falhou.

Uma falha isolada não exige nada: a versão anterior continua no ar e a próxima execução tenta de novo. Se várias seguidas falharem, abra a última, clique na etapa em vermelho e copie a mensagem.

## Executar de novo

1. Em **Actions**, clique em **Atualizar e publicar**.
2. Clique em **Run workflow**.
3. Clique no botão verde **Run workflow**.

## Depois de 60 dias sem mudanças, o GitHub desliga o agendamento

Isso vale para todo repositório público sem atividade. O site continua no ar, mas os dados envelhecem. **As execuções automáticas podem não contar como atividade, então não conte com elas.** Para religar:

1. Em **Actions**, clique em **Atualizar e publicar**.
2. Clique em **Enable workflow**.
3. Execute de novo, como explicado acima.

Para evitar, faça uma pequena mudança a cada dois meses, como corrigir uma palavra no `README.md`. Um lembrete no seu calendário ajuda.

## Editar um arquivo pelo site

1. No repositório, clique no arquivo.
2. Clique no lápis.
3. Faça a mudança.
4. Clique em **Commit changes** e confirme. O site é publicado sozinho em poucos minutos.

Os testes rodam antes de publicar. Se a mudança tiver um erro, a execução fica vermelha e o site antigo continua no ar.

## Trocar um ativo

Arquivo: `js/simbolos.js`.

- **Ação da B3:** troque o código e o nome. Exemplo: `['CSNA3', 'CSN']` por `['USIM5', 'Usiminas']`.
- **Outros ativos:** procure o símbolo no site do TradingView e copie com a bolsa, como `NASDAQ:AAPL`.
- Mantenha aspas, colchetes e vírgulas.
- Escreva no nome se for CFD ou ETF.
- Os grupos dos blocos Estados Unidos e Europa estão em `eua` e `europa`. Cada grupo tem um só tipo de atraso: não misture bolsas com atrasos diferentes.

Os testes conferem só a escrita, não se o símbolo existe. Depois de publicar, abra o grupo no painel e veja se o preço aparece.

## Telas montáveis

As telas de cada pessoa ficam só no navegador dela: apagar os dados do navegador apaga as telas. Para guardar ou levar a outro computador, use **Organizar** e **Exportar telas**.

As telas prontas ficam em `PRONTAS`, em `js/telas.js`. Cada item é bloco, largura (de 12 partes) e altura (de 2 a 4), como `grafico:8:4`. Um bloco novo precisa entrar também em `IDS`; os testes avisam se faltar.

## Notícias de uma empresa

`PETR4 N` mostra as manchetes que citam o nome da empresa. As exceções ficam em `js/ativo-atual.js`:

- `TERMOS`: outras palavras para o mesmo ativo, como Axia e Eletrobras.
- `ENGANOS`: frases que usam o nome com outro sentido, como "Vale do Aço".

Se aparecer uma manchete errada, peça ao Claude: `CORRIGIR: a notícia X não é da empresa Y`.

## Versões novas dos quadros do TradingView

Em 2026, o TradingView lançou versões novas de quase todos os quadros. Em 29/12/2026, ele informava que as antigas, usadas aqui, continuam funcionando, sem data de fim. Confira uma vez por ano em `https://www.tradingview.com/widget-docs/whats-new/`. A troca exige rever a política de segurança do site.

## Se a comparação perder uma linha

O painel inclui os ativos no gráfico de duas formas, para as cores não se repetirem. Uma delas não está na documentação do TradingView. Se `PETR4 VALE3` mostrar só a Petrobras, peça ao Claude: `CORRIGIR: o comparador perdeu uma linha`.

## Mudar as notícias

**Palavras e pontos:** edite `coleta/relevancia.json`. Escreva tudo em minúsculas, sem acento.

**Tirar uma fonte:** em `coleta/noticias.py`, na lista `FONTES`, apague o bloco inteiro dela, de `dict(` até `),`.

**Incluir uma fonte** exige mudar quatro pontos:

1. O bloco da fonte em `FONTES`, em `coleta/noticias.py`.
2. O domínio em `DOMINIOS`, em `coleta/comum.py`.
3. O domínio em `SITES`, em `js/noticias.js`.
4. O nome no rodapé do `index.html`.

Antes, confira se os termos do site permitem mostrar as manchetes. É mais seguro pedir ao Claude: `CORRIGIR: incluir a fonte X`, com o endereço do RSS.

## Trocar o nome do painel

Troque "Painel de Mercado" nestes arquivos:

| Arquivo | Onde |
|---|---|
| `index.html` | Título da aba e título da página |
| `privacidade.html` | Título da aba |
| `js/alertas.js` | Notificação |
| `js/calendario.js` | Arquivo de agenda, na linha `PRODID` |

Não use nome ou marca de outra empresa, como Bloomberg. Não mude `painel-mercado:` em `js/preferencias.js`: isso apagaria os favoritos de quem já usa.

## A cada três meses: empresas dos índices

O CAC 40, o DAX e o Euro Stoxx 50 trocam empresas, quase sempre em março, junho, setembro e dezembro. O Dow Jones muda sem data certa. As listas ficam em `js/simbolos.js`, em `cac`, `dax`, `stoxx` e `dow`. Peça ao Claude: `CORRIGIR: atualizar as empresas dos índices`. A opção "Todas as ações" e o mapa de calor se atualizam sozinhos.

## Uma vez por ano

- **Datas do Copom e do Fed:** atualize `dados/eventos-fixos.json` com as datas dos sites oficiais. As de 2027 já estão lá. O painel avisa quando faltarem menos de 60 dias para a lista acabar.
- **Computador do GitHub:** o arquivo `atualizar.yml` usa `ubuntu-24.04`. Um dia o GitHub vai aposentar essa versão e avisar em **Actions**. Peça ao Claude para trocar.

## Tirar o site do ar

1. Em **Actions**, clique em **Atualizar e publicar**.
2. Clique nos três pontos e em **Disable workflow**. Sem isso, a próxima execução publica o site de novo.
3. Em **Settings**, clique em **Pages**.
4. Ao lado do endereço do site, clique nos três pontos.
5. Clique em **Unpublish site**.

Para voltar, clique em **Enable workflow** e execute de novo.

Para apagar tudo, em **Settings**, role até o fim e clique em **Delete this repository**. Isso não tem volta.

## Limites do serviço gratuito

| Limite | Valor |
|---|---|
| Tráfego do site | 100 GB por mês, aproximados |
| Tamanho do site | 1 GB. O painel tem menos de 1 MB |
| Uso do Actions em repositório público | Gratuito nos computadores padrão |

O GitHub proíbe uso comercial do Pages, como loja ou serviço pago. Também proíbe usar o Actions com carga desproporcional ou para algo sem relação com o projeto. Aqui, cada execução testa e publica o próprio site, e dura poucos minutos. Se o GitHub reclamar da frequência, troque em `atualizar.yml` o valor `"7,22,37,52 * * * *"` por `"7 * * * *"`, que é uma vez por hora.

Conferido na documentação do GitHub em 29/12/2026.
