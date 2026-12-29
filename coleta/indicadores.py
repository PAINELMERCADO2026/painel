"""Coleta os indicadores e grava dados/indicadores.json.

Uso: python3 coleta/indicadores.py [destino]
"""
import datetime as dt
import math
import os
import re
import sys
import time
from urllib.parse import quote, urlsplit
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comum  # noqa: E402
from comum import ErroColeta  # noqa: E402

BRASILIA = ZoneInfo("America/Sao_Paulo")
SITE_SGS = "https://www3.bcb.gov.br/sgspub/"
SITE_FOCUS = "https://www.bcb.gov.br/publicacoes/focus"
SITE_TESOURO = "https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics"
SITES = {"www3.bcb.gov.br", "www.bcb.gov.br", "home.treasury.gov"}
OLINDA = "https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/"
TESOURO = ("https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml"
           "?data=daily_treasury_yield_curve&field_tdr_date_value_month=")

# validade: dias, contados da data de referência, até o dado ser marcado como desatualizado.
# comparar: "anterior" (leitura de antes), "mudanca" (último valor diferente) ou "ano" (12 meses antes).
SERIES = [
    dict(id="selic_meta", codigo=432, nome="Meta Selic", unidade="% a.a.", frequencia="Diário", validade=5,
         janela=900, comparar="mudanca", variacao="pp", casas=2, faixa=(0, 100)),
    dict(id="cdi_ano", codigo=12, nome="CDI anualizado", unidade="% a.a.", frequencia="Diário", validade=8,
         janela=60, comparar="anterior", variacao="pp", casas=2, faixa=(0, 1), anualizar=True),
    dict(id="cdi_dia", codigo=12, nome="CDI diário", unidade="% ao dia", frequencia="Diário", validade=8,
         janela=60, comparar="anterior", variacao="pp", casas=6, faixa=(0, 1)),
    dict(id="ipca_12m", codigo=13522, nome="IPCA em 12 meses", unidade="%", frequencia="Mensal", validade=80,
         janela=800, comparar="anterior", variacao="pp", casas=2, faixa=(-10, 100)),
    dict(id="igpm_mes", codigo=189, nome="IGP-M no mês", unidade="%", frequencia="Mensal", validade=70,
         janela=800, comparar="anterior", variacao="pp", casas=2, faixa=(-20, 50)),
    dict(id="ibc_br", codigo=24363, nome="IBC-Br, atividade econômica", unidade="índice", frequencia="Mensal", validade=125,
         janela=800, comparar="ano", variacao="pct", casas=2, faixa=(20, 500)),
    dict(id="desemprego", codigo=24369, nome="Desemprego (PNAD)", unidade="%", frequencia="Mensal", validade=125,
         janela=800, comparar="anterior", variacao="pp", casas=1, faixa=(0, 60)),
    dict(id="ptax_dolar", codigo=1, nome="Dólar PTAX, venda", unidade="R$", frequencia="Diário", validade=8,
         janela=60, comparar="anterior", variacao="pct", casas=4, faixa=(0.5, 50)),
]
FOCUS = [
    dict(id="ipca", indicador="IPCA", nome="IPCA", unidade="%", casas=2, faixa=(-10, 100)),
    dict(id="selic", indicador="Selic", nome="Selic no fim do ano", unidade="% a.a.", casas=2, faixa=(0, 100)),
    dict(id="pib", indicador="PIB Total", nome="Crescimento do PIB", unidade="%", casas=2, faixa=(-30, 30)),
    dict(id="cambio", indicador="Câmbio", nome="Dólar no fim do ano", unidade="R$", casas=2, faixa=(0.5, 50)),
]
# PTAX de fechamento, para o conversor. O dólar vem da série 1 do SGS, que traz o mesmo valor.
PTAX = [("EUR", "Euro", 4), ("GBP", "Libra esterlina", 4), ("JPY", "Iene", 5), ("CHF", "Franco suíço", 4),
        ("CAD", "Dólar canadense", 4), ("AUD", "Dólar australiano", 4)]
