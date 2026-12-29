"""Respostas em testes/respostas/: trechos reais das fontes, copiados em 29/12/2026 (só título, link e data)."""
import copy
import datetime as dt
import json
import sys
import time
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "coleta"))
import noticias as n  # noqa: E402
from comum import ErroColeta  # noqa: E402

AGORA = dt.datetime(2026, 12, 29, 15, 0, tzinfo=dt.timezone.utc)  # 12h em Brasília
# Cópia congelada: mudar coleta/relevancia.json não quebra estes testes.
REGRAS = n.ler_regras(RAIZ / "testes/respostas/relevancia_teste.json")
ABR = "https://agenciabrasil.ebc.com.br/"


def baixar(trocas=None):
    def f(url, **_):
        fonte = next(x for x in n.FONTES if x["url"].split("{")[0] == url.split("2026")[0].split("2027")[0] or x["url"] == url)
        r = (trocas or {}).get(fonte["id"], (trocas or {}).get("*"))
        if isinstance(r, Exception):
            raise r
        if r is not None:
            return r(url) if callable(r) else r
        return (RAIZ / "testes/respostas" / f"{fonte['id']}.{'json' if fonte['formato'] == 'ibge' else 'xml'}").read_bytes()
    return f


def rodar(trocas=None, agora=AGORA, anterior=None):
    doc, falhas = n.coletar(agora, baixar=baixar(trocas), anterior=anterior, regras=REGRAS)
    n.validar(json.loads(json.dumps(doc)))
    return doc, falhas


def rss(*itens):
    return ('<rss version="2.0"><channel>' + "".join(
        f"<item><title>{t}</title><link>{u}</link><pubDate>{d}</pubDate></item>" for t, u, d in itens) + "</channel></rss>").encode()


HOJE = "Tue, 29 Dec 2026 11:30:00 -0300"
SO = {"*": ErroColeta("fonte não respondeu")}


def so(*itens, fonte="abr_economia"):
    return rodar({**SO, fonte: rss(*itens)})[0]["itens"]


