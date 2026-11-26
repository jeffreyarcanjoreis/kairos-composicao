// Testes do motor de cálculo. Rodar com: node --test testes/motor.test.js
// Os valores esperados foram calculados à parte (em Python), direto das equações publicadas.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const M = require('../motor.js');

const perto = (real, esperado, tol = 0.01) =>
  assert.ok(Math.abs(real - esperado) <= tol, `esperado ${esperado}, veio ${real}`);

const pessoa = (extra) => ({ sexo: 'M', idade: 30, peso: 80, altura: 178, atividade: 'sedentario', etnia: 'branca', dobras: {}, circ: {}, ...extra });

test('Siri e Brozek', () => {
  perto(M.siri(1.05), 21.43);
  perto(M.brozek(1.05), 21.04);
});

test('Jackson & Pollock 3 dobras, homem', () => {
  const p = pessoa({ dobras: { pt: 10, ab: 25, cx: 25 } });
  const r = M.gorduraPor('jp3', p);
  perto(r.densidade, 1.057816, 1e-6);
  perto(r.gordura, 17.945);
});

test('Jackson & Pollock 3 dobras usa dobras diferentes para mulher', () => {
  assert.deepEqual(M.dobrasDe(M.porId('jp3'), 'F'), ['tr', 'si', 'cx']);
  assert.deepEqual(M.dobrasDe(M.porId('jp3'), 'M'), ['pt', 'ab', 'cx']);
});

test('Jackson & Pollock 7 dobras, mulher', () => {
  const p = pessoa({ sexo: 'F', idade: 40, dobras: { pt: 10, ax: 15, tr: 20, se: 18, ab: 25, si: 17, cx: 15 } });
  perto(M.gorduraPor('jp7', p).densidade, 1.0435676, 1e-6);
  perto(M.gorduraPor('jp7', p).gordura, 24.334);
});

test('Petroski, homem e mulher', () => {
  const h = pessoa({ idade: 35, dobras: { se: 15, tr: 10, si: 15, pm: 10 } });
  perto(M.gorduraPor('petroski', h).densidade, 1.05735178, 1e-7);
  perto(M.gorduraPor('petroski', h).gordura, 18.151);
  const m = pessoa({ sexo: 'F', idade: 30, peso: 62, altura: 165, dobras: { se: 20, tr: 20, si: 20, pm: 20 } });
  perto(M.gorduraPor('petroski', m).densidade, 1.03840778, 1e-7);
  perto(M.gorduraPor('petroski', m).gordura, 26.691);
});

test('Durnin & Womersley escolhe a faixa de idade certa', () => {
  const p = pessoa({ idade: 45, dobras: { bi: 5, tr: 10, se: 13, si: 12 } });
  perto(M.gorduraPor('dw', p).gordura, 21.493);
  // aos 49 ainda é a faixa 40-49; aos 50 muda
  const a49 = M.gorduraPor('dw', { ...p, idade: 49 }).densidade;
  const a50 = M.gorduraPor('dw', { ...p, idade: 50 }).densidade;
  perto(a49, 1.1620 - 0.0700 * Math.log10(40), 1e-9);
  perto(a50, 1.1715 - 0.0779 * Math.log10(40), 1e-9);
});

test('Slaughter', () => {
  perto(M.gorduraPor('slaughter', pessoa({ idade: 12, dobras: { tr: 12, pm: 10 } })).gordura, 0.735 * 22 + 1);
  perto(M.gorduraPor('slaughter', pessoa({ sexo: 'F', idade: 12, dobras: { tr: 12, pm: 10 } })).gordura, 0.610 * 22 + 5.1);
});

test('US Navy, homem e mulher', () => {
  perto(M.gorduraPor('navy', pessoa({ circ: { pescoco: 38, abdomen: 90 } })).gordura, 20.147);
  assert.deepEqual(M.circDe(M.porId('navy'), 'M'), ['pescoco', 'abdomen']);
  perto(M.gorduraPor('navy', pessoa({ sexo: 'F', altura: 165, circ: { pescoco: 33, cintura: 75, quadril: 100 } })).gordura, 29.434);
});

test('RFM', () => {
  perto(M.gorduraPor('rfm', pessoa({ circ: { cintura: 89 } })).gordura, 64 - 20 * 2);
  perto(M.gorduraPor('rfm', pessoa({ sexo: 'F', circ: { cintura: 89 } })).gordura, 64 - 40 + 12);
});

