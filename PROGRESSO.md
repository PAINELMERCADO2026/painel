# Progresso

## Etapas concluídas

- **Etapa 1, base e visual:** 29/12/2026
- **Etapa 2, cotações internacionais:** 29/12/2026
- **Etapa 3, cotações nacionais:** 29/12/2026
- **Etapa 4, indicadores e coleta automática:** 29/12/2026
- **Etapa 5, notícias relevantes:** 29/12/2026
- **Etapa 6, calendário econômico:** 29/12/2026
- **Etapa 7, funções de terminal:** 29/12/2026
- **Etapa 8, segurança e testes:** 29/12/2026
- **Etapa 9, publicação:** arquivos e guias prontos em 29/12/2026. Falta a pessoa publicar e responder à conferência

## Aproximação do terminal

- **Entrega 1, ativo no comando de tudo:** 29/12/2026. Letras `G`, `N`, `A`, `F` e `E` depois do ativo ou sozinhas; faixa com o ativo em uso; aba de notícias do ativo; histórico de 20 comandos; números de 0 a 9 abrem blocos, com opção de desligar; versão no endereço dos arquivos.
- **Entrega 2, tela montável:** 29/12/2026. Mover (arrastar ou setas), largura, altura, esconder e ampliar blocos; três telas prontas e até 6 da pessoa, com exportação; três densidades; modo monitor; comandos `TELA nome`, `ORGANIZAR`, `AMPLIAR` e `MONITOR`.
- Decisões da entrega 2: a tela Padrão continua como era, e as prontas não mudam: organizar cria uma cópia. Os blocos mudam de lugar de verdade, para a ordem do teclado ser a mesma da tela. Chrome, Edge e Firefox movem sem recarregar o quadro; no Safari ele recarrega. Um comando para um bloco escondido abre esse bloco ampliado. No celular valem as abas.
- **Entrega 3, comparador e desenho:** 29/12/2026. `PETR4 VALE3` abre de dois a cinco ativos em porcentagem; aba Comparar, letra `C` e comando `COMPARAR`; barra de desenho e botões de período no gráfico, com a barra de desenho só em telas maiores.
- Decisões da entrega 3: o TradingView ignora as cores pedidas. Incluir por `studies` sai em laranja e por `compareSymbols`, em azul; alternar os dois dá três cores com até três ativos. O caminho por `studies` não está na documentação do quadro, então pode mudar. Testado no quadro real com Brasil, EUA, França, Alemanha, cripto, câmbio, ouro e DI.
- Decisões: a letra `G` sozinha é o gráfico, e a Generali abre por `MIL:G`. As notícias não mudam sozinhas para o ativo: só a aba dele muda, para não tirar a pessoa do que está lendo. Clicar em uma linha das tabelas do TradingView não troca o ativo, porque o quadro não avisa o painel.

## Próxima

- Entrega 4, página do ativo. O site está no ar desde 29/12/2026; faltam as respostas da pessoa sobre o celular e a execução agendada

## Critérios da etapa 1

| Critério | Resultado |
|---|---|
| 1440, 1024, 768 e 360 px sem rolagem horizontal | Aprovado, no Chromium |
| Cinco estados visíveis em página de teste | Aprovado: `teste-estados.html` |
| `1234.5` vira `1.234,50`; ausente não vira `0` nem `NaN` | Aprovado: teste automático |
| Nenhum preço que pareça real | Aprovado: valores fictícios só na página de teste, com faixa |
| Texto malicioso aparece como texto | Aprovado: nenhum elemento criado, nenhum alerta aberto |
| Sem erro no console | Aprovado, no Chromium, por arquivo e por servidor local |

## Critérios da etapa 2

| Critério | Resultado |
|---|---|
| Fonte e atraso corretos por grupo | Aprovado: marcas de atraso lidas nos componentes reais |
| Alternativa não usa o nome do original | Aprovado: teste automático |
| Sem internet, erro claro e nenhum valor antigo | Aprovado, com serviço simulado |
| Cripto se recupera após queda | Aprovado, com servidor simulado |
| Marca e link do TradingView visíveis | Aprovado: logotipo no componente e link no rodapé do bloco |
| Símbolos não confirmados listados | Aprovado: ver abaixo |

## Critérios da etapa 3

