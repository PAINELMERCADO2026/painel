import copy
import datetime as dt
import json
import sys
import unittest
from pathlib import Path
from zoneinfo import ZoneInfo

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "coleta"))
import calendario as c  # noqa: E402
from comum import ErroColeta  # noqa: E402

UTC, BRT = dt.timezone.utc, ZoneInfo("America/Sao_Paulo")
AGORA = dt.datetime(2026, 12, 29, 15, 0, tzinfo=UTC)
REAL = json.loads((RAIZ / "testes/respostas/ibge_calendario.json").read_text(encoding="utf-8"))
# Cópias congeladas: atualizar as datas ou a importância não quebra estes testes.
FIXOS = c.ler_arquivo("..", "testes", "respostas", "eventos_fixos_2027.json")
PRODUTOS = c.ler_arquivo("..", "testes", "respostas", "importancia_teste.json")["produtos"]


def rodar(resposta=REAL, agora=AGORA, anterior=None):
    pedidos = []
    def baixar(url):
        c.comum.conferir_url(url)
        pedidos.append(url)
        r = resposta(url) if callable(resposta) else resposta
        if isinstance(r, Exception):
            raise r
        return json.dumps(r).encode()
    doc, falhas = c.coletar(agora, baixar=baixar, anterior=anterior, fixos=FIXOS, produtos=PRODUTOS)
    c.validar(json.loads(json.dumps(doc)))
    return doc, falhas, pedidos


def local(e):
    return c.de_utc(e["inicio"]).astimezone(BRT).strftime("%d/%m/%Y %H:%M")


