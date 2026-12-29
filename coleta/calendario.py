"""Monta a Agenda Brasil e grava dados/calendario.json.

Divulgações do IBGE (API oficial) e decisões do Copom e do Fed (dados/eventos-fixos.json).
Uso: python3 coleta/calendario.py [destino]
"""
import datetime as dt
import json
import os
import re
import sys
import time
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comum  # noqa: E402
from comum import ErroColeta  # noqa: E402

AQUI = os.path.dirname(os.path.abspath(__file__))
BRASILIA = ZoneInfo("America/Sao_Paulo")
UTC = dt.timezone.utc
API = "https://servicodados.ibge.gov.br/api/v3/calendario/"
PAGINA_IBGE = "https://www.ibge.gov.br/calendario/mensal.html"
SITES = {"www.ibge.gov.br", "www.bcb.gov.br", "www.federalreserve.gov"}
DIAS = 45
MAXIMO_PAGINAS = 10
IMPORTANCIAS = ("alta", "media", "baixa")
MESES = "jan fev mar abr mai jun jul ago set out nov dez".split()


def ler_arquivo(*caminho):
    with open(os.path.join(AQUI, *caminho), encoding="utf-8") as f:
        return json.load(f)


def utc(d):
    return d.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def de_utc(t):
    return dt.datetime.strptime(t, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)


def periodo(i):
    """Período de referência: 'dez/2026', 'out a dez/2026' ou vazio."""
    try:
        a, m, a2, m2 = (int(i.get(k) or 0) for k in ("ano_referencia_inicio", "mes_referencia_inicio", "ano_referencia_fim", "mes_referencia_fim"))
    except (TypeError, ValueError):
        return ""
    if not (1990 <= a <= 2100 and 1 <= m <= 12):
        return str(a) if 1990 <= a <= 2100 else ""
    if 1 <= m2 <= 12 and (a2, m2) != (a, m):
        return f"{MESES[m - 1]}{'' if a2 == a else f'/{a}'} a {MESES[m2 - 1]}/{a2}"
    return f"{MESES[m - 1]}/{a}"


def buscar_ibge(hoje, baixar):
    """Todas as páginas do calendário. Os parâmetros usam mês-dia-ano; a resposta, dia/mês/ano."""
    itens, pagina, total = [], 1, 1
    while pagina <= min(total, MAXIMO_PAGINAS):
        url = f"{API}?qtd=100&page={pagina}&de={hoje:%m-%d-%Y}&ate={hoje + dt.timedelta(days=DIAS):%m-%d-%Y}"
        r = comum.ler_json(baixar(url))
        if not isinstance(r, dict) or not isinstance(r.get("items"), list) or type(r.get("totalPages")) is not int:
            raise ErroColeta("resposta malformada")
        itens += r["items"]
        total = r["totalPages"]
        pagina += 1
    return itens


def eventos_ibge(itens, produtos):
    """O horário da API é UTC: 12:00 é 9h em Brasília. Conferido com 10 comunicados do IBGE de dezembro de 2026."""
    saida, ruins, lidos = {}, 0, 0
    for i in itens:
        if not isinstance(i, dict) or i.get("tipo_id") != 1:  # só indicadores, não estudos nem mapas
            continue
        lidos += 1
        try:
            inicio = dt.datetime.strptime(i["data_divulgacao"], "%d/%m/%Y %H:%M:%S").replace(tzinfo=UTC)
            numero = int(i["id"])
        except (KeyError, TypeError, ValueError):
            ruins += 1
            continue
        if not 7 <= inicio.astimezone(BRASILIA).hour <= 19:
            # Se o IBGE passar a informar outro fuso, é melhor parar do que mostrar a hora errada.
            raise ErroColeta("horários fora do esperado")
        nome, importancia = produtos.get(str(i.get("produto_id")), (comum.texto_limpo(i.get("titulo"), 140), "baixa"))
        if not nome:
            ruins += 1
            continue
        ref = periodo(i)
        saida[numero] = dict(id=f"ibge_{numero}", titulo=f"{nome} ({ref})" if ref else nome, instituicao="IBGE", inicio=utc(inicio),
                             importancia=importancia, a_partir=False, provisoria=False, url=PAGINA_IBGE)
    if ruins * 5 > lidos:
        raise ErroColeta("resposta malformada")
    return list(saida.values())


def eventos_fixos(doc):
    r = []
    for e in doc["eventos"]:
        inicio = dt.datetime.strptime(f"{e['data']} {e['hora']}", "%Y-%m-%d %H:%M").replace(tzinfo=ZoneInfo(e["fuso"]))
        slug = re.sub(r"[^a-z]+", "_", e["titulo"].lower().encode("ascii", "ignore").decode())[:24].strip("_")
        r.append(dict(id=f"fixo_{e['data'].replace('-', '')}_{slug}", titulo=e["titulo"], instituicao=e["instituicao"], inicio=utc(inicio),
                      importancia=e["importancia"], a_partir=e["a_partir"], provisoria=e["provisoria"], url=e["url"]))
    return r