test('massa muscular de Lee (2000)', () => {
  const p = pessoa({ dobras: { tr: 10, cx: 15, pm: 8 }, circ: { braco: 33, coxa: 56, panturrilha: 38 } });
  perto(M.musculoLee(p), 34.572);
  perto(M.musculoLee({ ...p, etnia: 'negra' }), 34.572 + 1.1);
  perto(M.musculoLee({ ...p, sexo: 'F' }), 34.572 - 2.4);
  assert.equal(M.musculoLee(pessoa({ dobras: { tr: 10 } })), null);
});

test('sem as medidas necessárias não calcula e diz o que falta', () => {
  const p = pessoa({ dobras: { pt: 10 } });
  assert.equal(M.gorduraPor('jp3', p), null);
  const r = M.relatorio(p, 'jp3');
  assert.deepEqual(r.faltando, ['Abdominal', 'Coxa']);
});

test('recomendação por perfil', () => {
  const topo = p => M.recomendar(p).filter(r => r.nivel === 'recomendado').map(r => r.id);
  assert.deepEqual(topo(pessoa({})), ['petroski']);
  assert.deepEqual(topo(pessoa({ atividade: 'atleta' })), ['jp7']);
  assert.deepEqual(topo(pessoa({ idade: 13 })), ['slaughter']);
  assert.deepEqual(topo(pessoa({ peso: 120, altura: 170 })), ['navy', 'rfm']); // IMC 41,5
  assert.deepEqual(topo(pessoa({ sexo: 'F', idade: 60 })), ['dw']);
  const fora = M.recomendar(pessoa({ idade: 13 })).filter(r => r.nivel === 'fora').map(r => r.id);
  assert.ok(fora.includes('jp7') && fora.includes('petroski'));
});

test('classificação do percentual de gordura (Gallagher 2000)', () => {
  const h = pessoa({});
  assert.equal(M.classificarGordura(7, h).nivel, 'baixo');
  assert.equal(M.classificarGordura(19.9, h).nivel, 'saudavel');
  assert.equal(M.classificarGordura(20, h).nivel, 'alto');
  assert.equal(M.classificarGordura(25, h).nivel, 'muito-alto');
  assert.equal(M.classificarGordura(25, pessoa({ sexo: 'F', idade: 65 })).nivel, 'saudavel');
  assert.equal(M.classificarGordura(25, pessoa({ idade: 15 })), null);
});

test('relatório: massas, peso-alvo e indicadores', () => {
  const p = pessoa({ dobras: { pt: 10, ab: 25, cx: 25 }, circ: { cintura: 90, quadril: 100, pescoco: 38, abdomen: 92 } });
  const r = M.relatorio(p, 'jp3', { alvo: 15 });
  perto(r.massaGorda, 80 * 0.17945, 0.01);
  perto(r.massaMagra + r.massaGorda, 80, 1e-9);
  perto(r.alvo.peso, r.massaMagra / 0.85, 1e-9);
  assert.ok(r.alvo.diferenca < 0);
  perto(r.indicadores.imc, 80 / 1.78 ** 2);
  perto(r.indicadores.rcq, 0.9);
  assert.equal(r.indicadores.rcqTexto, 'Risco aumentado');
  perto(r.indicadores.rce, 90 / 178);
  assert.equal(r.indicadores.rceTexto, 'Risco aumentado');
  assert.deepEqual(r.comparacao.map(c => c.id).sort(), ['navy', 'rfm']);
});

test('comparação deixa de fora protocolos de outra faixa de idade', () => {
  const p = pessoa({ dobras: { se: 15, tr: 10, si: 15, pm: 10 } });   // 30 anos: Slaughter (8-18) não entra
  const r = M.relatorio(p, 'petroski');
  assert.ok(!r.comparacao.some(c => c.id === 'slaughter'));
  const jovem = M.relatorio({ ...p, idade: 15 }, 'slaughter');
  assert.ok(!jovem.comparacao.some(c => c.id === 'petroski'));
});

test('protocolo desconhecido não quebra o relatório', () => {
  assert.equal(M.relatorio(pessoa({}), 'inexistente').erro, 'protocolo desconhecido');
});

test('relatório avisa quando a idade está fora da faixa da equação', () => {
  const r = M.relatorio(pessoa({ idade: 70, dobras: { pt: 10, ab: 25, cx: 25 } }), 'jp3');
  assert.ok(r.avisos.some(a => a.includes('18 a 61')));
});

test('Jackson & Pollock: faixa de idade das mulheres vai até 55 anos', () => {
  assert.deepEqual(M.porId('jp7').idade('F'), [18, 55]);
  assert.deepEqual(M.porId('jp3').idade('M'), [18, 61]);
  const r = M.recomendar(pessoa({ sexo: 'F', idade: 58 }));
  assert.equal(r.find(x => x.id === 'jp7').nivel, 'fora');
});
