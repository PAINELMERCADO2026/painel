# Painel de Mercado

Painel gratuito de acompanhamento de mercado, em português do Brasil. Site estático, sem cadastro.

Não é recomendação de investimento. Projeto independente, sem vínculo com a Bloomberg.

## Guias

- [PUBLICAR.md](PUBLICAR.md): como colocar no ar, um clique por passo.
- [MANUTENCAO.md](MANUTENCAO.md): como manter, mudar ou tirar do ar.
- [REVISAO.md](REVISAO.md): o que foi verificado e o que falta conferir.

## Como abrir

Abra `index.html` no navegador, com dois cliques. `teste-estados.html` mostra os cinco estados dos blocos com valores fictícios. `teste-simbolos.html` carrega cada ativo sozinho, para achar os que falham.

Para trocar um ativo, edite `js/simbolos.js`. A barra de comandos, os favoritos e o gráfico usam a mesma lista.

Para ver os comandos, abra o painel e digite AJUDA.

## Organização

| Local | Conteúdo |
|---|---|
| `index.html`, `privacidade.html` | Páginas do site |
| `css/`, `js/` | Aparência e módulos |
| `dados/` | JSON gerado pela coleta, que não vai para o repositório, e `eventos-fixos.json`, mantido à mão |
| `dados-demo/` | Exemplos fictícios, só para teste |
| `coleta/` | Scripts Python: `comum.py` (rede segura), `indicadores.py`, `noticias.py`, `calendario.py`, `relevancia.json` (regras das notícias) e `importancia.json` (importância das divulgações do IBGE) |
| `.github/workflows/atualizar.yml` | Testa, coleta e publica. A meta é a cada 15 minutos, mas o GitHub pode atrasar |
| `REVISAO.md` | Revisão de segurança, dados e uso |
| `testes/` | Testes automáticos, gerador da prévia e `versoes.py`, que na publicação põe a versão no endereço de cada arquivo, para o navegador não misturar páginas novas com scripts antigos |

## Testes

- `python3 -m unittest discover -s testes` roda os testes da coleta. Precisa do Python 3.11 ou mais novo.
- `node --test` roda os testes da tela. Precisa do Node.js 20 ou mais novo, sem pacotes.
- `python3 testes/gerar_previa.py previa.html` gera a prévia em um só arquivo.

## Coleta

`python3 coleta/indicadores.py` consulta o Banco Central e o Tesouro dos EUA e grava `dados/indicadores.json`. Se uma fonte falha, as outras seguem, e o último valor publicado é mantido com a data original.

`python3 coleta/noticias.py` reúne as manchetes das últimas 48 horas e grava `dados/noticias.json`, só com título, fonte, horário e link. Para mudar palavras e pontos, edite `coleta/relevancia.json`, sempre em minúsculas e sem acento.

`python3 coleta/calendario.py` monta a agenda dos próximos 45 dias. As datas do Copom e do Fed ficam em `dados/eventos-fixos.json`, copiadas das páginas oficiais. **Atualize esse arquivo uma vez por ano**: o painel avisa quando faltarem menos de 60 dias para a lista acabar.

Se a coleta não conseguir ler o que já está publicado e alguma fonte também falhar ou vier vazia, a publicação é interrompida. Assim, nenhum dado válido é apagado. O GitHub mostrará essa execução como falha, e a próxima tenta de novo.

## Segurança

- A política de conteúdo (CSP) libera só estes endereços externos. Não há `unsafe-inline` nem `unsafe-eval`.

| Endereço | Para quê |
|---|---|
| `s3.tradingview.com` | Carregador dos componentes do TradingView |
| `www.tradingview-widget.com` | Quadro (iframe) onde as cotações aparecem |
| `data-stream.binance.vision` | Cotações de cripto, só leitura |

- O carregador do TradingView insere um pequeno estilo próprio. Ele é autorizado pelo resumo criptográfico exato. Se o TradingView mudar esse estilo, o console mostrará um aviso, sem afetar as cotações.
- Os componentes usados são os de iframe, porque isolam o código do TradingView. O carregador, porém, roda na página do painel: é uma confiança necessária no fornecedor.
- Na `previa.html`, o código embutido é autorizado por resumo criptográfico (hash). Ela serve só para teste e não deve ser publicada.
- Limitação: `frame-ancestors` não funciona em `<meta>`, e o GitHub Pages não permite cabeçalhos próprios. Por isso, o site não consegue impedir que outra página o exiba dentro de um quadro.

## Licença

O código usa a licença MIT, no arquivo `LICENSE`. Ela **não** cobre dados de terceiros: cotações, notícias, indicadores e marcas pertencem às suas fontes e seguem os termos de cada uma. Quem quiser usar o painel em um negócio deve conferir esses termos antes.