class Coleta(unittest.TestCase):
    def test_respostas_reais(self):
        doc, falhas = rodar()
        self.assertEqual(falhas, [])
        t = [i["titulo"] for i in doc["itens"]]
        self.assertTrue(t[0].startswith("Taxa de desocupação"))
        self.assertEqual((doc["itens"][0]["pontos"], doc["itens"][0]["destaque"]), (55, False))  # inflação/emprego 30, oficial 20, até 12 h 5
        mais_cedo, _ = rodar(agora=AGORA - dt.timedelta(minutes=30))
        self.assertEqual((mais_cedo["itens"][0]["pontos"], mais_cedo["itens"][0]["destaque"]), (62, True))
        self.assertNotIn("O IPCA-15 é de 0,67% em dezembro", t)     # mais de 48 h
        self.assertFalse(any("Kassab" in x for x in t))             # antiga e sem tema econômico

    def test_so_titulo_fonte_horario_e_link(self):
        permitido = {"titulo", "url", "fonte", "origem", "publicado", "idioma", "categorias", "pontos", "criterios", "tambem", "destaque"}
        for i in rodar()[0]["itens"]:
            self.assertEqual(set(i), permitido)

    def test_links_vao_para_a_fonte_em_https(self):
        for i in rodar()[0]["itens"]:
            self.assertRegex(i["url"], r"^https://[^/]+/[^/]")
        self.assertEqual(n.link_seguro("http://agenciadenoticias.ibge.gov.br/a.html", "agenciadenoticias.ibge.gov.br"), "https://agenciadenoticias.ibge.gov.br/a.html")
        self.assertEqual(n.link_seguro("https://www.bcb.gov.br//detalhenoticia/1/nota", "www.bcb.gov.br"), "https://www.bcb.gov.br/detalhenoticia/1/nota")

    def test_conteudo_perigoso(self):
        itens = so(("&lt;script&gt;alert(1)&lt;/script&gt;Selic &lt;img src=x onerror=alert(1)&gt;cai", ABR + "a", HOJE),
                   ("Link ruim", "javascript:alert(1)", HOJE), ("Outro site", "https://exemplo.com/a", HOJE), ("Parecido", "https://agenciabrasil.ebc.com.br.exemplo.com/", HOJE))
        self.assertEqual(len(itens), 1)
        self.assertNotIn("<", itens[0]["titulo"])
        for ruim in (b'<!DOCTYPE rss [<!ENTITY x "y">]><rss version="2.0"><channel/></rss>', b"<html></html>", b"", b"<rss", rss()):
            doc, _ = rodar({"abr_economia": ruim})
            self.assertEqual(doc["fontes"][0]["situacao"], "erro")
            self.assertTrue(any(i["origem"] == "ibge" for i in doc["itens"]))

    def test_fonte_exagerada_nao_trava(self):
        inicio = time.monotonic()
        n.comum.texto_limpo("<" * 2000000)
        itens = [(f"Assunto {k} palavra{k} outra{k}", f"{ABR}{k}", HOJE) for k in range(3000)]
        self.assertLessEqual(len(so(*itens)), n.MAXIMO)
        self.assertLess(time.monotonic() - inicio, 10)

    def test_janela_de_tempo(self):
        itens = so(("Antiga", ABR + "1", "Sun, 27 Dec 2026 11:59:00 -0300"), ("Limite", ABR + "2", "Sun, 27 Dec 2026 12:01:00 -0300"),
                   ("Pouco adiantada", ABR + "3", "Tue, 29 Dec 2026 12:09:00 -0300"), ("Do futuro", ABR + "4", "Tue, 29 Dec 2026 12:11:00 -0300"),
                   ("Sem data", ABR + "5", ""), ("Sem fuso", ABR + "6", "Tue, 29 Dec 2026 11:00:00"))
        self.assertEqual({i["titulo"] for i in itens}, {"Limite", "Pouco adiantada"})

    def test_queda_de_uma_fonte_fica_visivel_e_preserva_manchetes(self):
        antes, _ = rodar()
        doc, falhas = rodar({"ibge": ErroColeta("fonte não respondeu")}, anterior=antes)
        self.assertEqual(falhas, ["ibge: fonte não respondeu"])
        self.assertEqual([f["id"] for f in doc["fontes"] if f["situacao"] == "erro"], ["ibge"])
        self.assertTrue(any(i["origem"] == "ibge" for i in doc["itens"]))
        doc, _ = rodar(SO, agora=AGORA + dt.timedelta(days=3), anterior=antes)
        self.assertEqual(doc["itens"], [])

    def test_virada_de_ano_no_banco_central(self):
        vazio = b'<feed xmlns="http://www.w3.org/2005/Atom"></feed>'
        dezembro = b'<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Nota de dezembro</title><updated>2026-12-31T10:00:00-03:00</updated><link rel="alternate" href="https://www.bcb.gov.br//detalhenoticia/9/nota"/></entry></feed>'
        doc, falhas = rodar({**SO, "bcb_notas": lambda u: dezembro if "ano=2026" in u else vazio}, agora=dt.datetime(2027, 1, 1, 15, tzinfo=dt.timezone.utc))
        self.assertEqual([i["titulo"] for i in doc["itens"]], ["Nota de dezembro"])
        self.assertFalse(any(f.startswith("bcb_notas") for f in falhas))

    def test_validacao_recusa_adulterado(self):
        bom, _ = rodar()
        for campo, valor in (("url", "javascript:alert(1)"), ("url", "https://exemplo.com/"), ("titulo", ""), ("pontos", 999), ("publicado", "ontem"), ("categorias", ["x"])):
            d = copy.deepcopy(bom)
            d["itens"][0][campo] = valor
            with self.assertRaises(ValueError):
                n.validar(d)