SITE_PTAX = "https://www.bcb.gov.br/estabilidadefinanceira/historicocotacoes"
VALIDADE_FOCUS = 14
CURVA = [("BC_3MONTH", "eua_3m", "3 meses"), ("BC_2YEAR", "eua_2a", "2 anos"), ("BC_5YEAR", "eua_5a", "5 anos"),
         ("BC_10YEAR", "eua_10a", "10 anos"), ("BC_30YEAR", "eua_30a", "30 anos")]
SITUACOES = ("ok", "desatualizado", "erro")
MAXIMO_HISTORICO = 40


def anualizar(taxa_dia):
    """Taxa diária em % para taxa anual em %, com 252 dias úteis."""
    return ((1 + taxa_dia / 100) ** 252 - 1) * 100


def juro_real(selic, ipca):
    return ((1 + selic / 100) / (1 + ipca / 100) - 1) * 100


# ---------- leitura das fontes ----------

def ler_sgs(dados, hoje, faixa):
    """Lista [(data, valor)] em ordem, sem datas futuras."""
    if not isinstance(dados, list):
        raise ErroColeta("resposta malformada")
    pontos, ruins = {}, 0
    for r in dados:
        try:
            d = dt.datetime.strptime(r["data"], "%d/%m/%Y").date()
            if not re.fullmatch(r"-?\d{1,9}(\.\d{1,10})?", r["valor"]):
                raise ValueError
            v = float(r["valor"])
            if not faixa[0] <= v <= faixa[1]:
                raise ValueError
        except (KeyError, TypeError, ValueError):
            ruins += 1
            continue
        if d <= hoje:  # a Meta Selic traz datas futuras
            pontos[d] = v
    if ruins * 5 > len(dados):
        raise ErroColeta("resposta malformada")
    if not pontos:
        raise ErroColeta("fonte sem valores")
    return sorted(pontos.items())


def buscar_sgs(codigo, janela, hoje, baixar):
    inicio = hoje - dt.timedelta(days=janela)
    url = (f"https://api.bcb.gov.br/dados/serie/bcdata.sgs.{codigo}/dados?formato=json"
           f"&dataInicial={inicio:%d/%m/%Y}&dataFinal={hoje:%d/%m/%Y}")
    try:
        return comum.ler_json(baixar(url))
    except ErroColeta as e:
        if e.codigo == 404:  # é assim que o SGS diz "nenhum valor no período"
            raise ErroColeta("fonte sem valores") from None
        raise


def _odata(recurso, filtro, campos, baixar):
    url = (f"{OLINDA}{recurso}?$top=1000&$orderby=Data%20desc&$format=json"
           f"&$select={campos}&$filter={quote(filtro, safe='')}")
    r = comum.ler_json(baixar(url))
    if not isinstance(r, dict) or not isinstance(r.get("value"), list):
        raise ErroColeta("resposta malformada")
    return r["value"]


def _pontos_focus(registros, hoje, faixa, aceitar):
    pontos = {}
    for r in registros:
        try:
            # baseCalculo 0: respostas dos últimos 30 dias. Não mistura com a base 1.
            if r["baseCalculo"] != 0 or not aceitar(r):
                continue
            d, v = dt.date.fromisoformat(r["Data"]), r["Mediana"]
            if isinstance(v, bool) or not isinstance(v, (int, float)) or not faixa[0] <= v <= faixa[1] or d > hoje:
                continue
            pontos[d] = float(v)
        except (KeyError, TypeError, ValueError):
            continue
    if not pontos:
        raise ErroColeta("fonte sem valores")
    return sorted(pontos.items())


