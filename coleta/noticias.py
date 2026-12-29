"""Coleta manchetes, calcula a relevância e grava dados/noticias.json.

Guarda só título, fonte, horário e link. Uso: python3 coleta/noticias.py [destino]
"""
import datetime as dt
import difflib
import json
import os
import re
import sys
import time
import unicodedata
from email.utils import parsedate_to_datetime
from urllib.parse import urlsplit, urlunsplit
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comum  # noqa: E402
from comum import ErroColeta  # noqa: E402

BRASILIA = ZoneInfo("America/Sao_Paulo")
VALIDADE = dt.timedelta(hours=48)
FUTURO = dt.timedelta(minutes=10)
MAXIMO = 60
MAXIMO_POR_FONTE = 100
CATEGORIAS = ("brasil", "mundo", "economia", "empresas", "cripto")
ATOM = "{http://www.w3.org/2005/Atom}"

# oficial: comunicado do próprio órgão. so_com_tema: descarta o que não toca nenhum tema de relevância.
# espera: pausa em segundos antes de consultar, quando o site pede no robots.txt.
FONTES = [
    dict(id="abr_economia", nome="Agência Brasil", formato="rss", url="https://agenciabrasil.ebc.com.br/rss/economia/feed.xml",
         site="agenciabrasil.ebc.com.br", categorias=["brasil", "economia"]),
    dict(id="abr_internacional", nome="Agência Brasil", formato="rss", url="https://agenciabrasil.ebc.com.br/rss/internacional/feed.xml",
         site="agenciabrasil.ebc.com.br", categorias=["mundo"], espera=10),
    dict(id="abr_politica", nome="Agência Brasil", formato="rss", url="https://agenciabrasil.ebc.com.br/rss/politica/feed.xml",
         site="agenciabrasil.ebc.com.br", categorias=["brasil"], espera=10, so_com_tema=True),
    dict(id="bcb_noticias", nome="Banco Central do Brasil", formato="atom", url="https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/noticias?ano={ano}",
         site="www.bcb.gov.br", categorias=["brasil", "economia"], oficial=True),
    dict(id="bcb_notas", nome="Banco Central do Brasil", formato="atom", url="https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/notasImprensa?ano={ano}",
         site="www.bcb.gov.br", categorias=["brasil", "economia"], oficial=True),
    dict(id="bcb_copom", nome="Banco Central do Brasil", formato="atom", url="https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/comunicadoscopom?ano={ano}",
         site="www.bcb.gov.br", categorias=["brasil", "economia"], oficial=True),
    dict(id="senado", nome="Agência Senado", formato="atom", url="https://www12.senado.leg.br/noticias/atom.xml",
         site="www12.senado.leg.br", categorias=["brasil"], so_com_tema=True),
    dict(id="eia", nome="EIA, energia dos EUA", formato="rss", url="https://www.eia.gov/rss/todayinenergy.xml",
         site="www.eia.gov", categorias=["mundo", "economia"], oficial=True, idioma="en"),
    dict(id="ibge", nome="IBGE", formato="ibge", url="https://servicodados.ibge.gov.br/api/v3/noticias/?tipo=release&qtd=20",
         site="agenciadenoticias.ibge.gov.br", categorias=["brasil", "economia"], oficial=True),
    dict(id="fed", nome="Federal Reserve (EUA)", formato="rss", url="https://www.federalreserve.gov/feeds/press_monetary.xml",
         site="www.federalreserve.gov", categorias=["mundo", "economia"], oficial=True, idioma="en"),
    dict(id="bce", nome="Banco Central Europeu", formato="rss", url="https://www.ecb.europa.eu/rss/press.xml",
         site="www.ecb.europa.eu", categorias=["mundo", "economia"], oficial=True, idioma="en"),
]
SITES = {f["site"] for f in FONTES}


def ler_regras(caminho=None):
    with open(caminho or os.path.join(os.path.dirname(os.path.abspath(__file__)), "relevancia.json"), encoding="utf-8") as f:
        regras = json.load(f)
    termos = [x for t in regras["temas"] for x in t["termos"]] + regras["excluir"] + regras["nao_excluir"] + [x for c in regras["categorias"].values() for x in c]
    for x in termos:
        if not x or x != normal(x):
            raise ValueError(f"relevancia.json: escreva '{x}' em minúsculas, sem acento nem pontuação")
    return regras


