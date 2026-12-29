# Como publicar o painel

Para quem nunca usou o GitHub. Use um computador. O GitHub é em inglês, então os nomes dos botões aparecem aqui como estão na tela. Eles podem mudar um pouco com o tempo.

## Antes de começar

- **Seu nome de usuário e todos os arquivos do projeto serão públicos.** Qualquer pessoa poderá vê-los. O nome de usuário também aparece no endereço do site.
- Escolha um nome de usuário sem seu nome completo, CPF, data de nascimento ou telefone.
- **É gratuito.** O GitHub não cobra por este uso em repositórios públicos. Se alguma tela pedir cartão, pare: não é necessário.
- Digite senha e códigos só em `github.com`. Não envie nenhum deles pelo chat, nem para o Claude.
- O GitHub não permite usar o Pages como hospedagem de loja, negócio on-line ou serviço pago. Mantenha o painel como projeto pessoal e gratuito.

## Parte 1: criar a conta

Se já tem conta, vá para o passo 6.

1. Abra `https://github.com`.
2. Clique em **Sign up**.
3. Preencha e-mail, senha e nome de usuário. Use uma senha que você não usa em outro lugar.
4. Siga as telas até o fim.
5. Abra seu e-mail e confirme a conta com o código recebido.

## Parte 2: proteger a conta

6. Clique na sua foto, no canto superior direito.
7. Clique em **Settings**.
8. No menu à esquerda, clique em **Emails**.
9. Ligue **Keep my email addresses private**, para seu e-mail não aparecer no projeto.
10. No menu à esquerda, clique em **Password and authentication**.
11. Clique em **Enable two-factor authentication**.
12. Leia o código QR com um aplicativo autenticador no celular.
13. Digite na página o código que o aplicativo mostra.
14. Clique em **Download** para salvar os códigos de recuperação. Guarde-os em lugar seguro: sem eles, perder o celular pode significar perder a conta.
15. Conclua as telas até ver a confirmação.

## Parte 3: criar o repositório

Repositório é a pasta do projeto no GitHub.

16. Abra `https://github.com/new`.
17. Em **Repository name**, digite `painel`. Não use dados pessoais.
18. Em visibilidade, escolha **Public**.
19. Ligue **Add README**.
20. Clique em **Create repository**.

## Parte 4: enviar os arquivos

21. No computador, extraia o `painel-mercado.zip`. No Windows, clique nele com o botão direito e em **Extrair tudo**. No Mac, dê dois cliques.
22. Abra a pasta extraída até ver o arquivo `index.html`.
23. Mostre os itens ocultos, para a pasta `.github` aparecer. No Mac, aperte **Command + Shift + ponto**. No Linux, **Ctrl + H**. No Windows, ela costuma já aparecer.
24. No repositório, clique em **Add file**.
25. Clique em **Upload files**.
26. Na pasta do computador, selecione tudo, com **Ctrl + A** ou **Command + A**.
27. Arraste a seleção para a página do GitHub. Arraste o conteúdo, não a pasta `painel-mercado` inteira.
28. Espere todos os arquivos carregarem. São 86, e o limite é de 100 por envio.
29. Clique em **Commit changes**.

Confira: a lista do repositório deve mostrar `index.html` e as pastas `.github`, `coleta`, `css`, `dados`, `js` e `testes`.

### Se a pasta `.github` não apareceu

Crie o arquivo pelo site:

1. Clique em **Add file**.
2. Clique em **Create new file**.
3. No campo do nome, digite `.github/workflows/atualizar.yml`. As barras criam as pastas.
4. Copie o texto do quadro no fim deste guia.
5. Cole na área grande da página. Os espaços do começo das linhas precisam ficar iguais.
6. Clique em **Commit changes**.
7. Confirme em **Commit changes**.

## Parte 5: ativar o site

30. No repositório, clique em **Settings**.
31. No menu à esquerda, clique em **Pages**.
32. Em **Build and deployment**, abra a lista **Source**.
33. Escolha **GitHub Actions**. Não é preciso escolher nenhum modelo.

## Parte 6: publicar pela primeira vez