def buscar_focus_anual(hoje, baixar):
    nomes = " or ".join(f"Indicador eq '{f['indicador']}'" for f in FOCUS)
    filtro = (f"({nomes}) and baseCalculo eq 0 and (DataReferencia eq '{hoje.year}' or DataReferencia eq '{hoje.year + 1}')"
              f" and Data ge '{hoje - dt.timedelta(days=45)}' and Data le '{hoje}'")
    return _odata("ExpectativasMercadoAnuais", filtro, "Indicador,Data,DataReferencia,Mediana,baseCalculo", baixar)


def buscar_ipca_12m(hoje, baixar):
    filtro = f"Indicador eq 'IPCA' and Suavizada eq 'S' and baseCalculo eq 0 and Data ge '{hoje - dt.timedelta(days=45)}' and Data le '{hoje}'"
    r = _odata("ExpectativasMercadoInflacao12Meses", filtro, "Indicador,Data,Suavizada,Mediana,baseCalculo", baixar)
    return _pontos_focus(r, hoje, (-10, 100), lambda x: x["Indicador"] == "IPCA" and x["Suavizada"] == "S")


def buscar_ptax(moeda, hoje, baixar):
    """[(data, taxa de venda)] só dos boletins de fechamento."""
    url = ("https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaPeriodo"
           "(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)"
           f"?@moeda='{moeda}'&@dataInicial='{hoje - dt.timedelta(days=15):%m-%d-%Y}'&@dataFinalCotacao='{hoje:%m-%d-%Y}'&$top=1000&$format=json")
    r = comum.ler_json(baixar(url))
    if not isinstance(r, dict) or not isinstance(r.get("value"), list):
        raise ErroColeta("resposta malformada")
    pontos = {}
    for x in r["value"]:
        try:
            d, v = dt.date.fromisoformat(x["dataHoraCotacao"][:10]), x["cotacaoVenda"]
            if x["tipoBoletim"] == "Fechamento" and not isinstance(v, bool) and isinstance(v, (int, float)) and 0.0001 < v < 1000 and d <= hoje:
                pontos[d] = float(v)
        except (KeyError, TypeError, ValueError):
            continue
    if not pontos:
        raise ErroColeta("fonte sem valores")
    return sorted(pontos.items())


def ler_tesouro(raiz, hoje):
    """{campo: {data: taxa}}"""
    d_ = "{http://schemas.microsoft.com/ado/2007/08/dataservices}"
    curva = {campo: {} for campo, _, _ in CURVA}
    for p in raiz.iter("{http://schemas.microsoft.com/ado/2007/08/dataservices/metadata}properties"):
        try:
            data = dt.date.fromisoformat((p.findtext(d_ + "NEW_DATE") or "")[:10])
        except ValueError:
            continue
        if data > hoje:
            continue
        for campo in curva:
            t = p.findtext(d_ + campo) or ""
            if re.fullmatch(r"-?\d{1,2}(\.\d{1,4})?", t):
                curva[campo][data] = float(t)
    return curva


def buscar_tesouro(hoje, baixar):
    # Dois meses, porque o mês atual pode ainda não ter dados.
    anterior = hoje.replace(day=1) - dt.timedelta(days=1)
    junto = {campo: {} for campo, _, _ in CURVA}
    for mes in (anterior, hoje):
        for campo, pontos in ler_tesouro(comum.ler_xml(baixar(f"{TESOURO}{mes:%Y%m}")), hoje).items():
            junto[campo].update(pontos)
    return junto


# ---------- montagem dos itens ----------

