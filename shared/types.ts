export interface Phrase {
  id: string;
  day: number;
  chapter: string;
  german: string;
  transliteration: string;
  phonetic: string;
  hebrew: string;
  ttsHebrew: string;
  ttsHebrewFemale?: string;
  ttsHebrewMale?: string;
  tip: string;
}

export type VoiceGender = 'female' | 'male';

/**
 * Couple sync mode:
 * - 'shared_unlock': If either partner passes today's >=80% test, today's new expression
 *   unlocks for both phones (the other partner can still take today's test for their own streak/mastery).
 * - 'both_pass': Both partners stay aligned on the shared curriculum & see live partner progress,
 *   and each partner passes their own >=80% daily test to reveal today's new expression.
 */
export type SyncMode = 'shared_unlock' | 'both_pass';

export interface PhraseMastery {
  correct: number;
  attempts: number;
  lastReviewed: string | null; // YYYY-MM-DD
}

export interface MemberProgress {
  id: string;
  name: string;
  avatarColor: string;
  streak: number;
  lastActiveDate: string | null;
  lastQuizDate: string | null;
  lastQuizScore: number | null; // 0..100
  lastQuizPassed: boolean;
  totalQuizzes: number;
  personalUnlockedCount: number;
  personalLastUnlockDate: string | null;
  mastery: Record<string, PhraseMastery>;
  updatedAt: string;
}

export interface ActivityEntry {
  id: string;
  memberId: string;
  memberName: string;
  type: 'unlock' | 'quiz_pass' | 'quiz_fail' | 'practice' | 'join';
  message: string;
  score?: number;
  phraseId?: string;
  timestamp: string;
}

export interface CoupleRoomState {
  code: string;
  syncMode: SyncMode;
  unlockedCount: number;
  lastUnlockDate: string | null; // YYYY-MM-DD
  members: Record<string, MemberProgress>;
  activity: ActivityEntry[];
  version: number;
  updatedAt: string;
}

export interface UserSettings {
  voice: VoiceGender;
  autoPlayAudio: boolean;
  showHebrewScript: boolean;
  syncServerUrl: string; // empty = same origin
  demoDayOffset: number; // 0 in normal use; optional demo time-travel offset
}

export interface LocalAppState {
  memberId: string;
  memberName: string;
  avatarColor: string;
  onboarded: boolean;
  room: CoupleRoomState;
  isConnectedToServer: boolean;
  lastSyncedAt: string | null;
  pendingSync: boolean;
  settings: UserSettings;
}

export type QuizQuestionKind = 'audio_to_de' | 'de_to_he' | 'he_to_de';

export interface QuizOption {
  phraseId: string;
  primaryText: string;
  secondaryText?: string;
  hebrewText?: string;
}

export interface QuizQuestion {
  id: string;
  phraseId: string;
  kind: QuizQuestionKind;
  promptLabel: string;
  promptMain: string;
  promptSub?: string;
  promptHebrew?: string;
  showAudioPrompt: boolean;
  options: QuizOption[];
  correctPhraseId: string;
}

export interface QuizAnswerRecord {
  questionId: string;
  phraseId: string;
  selectedPhraseId: string;
  isCorrect: boolean;
}

export interface QuizResult {
  total: number;
  correct: number;
  percent: number;
  passed: boolean; // >= 80%
  answers: QuizAnswerRecord[];
}
