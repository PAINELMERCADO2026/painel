"""Rodar na pasta do projeto: python3 -m unittest discover -s testes

As respostas em testes/respostas/ são trechos reais das fontes, copiados em 29/12/2026.
"""
import copy
import datetime as dt
import io
import json
import os
import re
import sys
import tempfile
import unittest
import urllib.error
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "coleta"))
import comum  # noqa: E402
import indicadores as ind  # noqa: E402
from comum import ErroColeta  # noqa: E402

AGORA = dt.datetime(2026, 12, 29, 14, 30, tzinfo=dt.timezone.utc)
RESPOSTAS = RAIZ / "testes" / "respostas"


def fonte(trocas=None):
    """Imita comum.baixar. trocas: {pedaço do endereço: bytes ou exceção}"""
    def baixar(url, **_):
        comum.conferir_url(url)
        for pedaco, r in (trocas or {}).items():
            if pedaco in url:
                if isinstance(r, Exception):
                    raise r
                return r
        if "/PTAX/" in url:
            return (RESPOSTAS / "ptax.json").read_bytes()
        m = re.search(r"sgs\.(\d+)/", url)
        nome = f"sgs_{m[1]}.json" if m else "focus_12m.json" if "12Meses" in url else "focus_anual.json" if "Anuais" in url else "tesouro.xml"
        return (RESPOSTAS / nome).read_bytes()
    return baixar


def rodar(trocas=None, agora=AGORA, anterior=None):
    doc, falhas = ind.coletar(agora, baixar=fonte(trocas), anterior=anterior)
    ind.validar(json.loads(json.dumps(doc)))
    return {i["id"]: i for i in doc["itens"]}, falhas, doc