def coletar(agora, baixar=comum.baixar, anterior=None, fixos=None, produtos=None):
    """Devolve (documento, falhas)."""
    fixos = fixos or ler_arquivo("..", "dados", "eventos-fixos.json")
    produtos = produtos or ler_arquivo("importancia.json")["produtos"]
    hoje = agora.astimezone(BRASILIA).date()
    inicio = dt.datetime.combine(hoje, dt.time(), BRASILIA)
    fim = inicio + dt.timedelta(days=DIAS + 1)
    falhas, motivo = [], None
    try:
        ibge = eventos_ibge(buscar_ibge(hoje, baixar), produtos)
    except ErroColeta as e:
        motivo = str(e)
    except Exception as e:  # defeito inesperado fica restrito a esta fonte
        motivo = "falha inesperada na leitura"
        print("Detalhe:", type(e).__name__)
    if motivo:
        falhas.append(f"IBGE: {motivo}")
        ibge = [e for e in (anterior or {}).get("eventos", []) if e["id"].startswith("ibge_")]
    juros = eventos_fixos(fixos)
    fontes = [dict(nome="IBGE", situacao="erro" if motivo else "ok", motivo=motivo)]
    for nome in ("Banco Central do Brasil", "Federal Reserve (EUA)"):
        # A lista é mantida à mão: avisa quando faltarem menos de 60 dias para ela acabar.
        ultima = max((de_utc(e["inicio"]) for e in juros if e["instituicao"] == nome and e["importancia"] == "alta"), default=None)
        vencida = ultima is None or ultima < agora + dt.timedelta(days=60)
        fontes.append(dict(nome=nome, situacao="erro" if vencida else "ok", motivo="a lista de datas precisa ser atualizada" if vencida else None))
    eventos = sorted((e for e in ibge + juros if inicio <= de_utc(e["inicio"]) < fim),
                     key=lambda e: (e["inicio"], IMPORTANCIAS.index(e["importancia"]), e["titulo"]))
    return {"versao": 1, "gerado_em": utc(agora), "conferido_em": fixos["conferido_em"], "fontes": fontes, "eventos": eventos}, falhas


def validar(doc):
    """Levanta ValueError se o arquivo não tiver exatamente o formato esperado."""
    def exigir(condicao, onde):
        if not condicao:
            raise ValueError(f"calendario.json inválido: {onde}")
    exigir(isinstance(doc, dict) and doc.get("versao") == 1, "versao")
    de_utc(doc["gerado_em"])
    dt.date.fromisoformat(doc["conferido_em"])
    exigir(isinstance(doc["fontes"], list) and 0 < len(doc["fontes"]) <= 10, "fontes")
    for f in doc["fontes"]:
        exigir(isinstance(f["nome"], str) and f["situacao"] in ("ok", "erro"), "fonte")
    exigir(isinstance(doc["eventos"], list) and len(doc["eventos"]) <= 500, "eventos")
    vistos = set()
    for e in doc["eventos"]:
        exigir(re.fullmatch(r"[a-z0-9_]{1,60}", e["id"]) and e["id"] not in vistos, "id")
        vistos.add(e["id"])
        exigir(isinstance(e["titulo"], str) and 0 < len(e["titulo"]) <= 180 and "<" not in e["titulo"], "titulo")
        exigir(isinstance(e["instituicao"], str) and 0 < len(e["instituicao"]) <= 60, "instituicao")
        de_utc(e["inicio"])
        exigir(e["importancia"] in IMPORTANCIAS and type(e["a_partir"]) is bool and type(e["provisoria"]) is bool, "campos")
        u = urlsplit(e["url"])
        exigir(u.scheme == "https" and u.hostname in SITES, "link")


def principal(destino):
    anterior, seguro = comum.baixar_anterior(os.environ.get("GITHUB_REPOSITORY"), "dados/calendario.json", validar)
    print("Arquivo já publicado:", "recuperado" if anterior else "não há" if seguro else "existe, mas não foi possível ler")

    def com_pausa(url):
        time.sleep(0.5)
        return comum.baixar(url)
    doc, falhas = coletar(dt.datetime.now(UTC), baixar=com_pausa, anterior=anterior)
    for f in falhas:
        print("Falhou:", f)
    print(len(doc["eventos"]), "eventos")
    if falhas and not seguro:
        print("Interrompido para não perder dados já publicados.")
        return 1
    comum.gravar_json(destino, doc, validar)
    return 0


if __name__ == "__main__":
    sys.exit(principal(sys.argv[1] if len(sys.argv) > 1 else os.path.join(AQUI, "..", "dados", "calendario.json")))