# ---------- leitura das fontes ----------

def link_seguro(url, site):
    """https, no site da própria fonte. Troca http por https e tira barras repetidas."""
    p = urlsplit((url or "").strip())
    if p.scheme not in ("http", "https") or p.hostname != site or p.username or p.port not in (None, 80, 443) or len(url) > 1000:
        return None
    return urlunsplit(("https", site, re.sub(r"/{2,}", "/", p.path), p.query, ""))


def quando(texto, formato):
    try:
        if formato == "rss":
            d = parsedate_to_datetime(texto.strip())
        elif formato == "atom":
            d = dt.datetime.fromisoformat(texto.strip())
        else:  # o IBGE informa a hora de Brasília, sem fuso
            d = dt.datetime.strptime(texto.strip(), "%d/%m/%Y %H:%M:%S").replace(tzinfo=BRASILIA)
        return d.astimezone(dt.timezone.utc) if d.tzinfo else None
    except (AttributeError, TypeError, ValueError, IndexError, OverflowError):
        return None


def brutos(dados, formato):
    """Lista [(título, link, data em texto)]"""
    if formato == "ibge":
        r = comum.ler_json(dados)
        if not isinstance(r, dict) or not isinstance(r.get("items"), list):
            raise ErroColeta("resposta malformada")
        return [(i.get("titulo"), i.get("link"), i.get("data_publicacao")) for i in r["items"] if isinstance(i, dict)]
    raiz = comum.ler_xml(dados)
    if formato == "rss":
        if raiz.tag != "rss":
            raise ErroColeta("resposta malformada")
        return [(i.findtext("title"), i.findtext("link"), i.findtext("pubDate")) for i in raiz.iter("item")]
    if raiz.tag != ATOM + "feed":
        raise ErroColeta("resposta malformada")
    r = []
    for e in raiz.iter(ATOM + "entry"):
        links = [x.get("href") for x in e.findall(ATOM + "link") if x.get("rel", "alternate") == "alternate"]
        r.append((e.findtext(ATOM + "title"), links[0] if links else None, e.findtext(ATOM + "updated")))
    return r


def ler_fonte(f, dados):
    lista = brutos(dados, f["formato"])
    if not lista:
        raise ErroColeta("fonte sem notícias")
    itens = []
    for titulo, url, data in lista[:MAXIMO_POR_FONTE]:
        t, u, d = comum.texto_limpo(titulo, 220), link_seguro(url if isinstance(url, str) else "", f["site"]), quando(data, f["formato"])
        if t and u and d:
            itens.append(dict(titulo=t, url=u, publicado=d, origem=f["id"], fonte=f["nome"], idioma=f.get("idioma", "pt")))
    if not itens:
        raise ErroColeta("resposta malformada")
    return itens


# ---------- texto e relevância ----------

