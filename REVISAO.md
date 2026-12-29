# Revisão de segurança, dados e uso

Feita em 29/12/2026, na etapa 8, e completada na etapa 9.

**Conclusão: nenhuma pendência grave. A etapa 9 está liberada.**

- **Aprovado:** verificado, sem defeito.
- **Corrigido:** havia defeito, foi consertado e testado de novo.
- **Pendente:** limitação conhecida, que continua.
- **Não testável aqui:** depende do site no ar ou de um aparelho de verdade. As instruções estão no fim.

A gravidade mede o estrago possível se o item falhasse. Nos itens corrigidos, mede o defeito encontrado.

Os testes no navegador usaram o Chromium com TradingView e Binance simulados. Os testes da coleta usaram respostas reais gravadas em 29/12/2026.

## O que foi corrigido

| Defeito encontrado | Conserto | Evidência | Gravidade |
|---|---|---|---|
| Com o site lento, Notícias e Calendário ficavam em "Carregando" para sempre | Prazo de 20 segundos, com erro e botão "Tentar de novo" | `js/dados.js:6` | Média |
| Enquanto carregava, Indicadores mostrava o texto antigo "fonte ainda não ligada" | Agora mostra "Carregando" | `js/indicadores.js`, `js/conversor.js`, `js/painel.js` | Baixa |
| Banco Central fora do ar podia esgotar o tempo da coleta e travar as outras fontes | Depois de esgotar as tentativas, a coleta não insiste no mesmo site | `coleta/comum.py:24` | Média |
| Fonte vazia, junto com site publicado ilegível, podia apagar um valor válido | A publicação é interrompida nesse caso | `coleta/indicadores.py:381` | Média |
| Conexão cortada no meio da resposta não gerava nova tentativa | Passou a gerar | `coleta/comum.py:108` | Média |
| Fonte mal-intencionada podia travar a coleta com título gigante ou milhares de itens | Limite de tamanho e de 100 itens por fonte | `coleta/comum.py:140`, `coleta/noticias.py:25` | Média |
| Três campos dos indicadores aceitavam conteúdo do tipo errado, que apareceria como `[object Object]` | O item é descartado | `js/indicadores.js:24` | Baixa |
| Aviso atrasado de um carregamento antigo podia atingir o componente novo do TradingView | Avisos antigos são ignorados | `js/tradingview.js` | Baixa |
| Trocar um ativo ou atualizar as datas do Copom faria os testes falharem e pararia a publicação | Os testes conferem o formato, não a lista exata | `testes/` | Média |
| A página `teste-simbolos.html` liberava a Binance sem usar | Removida da política | `teste-simbolos.html:5` | Baixa |
| Siglas sem explicação: p.p., IBC-Br, Focus, PNAD | Lista "O que significam as siglas" em Indicadores | `js/indicadores.js:203` | Baixa |

## Segurança: o que é proibido

| Item de `regras/SEGURANCA.md` | Resultado | Evidência | Gravidade |
|---|---|---|---|
| Não pedir senha, CPF, cartão, chave ou carteira | Aprovado | Nenhum campo desse tipo. Os campos são ativo, preço, valor e arquivo de favoritos | Alta |
| Nenhum segredo no projeto | Aprovado | Busca por chave, token e senha em todos os arquivos. Só aparece `id-token`, permissão exigida pelo GitHub Pages (`atualizar.yml:51`) | Alta |
| Sem `eval`, `new Function`, `document.write` ou código em atributos | Aprovado | Busca no projeto e teste em `testes/base.test.js:73` | Alta |
| Sem `innerHTML`, `outerHTML` ou `insertAdjacentHTML` | Aprovado | Todo texto entra por `js/seguro.js:22` | Alta |
| Nenhum endereço `http://` | Aprovado | Só aparece como nome de formato em XML e SVG, que não é acessado, e em testes | Média |
| Sem proxy, espelho ou site desconhecido | Aprovado | Lista fixa de domínios em `coleta/comum.py:16` | Alta |
| Sem contornar login, paywall ou limite | Aprovado | A coleta usa só arquivos públicos e respeita o intervalo pedido pela Agência Brasil | Média |
| Sem anúncio, rastreador, encurtador ou download automático | Aprovado | Nenhum. O painel só gera arquivo quando a pessoa clica | Média |
| Sem exigir cadastro, curtida ou instalação | Aprovado | Leitura de todos os textos da tela | Baixa |

