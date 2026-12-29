import re, shutil, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import versoes

RAIZ = Path(__file__).resolve().parent.parent


class TesteVersoes(unittest.TestCase):
    def montar(self, pasta):
        for nome in ("index.html", "privacidade.html"):
            shutil.copy(RAIZ / nome, pasta)
        for nome in ("js", "css"):
            shutil.copytree(RAIZ / nome, Path(pasta) / nome)

    def test_todos_os_arquivos_do_site_ganham_versao(self):
        with tempfile.TemporaryDirectory() as pasta:
            self.montar(pasta)
            self.assertGreater(versoes.aplicar(pasta), 20)
            for pagina in Path(pasta).glob("*.html"):
                texto = pagina.read_text(encoding="utf-8")
                for endereco in re.findall(r'(?:src|href)="((?:js|css)/[^"]+)"', texto):
                    self.assertRegex(endereco, r"\?v=[0-9a-f]{10}$")

    def test_so_o_arquivo_alterado_muda_de_versao(self):
        with tempfile.TemporaryDirectory() as a, tempfile.TemporaryDirectory() as b:
            self.montar(a)
            self.montar(b)
            alvo = Path(b) / "js" / "barra.js"
            alvo.write_text(alvo.read_text(encoding="utf-8") + "\n", encoding="utf-8")
            versoes.aplicar(a)
            versoes.aplicar(b)
            linhas = [(Path(x) / "index.html").read_text(encoding="utf-8").splitlines() for x in (a, b)]
            diferentes = [y for x, y in zip(*linhas) if x != y]
            self.assertEqual(len(diferentes), 1)
            self.assertIn("js/barra.js", diferentes[0])


if __name__ == "__main__":
    unittest.main()