class Indicadores(unittest.TestCase):
    def test_resposta_normal(self):
        i, falhas, _ = rodar()
        self.assertEqual(falhas, [])
        self.assertEqual(i["ipca_12m"]["valor"], 4.82)
        self.assertEqual(i["ipca_12m"]["anterior"], 4.63)
        self.assertEqual(i["ptax_dolar"]["referencia"], "2026-12-28")
        self.assertEqual(i["eua_10a"]["valor"], 5.04)
        self.assertEqual(i["focus_cambio_2027"]["valor"], 5.55)

    def test_fonte_vazia_nao_apaga_o_que_ja_foi_publicado(self):
        _, _, bom = rodar()
        i, falhas, doc = rodar({"sgs.432/": b"[]"}, anterior=bom)
        self.assertEqual((i["selic_meta"]["valor"], i["selic_meta"]["motivo"]), (13.75, "fonte sem valores"))
        _, falhas, doc = rodar({"sgs.432/": b"[]"})
        self.assertTrue(ind.perderia_dados(doc, falhas, seguro=False))
        self.assertFalse(ind.perderia_dados(doc, falhas, seguro=True))
        self.assertFalse(ind.perderia_dados(bom, [], seguro=False))

    def test_selic_ignora_data_futura(self):
        s = rodar()[0]["selic_meta"]
        self.assertEqual((s["valor"], s["referencia"]), (13.75, "2026-12-29"))
        self.assertTrue(all(d <= "2026-12-29" for d, _ in s["historico"]))

    def test_selic_compara_com_a_meta_anterior(self):
        r = [{"data": d, "valor": v} for d, v in (("01/10/2026", "14.00"), ("02/10/2026", "13.75"), ("29/12/2026", "13.75"))]
        s = rodar({"sgs.432/": json.dumps(r).encode()})[0]["selic_meta"]
        self.assertEqual((s["valor"], s["anterior"], s["anterior_referencia"]), (13.75, 14.0, "2026-10-01"))

    def test_hoje_e_o_dia_de_brasilia(self):
        # 01:30 UTC do dia 30 ainda é dia 29 em Brasília.
        s = rodar(agora=dt.datetime(2026, 12, 30, 1, 30, tzinfo=dt.timezone.utc))[0]["selic_meta"]
        self.assertEqual(s["referencia"], "2026-12-29")

    def test_cdi_anualizado(self):
        self.assertAlmostEqual(ind.anualizar(0.050788), 13.65, places=2)
        self.assertAlmostEqual(rodar()[0]["cdi_ano"]["valor"], 13.65, places=2)

    def test_juro_real(self):
        j = rodar()[0]["juro_real"]
        self.assertAlmostEqual(j["valor"], (1.1375 / 1.054965 - 1) * 100, places=5)
        self.assertEqual((j["calculo"]["selic"], j["calculo"]["ipca"]), (13.75, 5.4965))

    def test_focus_nao_mistura_bases_nem_series(self):
        self.assertEqual(rodar()[0]["focus_ipca_12m"]["valor"], 5.4965)
        misturado = {"value": [
            {"Indicador": "IPCA", "Data": "2026-12-24", "DataReferencia": "2026", "Mediana": 9.9, "baseCalculo": 1},
            {"Indicador": "IPCA", "Data": "2026-12-23", "DataReferencia": "2026", "Mediana": 5.2, "baseCalculo": 0}]}
        self.assertEqual(rodar({"Anuais": json.dumps(misturado).encode()})[0]["focus_ipca_2026"]["valor"], 5.2)

    def test_focus_antigo_fica_desatualizado_com_a_data_original(self):
        s = rodar()[0]["focus_selic_2026"]
        self.assertEqual((s["referencia"], s["situacao"]), ("2026-12-09", "desatualizado"))

    def test_ptax_usa_so_o_fechamento(self):
        e = rodar()[0]["ptax_eur"]
        self.assertEqual((e["valor"], e["referencia"], e["anterior"]), (6.0529, "2026-12-28", 6.0765))
        self.assertEqual(rodar({"/PTAX/": b'{"value":[]}'})[0]["ptax_eur"]["situacao"], "erro")

    def test_falha_de_uma_serie_nao_afeta_as_outras(self):
        i, falhas, _ = rodar({"sgs.13522/": ErroColeta("fonte respondeu com erro 500", 500)})
        self.assertEqual(len(falhas), 1)
        self.assertEqual((i["ipca_12m"]["valor"], i["ipca_12m"]["situacao"]), (None, "erro"))
        self.assertEqual([k for k, v in i.items() if v["situacao"] == "erro"], ["ipca_12m"])

    def test_vazia_malformada_e_erro(self):
        casos = {"vazia": b"[]", "404 do SGS": ErroColeta("x", 404), "HTML": b"<html>manutencao</html>", "outro tipo": b'{"a":1}',
                 "nulo": b"null", "campos errados": b'[{"d":1},{"d":2}]', "fora da faixa": b'[{"data":"01/12/2026","valor":"9999"}]',
                 "virgula": b'[{"data":"01/12/2026","valor":"5,1"}]', "so futuro": b'[{"data":"01/12/2027","valor":"5.1"}]',
                 "nao UTF-8": b"\xff\xfe\x00"}
        for nome, r in casos.items():
            with self.subTest(nome):
                i, falhas, _ = rodar({"sgs.24369/": r})
                self.assertEqual(i["desemprego"]["situacao"], "erro")
                self.assertTrue(i["desemprego"]["motivo"])
                self.assertEqual(i["selic_meta"]["situacao"], "ok")

    def test_tudo_fora_do_ar_sem_anterior(self):
        i, _, _ = rodar({"": ErroColeta("fonte não respondeu")})
        self.assertTrue(all(v["situacao"] == "erro" for v in i.values()))

    def test_falha_preserva_ultimo_dado_e_data(self):
        _, _, publicado = rodar()
        fora = {"": ErroColeta("fonte não respondeu")}
        i, _, _ = rodar(fora, anterior=publicado)
        self.assertEqual((i["ptax_dolar"]["valor"], i["ptax_dolar"]["referencia"], i["ptax_dolar"]["situacao"]), (5.6691, "2026-12-28", "ok"))
        self.assertEqual(i["ptax_dolar"]["motivo"], "fonte não respondeu")
        i, _, _ = rodar(fora, agora=AGORA + dt.timedelta(days=20), anterior=publicado)
        self.assertEqual((i["ptax_dolar"]["referencia"], i["ptax_dolar"]["situacao"]), ("2026-12-28", "desatualizado"))
        self.assertEqual(i["juro_real"]["situacao"], "desatualizado")

    def test_fonte_que_volta_no_tempo_nao_substitui(self):
        _, _, publicado = rodar()
        velho = json.dumps([{"data": "01/12/2026", "valor": "5.0"}]).encode()
        self.assertEqual(rodar({"sgs.1/": velho}, anterior=publicado)[0]["ptax_dolar"]["valor"], 5.6691)

    def test_virada_de_ano(self):
        i, _, _ = rodar(agora=dt.datetime(2027, 1, 1, 12, tzinfo=dt.timezone.utc))
        self.assertIn("focus_ipca_2028", i)
        self.assertNotIn("focus_ipca_2026", i)

    def test_validacao_recusa_arquivo_adulterado(self):
        _, _, bom = rodar()
        def com(campo, valor):
            d = copy.deepcopy(bom)
            d["itens"][0][campo] = valor
            return d
        for ruim in (com("url", "javascript:alert(1)"), com("url", "https://exemplo.com/"), com("nome", "<b>x</b>"), com("valor", "13"),
                     com("situacao", "otimo"), com("referencia", "ontem"), com("historico", [["2026-01-01", "x"]]), dict(bom, versao=2), dict(bom, itens=[])):
            with self.assertRaises(ValueError):
                ind.validar(ruim)