## Segurança: o que é obrigatório

| Item | Resultado | Evidência | Gravidade |
|---|---|---|---|
| Política de conteúdo (CSP) mínima, sem `unsafe-eval` e sem `unsafe-inline` | Aprovado | `index.html:5` e `privacidade.html:5` | Alta |
| Links externos só `https:`, com `noopener noreferrer` | Aprovado | `js/seguro.js:36` e `js/seguro.js:47` | Média |
| Texto malicioso em notícias, calendário e indicadores | Aprovado | 732 combinações, em cada campo dos três arquivos: nenhum código executado, nenhum elemento criado | Alta |
| Texto malicioso na barra de comandos | Aprovado | 10 entradas, inclusive `<script>` e `__proto__` | Alta |
| Favoritos, alertas e preferências adulterados | Aprovado | 10 conteúdos plantados na memória do navegador e 2 arquivos ruins importados | Média |
| Mensagens defeituosas no canal de cripto | Aprovado | 8 mensagens inválidas ignoradas | Média |
| Falha em um bloco não derruba os outros | Aprovado | `js/painel.js:32` e simulações abaixo | Média |
| Rodapé com fontes, atraso, avisos e privacidade | Aprovado | `index.html:59` | Média |
| Página de privacidade e botão de apagar dados | Aprovado | `privacidade.html:19` e `js/preferencias.js:25` | Média |
| Coleta: domínios fixos, HTTPS verificado, sem redirecionamento para fora | Aprovado | `coleta/comum.py:16`, `:49` e `:60` | Alta |
| Coleta: 20 segundos, 5 MB, novas tentativas, respeito ao erro 429 | Aprovado | `coleta/comum.py:20`, `:22` e `:98` | Média |
| XML com `<!DOCTYPE` ou `<!ENTITY` recusado | Aprovado | `coleta/comum.py:132` | Alta |
| Gravação só depois de validar | Aprovado | `coleta/comum.py:150` | Média |
| GitHub Actions com permissões mínimas | Aprovado | `atualizar.yml:10`, `:21`, `:50` e `:51` | Alta |
| Actions oficiais fixadas pelo hash completo | Aprovado | `atualizar.yml:23`, `:41` e `:57`. Hashes conferidos de novo nos repositórios oficiais | Alta |
| Arquivo de publicação sem erro de escrita | Aprovado | Conferido com a ferramenta `actionlint`. Os testes passam com Python 3.12 e Node 20 | Média |
| `previa.html`, `dados-demo/`, `testes/` e temporários fora do site | Aprovado | `atualizar.yml:35`. Pasta de publicação simulada: só páginas, `css`, `js` e `dados` | Média |
| O carregador do TradingView roda na página do painel | Pendente | O arquivo muda sem aviso, então não dá para travar a versão. É preciso confiar no fornecedor. O painel não guarda nada sigiloso | Média |
| Outro site pode exibir o painel dentro de um quadro | Pendente | O GitHub Pages não permite o bloqueio (`README.md`). O painel não tem login nem pagamento | Baixa |

## Domínios externos

Do navegador de quem visita:

| Domínio | Para quê | O que recebe |
|---|---|---|
| `s3.tradingview.com` | Carregador dos componentes | IP, dados técnicos do navegador e endereço do painel |
| `www.tradingview-widget.com` | Quadro com as cotações | O mesmo, mais os ativos exibidos |
| `data-stream.binance.vision` | Preço de cripto. Só com o grupo Cripto aberto ou alerta ativo | IP, dados técnicos do navegador e endereço do painel |
| GitHub Pages | Hospedagem | IP e dados técnicos do navegador |

Do computador do GitHub, na coleta, sem dado de visitante: `api.bcb.gov.br`, `olinda.bcb.gov.br`, `www.bcb.gov.br`, `home.treasury.gov`, `servicodados.ibge.gov.br`, `agenciabrasil.ebc.com.br`, `www.federalreserve.gov` e `www.ecb.europa.eu`.