def item(id_, nome, grupo, pontos, *, unidade, casas, frequencia, validade, fonte, url, comparar, variacao, hoje, agora, **extra):
    data, valor = pontos[-1]
    antes, comparado = None, None
    if comparar == "mudanca":
        mudancas = [pontos[0]] + [p for a, p in zip(pontos, pontos[1:]) if p[1] != a[1]]
        if len(mudancas) > 1:
            antes, comparado = mudancas[-2], "antes da última mudança"
        # Primeiro ponto, mudanças e último: basta para desenhar em degraus.
        pontos = mudancas if mudancas[-1][0] == data else mudancas + [pontos[-1]]
    elif comparar == "ano":
        antes = next((p for p in pontos if (p[0].year, p[0].month) == (data.year - 1, data.month)), None)
        comparado = "mesmo mês do ano anterior"
    elif comparar == "semana":
        antes = next((p for p in reversed(pontos) if p[0] <= data - dt.timedelta(days=7)), None)
        comparado = "uma semana antes"
    elif len(pontos) > 1:
        antes, comparado = pontos[-2], "leitura anterior"
    r = {
        "id": id_, "nome": nome, "grupo": grupo, "valor": round(valor, 6), "unidade": unidade, "casas": casas,
        "referencia": data.isoformat(),
        "anterior": None if antes is None else round(antes[1], 6),
        "anterior_referencia": None if antes is None else antes[0].isoformat(),
        "comparado_com": comparado if antes else None, "variacao": variacao,
        "frequencia": frequencia, "validade_dias": validade, "fonte": fonte, "url": url,
        "historico": [[d.isoformat(), round(v, 6)] for d, v in pontos[-MAXIMO_HISTORICO:]],
        "coletado_em": agora, "motivo": None,
    }
    r.update(extra)
    r["situacao"] = situacao(r, hoje)
    return r


def situacao(i, hoje):
    if i["valor"] is None:
        return "erro"
    idade = (hoje - dt.date.fromisoformat(i["referencia"])).days
    return "ok" if idade <= i["validade_dias"] else "desatualizado"


def vazio(id_, nome, grupo, motivo, *, unidade, casas, frequencia, validade, fonte, url, agora, **extra):
    r = dict(id=id_, nome=nome, grupo=grupo, valor=None, unidade=unidade, casas=casas, referencia=None, anterior=None,
             anterior_referencia=None, comparado_com=None, variacao="pp", frequencia=frequencia, validade_dias=validade,
             fonte=fonte, url=url, historico=[], coletado_em=agora, motivo=motivo, situacao="erro")
    r.update(extra)
    return r