class Rede(unittest.TestCase):
    URL = "https://api.bcb.gov.br/x"

    def http(self, codigo, cabecalhos=None):
        return urllib.error.HTTPError(self.URL, codigo, "", cabecalhos or {}, io.BytesIO())

    def setUp(self):
        comum.FORA_DO_AR.clear()
        self.addCleanup(comum.FORA_DO_AR.clear)

    def tentar(self, *respostas):
        comum.FORA_DO_AR.clear()
        fila, esperas = list(respostas), []
        def abrir(url, dominios):
            r = fila.pop(0)
            if isinstance(r, Exception):
                raise r
            return io.BytesIO(r)
        try:
            return comum.baixar(self.URL, abrir=abrir, dormir=esperas.append), esperas
        except ErroColeta as e:
            return e, esperas

    def test_enderecos_recusados(self):
        for u in ("http://api.bcb.gov.br/", "https://exemplo.com/", "https://api.bcb.gov.br.exemplo.com/", "https://u:s@api.bcb.gov.br/",
                  "https://api.bcb.gov.br:8443/", "file:///etc/passwd", "ftp://api.bcb.gov.br/"):
            with self.assertRaises(ErroColeta):
                comum.conferir_url(u)

    def test_redirecionamento_para_fora_e_recusado(self):
        r = comum._Redirecionamento(comum.DOMINIOS)
        for destino in ("https://exemplo.com/", "http://api.bcb.gov.br/"):
            with self.assertRaises(ErroColeta):
                r.redirect_request(None, None, 302, "", {}, destino)

    def test_novas_tentativas_com_espera_crescente(self):
        self.assertEqual(self.tentar(self.http(500), urllib.error.URLError("x"), b"ok"), (b"ok", [2, 6]))
        erro, esperas = self.tentar(self.http(503), self.http(503), self.http(503))
        self.assertEqual((erro.codigo, esperas), (503, [2, 6]))

    def test_conexao_cortada_e_resposta_lenta(self):
        import http.client
        self.assertEqual(self.tentar(http.client.BadStatusLine("x"), http.client.IncompleteRead(b""), b"ok"), (b"ok", [2, 6]))
        tempo = iter(range(0, 10000, 15))
        class Gotas(io.BytesIO):
            def read1(self, n=-1):
                return b"x"
        with self.assertRaises(ErroColeta) as e:
            comum.baixar(self.URL, abrir=lambda u, d: Gotas(), dormir=lambda s: None, relogio=lambda: next(tempo))
        self.assertIn("lenta", str(e.exception))

    def test_site_parado_nao_consome_o_tempo_dos_outros(self):
        pedidos = []
        def abrir(url, dominios):
            pedidos.append(url)
            if "api.bcb" in url:
                raise urllib.error.URLError("fora")
            return io.BytesIO(b"ok")
        for n in range(15):
            with self.assertRaises(ErroColeta):
                comum.baixar(f"https://api.bcb.gov.br/{n}", abrir=abrir, dormir=lambda s: None)
        self.assertEqual(len(pedidos), 3)
        self.assertEqual(comum.baixar("https://home.treasury.gov/", abrir=abrir), b"ok")

    def test_erro_do_pedido_nao_insiste(self):
        erro, esperas = self.tentar(self.http(404))
        self.assertEqual((erro.codigo, esperas), (404, []))

    def test_respeita_429(self):
        self.assertEqual(self.tentar(self.http(429, {"Retry-After": "30"}), b"ok"), (b"ok", [30]))
        erro, esperas = self.tentar(self.http(429, {"Retry-After": "3600"}))
        self.assertEqual((erro.codigo, esperas), (429, []))

    def test_limite_de_tamanho(self):
        erro, _ = self.tentar(b"x" * (comum.LIMITE_BYTES + 1))
        self.assertIn("grande", str(erro))

    def test_xml_perigoso(self):
        for x in (b'<!DOCTYPE a [<!ENTITY b "c">]><a>&b;</a>', b"<!doctype a><a/>", '<?xml version="1.0" encoding="utf-16"?><!DOCTYPE a><a/>'.encode("utf-16"), b"<a>"):
            with self.assertRaises(ErroColeta):
                comum.ler_xml(x)

    def test_texto_limpo(self):
        self.assertEqual(comum.texto_limpo("<b>Alta</b> &amp; baixa\x00\n &lt;script&gt;x"), "Alta & baixa x")
        self.assertEqual(len(comum.texto_limpo("a" * 900)), 300)