| Critério | Resultado |
|---|---|
| Todo dado da B3 com selo de atraso | Aprovado: teste automático e aviso de 15 min lido no componente real |
| Nenhum código inexistente ou contrato vencido | Aprovado: todos mostraram preço em 29/12/2026; futuros só em contrato contínuo |
| Dólar de mercado e PTAX não se confundem | Aprovado: nome e aviso no bloco Câmbio |
| Cotações internacionais continuam funcionando | Aprovado, com serviço simulado |
| Brasil é o primeiro grupo no celular | Aprovado. A faixa de cotações, comum a todas as abas, fica acima |

## Critérios da etapa 4

| Critério | Resultado |
|---|---|
| Selic não usa a data futura de 27/01/2027 | Aprovado, com a resposta real da série |
| CDI de 0,050788% ao dia dá 13,65% ao ano | Aprovado |
| Falha de uma série não afeta as outras | Aprovado |
| Dado antigo mantém a data e aparece desatualizado | Aprovado. A idade também é conferida no navegador, caso a coleta pare |
| Sem chave, segredo ou pacote externo | Aprovado: teste automático |
| Todos os testes passam | Aprovado: 28 da coleta (Python) e 28 da tela (JavaScript) |

## Critérios da etapa 5

| Critério | Resultado |
|---|---|
| Todo link abre a matéria na fonte original | Aprovado: a coleta e a tela só aceitam https no site da própria fonte. Falta clicar em links reais, após a publicação |
| RSS com `<script>`, `javascript:` ou `<!ENTITY` neutralizado ou recusado | Aprovado: teste automático |
| Títulos quase iguais aparecem uma vez só | Aprovado: teste automático |
| Pontuação explicada item por item | Aprovado: aparece ao abrir o motivo de cada notícia |
| Queda de uma fonte não interrompe as demais e fica visível | Aprovado, com falhas simuladas |

Testes automáticos: 42 da coleta e 32 da tela, todos aprovados.

## Critérios da etapa 6

| Critério | Resultado |
|---|---|
| Três eventos do IBGE conferem em data e hora com a página oficial | Aprovado: datas conferidas no calendário oficial e horas em 10 comunicados do IBGE de dezembro (12:00 na API, 9h em Brasília) |
| Horários em Brasília mesmo com o computador em outro fuso | Aprovado na Agenda Brasil, testado em Tóquio, Los Angeles e UTC. O calendário do TradingView segue o aparelho, e a tela avisa |
| Mudança de dia, mês e ano | Aprovado com 31/12/2026 e 01/01/2027, inclusive com a página aberta à meia-noite |
| Dia sem evento mostra "Nenhum evento encontrado" | Aprovado |
| `.ics` com horário correto e caracteres especiais tratados | Aprovado: teste automático e arquivo baixado no Chromium. Falta importar em um calendário de verdade |
| Nenhuma projeção ou data inventada | Aprovado: datas do Copom e do Fed copiadas de documentos oficiais |

Testes automáticos: 52 da coleta e 37 da tela, todos aprovados.

## Critérios da etapa 7

| Critério | Resultado |
|---|---|
| Todos os comandos funcionam só com o teclado | Aprovado, no Chromium |
| Comando desconhecido sugere o mais parecido e não gera erro | Aprovado: teste automático, inclusive com texto malicioso |
| JSON de favoritos corrompido ou malicioso é recusado | Aprovado: a lista atual não muda |
| Alertas não são oferecidos para ativos que não os suportam | Aprovado: só os quatro pares de cripto |
| "Apagar meus dados" remove favoritos, alertas e preferências | Aprovado |
| Etapas 2 a 6 continuam funcionando | Aprovado: testes automáticos e roteiro no navegador |

Testes automáticos: 53 da coleta e 47 da tela, todos aprovados.

## Critérios da etapa 8

| Critério | Resultado |
|---|---|
| Nenhuma pendência grave de segurança ou de dado enganoso | Aprovado: ver `REVISAO.md` |
| Todos os testes automáticos passam | Aprovado: 59 da coleta e 48 da tela |
| Itens não testáveis têm instrução simples | Aprovado: fim de `REVISAO.md` |

## Conferência da etapa 9

Depende do site no ar.

| Item | Resultado |
|---|---|
| O link abre sem login, no computador e no celular | Aprovado no computador em 29/12/2026. Celular a conferir |
| Todos os blocos mostram dados reais | Indicadores, notícias, calendário e cotações: aprovado em 29/12/2026 |
| A faixa de demonstração não aparece | Aprovado |
| O console não mostra bloqueio de CSP em recurso necessário | Aprovado |
| Selic, IPCA e dólar conferem com os sites oficiais | A conferir |
| Houve ao menos uma execução agendada | A conferir |

