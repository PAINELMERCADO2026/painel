"""Acesso seguro à rede, leitura e gravação. Só usa a biblioteca padrão."""
import html
import http.client
import json
import os
import re
import ssl
import tempfile
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from urllib.parse import urlsplit

# Única lista de domínios que a coleta pode acessar.
DOMINIOS = frozenset({
    "api.bcb.gov.br", "olinda.bcb.gov.br", "www.bcb.gov.br", "home.treasury.gov", "servicodados.ibge.gov.br",
    "agenciabrasil.ebc.com.br", "www12.senado.leg.br", "www.eia.gov", "www.federalreserve.gov", "www.ecb.europa.eu",
})
LIMITE_BYTES = 5 * 1024 * 1024
LIMITE_SEGUNDOS = 20
ESPERAS = (2, 6)  # até 2 novas tentativas
ESPERA_MAXIMA = 60
FORA_DO_AR = set()  # sites que já esgotaram as tentativas nesta execução
AGENTE = "painel-de-mercado/1.0 (coleta de dados publicos)"


class ErroColeta(Exception):
    """Falha esperada de uma fonte. O texto pode aparecer na tela."""

    def __init__(self, texto, codigo=None):
        super().__init__(texto)
        self.codigo = codigo


class FonteLenta(ErroColeta):
    pass


def conferir_url(url, dominios=DOMINIOS):
    p = urlsplit(url)
    if p.scheme != "https" or p.username or p.password or p.port not in (None, 443):
        raise ErroColeta("endereço não permitido")
    if (p.hostname or "") not in dominios:
        raise ErroColeta("domínio fora da lista")
    return url


class _Redirecionamento(urllib.request.HTTPRedirectHandler):
    def __init__(self, dominios):
        self.dominios = dominios

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        conferir_url(newurl, self.dominios)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def _abrir(url, dominios):
    abridor = urllib.request.build_opener(
        urllib.request.HTTPSHandler(context=ssl.create_default_context()), _Redirecionamento(dominios))
    return abridor.open(urllib.request.Request(url, headers={"User-Agent": AGENTE}), timeout=LIMITE_SEGUNDOS)


def _ler_limitado(resposta, relogio):
    prazo = relogio() + LIMITE_SEGUNDOS
    partes, total = [], 0
    while True:
        parte = resposta.read1(65536) if hasattr(resposta, "read1") else resposta.read(65536)
        if not parte:
            return b"".join(partes)
        total += len(parte)
        if total > LIMITE_BYTES:
            raise ErroColeta("resposta grande demais")
        if relogio() > prazo:
            raise FonteLenta("fonte lenta demais")
        partes.append(parte)


def baixar(url, dominios=DOMINIOS, abrir=_abrir, dormir=time.sleep, relogio=time.monotonic):
    """Devolve os bytes da resposta. Tenta de novo só em falhas passageiras."""
    conferir_url(url, dominios)
    site = urlsplit(url).hostname
    # Insistir em cada endereço de um site parado estouraria o tempo e travaria as outras fontes.
    if site in FORA_DO_AR:
        raise ErroColeta("fonte não respondeu")
    for tentativa in range(len(ESPERAS) + 1):
        espera = ESPERAS[tentativa] if tentativa < len(ESPERAS) else None
        try:
            with abrir(url, dominios) as resposta:
                return _ler_limitado(resposta, relogio)
        except FonteLenta:
            FORA_DO_AR.add(site)
            raise
        except urllib.error.HTTPError as e:
            codigo, pedido = e.code, (e.headers or {}).get("Retry-After")
            e.close()
            erro = ErroColeta(f"fonte respondeu com erro {codigo}", codigo)
            if codigo == 429:
                # A fonte pediu calma: respeita o prazo ou desiste.
                segundos = int(pedido) if pedido and pedido.isdigit() else ESPERA_MAXIMA
                if segundos > ESPERA_MAXIMA:
                    raise erro from None
                espera = max(espera, segundos) if espera is not None else None
            elif codigo < 500:
                raise erro from None
        except ssl.SSLCertVerificationError:
            raise ErroColeta("certificado inválido") from None
        except (urllib.error.URLError, OSError, http.client.HTTPException) as e:
            if isinstance(getattr(e, "reason", None), ssl.SSLCertVerificationError):
                raise ErroColeta("certificado inválido") from None
            erro = ErroColeta("fonte não respondeu")
            if espera is None:
                FORA_DO_AR.add(site)
        if espera is None:
            raise erro
        dormir(espera)


def ler_json(dados):
    try:
        return json.loads(dados.decode("utf-8-sig"))
    except (UnicodeDecodeError, ValueError, RecursionError):
        raise ErroColeta("resposta malformada") from None


def ler_xml(dados):
    # Exige UTF-8 para que nenhuma codificação esconda uma declaração proibida.
    try:
        texto = dados.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise ErroColeta("resposta malformada") from None
    if re.search(r"<!\s*(DOCTYPE|ENTITY)", texto, re.I) or "\0" in texto:
        raise ErroColeta("XML recusado por segurança")
    try:
        return ET.fromstring(texto)
    except (ET.ParseError, ValueError):
        raise ErroColeta("resposta malformada") from None


def texto_limpo(valor, maximo=300):
    if not isinstance(valor, str):
        return ""
    valor = valor[: maximo * 20]  # título gigante não pode travar a limpeza
    t = html.unescape(re.sub(r"<[^>]*>", " ", html.unescape(valor)))
    t = re.sub(r"[\x00-\x1f\x7f-\x9f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]+", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    return t if len(t) <= maximo else t[: maximo - 1].rstrip() + "…"


def gravar_json(destino, documento, validar):
    """Grava em arquivo temporário, relê, valida e só então troca o anterior."""
    pasta = os.path.dirname(os.path.abspath(destino))
    os.makedirs(pasta, exist_ok=True)
    fd, temporario = tempfile.mkstemp(dir=pasta, suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(documento, f, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
        with open(temporario, encoding="utf-8") as f:
            validar(json.load(f))
        os.chmod(temporario, 0o644)
        os.replace(temporario, destino)
    except BaseException:
        if os.path.exists(temporario):
            os.unlink(temporario)
        raise


def endereco_publicado(repositorio):
    """'dona/projeto' vira o endereço do GitHub Pages. None se não houver repositório."""
    if not repositorio or not re.fullmatch(r"[A-Za-z0-9-]{1,39}/[A-Za-z0-9._-]{1,100}", repositorio):
        return None
    dona, projeto = repositorio.lower().split("/")[0], repositorio.split("/")[1]
    base = f"https://{dona}.github.io/"
    return base if projeto.lower() == f"{dona}.github.io" else f"{base}{projeto}/"


def baixar_anterior(repositorio, caminho, validar, baixar=baixar):
    """Último JSON publicado. Devolve (documento ou None, certeza de que não perdemos nada)."""
    base = endereco_publicado(repositorio)
    if not base:
        return None, True
    try:
        doc = ler_json(baixar(base + caminho, dominios={urlsplit(base).hostname}))
        validar(doc)
        return doc, True
    except ErroColeta as e:
        return None, e.codigo == 404  # 404: primeira publicação, situação normal
    except (ValueError, KeyError, TypeError):
        return None, True  # publicado, mas inválido: não há o que preservar
