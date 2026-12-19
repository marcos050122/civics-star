import { describe, expect, it } from 'vitest';
import { grade, matchesAnswer, normalize } from '../src/core/grade';
import { QUESTIONS } from '../src/data/questions';

const q = (n: number) => QUESTIONS.find((x) => x.n === n)!;

describe('normalize', () => {
  it('convierte números en letra', () => {
    expect(normalize('Twenty-seven')).toBe('27');
    expect(normalize('four hundred thirty-five')).toBe('435');
    expect(normalize('The U.S. Constitution')).toBe('the us constitution');
  });
});

describe('corrección', () => {
  it('acepta formas comunes', () => {
    expect(grade('constitution', q(2).a).ok).toBe(true);
    expect(grade('the Constitution', q(2).a).ok).toBe(true);
    expect(grade('27', q(7).a).ok).toBe(true);
    expect(grade('twenty seven', q(7).a).ok).toBe(true);
    expect(grade('435', q(24).a).ok).toBe(true);
    expect(grade('Jefferson', q(78).a).ok).toBe(true);
    expect(grade('Thomas Jeferson', q(78).a).ok).toBe(true); // error de dedo
    expect(grade('senate and house of representatives', q(19).a).ok).toBe(true);
    expect(grade('executive', q(17).a).ok).toBe(true);
    expect(grade('Citizens 18 and older can vote', q(63).a).ok).toBe(true);
    expect(grade('july 4 1776', q(79).a).ok).toBe(true);
  });

  it('rechaza respuestas equivocadas', () => {
    expect(grade('Declaration of Independence', q(2).a).ok).toBe(false);
    expect(grade('judicial', q(17).a).ok).toBe(false);
    expect(grade('25', q(7).a).ok).toBe(false);
    expect(grade('Washington', q(78).a).ok).toBe(false);
    expect(grade('legislative and executive', q(17).a).ok).toBe(false);
    expect(grade('', q(2).a).ok).toBe(false);
  });

  it('pide varias respuestas cuando la pregunta lo exige', () => {
    expect(grade('Equality and Liberty', q(10).a, 2).ok).toBe(true);
    expect(grade('Equality', q(10).a, 2).ok).toBe(false);
    expect(grade('freedom of speech, freedom of religion, right to bear arms', q(65).a, 3).ok).toBe(true);
    expect(grade('New York, New Jersey, Georgia, Virginia, Delaware', q(81).a, 5).ok).toBe(true);
    expect(grade('New York, New York, Georgia, Virginia, Delaware', q(81).a, 5).ok).toBe(false);
    expect(grade('Christmas, Thanksgiving and Independence Day', q(126).a, 3).ok).toBe(true);
  });

  it('variantes con barra', () => {
    expect(matchesAnswer('Antietam', '(Battle of) Antietam/Sharpsburg')).toBe(true);
  });
});