## Decisões

- Nome mantido: "Painel de Mercado", até a pessoa pedir outro.
- Cor de destaque: lilás. Verde e vermelho ficam reservados para alta e baixa, sempre com seta e sinal.
- Scripts comuns, não módulos ES, para o site abrir com dois cliques.
- Barra de comandos visível, mas desligada até a etapa 7.
- B3 das 10h às 17h55 quando os EUA estão fora do horário de verão, e até 17h no restante do ano. O leilão de fechamento não é contado. A troca é calculada pela diferença de fuso com Nova York; pode divergir por um ou dois dias da data que a B3 adota.

- Componentes do TradingView em iframe, com o código publicado nos exemplos abertos da documentação. O construtor das versões novas pede uma conta gratuita para copiar o código, então elas não foram usadas.
- Um grupo por vez em cada bloco, para que o selo de atraso valha para tudo o que está na tela.
- O horário de cada cotação não é informado ao painel pelo TradingView. O rodapé mostra a hora em que o componente foi aberto.

- Juro real: Selic atual e IPCA esperado em 12 meses (Focus, série suavizada, base 0). O cálculo aparece na tela.
- A Selic é comparada com a meta anterior; o IBC-Br, com o mesmo mês do ano anterior, porque a série não tem ajuste sazonal; o Focus, com uma semana antes.
- Indicadores não usam verde e vermelho: subir ou cair não é bom nem ruim por si só.
- O painel não usa `setup-python`: o computador do GitHub já traz Python e Node, e uma ação a menos reduz o risco.

- Notícias: a Agência Brasil é agência pública, não o órgão que decide, por isso não ganha os pontos de comunicado oficial.
- A editoria de política só entra quando o título toca um tema de relevância.
- Duas manchetes com números diferentes nunca são tratadas como repetidas.
- Textos diferentes sobre o mesmo fato (por exemplo, "desocupação" no IBGE e "desemprego" na Agência Brasil) aparecem separados, porque a comparação é só pelas palavras.
- A palavra "Vale" sozinha não pontua, por ser comum em português. Valem "mineradora Vale" e "ações da Vale".
- Intervalo de 10 segundos entre consultas à Agência Brasil, como pede o robots.txt.

- Agenda: "Semana" são os próximos 7 dias e "Mês", os próximos 31, contando hoje.
- Só entram divulgações de indicadores do IBGE. Estudos e mapas ficam fora.
- Se os horários do IBGE saírem do intervalo de 7h a 20h, a coleta recusa os dados, porque o fuso da fonte pode ter mudado.
- Copom de 2027: a ata da reunião de outubro sai na quarta-feira, 03/11, e não na terça.
- Fed de 2027: a reunião de 26 e 27/10 não terá decisão de juros, e a de dezembro passou para 16 e 17/11.
- Calendário do TradingView: a página deles pede conta para copiar o código. Os parâmetros usados estão publicados na documentação aberta de um projeto de terceiros (nuxt-tradingview) e foram testados no componente real.