class Agenda(unittest.TestCase):
    def test_horario_do_ibge_confere_com_os_comunicados(self):
        # Data e hora publicadas pelo próprio IBGE em cada comunicado (API de notícias, 29/12/2026).
        oficial = {4345: "29/12/2026 09:00", 4343: "23/12/2026 09:00", 4338: "11/12/2026 09:00", 4336: "10/12/2026 09:00", 4332: "02/12/2026 09:00"}
        eventos = {e["id"]: e for e in c.eventos_ibge(REAL["items"], {})}
        for numero, esperado in oficial.items():
            self.assertEqual(local(eventos[f"ibge_{numero}"]), esperado)

    def test_agenda_real(self):
        doc, falhas, pedidos = rodar()
        self.assertEqual(falhas, [])
        self.assertIn("de=12-29-2026&ate=02-12-2027", pedidos[0])
        t = {e["titulo"]: (local(e), e["importancia"]) for e in doc["eventos"]}
        self.assertEqual(t["IPCA, inflação oficial (dez/2026)"], ("12/01/2027 09:00", "alta"))
        self.assertEqual(t["Vendas do varejo (nov/2026)"], ("15/01/2027 09:00", "media"))
        self.assertEqual(t["Decisão do Copom sobre a Selic"], ("27/01/2027 18:30", "alta"))
        self.assertEqual(t["Decisão do Fed sobre os juros dos EUA"], ("27/01/2027 16:00", "alta"))
        self.assertEqual(t["Ata do Copom"], ("02/02/2027 08:00", "media"))
        self.assertFalse(any("Turismo" in x for x in t))
        self.assertEqual([e["inicio"] for e in doc["eventos"]], sorted(e["inicio"] for e in doc["eventos"]))

    def test_periodo_trimestral(self):
        self.assertEqual(c.periodo(dict(ano_referencia_inicio=2026, mes_referencia_inicio=10, ano_referencia_fim=2026, mes_referencia_fim=12)), "out a dez/2026")
        self.assertEqual(c.periodo(dict(ano_referencia_inicio=2026, mes_referencia_inicio=12, ano_referencia_fim=2027, mes_referencia_fim=2)), "dez/2026 a fev/2027")
        self.assertEqual(c.periodo({}), "")

    def test_datas_oficiais_do_copom_e_do_fed(self):
        e = c.eventos_fixos(FIXOS)
        def dias(titulo):
            return [local(x)[:5] for x in e if x["titulo"].startswith(titulo)]
        self.assertEqual(dias("Decisão do Copom"), "27/01 17/03 28/04 16/06 04/08 22/09 27/10 08/12".split())
        self.assertEqual(dias("Ata"), "02/02 23/03 04/05 22/06 10/08 28/09 03/11 14/12".split())
        self.assertEqual(dias("Decisão do Fed"), "27/01 17/03 28/04 09/06 28/07 15/09 17/11".split())
        # 14h em Nova York: 16h em Brasília no inverno deles, 15h no verão.
        self.assertEqual({local(x)[-5:] for x in e if "Fed" in x["titulo"] and local(x)[3:5] in ("01", "11")}, {"16:00"})
        self.assertEqual({local(x)[-5:] for x in e if "Fed" in x["titulo"] and local(x)[3:5] in ("03", "04", "06", "07", "09")}, {"15:00"})

    def test_virada_do_ano(self):
        item = dict(REAL["items"][0], id=1, data_divulgacao="31/12/2026 12:00:00")
        r = dict(REAL, items=[item, dict(item, id=2, data_divulgacao="01/01/2027 12:00:00")])
        # 23h de 31/12 em Brasília já é 1º de janeiro em UTC, mas o dia 31 ainda vale.
        doc, _, p = rodar(r, agora=dt.datetime(2027, 1, 1, 2, 0, tzinfo=UTC))
        self.assertIn("de=12-31-2026", p[0])
        self.assertEqual([e["id"] for e in doc["eventos"]][:2], ["ibge_1", "ibge_2"])
        doc, _, p = rodar(r, agora=dt.datetime(2027, 1, 1, 3, 0, tzinfo=UTC))
        self.assertIn("de=01-01-2027", p[0])
        self.assertEqual(doc["eventos"][0]["id"], "ibge_2")

    def test_paginas(self):
        def paginado(url):
            n = int(url.split("page=")[1].split("&")[0])
            return dict(totalPages=3, items=[dict(REAL["items"][0], id=n, data_divulgacao="05/01/2027 12:00:00")])
        doc, _, p = rodar(paginado)
        self.assertEqual(len(p), 3)
        self.assertEqual(sum(e["id"].startswith("ibge_") for e in doc["eventos"]), 3)
        self.assertEqual(len(rodar(lambda u: dict(totalPages=9999, items=[]))[2]), c.MAXIMO_PAGINAS)

    def test_falha_do_ibge_preserva_eventos_e_juros(self):
        antes = rodar()[0]
        doc, falhas, _ = rodar(ErroColeta("fonte não respondeu"), anterior=antes)
        self.assertEqual(falhas, ["IBGE: fonte não respondeu"])
        self.assertEqual(doc["eventos"], antes["eventos"])
        doc, _, _ = rodar(ErroColeta("x"))
        self.assertTrue(any("Copom" in e["titulo"] for e in doc["eventos"]))

    def test_respostas_ruins(self):
        outro_fuso = dict(REAL, items=[dict(REAL["items"][0], data_divulgacao="05/01/2027 09:00:00")])  # viraria 6h
        for r in ({}, [], None, dict(items=[], totalPages="1"), dict(REAL, items=[dict(tipo_id=1)]), outro_fuso):
            self.assertEqual(len(rodar(r)[1]), 1, r)

    def test_avisa_quando_a_lista_fixa_esta_acabando(self):
        self.assertTrue(all(f["situacao"] == "ok" for f in rodar()[0]["fontes"]))
        fontes = rodar(agora=dt.datetime(2027, 11, 1, 12, tzinfo=UTC))[0]["fontes"]
        self.assertEqual([f["situacao"] for f in fontes], ["ok", "erro", "erro"])

    def test_arquivos_em_uso_sao_validos(self):
        doc = c.ler_arquivo("..", "dados", "eventos-fixos.json")
        dt.date.fromisoformat(doc["conferido_em"])
        eventos = c.eventos_fixos(doc)
        self.assertEqual(len({e["id"] for e in eventos}), len(eventos))
        self.assertTrue(all(e["importancia"] in c.IMPORTANCIAS and e["url"].startswith("https://") for e in eventos))
        for nome, importancia in c.ler_arquivo("importancia.json")["produtos"].values():
            self.assertTrue(nome and importancia in c.IMPORTANCIAS)

    def test_validacao(self):
        bom = rodar()[0]
        for campo, valor in (("url", "https://exemplo.com/"), ("url", "javascript:x"), ("titulo", "<b>"), ("inicio", "hoje"), ("importancia", "x")):
            d = copy.deepcopy(bom)
            d["eventos"][0][campo] = valor
            with self.assertRaises(ValueError):
                c.validar(d)


if __name__ == "__main__":
    unittest.main()
