import { describe, it, expect } from 'vitest';
import {
  evaluateGuess,
  dailyWordIndex,
  dateKeyFor,
  isValidGuess,
} from './gameLogic';

describe('evaluateGuess', () => {
  it('marca tudo cinza quando a letra não existe', () => {
    expect(evaluateGuess('abcde', 'zzzzz')).toEqual([
      'absent', 'absent', 'absent', 'absent', 'absent',
    ]);
  });

  it('marca verde na posição correta', () => {
    expect(evaluateGuess('abcde', 'abcxx')).toEqual([
      'correct', 'correct', 'correct', 'absent', 'absent',
    ]);
  });

  it('não marca amarela se a letra já foi consumida por verde', () => {
    // resposta: AAAAA, chute: AAABB → A,A,A verdes (posições 0-2), B,B ausentes
    expect(evaluateGuess('aaabb', 'aaaaa')).toEqual([
      'correct', 'correct', 'correct', 'absent', 'absent',
    ]);
    // resposta: AXAAA, chute: AXXAA → verdes 0,1,3,4; chute[2]=X sem X na
    // resposta (as A's dos verdes já consumiram todas as A's) → ausente
    expect(evaluateGuess('axxaa', 'axaaa')).toEqual([
      'correct', 'correct', 'absent', 'correct', 'correct',
    ]);
  });

  it('respeita a contagem de ocorrências (regra das repetidas)', () => {
    // resposta: ABAMA, chute: AAAAA → verdes nas posições 0,2,4;
    // as duas sobras de A não têm mais A livre → ausentes
    expect(evaluateGuess('aaaaa', 'abama')).toEqual([
      'correct', 'absent', 'correct', 'absent', 'correct',
    ]);
  });

  it('marca amarela apenas uma vez por ocorrência disponível', () => {
    // resposta: ALALA, chute: AAAAA → verdes 0,2,4; sobras sem alvo → ausentes
    expect(evaluateGuess('aaaaa', 'alala')).toEqual([
      'correct', 'absent', 'correct', 'absent', 'correct',
    ]);
    // resposta: AXXAX, chute: AXAXA → verdes 0,1;
    // chute[2]=A encontra resposta[3]=A → present;
    // chute[3]=X encontra resposta[4]=X → present; chute[4]=A sem A livre → absent
    expect(evaluateGuess('axaxa', 'axxax')).toEqual([
      'correct', 'correct', 'present', 'present', 'absent',
    ]);
  });

  it('exemplo clássico: craned vs crane', () => {
    // resposta CRANE, chute CRANE → tudo verde
    expect(evaluateGuess('crane', 'crane')).toEqual(Array(5).fill('correct'));
  });

  it('palavras com letras repetidas no chute', () => {
    // resposta: LIMAO (sem repetição), chute: LLIMA
    // L verde? resposta[0]='l', chute[0]='l' → verde.
    // chute[1]='l' não tem mais L → ausente.
    expect(evaluateGuess('llima', 'limao')).toEqual([
      'correct', 'absent', 'present', 'present', 'present',
    ]);
  });
});

describe('dailyWordIndex', () => {
  it('é determinístico para a mesma data', () => {
    expect(dailyWordIndex('2026-12-19', 'salt', 263)).toBe(
      dailyWordIndex('2026-12-19', 'salt', 263)
    );
  });

  it('muda com a data', () => {
    const a = dailyWordIndex('2026-12-19', 'salt', 263);
    const b = dailyWordIndex('2026-12-20', 'salt', 263);
    expect(a).not.toBe(b);
  });

  it('muda com o salt', () => {
    expect(dailyWordIndex('2026-12-19', 'a', 263)).not.toBe(
      dailyWordIndex('2026-12-19', 'b', 263)
    );
  });

  it('sempre retorna índice dentro do pool', () => {
    for (let d = 1; d <= 60; d++) {
      const idx = dailyWordIndex(`2026-12-${String(d).padStart(2, '0')}`, 's', 263);
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThan(263);
    }
  });
});

describe('dateKeyFor', () => {
  it('usa o fuso informado (São Paulo = UTC-3)', () => {
    // 2026-12-20T01:00Z ainda é 19/12 em São Paulo (UTC-3)
    expect(dateKeyFor(new Date('2026-12-20T01:00:00Z'), 'America/Sao_Paulo')).toBe(
      '2026-12-19'
    );
    expect(dateKeyFor(new Date('2026-12-20T01:00:00Z'), 'UTC')).toBe('2026-12-20');
  });
});

describe('isValidGuess', () => {
  it('aceita palavra do dicionário e rejeita as demais', () => {
    const dict = new Set(['beijo', 'bravo']);
    expect(isValidGuess('beijo', dict)).toBe(true);
    expect(isValidGuess('xxxxx', dict)).toBe(false);
    expect(isValidGuess('ab', dict)).toBe(false);
    expect(isValidGuess('BEIJO', dict)).toBe(true); // case-insensitive
  });
});