def coletar(agora, baixar=comum.baixar, anterior=None, pausa=lambda: None):
    """Devolve (documento, falhas). A falha de uma fonte não afeta as outras."""
    hoje = agora.astimezone(BRASILIA).date()
    carimbo = agora.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    antigos = {i["id"]: i for i in (anterior or {}).get("itens", [])}
    itens, falhas, memoria = [], [], {}

    def uma_vez(chave, funcao):
        """Cada endereço é consultado uma vez só, e a falha também fica guardada."""
        if chave not in memoria:
            try:
                memoria[chave] = funcao()
            except ErroColeta as e:
                memoria[chave] = e
                falhas.append(f"{chave}: {e}")
            except Exception as e:  # defeito inesperado também fica restrito a esta fonte
                memoria[chave] = ErroColeta("falha inesperada na leitura")
                falhas.append(f"{chave}: {type(e).__name__}")
            pausa()
        if isinstance(memoria[chave], ErroColeta):
            raise memoria[chave]
        return memoria[chave]

    def acrescentar(id_, nome, grupo, obter, *, comparar, variacao, **base):
        antigo = antigos.get(id_)
        try:
            novo = item(id_, nome, grupo, obter(), comparar=comparar, variacao=variacao, hoje=hoje, agora=carimbo, **base)
            if antigo and antigo["valor"] is not None and antigo["referencia"] > novo["referencia"]:
                raise ErroColeta("fonte trouxe dado mais antigo que o já publicado")
        except ErroColeta as e:
            if antigo and antigo["valor"] is not None:
                novo = dict(antigo, motivo=str(e))
                novo["situacao"] = situacao(novo, hoje)
            else:
                novo = vazio(id_, nome, grupo, str(e), agora=carimbo, **base)
        itens.append(novo)
        return novo

    for s in SERIES:
        def pontos(s=s):
            bruto = uma_vez(f"SGS {s['codigo']}", lambda: buscar_sgs(s["codigo"], s["janela"], hoje, baixar))
            lidos = ler_sgs(bruto, hoje, s["faixa"])
            return [(d, anualizar(v)) for d, v in lidos] if s.get("anualizar") else lidos
        acrescentar(s["id"], s["nome"], "brasil", pontos, comparar=s["comparar"], variacao=s["variacao"],
                    unidade=s["unidade"], casas=s["casas"], frequencia=s["frequencia"], validade=s["validade"],
                    fonte=f"Banco Central do Brasil, SGS {s['codigo']}", url=SITE_SGS)

    focus = dict(unidade="%", casas=2, frequencia="Semanal", validade=VALIDADE_FOCUS, fonte="Banco Central do Brasil, Focus",
                 url=SITE_FOCUS, comparar="semana", variacao="pp")
    ipca12 = acrescentar("focus_ipca_12m", "IPCA esperado em 12 meses", "focus12",
                         lambda: uma_vez("Focus 12 meses", lambda: buscar_ipca_12m(hoje, baixar)), **focus)
    for f in FOCUS:
        for ano in (hoje.year, hoje.year + 1):
            def pontos(f=f, ano=ano):
                r = uma_vez("Focus anual", lambda: buscar_focus_anual(hoje, baixar))
                return _pontos_focus(r, hoje, f["faixa"], lambda x: x["Indicador"] == f["indicador"] and x["DataReferencia"] == str(ano))
            acrescentar(f"focus_{f['id']}_{ano}", f["nome"], "focus", pontos, ano=ano,
                        **dict(focus, unidade=f["unidade"], casas=f["casas"], variacao="pct" if f["unidade"] == "R$" else "pp"))

    for campo, id_, prazo in CURVA:
        def pontos(campo=campo):
            p = sorted(uma_vez("Tesouro dos EUA", lambda: buscar_tesouro(hoje, baixar))[campo].items())
            if not p:
                raise ErroColeta("fonte sem valores")
            return p
        acrescentar(id_, prazo, "eua", pontos, comparar="anterior", variacao="pp", unidade="% a.a.", casas=2,
                    frequencia="Diário", validade=8, fonte="Tesouro dos EUA", url=SITE_TESOURO)

    for moeda, nome, casas in PTAX:
        acrescentar(f"ptax_{moeda.lower()}", nome, "ptax", lambda moeda=moeda: uma_vez(f"PTAX {moeda}", lambda: buscar_ptax(moeda, hoje, baixar)),
                    comparar="anterior", variacao="pct", unidade="R$", casas=casas, frequencia="Diário", validade=8,
                    fonte="Banco Central do Brasil, PTAX", url=SITE_PTAX)

    itens.insert(3, calcular_juro_real(itens[0], ipca12, hoje, carimbo))
    return {"versao": 1, "gerado_em": carimbo, "itens": itens}, falhas


def calcular_juro_real(selic, ipca, hoje, carimbo):
    base = dict(unidade="% a.a.", casas=2, frequencia="Semanal", validade=VALIDADE_FOCUS,
                fonte="Cálculo do painel com dados do Banco Central", url=SITE_FOCUS)
    if selic["valor"] is None or ipca["valor"] is None:
        return vazio("juro_real", "Juro real esperado", "brasil", "falta a Selic ou o IPCA esperado", agora=carimbo, **base)
    data = min(selic["referencia"], ipca["referencia"])
    r = item("juro_real", "Juro real esperado", "brasil",
             [(dt.date.fromisoformat(data), juro_real(selic["valor"], ipca["valor"]))],
             comparar="anterior", variacao="pp", hoje=hoje, agora=carimbo, **base)
    r["calculo"] = {"selic": selic["valor"], "selic_referencia": selic["referencia"],
                    "ipca": ipca["valor"], "ipca_referencia": ipca["referencia"]}
    if "desatualizado" in (selic["situacao"], ipca["situacao"]):
        r["situacao"] = "desatualizado"
    return r


