"""Gera a versão instalável (PWA) do Kairos Composição Corporal a partir de app.html.

Uso: python montar.py
Saída: index.html, manifest.webmanifest, sw.js e icons/*.png (sem dependências externas).
"""
import hashlib
import json
import math
import re
import struct
import zlib
from pathlib import Path

RAIZ = Path(__file__).parent
FUNDO = (0x14, 0x13, 0x0F)   # void
OSSO = (0xF0, 0xEB, 0xE0)    # bone
ARGILA = (0xC2, 0x61, 0x3F)  # clay
OURO = (0xC8, 0x9B, 0x4A)    # gold


# ---------------- ícones (PNG desenhado à mão, com antisserrilhado) ----------------
def _cor(x, y):
    """x, y em 0..1. Devolve a cor do ponto: aro e botão em osso, fatia em argila, ou None (fundo)."""
    cx, cy = 0.5, 0.5
    dx, dy = x - cx, y - cy
    r = math.hypot(dx, dy)
    # aro
    if 0.265 <= r <= 0.315:
        return OSSO
    # disco interno: parte de baixo em argila (gordura), faixa dourada (músculo) e topo vazio
    if r <= 0.2:
        if dy >= 0.07:
            return ARGILA
        if dy >= -0.04:
            return OURO
    return None


def _png(tam):
    ss = 3
    linhas = []
    for py in range(tam):
        linha = bytearray([0])
        for px in range(tam):
            soma = [0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    c = _cor((px + (sx + 0.5) / ss) / tam, (py + (sy + 0.5) / ss) / tam) or FUNDO
                    for i in range(3):
                        soma[i] += c[i]
            linha += bytes(round(v / (ss * ss)) for v in soma)
        linhas.append(bytes(linha))
    bruto = zlib.compress(b"".join(linhas), 9)

    def bloco(tipo, dados):
        return struct.pack(">I", len(dados)) + tipo + dados + struct.pack(">I", zlib.crc32(tipo + dados) & 0xFFFFFFFF)

    return (b"\x89PNG\r\n\x1a\n" + bloco(b"IHDR", struct.pack(">IIBBBBB", tam, tam, 8, 2, 0, 0, 0))
            + bloco(b"IDAT", bruto) + bloco(b"IEND", b""))


def gerar_icones():
    pasta = RAIZ / "icons"
    pasta.mkdir(exist_ok=True)
    for tam in (180, 192, 512):
        destino = pasta / f"icon-{tam}.png"
        if not destino.exists():
            destino.write_bytes(_png(tam))


# ---------------- página ----------------
CABECA = """<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/icon-180.png">
<meta name="apple-mobile-web-app-title" content="Kairos Composição">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="mobile-web-app-capable" content="yes">
<style>
@font-face{font-family:'Archivo';font-style:normal;font-weight:100 900;font-stretch:62% 125%;font-display:swap;src:url('fonts/archivo-latin-wdth.woff2') format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:'Archivo';font-style:normal;font-weight:300 600;font-display:swap;src:url('fonts/archivo-latin-ext.woff2') format('woff2');unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:'Fraunces';font-style:normal;font-weight:300 500;font-display:swap;src:url('fonts/fraunces-latin.woff2') format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:'Fraunces';font-style:normal;font-weight:300 500;font-display:swap;src:url('fonts/fraunces-latin-ext.woff2') format('woff2');unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}</style>
"""


def gerar_pagina():
    corpo = (RAIZ / "app.html").read_text(encoding="utf-8")
    # privacidade: no app publicado as fontes vêm da pasta fonts/, sem nenhum pedido ao Google
    corpo = re.sub(r'<link rel="(?:preconnect|stylesheet)" href="https://fonts\.(?:googleapis|gstatic)\.com[^>]*>\n', "", corpo)
    assert "fonts.googleapis" not in corpo and "fonts.gstatic" not in corpo, "sobrou link do Google Fonts"
    # o <title>, os <meta> e o <style> do app ficam no <head>; o resto vai no <body>
    corte = corpo.index("<main>")
    pagina = CABECA + corpo[:corte] + "</head>\n<body>\n" + corpo[corte:] + "\n</body>\n</html>\n"
    (RAIZ / "index.html").write_text(pagina, encoding="utf-8")
    return hashlib.sha256(pagina.encode("utf-8")).hexdigest()[:10]


MANIFESTO = {
    "name": "Kairos Composição Corporal",
    "short_name": "Kairos Composição",
    "description": "Calculadora de composição corporal: protocolos de dobras e circunferências, massa muscular e relatório.",
    "lang": "pt-BR",
    "start_url": "./",
    "scope": "./",
    "display": "standalone",
    "orientation": "portrait",
    "background_color": "#14130f",
    "theme_color": "#14130f",
    "icons": [
        {"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
        {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
        {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ],
}

SW = """// Gerado por montar.py — não editar à mão.
const VERSAO = 'kairos-composicao-%s';
const ARQUIVOS = ['./', './index.html', './manifest.webmanifest', './motor.js', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png',
  './fonts/archivo-latin-wdth.woff2', './fonts/archivo-latin-ext.woff2', './fonts/fraunces-latin.woff2', './fonts/fraunces-latin-ext.woff2'];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', ev => {
  // apaga versões antigas
  ev.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;
  ev.respondWith(caches.match(req, { ignoreSearch: true }).then(salvo => salvo ||
    fetch(req).catch(() => req.mode === 'navigate' ? caches.match('./index.html') : Response.error())));
});
"""


def main():
    gerar_icones()
    versao = gerar_pagina()
    versao = hashlib.sha256((versao + (RAIZ / "motor.js").read_text(encoding="utf-8")).encode("utf-8")).hexdigest()[:10]
    (RAIZ / "manifest.webmanifest").write_text(json.dumps(MANIFESTO, ensure_ascii=False, indent=2), encoding="utf-8")
    (RAIZ / "sw.js").write_text(SW % versao, encoding="utf-8")
    print("pronto, versão", versao)


if __name__ == "__main__":
    main()
