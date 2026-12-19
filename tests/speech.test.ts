import { describe, expect, it, vi } from 'vitest';

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => false } }));
vi.mock('@capacitor-community/text-to-speech', () => ({ TextToSpeech: {} }));
vi.mock('localforage', () => ({ default: { config: () => undefined, getItem: async () => null, setItem: async () => undefined } }));

const { phrases, words, cleanForSpeech, LEVELS } = await import('../src/core/speech');

describe('voz A1', () => {
  it('parte las preguntas en frases cortas', () => {
    const p = phrases('What is the name of the President of the United States now?', LEVELS.a1.maxWords);
    expect(p).toEqual(['What is the name', 'of the President', 'of the United States now?']);
    for (const x of p) expect(x.split(' ').length).toBeLessThanOrEqual(LEVELS.a1.maxWords);
  });
  it('respeta comas y no deja palabras sueltas', () => {
    const p = phrases('Name one power of the federal government, for example print money.', 5);
    expect(p.every((x) => x.split(' ').length >= 2)).toBe(true);
    expect(p.join(' ')).toBe('Name one power of the federal government, for example print money.');
  });
  it('a velocidad natural no corta', () => {
    expect(phrases('What is the supreme law of the land?', LEVELS.natural.maxWords)).toEqual(['What is the supreme law of the land?']);
  });
  it('lee palabra por palabra sin signos y deja U.S. igual', () => {
    expect(words('Who wrote the U.S. Constitution?')).toEqual(['Who', 'wrote', 'the', 'U.S.', 'Constitution']);
    expect(words('(the) Bill of Rights')).toEqual(['the', 'Bill', 'of', 'Rights']);
  });
  it('limpia paréntesis y comillas', () => {
    expect(cleanForSpeech('“We the People” (preamble)')).toBe('We the People preamble');
    expect(cleanForSpeech('Thomas Jefferson (wrote the Declaration of Independence)')).toBe('Thomas Jefferson, wrote the Declaration of Independence');
  });
});

describe('números', () => {
  it('no repite el número entre paréntesis', () => {
    expect(cleanForSpeech('Twenty-seven (27)')).toBe('Twenty-seven');
    expect(cleanForSpeech('(the) Constitution')).toBe('the Constitution');
  });
});

describe('números sin repetir', () => {
  it('no dice la cifra después del número escrito', async () => {
    const { cleanForSpeech, answerForSpeech, words } = await import('../src/core/speechText');
    expect(answerForSpeech('Two (2)')).toBe('Two');
    expect(answerForSpeech('Six (6) years')).toBe('Six years');
    expect(answerForSpeech('Citizens eighteen (18) and older (can vote).')).toBe('Citizens eighteen and older can vote.');
    expect(cleanForSpeech('Two 2 years')).toBe('Two years');
    expect(cleanForSpeech('Four hundred thirty-five 435')).toBe('Four hundred thirty-five');
    expect(words('Nine (9)')).toEqual(['Nine']);
  });
});