O envio dos arquivos já inicia uma execução. Se ela ficou vermelha, é porque o site ainda não estava ativado. Ignore e siga.

34. No alto do repositório, clique em **Actions**. Se aparecer um pedido para ativar os workflows, aceite.
35. No menu à esquerda, clique em **Atualizar e publicar**.
36. Clique em **Run workflow**.
37. Na caixa que abrir, clique no botão verde **Run workflow**.
38. Espere alguns minutos e recarregue a página. O sinal verde indica que deu certo.
39. Abra **Settings** e depois **Pages**.
40. Clique em **Visit site**.

O endereço será `https://SEU-USUARIO.github.io/painel/`. Na primeira vez, ele pode levar alguns minutos para abrir.

## Se der errado

| O que aparece | O que fazer |
|---|---|
| **Atualizar e publicar** não está em Actions | O arquivo do workflow não foi enviado. Veja "Se a pasta `.github` não apareceu" |
| Sinal vermelho na etapa `publicar` | O Pages não estava ativo. Repita os passos 30 a 33 e depois 34 a 37 |
| Sinal vermelho na etapa `montar` | Clique na execução, depois em `montar`, e copie a mensagem do trecho em vermelho |
| O site mostra erro 404 | Espere 10 minutos. Confira se `index.html` está na raiz, e não dentro de outra pasta |
| Um bloco mostra "Indisponível" | A fonte pode estar fora do ar. Espere a próxima atualização |

Se não resolver, escreva `CORRIGIR:` ao Claude e conte o que apareceu. Nunca envie senha, código ou token.

## Conferência depois de publicar

Responda sim ou não para cada item, no chat:

1. O link abre em janela anônima, sem login, no computador e no celular?
2. Cotações, notícias, indicadores e calendário mostram dados reais?
3. A faixa "DEMONSTRAÇÃO" **não** aparece em nenhum lugar?
4. O console do navegador está sem bloqueio? Aperte **F12**, abra **Console**, recarregue a página e procure "Content Security Policy". No Mac, use **Command + Option + J** no Chrome. Se aparecer algo, copie o texto.
5. Selic, IPCA e dólar PTAX conferem com o site do Banco Central, `https://www.bcb.gov.br`?
6. Depois de uma hora, há em **Actions** alguma execução marcada como **Scheduled**?

## Texto para compartilhar

> Fiz um painel gratuito para acompanhar o mercado: cotações, notícias, indicadores e calendário econômico em uma tela só. Não precisa de cadastro. As cotações da B3 têm atraso de 15 minutos. É informativo, não é recomendação de investimento.
> https://SEU-USUARIO.github.io/painel/

Troque `SEU-USUARIO` pelo seu.

## Conteúdo do arquivo `atualizar.yml`

Só para quem precisou criar o arquivo pelo site.

```yaml
name: Atualizar e publicar

on:
  workflow_dispatch:
  push:
    branches: [main]
  schedule:
    # A cada 15 minutos, fora dos minutos 0 e 30, que são os mais disputados.
    - cron: "7,22,37,52 * * * *"

# Nenhuma permissão por padrão. Cada tarefa declara só o que usa.
permissions: {}

concurrency:
  group: publicar
  cancel-in-progress: false

jobs:
  montar:
    runs-on: ubuntu-24.04
    timeout-minutes: 15
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - name: Testar
        run: |
          python3 -m unittest discover -s testes
          node --test
      - name: Coletar
        run: |
          python3 coleta/indicadores.py
          python3 coleta/noticias.py
          python3 coleta/calendario.py
      - name: Separar só o que vai ao ar
        run: |
          mkdir -p _site
          cp index.html privacidade.html favicon.svg _site/
          cp -r css js dados _site/
          rm -f _site/js/teste-*.js
      - uses: actions/upload-pages-artifact@184611a949513b20f61dfa428290541c8711cfdf # v5.0.1
        with:
          path: _site

  publicar:
    needs: montar
    runs-on: ubuntu-24.04
    timeout-minutes: 10
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: ${{ steps.pages.outputs.page_url }}
    steps:
      - id: pages
        uses: actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346 # v5.0.1
```