def normal(texto):
    t = unicodedata.normalize("NFKD", texto.lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    t = re.sub(r"(\d)[.,](?=\d)", r"\1_", t)  # mantém 13,75 como um número só
    return " ".join(re.findall(r"[a-z0-9_]+", t))


def contem(texto_normal, termo):
    return f" {termo} " in f" {texto_normal} "


def excluida(titulo, regras):
    t = f" {normal(titulo)} "
    for livre in regras["nao_excluir"]:
        t = t.replace(f" {livre} ", "  ")
    return any(f" {x} " in t for x in regras["excluir"])


COMUNS = set("a o as os de da do das dos em no na nos nas e que para por com um uma ao aos the of and to in on for".split())


def parecidas(a, b):
    """Mesma manchete com pequenas diferenças. Números diferentes indicam notícias diferentes."""
    na, nb = normal(a), normal(b)
    if na == nb:
        return True
    pa, pb = set(na.split()) - COMUNS, set(nb.split()) - COMUNS
    numeros = lambda p: {x for x in p if x[0].isdigit()}
    if numeros(pa) != numeros(pb) or min(len(pa), len(pb)) < 3:
        return False
    return len(pa & pb) / len(pa | pb) >= 0.6 or difflib.SequenceMatcher(None, na, nb).ratio() >= 0.87


def pontuar(titulo, oficial, fontes, idade, regras):
    """Lista [[critério, pontos]]. A soma é a relevância."""
    t, r = normal(titulo), []
    for tema in regras["temas"]:
        if any(contem(t, x) for x in tema["termos"]):
            r.append([tema["nome"], tema["pontos"]])
    if oficial:
        r.append(["Comunicado oficial", regras["oficial"]])
    if fontes > 1:
        r.append([f"{fontes} fontes", min((fontes - 1) * regras["fonte_extra"], regras["fonte_extra_maximo"])])
    for faixa in regras["recencia"]:
        if idade < dt.timedelta(hours=faixa["horas"]):
            r.append([f"Menos de {faixa['horas']} h", faixa["pontos"]])
            break
    return r


def categorias(titulo, fonte, regras):
    t = normal(titulo)
    c = set(fonte["categorias"]) | {n for n, termos in regras["categorias"].items() if any(contem(t, x) for x in termos)}
    if any(contem(t, x) for tema in regras["temas"][:2] for x in tema["termos"]):
        c.add("economia")
    return [x for x in CATEGORIAS if x in c]


def agrupar(itens):
    """Junta manchetes repetidas. Cada grupo começa pela principal: a oficial, depois a mais antiga."""
    grupos = []
    for i in sorted(itens, key=lambda x: (not x["oficial"], x["publicado"], x["url"])):
        for g in grupos:
            if i["url"] == g[0]["url"] or any(parecidas(i["titulo"], x["titulo"]) and abs(i["publicado"] - x["publicado"]) < dt.timedelta(hours=24) for x in g):
                g.append(i)
                break
        else:
            grupos.append([i])
    return grupos


def utc(d):
    return d.strftime("%Y-%m-%dT%H:%M:%SZ")


def de_utc(t):
    return dt.datetime.strptime(t, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc)


# ---------- coleta ----------

def coletar(agora, baixar=comum.baixar, anterior=None, pausa=lambda s: None, regras=None):
    """Devolve (documento, falhas). Fonte fora do ar mantém as manchetes já publicadas, até vencerem."""
    regras = regras or ler_regras()
    por_id = {f["id"]: f for f in FONTES}
    antigos = {}
    for i in (anterior or {}).get("itens", []):
        for x in [i] + i["tambem"]:
            if x["origem"] in por_id:
                f = por_id[x["origem"]]
                antigos.setdefault(f["id"], []).append(dict(titulo=x["titulo"], url=x["url"], publicado=de_utc(x["publicado"]),
                                                           origem=f["id"], fonte=f["nome"], idioma=f.get("idioma", "pt")))
    todos, estado, falhas = [], [], []
    local = agora.astimezone(BRASILIA)
    for f in FONTES:
        pausa(f.get("espera", 0.5))
        motivo = None
        try:
            itens = ler_fonte(f, baixar(f["url"].replace("{ano}", str(local.year))))
        except ErroColeta as e:
            itens, motivo = antigos.get(f["id"], []), str(e)
        except Exception as e:  # defeito inesperado fica restrito a esta fonte
            itens, motivo = antigos.get(f["id"], []), "falha inesperada na leitura"
            print("Detalhe:", type(e).__name__)
        if "{ano}" in f["url"] and local.month == 1 and local.day <= 3:
            # Na virada, as notas de dezembro só estão na lista do ano anterior. A lista nova pode estar vazia.
            try:
                pausa(0.5)
                itens = itens + ler_fonte(f, baixar(f["url"].replace("{ano}", str(local.year - 1))))
                motivo = None if motivo == "fonte sem notícias" else motivo
            except ErroColeta:
                pass
        if motivo:
            falhas.append(f"{f['id']}: {motivo}")
        aceitos = [dict(i, oficial=bool(f.get("oficial"))) for i in itens
                   if agora - VALIDADE <= i["publicado"] <= agora + FUTURO and not excluida(i["titulo"], regras)
                   and (not f.get("so_com_tema") or any(contem(normal(i["titulo"]), x) for t in regras["temas"] for x in t["termos"]))]
        todos += aceitos
        estado.append(dict(id=f["id"], nome=f["nome"], situacao="erro" if motivo else "ok", motivo=motivo))

    saida = []
    for g in agrupar(todos):
        p, fontes = g[0], {x["fonte"] for x in g}
        cats = {c for x in g for c in categorias(x["titulo"], por_id[x["origem"]], regras)}
        pontos = pontuar(p["titulo"], any(x["oficial"] for x in g), len(fontes), agora - p["publicado"], regras)
        tambem, vistas = [], {p["fonte"]}
        for x in g[1:]:
            if x["fonte"] not in vistas:
                vistas.add(x["fonte"])
                tambem.append(dict(titulo=x["titulo"], url=x["url"], fonte=x["fonte"], origem=x["origem"], publicado=utc(x["publicado"])))
        saida.append(dict(titulo=p["titulo"], url=p["url"], fonte=p["fonte"], origem=p["origem"], publicado=utc(p["publicado"]), idioma=p["idioma"],
                          categorias=[c for c in CATEGORIAS if c in cats], pontos=sum(v for _, v in pontos), criterios=pontos, tambem=tambem, destaque=False))
    saida.sort(key=lambda i: i["publicado"], reverse=True)
    saida.sort(key=lambda i: i["pontos"], reverse=True)
    for i in saida[: regras["destaque_maximo"]]:
        i["destaque"] = i["pontos"] >= regras["destaque_minimo"]
    return {"versao": 1, "gerado_em": utc(agora), "fontes": estado, "itens": saida[:MAXIMO]}, falhas


def validar(doc):
    """Levanta ValueError se o arquivo não tiver exatamente o formato esperado."""
    def exigir(condicao, onde):
        if not condicao:
            raise ValueError(f"noticias.json inválido: {onde}")

    def texto(v, maximo):
        return isinstance(v, str) and 0 < len(v) <= maximo

    def noticia(i):
        exigir(texto(i["titulo"], 220) and texto(i["fonte"], 60) and texto(i["origem"], 40), "texto")
        u = urlsplit(i["url"])
        exigir(u.scheme == "https" and u.hostname in SITES and len(i["url"]) <= 1000, "link")
        de_utc(i["publicado"])
    exigir(isinstance(doc, dict) and doc.get("versao") == 1, "versao")
    de_utc(doc["gerado_em"])
    exigir(isinstance(doc["fontes"], list) and 0 < len(doc["fontes"]) <= 30, "fontes")
    for f in doc["fontes"]:
        exigir(texto(f["nome"], 60) and f["situacao"] in ("ok", "erro") and (f["motivo"] is None or texto(f["motivo"], 120)), "fonte")
    exigir(isinstance(doc["itens"], list) and len(doc["itens"]) <= MAXIMO, "itens")
    for i in doc["itens"]:
        noticia(i)
        exigir(isinstance(i["tambem"], list) and len(i["tambem"]) <= 10, "tambem")
        for x in i["tambem"]:
            noticia(x)
        exigir(i["idioma"] in ("pt", "en") and type(i["destaque"]) is bool and set(i["categorias"]) <= set(CATEGORIAS), "campos")
        exigir(len(i["criterios"]) <= 10 and all(texto(n, 60) and type(v) is int for n, v in i["criterios"]), "criterios")
        exigir(i["pontos"] == sum(v for _, v in i["criterios"]), "pontos")
    exigir(sum(i["destaque"] for i in doc["itens"]) <= 5, "destaques")


def principal(destino):
    anterior, seguro = comum.baixar_anterior(os.environ.get("GITHUB_REPOSITORY"), "dados/noticias.json", validar)
    print("Arquivo já publicado:", "recuperado" if anterior else "não há" if seguro else "existe, mas não foi possível ler")
    doc, falhas = coletar(dt.datetime.now(dt.timezone.utc), anterior=anterior, pausa=time.sleep)
    for f in falhas:
        print("Falhou:", f)
    print(len(doc["itens"]), "notícias,", sum(i["destaque"] for i in doc["itens"]), "em destaque")
    if falhas and not seguro:
        print("Interrompido para não perder dados já publicados.")
        return 1
    comum.gravar_json(destino, doc, validar)
    return 0


if __name__ == "__main__":
    padrao = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "dados", "noticias.json")
    sys.exit(principal(sys.argv[1] if len(sys.argv) > 1 else padrao))
