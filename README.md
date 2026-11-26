# Kairos Composição Corporal

Calculadora de composição corporal do Método Kairos, instalável no celular (PWA) e que funciona sem internet.

- Protocolos: Petroski (1995), Jackson & Pollock 7 e 3 dobras, Durnin & Womersley (1974), Slaughter (1988), Marinha dos EUA e RFM.
- Massa muscular esquelética: Lee et al. (2000).
- Classificação do % de gordura: Gallagher et al. (2000). Indicadores: IMC, cintura, relação cintura-altura e cintura-quadril (OMS).
- Os dados dos alunos ficam só no aparelho (localStorage), com backup em arquivo JSON.

## Desenvolvimento

- `app.html` é a fonte da página; `motor.js` tem todas as fórmulas.
- `python montar.py` gera `index.html`, `manifest.webmanifest`, `sw.js` e os ícones.
- `node --test testes/motor.test.js` roda os testes das fórmulas.