- Uma só conexão com a Binance serve à tabela de cripto e aos alertas. Com a página em segundo plano, ela só continua ligada se houver alerta ativo.
- Cada alerta toca uma vez. O limite é de 10 alertas e 30 favoritos.
- O conversor usa a PTAX de venda do último fechamento. Foi mantido no mesmo arquivo dos indicadores.
- EMPRESA só aceita ações. Para os outros ativos, o gráfico mostra apenas Gráfico e Análise técnica.
- Depois de esgotar as tentativas em um site, a coleta não volta a consultá-lo na mesma execução. Assim, um site parado não atrasa os outros.
- O painel é publicado pelo agendamento, pelo botão Run workflow e a cada mudança de arquivo.
- **Ampliação internacional, 29/12/2026, a pedido da pessoa:** blocos Estados Unidos e Europa em tabela densa do TradingView, com último, variação, abertura, máxima, mínima e fechamento anterior. No celular, lista simples.
- Símbolos conferidos em 29/12/2026 no componente real. Paris, Amsterdã e Madri têm atraso de 15 min; Frankfurt, Zurique e Milão mostram o último fechamento; Londres vem vazia, então as empresas britânicas usam a negociação em Nova York.
- **Mapa de calor, 29/12/2026:** só EUA, Brasil, Europa e Ásia, a pedido da pessoa. Europa e Ásia têm uma lista de escolha, porque não existe um mapa único de cada região. Códigos lidos no menu do próprio componente e testados um a um.
- **Notícias em formato de terminal, 29/12/2026:** uma lista única, das mais recentes para as mais antigas, com abas Todas, Brasil, Internacional, Economia, Empresas e Cripto. A ordem por relevância, com os pontos explicados, continua disponível. Ao lado, as manchetes internacionais do TradingView, que só funcionam em inglês.
- Fonte nova: Agência Senado, com reprodução livre e citação da fonte. Só entram títulos que tocam um tema de relevância. A EIA, dos EUA, foi testada e retirada: recusa o acesso do computador do GitHub (erro 403).
- A pessoa pediu a identidade visual da Bloomberg. O painel adota o formato de terminal, mas não copia marca, cores características nem telas da Bloomberg.
- **Empresas dos índices, 29/12/2026:** CAC 40, DAX 40, Dow Jones 30 e Euro Stoxx 50 completos. Todos os símbolos mostraram preço no componente real. Composições: CAC 40 e DAX pela lista de 22/12/2026 da Snowball Analytics, com os comunicados da Euronext e da STOXX de dezembro; Dow Jones pela aktiencheck.de (22/12/2026) e pelo comunicado da S&P de junho; Euro Stoxx 50 montado a partir da lista da STOXX e das revisões de 2025 e 2026.
- "Todas as ações" usa o rastreador do TradingView. Funcionou com EUA (8.477 ações), Alemanha (1.720), Polônia, Itália, Suíça, Espanha, Finlândia, Dinamarca, Grécia, Áustria e Hungria. França, Holanda, Bélgica e Reino Unido não existem na versão gratuita: o componente mostra os EUA sem avisar. Suécia e Noruega vêm vazias.
- Holanda não usa o nome AEX, porque a composição atual completa não foi confirmada.
- Qualquer ação abre pelo código completo, como NYSE:F.
- A lista de maiores altas dos EUA foi testada e recusada: traz quase só empresas minúsculas.
- Visual de terminal com identidade própria: fonte monoespaçada, blocos retos e destaque em ciano, no lugar do lilás. A regra do projeto proíbe o laranja sobre preto e outras marcas visuais da Bloomberg.
- Licença MIT, com "Autores do Painel de Mercado" no lugar de um nome pessoal.
- Quando o teclado está preso em um componente do TradingView, os atalhos não chegam ao painel. A ajuda explica.

## Símbolos

Conferidos em 29/12/2026, nos componentes reais: todos os ativos exibidos mostraram preço.

- **Mudança de código:** a antiga Eletrobras (ELET3) é AXIA3 desde 10/11/2025. Nenhum outro código da lista precisou de correção.
- **Presentes na carteira do Ibovespa de 10/12/2026:** AXIA3, SBSP3, PRIO3, EQTL3, RDOR3, GGBR4, RADL3, LREN3, MGLU3 e CSNA3, segundo página de terceiros. Os demais foram conferidos só pelo preço no TradingView.
- **DI futuro (`DI11!`):** o TradingView escolhe o vencimento do contrato contínuo, e a tela não diz qual é.
- **Mapa de calor:** `IBOV` funciona. Um conjunto desconhecido mostra o S&P 500 sem avisar.
- **Recusados ou vazios:** S&P 500, Nasdaq 100, Dow Jones, Russell 2000 e VIX oficiais; taxas dos títulos dos EUA de 2, 10 e 30 anos. Trocados por CFD ou ETF, com o nome real.
- **Minério de ferro:** nenhum símbolo funcionou (`SGX:FEF1!`, `COMEX:TIO1!`, `NYMEX:TIO1!`, `DCE:I1!` e outros). Ficou fora.
- **Não confirmados:** nenhum dos exibidos. As reservas em `js/simbolos.js` também mostraram preço.

## Fontes consultadas

