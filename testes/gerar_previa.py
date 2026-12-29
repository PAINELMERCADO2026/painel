"""Junta o projeto em um só arquivo de teste. Uso: python3 testes/gerar_previa.py DESTINO.html"""
import base64, hashlib, re, sys
from pathlib import Path

raiz = Path(__file__).resolve().parent.parent
ler = lambda nome: (raiz / nome).read_text(encoding="utf-8")
trecho = lambda nome: ler(nome).split("<!-- texto:inicio -->")[1].split("<!-- texto:fim -->")[0]
resumo = lambda t: "'sha256-" + base64.b64encode(hashlib.sha256(t.encode()).digest()).decode() + "'"

pagina = ler("index.html")
scripts = re.findall(r'<script src="([^"]+)"></script>\n', pagina) + ["js/teste-estados.js", "js/privacidade.js"]
js = "\n".join(ler(s) for s in scripts)
css = ler("css/estilo.css")
if "</script" in js.lower() or "</style" in css.lower():
    sys.exit("Conteúdo impede a junção em um só arquivo.")
icone = "data:image/svg+xml;base64," + base64.b64encode(ler("favicon.svg").encode()).decode()

# Em vez de liberar 'unsafe-inline', autoriza só estes dois trechos pelo resumo criptográfico.
externo = re.search(r'Content-Security-Policy" content="([^"]+)', pagina)[1]
parte = lambda nome: re.search(nome + r" ([^;]+)", externo)[1].replace("'self'", "").strip()
csp = (f"default-src 'none'; script-src {resumo(js)} {parte('script-src')}; style-src {resumo(css)} {parte('style-src')}; "
       f"img-src data:; connect-src {parte('connect-src')}; frame-src {parte('frame-src')}; "
       "object-src 'none'; base-uri 'none'; form-action 'none'")
pagina = re.sub(r'(Content-Security-Policy" content=")[^"]+', lambda m: m[1] + csp, pagina)
pagina = pagina.replace('href="favicon.svg"', f'href="{icone}"')
pagina = pagina.replace('<link rel="stylesheet" href="css/estilo.css">', f"<style>{css}</style>")
pagina = re.sub(r'<script src="[^"]+"></script>\n', "", pagina)
pagina = pagina.replace('href="privacidade.html"', 'href="#privacidade"')
pagina = pagina.replace("</footer>", ' <p>Só nesta prévia: <a href="#testes">ver os testes, logo abaixo</a>.</p>\n</footer>\n'
                        + trecho("teste-estados.html") + trecho("privacidade.html").replace("<h1>", "<h2>").replace("</h1>", "</h2>"))
# Dados coletados entram como exemplo fictício, com a faixa de aviso.
for nome in ("indicadores", "noticias", "calendario"):
    demo = ler(f"dados-demo/{nome}.json")
    if "<" in demo:
        sys.exit("O exemplo não pode conter marcação.")
    pagina = pagina.replace("</body>", f'<script type="application/json" id="demo-{nome}">{demo}</script>\n</body>')
pagina = pagina.replace("</body>", f"<script>{js}</script>\n</body>")
Path(sys.argv[1]).write_text(pagina, encoding="utf-8")
