"""Põe a versão no endereço dos arquivos do site. Uso: python3 testes/versoes.py PASTA

Sem isso, logo após uma publicação, o navegador pode juntar a página nova com scripts antigos."""
import hashlib, re, sys
from pathlib import Path


def aplicar(pasta):
    pasta, total = Path(pasta), 0

    def trocar(m):
        nonlocal total
        total += 1
        resumo = hashlib.sha256((pasta / m[2]).read_bytes()).hexdigest()[:10]
        return f'{m[1]}{m[2]}?v={resumo}"'

    for pagina in sorted(pasta.glob("*.html")):
        texto = pagina.read_text(encoding="utf-8")
        pagina.write_text(re.sub(r'((?:src|href)=")((?:js|css)/[\w-]+\.(?:js|css))"', trocar, texto), encoding="utf-8")
    return total


if __name__ == "__main__":
    n = aplicar(sys.argv[1])
    if not n:
        sys.exit("Nenhum arquivo encontrado nas páginas.")
    print(f"{n} endereços com versão.")