## Dados

| Item | Resultado | Evidência | Gravidade |
|---|---|---|---|
| Fonte, atraso e horário em todos os blocos | Aprovado | Os 12 blocos e todos os grupos foram abertos e lidos, um a um | Alta |
| O TradingView não informa a hora de cada preço ao painel | Pendente | O rodapé diz a hora em que o componente foi aberto, sem chamá-la de hora do dado | Baixa |
| Cada fonte lenta, fora do ar, vazia ou malformada | Aprovado | 189 simulações na coleta. Só os dados da fonte com falha mudam, e nenhum valor é inventado | Alta |
| O mesmo, na tela | Aprovado | TradingView, Binance e os três arquivos do site nos quatro casos. Todos terminam em erro claro | Média |
| Quadro do TradingView bloqueado no meio do carregamento | Pendente | O navegador não avisa o painel. A área pode ficar em branco, sem valor falso | Baixa |
| Dado fictício sem a faixa de demonstração | Aprovado | Só a prévia tem exemplos, e os quatro blocos que os usam mostram a faixa. Nenhum exemplo vai ao ar | Alta |
| CDI anualizado | Aprovado | 0,050788% ao dia em 252 dias úteis = 13,65%. Conferido por cálculo separado | Alta |
| Juro real | Aprovado | Selic de 13,75% e IPCA de 5,5% = 7,82%. Conferido por cálculo separado | Alta |
| Variações | Aprovado | Testes com valores conhecidos, em pontos percentuais e em porcentagem | Alta |

## Uso

| Item | Resultado | Evidência | Gravidade |
|---|---|---|---|
| 1440, 1024, 768 e 360 px | Aprovado | Sem rolagem horizontal, sem erro no console | Média |
| Teclado | Aprovado | 48 paradas, todas com foco visível e nome. Todos os comandos funcionam | Média |
| Contraste | Aprovado | Menor valor: 5,1 para 1. O mínimo recomendado para texto comum é 4,5 | Média |
| Menos movimento | Aprovado | Nenhuma animação. A faixa só se move se a pessoa pedir (`css/estilo.css:287`) | Baixa |
| Trocar de grupo sem parar | Aprovado | Todos os grupos, 20 voltas: elementos, temporizadores e conexões estáveis. Memória de 3,2 para 3,6 MB | Média |
| Uso prolongado | Aprovado | 48 horas simuladas com cripto e alerta: nunca mais de uma conexão. Falta um dia inteiro de verdade | Média |
| Textos da tela | Aprovado | Lidos por completo. Sem promessa nem exagero | Baixa |

## Não testável aqui

Faça depois da publicação, junto com a conferência do `PUBLICAR.md`. Se algo falhar, escreva `CORRIGIR:` e conte o que apareceu.

| Item | Como conferir | Gravidade |
|---|---|---|
| Coleta nas fontes reais | No GitHub, abra **Actions** e a última execução. O sinal verde indica que rodou. No painel, veja se Indicadores, Notícias e Calendário têm dados | Média |
| Publicação automática | Compare o horário "Coletado em" do painel com o relógio. O GitHub pode atrasar | Média |
| Painel completo com dados reais | Abra o site e percorra os grupos. Compare dois ou três preços com outra fonte | Média |
| Links das notícias | Clique em três manchetes. Cada uma deve abrir no site da fonte | Média |
| Firefox, Safari e celular | Abra o site em cada um. Troque de aba e abra um gráfico | Média |
| Notificação de alerta | Crie um alerta de Bitcoin perto do preço atual, ligue a notificação e deixe a página aberta | Baixa |
| Arquivo de agenda | Em Calendário, toque em "+ Meu calendário" e confira o horário no seu aplicativo | Baixa |
| Um dia inteiro aberto | Deixe a página aberta por um dia. Ela deve continuar rápida | Baixa |

## Testes automáticos

59 da coleta (Python) e 48 da tela (JavaScript), todos aprovados. Eles rodam antes de cada publicação. Se um falhar, o site não é atualizado e a versão anterior continua no ar.