class Relevancia(unittest.TestCase):
    def pontos(self, titulo, oficial=False, fontes=1, horas=20):
        return dict(n.pontuar(titulo, oficial, fontes, dt.timedelta(hours=horas), REGRAS))

    def test_soma_item_por_item(self):
        self.assertEqual(self.pontos("Copom mantém Selic e cita inflação e dólar", True, 3, 0.5),
                         {"Juros": 40, "Inflação, PIB, emprego ou contas públicas": 30, "Empresas, petróleo, minério ou câmbio": 15,
                          "Comunicado oficial": 20, "3 fontes": 30, "Menos de 1 h": 20})
        self.assertEqual(self.pontos("Nada demais", fontes=5), {"5 fontes": 30})
        self.assertEqual([sum(self.pontos("x", horas=h).values()) for h in (0.9, 1, 2.9, 3, 11.9, 12)], [20, 12, 12, 5, 5, 0])

    def test_palavras_inteiras(self):
        for t in ("Federação da indústria se reúne", "Confederação elege presidente", "Vale a pena viajar", "Desempregado", "Pibinho"):
            self.assertEqual(self.pontos(t), {}, t)
        self.assertIn("Juros", self.pontos("Fed: decisão sai hoje"))
        self.assertIn("Juros", self.pontos("Alta da SELIC."))

    def test_exclusoes(self):
        for t in ("Curso gratuito de finanças", "Mega-Sena acumula", "Horóscopo do dia", "Conteúdo patrocinado: invista"):
            self.assertTrue(n.excluida(t, REGRAS), t)
        for t in ("Reforma em curso no Congresso", "Recurso ao Supremo", "Concurso público"):
            self.assertFalse(n.excluida(t, REGRAS), t)

    def test_regras_em_uso_sao_validas(self):
        r = n.ler_regras()
        self.assertTrue(r["temas"] and all(type(t["pontos"]) is int and len(t["nome"]) <= 60 for t in r["temas"]))
        self.assertLessEqual(r["destaque_maximo"], 5)

    def test_no_maximo_cinco_destaques(self):
        titulos = ("Copom e inflação dividem economistas", "Fed observa emprego antes de decidir", "Selic pesa no PIB do agro", "BCE vê deflação distante",
                   "Taxa de juros encarece dívida pública", "Política monetária ignora déficit, diz estudo", "Fomc publica ata sobre salário mínimo")
        itens = so(*((t, f"{ABR}{k}", HOJE) for k, t in enumerate(titulos)))
        self.assertEqual(len(itens), 7)
        self.assertEqual(sum(i["destaque"] for i in itens), 5)
        self.assertTrue(all(i["pontos"] >= 60 for i in itens if i["destaque"]))

    def test_repetidas(self):
        self.assertTrue(n.parecidas("Copom mantém Selic em 13,75% ao ano", "COPOM mantem a Selic em 13,75% ao ano!"))
        self.assertTrue(n.parecidas("Petrobras anuncia novo plano de investimentos", "Petrobras anuncia plano de investimentos"))
        self.assertFalse(n.parecidas("Copom mantém Selic em 13,75%", "Copom mantém Selic em 14,25%"))
        self.assertFalse(n.parecidas("282ª Reunião do Copom: comunicado oficial", "283ª Reunião do Copom: comunicado oficial"))
        self.assertFalse(n.parecidas("Dólar sobe", "Dólar cai"))

    def test_grupo_mostra_a_oficial_e_conta_fontes(self):
        t = "Taxa de desocupação é de 5,0% e taxa de subutilização é de 12,7% no trimestre encerrado em novembro"
        doc, _ = rodar({"abr_economia": rss((t, ABR + "x", HOJE)), "abr_internacional": rss((t, ABR + "y", HOJE))})
        i = [x for x in doc["itens"] if x["titulo"] == t]
        self.assertEqual(len(i), 1)
        self.assertEqual((i[0]["fonte"], [x["fonte"] for x in i[0]["tambem"]]), ("IBGE", ["Agência Brasil"]))
        self.assertIn(["2 fontes", 15], i[0]["criterios"])


if __name__ == "__main__":
    unittest.main()