| Fonte | Data | Resultado |
|---|---|---|
| Horário da B3 (comunicado de 28/10/2026 no site da B3 e imprensa) | 29/12/2026 | Confirmado em resultado de busca |
| Horário da NYSE (site da NYSE) | 29/12/2026 | Confirmado em resultado de busca: 9h30 às 16h |
| Horário da Bolsa de Londres, 8h às 16h30 | 29/12/2026 | Confirmado no site da bolsa |
| Componentes do TradingView (faixa, lista e mapa) | 29/12/2026 | Funcionaram em navegador real, com a mesma política de segurança do painel |
| Atraso informado pelo TradingView | 29/12/2026 | B3 e ações dos EUA: 15 min. Mapa do Ibovespa: marca D, a mesma dos 15 min. Mapa do S&P 500: fim do dia. Câmbio e CFD: sem marca de atraso |
| Binance, WebSocket público | 29/12/2026 | Funcionou em navegador real, com os quatro pares |
| Banco Central, SGS (432, 12, 13522, 189, 24363, 24369 e 1) | 29/12/2026 | Responderam em navegador real. Sem valores no período, o SGS devolve erro 404 |
| Banco Central, Focus anual e 12 meses | 29/12/2026 | Responderam. Indicadores: IPCA, Selic, PIB Total e Câmbio. A última projeção da Selic para 2026 é de 09/12 |
| Tesouro dos EUA, curva de juros (XML) | 29/12/2026 | Respondeu. O robots.txt permite o acesso |
| Agência Brasil (economia, internacional e política) | 29/12/2026 | Responderam. Permite reprodução com citação da fonte |
| Banco Central (notícias, notas e Copom) | 29/12/2026 | Responderam, em formato Atom. O robots.txt permite |
| IBGE, API de notícias | 29/12/2026 | Respondeu. Horário de Brasília |
| Banco Central, PTAX de outras moedas | 29/12/2026 | Respondeu para USD, EUR, GBP e JPY. São usados só os boletins de fechamento |
| TradingView, altas e baixas da B3 | 29/12/2026 | Funcionou, com atraso de 15 min |
| TradingView, gráfico | 29/12/2026 | Funcionou com PETR4, IBOV, S&P 500 (CFD), Nikkei, DI futuro, ouro e BTC/BRL. Os outros ativos não foram conferidos no gráfico |
| IBGE, API do calendário | 29/12/2026 | Respondeu. Horários em UTC |
| Copom 2027: Comunicado nº 45.452, de 23/06/2026 | 29/12/2026 | Lido no site do Banco Central |
| Fed 2027: calendário revisado de 12/11/2026 | 29/12/2026 | Lido em cópia do dia da página oficial. Decisões às 14h de Nova York |
| TradingView, calendário econômico | 29/12/2026 | Funcionou em navegador real |
| Federal Reserve e Banco Central Europeu (RSS) | 29/12/2026 | Lidos em cópia recente, não ao vivo |
| InfoMoney (RSS) | 29/12/2026 | Descartado: responde, mas com lista vazia |
| Money Times (RSS) | 29/12/2026 | Descartado: os termos proíbem distribuir o conteúdo sem autorização |
| TradingView, notícias | 29/12/2026 | Sem notícias para Ibovespa, PETR4 e dólar. Funciona para o S&P 500, em inglês |
| TradingView, gráfico, perfil, dados financeiros e análise técnica | 29/12/2026 | Funcionaram com PETR4, para uso na etapa 7 |
| Limites do GitHub Pages e do Actions | 29/12/2026 | Documentação oficial: gratuito em repositório público, 100 GB de tráfego por mês, sem uso comercial, agendamento desligado após 60 dias sem atividade |
| Ações do GitHub | 29/12/2026 | Hashes lidos nos repositórios oficiais: checkout v7.0.1, upload-pages-artifact v5.0.1 e deploy-pages v5.0.1 |

## Pendências

- Conferir o painel montado com dados reais no navegador da pessoa. As fontes foram testadas de verdade, mas separadas do painel.
- Rodar a coleta em Python contra as fontes reais: o ambiente do Claude bloqueia esses sites. Será confirmado na primeira execução no GitHub, na etapa 9.
- Rodar o arquivo de publicação no GitHub: só é possível na etapa 9.
- Poucas fontes jornalísticas permitem o uso. Avaliar outras, se a pessoa conseguir autorização.
- Atualizar `dados/eventos-fixos.json` com as datas de 2028, a partir de junho de 2027.
- Conferir a notificação do navegador em um aparelho de verdade.
- Minério de ferro: procurar fonte gratuita.
- Conferir a tela em Firefox, Safari e em um celular de verdade.
