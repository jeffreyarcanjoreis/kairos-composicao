/* Motor de cálculo da Calculadora Kairos de composição corporal.
   Sem dependências; roda no navegador (window.Motor) e no Node (require) para os testes.
   Unidades: peso em kg, altura e circunferências em cm, dobras em mm, idade em anos. */
(function (raiz) {
  'use strict';

  const DOBRAS = {
    tr: 'Tríceps', bi: 'Bíceps', se: 'Subescapular', si: 'Supra-ilíaca', ab: 'Abdominal',
    pt: 'Peitoral', ax: 'Axilar média', cx: 'Coxa', pm: 'Panturrilha medial',
  };
  /* Na ordem em que costumam ser medidas, de cima para baixo (lado direito). */
  const CIRCUNFERENCIAS = {
    pescoco: 'Pescoço', ombros: 'Ombros', torax: 'Tórax', cintura: 'Cintura', abdomen: 'Abdômen',
    quadril: 'Quadril', braco: 'Braço relaxado', bracoContraido: 'Braço contraído', antebraco: 'Antebraço',
    coxaProximal: 'Coxa proximal', coxa: 'Coxa (meio)', panturrilha: 'Panturrilha',
  };

  const soma = (p, chaves) => chaves.reduce((t, k) => t + p.dobras[k], 0);
  const siri = d => 495 / d - 450;
  const brozek = d => 457 / d - 414.2;

  /* Durnin & Womersley (1974): D = c − m·log10(Σ bíceps, tríceps, subescapular, supra-ilíaca). */
  const DW = {
    M: [[19, 1.1620, 0.0630], [29, 1.1631, 0.0632], [39, 1.1422, 0.0544], [49, 1.1620, 0.0700], [200, 1.1715, 0.0779]],
    F: [[19, 1.1549, 0.0678], [29, 1.1599, 0.0717], [39, 1.1423, 0.0632], [49, 1.1333, 0.0612], [200, 1.1339, 0.0645]],
  };

  /* Cada protocolo informa o que pede e devolve { densidade?, gordura } (gordura em %).
     "idade" é a faixa em que a equação foi desenvolvida ou validada. */
  const PROTOCOLOS = [
    {
      id: 'petroski', nome: 'Petroski (1995)', tipo: 'dobras',
      resumo: 'Equação desenvolvida com adultos brasileiros.',
      ref: 'Petroski EL. Tese de doutorado, UFSM, 1995; Petroski & Pires-Neto, Rev Bras Ativ Fis Saúde 1995;1(2):65-73.',
      dobras: () => ['se', 'tr', 'si', 'pm'],
      idade: s => (s === 'F' ? [18, 51] : [18, 66]),
      calc(p) {
        const x = soma(p, ['se', 'tr', 'si', 'pm']);
        const d = p.sexo === 'M'
          ? 1.10726863 - 0.00081201 * x + 0.00000212 * x * x - 0.00041761 * p.idade
          : 1.02902361 - 0.00067159 * x + 0.00000242 * x * x - 0.00026073 * p.idade
            - 0.00056009 * p.peso + 0.00054649 * p.altura;
        return { densidade: d };
      },
    },
    {
      id: 'jp7', nome: 'Jackson & Pollock, 7 dobras', tipo: 'dobras',
      resumo: 'A mais usada com pessoas ativas e atletas.',
      ref: 'Jackson & Pollock, Br J Nutr 1978;40:497-504; Jackson, Pollock & Ward, Med Sci Sports Exerc 1980;12:175-81.',
      dobras: () => ['pt', 'ax', 'tr', 'se', 'ab', 'si', 'cx'],
      idade: s => (s === 'F' ? [18, 55] : [18, 61]),
      calc(p) {
        const x = soma(p, ['pt', 'ax', 'tr', 'se', 'ab', 'si', 'cx']);
        const d = p.sexo === 'M'
          ? 1.112 - 0.00043499 * x + 0.00000055 * x * x - 0.00028826 * p.idade
          : 1.097 - 0.00046971 * x + 0.00000056 * x * x - 0.00012828 * p.idade;
        return { densidade: d };
      },
    },
    {
      id: 'jp3', nome: 'Jackson & Pollock, 3 dobras', tipo: 'dobras',
      resumo: 'Versão rápida, com dobras diferentes para homens e mulheres.',
      ref: 'Jackson & Pollock, Br J Nutr 1978;40:497-504; Jackson, Pollock & Ward, Med Sci Sports Exerc 1980;12:175-81.',
      dobras: s => (s === 'F' ? ['tr', 'si', 'cx'] : ['pt', 'ab', 'cx']),
      idade: s => (s === 'F' ? [18, 55] : [18, 61]),
      calc(p) {
        const x = soma(p, this.dobras(p.sexo));
        const d = p.sexo === 'M'
          ? 1.10938 - 0.0008267 * x + 0.0000016 * x * x - 0.0002574 * p.idade
          : 1.0994921 - 0.0009929 * x + 0.0000023 * x * x - 0.0001392 * p.idade;
        return { densidade: d };
      },
    },
    {
      id: 'dw', nome: 'Durnin & Womersley (1974)', tipo: 'dobras',
      resumo: 'Tem equação própria para cada faixa de idade, até 72 anos.',
      ref: 'Durnin & Womersley, Br J Nutr 1974;32:77-97.',
      dobras: () => ['bi', 'tr', 'se', 'si'],
      idade: () => [17, 72],
      calc(p) {
        const [, c, m] = DW[p.sexo].find(([ate]) => p.idade <= ate);
        return { densidade: c - m * Math.log10(soma(p, ['bi', 'tr', 'se', 'si'])) };
      },
    },
    {
      id: 'slaughter', nome: 'Slaughter (1988)', tipo: 'dobras',
      resumo: 'Para crianças e adolescentes.',
      ref: 'Slaughter et al., Hum Biol 1988;60:709-23 (equação tríceps + panturrilha).',
      dobras: () => ['tr', 'pm'],
      idade: () => [8, 18],
      calc(p) {
        const x = soma(p, ['tr', 'pm']);
        return { gordura: p.sexo === 'M' ? 0.735 * x + 1.0 : 0.610 * x + 5.1 };
      },
    },
    {
      id: 'navy', nome: 'Marinha dos EUA (US Navy)', tipo: 'circunferencias',
      resumo: 'Usa só fita métrica. Boa opção na obesidade ou sem adipômetro.',
      ref: 'Hodgdon & Beckett, Naval Health Research Center, relatórios 84-11 e 84-29, 1984.',
      // homens: abdômen na altura do umbigo; mulheres: cintura (parte mais estreita) e quadril
      circ: s => (s === 'F' ? ['pescoco', 'cintura', 'quadril'] : ['pescoco', 'abdomen']),
      idade: () => [18, 200],
      calc(p) {
        const c = p.circ;
        const d = p.sexo === 'M'
          ? 1.0324 - 0.19077 * Math.log10(c.abdomen - c.pescoco) + 0.15456 * Math.log10(p.altura)
          : 1.29579 - 0.35004 * Math.log10(c.cintura + c.quadril - c.pescoco) + 0.22100 * Math.log10(p.altura);
        return { gordura: siri(d) };
      },
    },
    {
      id: 'rfm', nome: 'Massa gorda relativa (RFM)', tipo: 'circunferencias',
      resumo: 'Só altura e cintura. A estimativa mais simples de todas.',
      ref: 'Woolcott & Bergman, Sci Rep 2018;8:10980.',
      circ: () => ['cintura'],
      idade: () => [20, 200],
      calc(p) {
        return { gordura: 64 - 20 * (p.altura / p.circ.cintura) + (p.sexo === 'F' ? 12 : 0) };
      },
    },
  ];

  const porId = id => PROTOCOLOS.find(x => x.id === id);
  const dobrasDe = (pr, sexo) => (pr.dobras ? pr.dobras(sexo) : []);
  const circDe = (pr, sexo) => (pr.circ ? pr.circ(sexo) : []);
  const valido = v => typeof v === 'number' && isFinite(v) && v > 0;

  function faltando(pr, p) {
    const f = [];
    for (const k of dobrasDe(pr, p.sexo)) if (!valido(p.dobras[k])) f.push(DOBRAS[k]);
    for (const k of circDe(pr, p.sexo)) if (!valido(p.circ[k])) f.push(CIRCUNFERENCIAS[k]);
    return f;
  }

  const dentroDaFaixa = (pr, p) => { const [min, max] = pr.idade(p.sexo); return p.idade >= min && p.idade <= max; };

  const imc = p =>p.peso / Math.pow(p.altura / 100, 2);

  /* Ordena os protocolos para a pessoa: recomendado, adequado ou fora da faixa, com o motivo. */
  function recomendar(p) {
    const i = imc(p);
    const ativo = p.atividade === 'ativo' || p.atividade === 'atleta';
    return PROTOCOLOS.map(pr => {
      const [min, max] = pr.idade(p.sexo);
      if (p.idade < min || p.idade > max) {
        return { id: pr.id, nivel: 'fora', motivo: `Feita para ${min} a ${max >= 200 ? 'mais' : max} anos.` };
      }
      let nivel = 'adequado', motivo = pr.resumo;
      if (pr.id === 'slaughter') { nivel = 'recomendado'; motivo = 'Única opção feita para a idade.'; }
      else if (i >= 35 && pr.tipo === 'circunferencias') { nivel = 'recomendado'; motivo = 'Com IMC acima de 35 as dobras perdem precisão e muitas vezes não cabem no adipômetro.'; }
      else if (i >= 35 && pr.tipo === 'dobras') { nivel = 'adequado'; motivo = 'Com IMC acima de 35 as dobras perdem precisão.'; }
      else if (pr.id === 'jp7' && ativo) { nivel = 'recomendado'; motivo = 'Desenvolvida e validada em população ativa, inclusive atletas.'; }
      else if (pr.id === 'petroski' && !ativo) { nivel = 'recomendado'; motivo = 'Desenvolvida com adultos brasileiros.'; }
      else if (pr.id === 'dw' && !ativo && p.idade > (p.sexo === 'F' ? 51 : 66)) { nivel = 'recomendado'; motivo = 'Tem equação própria para quem passou dos 50 anos.'; }
      return { id: pr.id, nivel, motivo };
    }).sort((a, b) => ['recomendado', 'adequado', 'fora'].indexOf(a.nivel) - ['recomendado', 'adequado', 'fora'].indexOf(b.nivel));
  }

  /* Percentual de gordura de um protocolo (null se faltar medida). */
  function gorduraPor(id, p, formula) {
    const pr = porId(id);
    if (!pr || faltando(pr, p).length) return null;
    const r = pr.calc(p);
    const g = r.gordura != null ? r.gordura : (formula === 'brozek' ? brozek : siri)(r.densidade);
    return { id, nome: pr.nome, densidade: r.densidade ?? null, gordura: g };
  }

  /* Lee et al. (2000): massa muscular esquelética em kg, com circunferências corrigidas pelas dobras. */
  function musculoLee(p) {
    const { braco, coxa, panturrilha } = p.circ, { tr, cx, pm } = p.dobras;
    if (![braco, coxa, panturrilha, tr, cx, pm].every(valido)) return null;
    const cag = braco - Math.PI * tr / 10, ctg = coxa - Math.PI * cx / 10, ccg = panturrilha - Math.PI * pm / 10;
    const raca = { asiatica: -2.0, negra: 1.1 }[p.etnia] || 0;
    return (p.altura / 100) * (0.00744 * cag * cag + 0.00088 * ctg * ctg + 0.00441 * ccg * ccg)
      + 2.4 * (p.sexo === 'M' ? 1 : 0) - 0.048 * p.idade + raca + 7.8;
  }

  /* Gallagher et al. (2000), Am J Clin Nutr 72:694-701: faixas de % de gordura por sexo e idade. */
  const GALLAGHER = {
    F: [[39, 21, 33, 39], [59, 23, 34, 40], [200, 24, 36, 42]],
    M: [[39, 8, 20, 25], [59, 11, 22, 28], [200, 13, 25, 30]],
  };
  function classificarGordura(g, p) {
    if (p.idade < 18) return null;
    const [, baixo, sobre, obes] = GALLAGHER[p.sexo].find(([ate]) => p.idade <= ate);
    const faixa = { saudavel: [baixo, sobre - 1] };
    if (g < baixo) return { nivel: 'baixo', texto: 'Abaixo da faixa saudável', faixa };
    if (g < sobre) return { nivel: 'saudavel', texto: 'Faixa saudável', faixa };
    if (g < obes) return { nivel: 'alto', texto: 'Acima da faixa saudável', faixa };
    return { nivel: 'muito-alto', texto: 'Bem acima da faixa saudável', faixa };
  }

  function classificarImc(v) {
    if (v < 18.5) return 'Baixo peso';
    if (v < 25) return 'Peso adequado';
    if (v < 30) return 'Sobrepeso';
    if (v < 35) return 'Obesidade grau I';
    if (v < 40) return 'Obesidade grau II';
    return 'Obesidade grau III';
  }

  /* Indicadores de risco pela OMS (2008/2011) e pela relação cintura-altura (Ashwell). */
  function indicadores(p) {
    const r = { imc: imc(p) };
    r.imcTexto = classificarImc(r.imc);
    const { cintura, quadril } = p.circ;
    if (valido(cintura)) {
      r.cintura = cintura;
      const [aum, muito] = p.sexo === 'M' ? [94, 102] : [80, 88];
      r.cinturaTexto = cintura >= muito ? 'Risco muito aumentado' : cintura >= aum ? 'Risco aumentado' : 'Sem risco aumentado';
      r.rce = cintura / p.altura;
      r.rceTexto = r.rce >= 0.6 ? 'Risco muito aumentado' : r.rce >= 0.5 ? 'Risco aumentado' : 'Sem risco aumentado';
      if (valido(quadril)) {
        r.rcq = cintura / quadril;
        r.rcqTexto = r.rcq >= (p.sexo === 'M' ? 0.90 : 0.85) ? 'Risco aumentado' : 'Sem risco aumentado';
      }
    }
    return r;
  }

  /* Relatório completo para um protocolo escolhido. */
  function relatorio(p, id, opcoes = {}) {
    if (!porId(id)) return { erro: 'protocolo desconhecido', faltando: ['protocolo'] };
    const principal = gorduraPor(id, p, opcoes.formula);
    if (!principal) return { erro: 'faltam medidas', faltando: faltando(porId(id), p) };
    const g = principal.gordura;
    const massaGorda = p.peso * g / 100, massaMagra = p.peso - massaGorda;
    const mme = musculoLee(p);
    const r = {
      protocolo: principal,
      gordura: g,
      massaGorda, massaMagra,
      musculo: mme,
      musculoPct: mme != null ? mme / p.peso * 100 : null,
      classe: classificarGordura(g, p),
      indicadores: indicadores(p),
      comparacao: PROTOCOLOS.filter(pr => pr.id !== id && dentroDaFaixa(pr, p)).map(pr => gorduraPor(pr.id, p, opcoes.formula)).filter(Boolean),
      avisos: [],
    };
    if (valido(opcoes.alvo) && opcoes.alvo < 100) {
      r.alvo = { gordura: opcoes.alvo, peso: massaMagra / (1 - opcoes.alvo / 100) };
      r.alvo.diferenca = r.alvo.peso - p.peso;
    }
    const [min, max] = porId(id).idade(p.sexo);
    if (p.idade < min || p.idade > max) r.avisos.push(`A equação escolhida foi feita para ${min} a ${max >= 200 ? 'mais' : max} anos; o resultado é só uma aproximação.`);
    if (mme != null && r.indicadores.imc >= 30) r.avisos.push('A equação de massa muscular (Lee) foi validada em pessoas sem obesidade; com IMC acima de 30 ela tende a superestimar.');
    if (g < 2 || g > 70) r.avisos.push('Resultado fora do esperado. Confira as medidas digitadas.');
    return r;
  }

  const api = { DOBRAS, CIRCUNFERENCIAS, PROTOCOLOS, porId, dobrasDe, circDe, faltando, recomendar, gorduraPor, musculoLee, classificarGordura, indicadores, relatorio, siri, brozek, imc };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Motor = api;
})(this);