# ---------- validação do arquivo ----------

def _numero(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) and abs(v) < 1e9


def _texto(v, maximo=120):
    return isinstance(v, str) and 0 < len(v) <= maximo and "<" not in v


def validar(doc):
    """Levanta ValueError se o arquivo não tiver exatamente o formato esperado."""
    def exigir(condicao, onde):
        if not condicao:
            raise ValueError(f"indicadores.json inválido: {onde}")
    exigir(isinstance(doc, dict) and doc.get("versao") == 1, "versao")
    dt.datetime.strptime(doc["gerado_em"], "%Y-%m-%dT%H:%M:%SZ")
    exigir(isinstance(doc["itens"], list) and 0 < len(doc["itens"]) <= 60, "itens")
    vistos = set()
    for i in doc["itens"]:
        exigir(isinstance(i, dict) and re.fullmatch(r"[a-z0-9_]{1,40}", i["id"]) and i["id"] not in vistos, "id")
        vistos.add(i["id"])
        onde = i["id"]
        exigir(all(_texto(i[c]) for c in ("nome", "unidade", "fonte", "grupo")), onde)
        u = urlsplit(i["url"])
        exigir(u.scheme == "https" and u.hostname in SITES, onde)
        exigir(i["situacao"] in SITUACOES and i["frequencia"] in ("Diário", "Semanal", "Mensal") and i["variacao"] in ("pp", "pct"), onde)
        exigir(type(i["casas"]) is int and 0 <= i["casas"] <= 6 and type(i["validade_dias"]) is int and i["validade_dias"] > 0, onde)
        exigir(i["valor"] is None or _numero(i["valor"]), onde)
        exigir((i["valor"] is None) == (i["situacao"] == "erro") == (i["referencia"] is None), onde)
        for v, d in ((i["valor"], i["referencia"]), (i["anterior"], i["anterior_referencia"])):
            exigir(v is None or (_numero(v) and dt.date.fromisoformat(d)), onde)
        exigir(all(i[c] is None or _texto(i[c]) for c in ("motivo", "comparado_com")), onde)
        exigir(isinstance(i["historico"], list) and len(i["historico"]) <= MAXIMO_HISTORICO, onde)
        for ponto in i["historico"]:
            exigir(len(ponto) == 2 and _numero(ponto[1]) and dt.date.fromisoformat(ponto[0]), onde)


def perderia_dados(doc, falhas, seguro):
    """Sem ler o que já está no ar, uma fonte que falhou ou veio vazia apagaria o último valor."""
    return not seguro and bool(falhas or any(i["valor"] is None for i in doc["itens"]))


def principal(destino):
    agora = dt.datetime.now(dt.timezone.utc)
    anterior, seguro = comum.baixar_anterior(os.environ.get("GITHUB_REPOSITORY"), "dados/indicadores.json", validar)
    print("Arquivo já publicado:", "recuperado" if anterior else "não há" if seguro else "existe, mas não foi possível ler")
    doc, falhas = coletar(agora, anterior=anterior, pausa=lambda: time.sleep(0.5))
    for f in falhas:
        print("Falhou:", f)
    for i in doc["itens"]:
        print(f"{i['situacao']:<14}{i['id']:<20}{i['valor']}  {i['referencia']}")
    if perderia_dados(doc, falhas, seguro):
        # Publicar agora apagaria o último dado válido. Melhor manter o site como está.
        print("Interrompido para não perder dados já publicados.")
        return 1
    comum.gravar_json(destino, doc, validar)
    return 0


if __name__ == "__main__":
    padrao = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "dados", "indicadores.json")
    sys.exit(principal(sys.argv[1] if len(sys.argv) > 1 else padrao))
