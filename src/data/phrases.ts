import rawPhrases from '../../shared/phrases.json';
import type { Phrase, VoiceGender } from '../../shared/types';

export const PHRASES: Phrase[] = rawPhrases as Phrase[];

export const PHRASE_MAP: Record<string, Phrase> = Object.fromEntries(
  PHRASES.map((p) => [p.id, p])
);

export const CHAPTERS: string[] = Array.from(
  new Set(PHRASES.map((p) => p.chapter))
);

export function getPhraseById(id: string): Phrase | undefined {
  return PHRASE_MAP[id];
}

export function getPhraseByDay(day: number): Phrase | undefined {
  return PHRASES[day - 1];
}

export function getAudioUrl(phraseId: string, voice: VoiceGender): string {
  return `/audio/${voice}/${phraseId}.mp3`;
}