class Arquivo(unittest.TestCase):
    def test_gravacao_invalida_mantem_o_anterior(self):
        with tempfile.TemporaryDirectory() as pasta:
            destino = os.path.join(pasta, "a.json")
            comum.gravar_json(destino, {"v": 1}, lambda d: None)
            def recusar(d):
                raise ValueError
            with self.assertRaises(ValueError):
                comum.gravar_json(destino, {"v": 2}, recusar)
            self.assertEqual(json.loads(Path(destino).read_text(encoding="utf-8")), {"v": 1})
            self.assertEqual(os.listdir(pasta), ["a.json"])

    def test_endereco_do_site(self):
        self.assertEqual(comum.endereco_publicado("Maria/painel"), "https://maria.github.io/painel/")
        self.assertEqual(comum.endereco_publicado("maria/maria.github.io"), "https://maria.github.io/")
        for r in (None, "", "maria", "../x/y", "a b/c"):
            self.assertIsNone(comum.endereco_publicado(r))

    def test_arquivo_anterior(self):
        def com(r):
            def baixar(url, dominios):
                self.assertEqual(dominios, {"maria.github.io"})
                if isinstance(r, Exception):
                    raise r
                return r
            return comum.baixar_anterior("maria/painel", "dados/indicadores.json", ind.validar, baixar=baixar)
        self.assertEqual(com(ErroColeta("x", 404)), (None, True))   # primeira execução
        self.assertEqual(com(ErroColeta("x", 503)), (None, False))  # existe, mas não deu para ler
        self.assertEqual(com(b'{"versao":1}'), (None, True))
        doc = rodar()[2]
        self.assertEqual(com(json.dumps(doc).encode()), (doc, True))


class Publicacao(unittest.TestCase):
    def test_workflow_seguro(self):
        t = (RAIZ / ".github/workflows/atualizar.yml").read_text(encoding="utf-8")
        usos = re.findall(r"uses:\s*(\S+)", t)
        self.assertTrue(usos)
        for u in usos:
            self.assertRegex(u, r"^actions/[a-z-]+@[0-9a-f]{40}$")
        for proibido in ("write-all", "pull_request", "secrets.", "contents: write", "git push", "curl", "pip install", "npm "):
            self.assertNotIn(proibido, t)
        self.assertIn("permissions: {}", t)

    def test_so_biblioteca_padrao(self):
        for arq in (RAIZ / "coleta").glob("*.py"):
            for m in re.findall(r"^\s*(?:import|from)\s+(\w+)", arq.read_text(encoding="utf-8"), re.M):
                self.assertTrue(m in sys.stdlib_module_names or (RAIZ / "coleta" / f"{m}.py").exists(), m)


if __name__ == "__main__":
    unittest.main()
