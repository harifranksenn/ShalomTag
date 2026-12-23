import type {
  ActivityEntry,
  CoupleRoomState,
  MemberProgress,
  Phrase,
  PhraseMastery,
  QuizAnswerRecord,
  QuizOption,
  QuizQuestion,
  QuizQuestionKind,
  QuizResult,
} from '../../shared/types';

export const PASS_THRESHOLD_PERCENT = 80;
export const MAX_DAILY_QUIZ_QUESTIONS = 10;

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getEffectiveDate(dayOffset = 0, now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (dayOffset !== 0) {
    d.setDate(d.getDate() + dayOffset);
  }
  return formatLocalDate(d);
}

export function getYesterdayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return formatLocalDate(dt);
}

export function isQuizPassed(correct: number, total: number): boolean {
  if (total <= 0) return false;
  return correct * 100 >= total * PASS_THRESHOLD_PERCENT;
}

export function computeQuizPercent(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 100);
}

export function getEffectiveUnlockedCount(
  room: CoupleRoomState,
  memberId: string
): number {
  const member = room.members[memberId];
  if (room.syncMode === 'both_pass' && member) {
    return member.personalUnlockedCount;
  }
  return room.unlockedCount;
}

export function getEffectiveLastUnlockDate(
  room: CoupleRoomState,
  memberId: string
): string | null {
  const member = room.members[memberId];
  if (room.syncMode === 'both_pass' && member) {
    return member.personalLastUnlockDate;
  }
  return room.lastUnlockDate;
}

export type DailyStage =
  | 'first_day_welcome'
  | 'quiz_required'
  | 'unlocked_today'
  | 'all_completed';

export interface DailyStatus {
  stage: DailyStage;
  unlockedCount: number;
  currentPhrase: Phrase | null;
  nextPhrase: Phrase | null;
  partnerUnlockedToday: boolean;
  memberTestedToday: boolean;
  partnerMember: MemberProgress | null;
}

export function getPartnerMember(
  room: CoupleRoomState,
  memberId: string
): MemberProgress | null {
  const others = Object.values(room.members).filter((m) => m.id !== memberId);
  return others.length > 0 ? others[0] : null;
}

export function getDailyStatus(
  room: CoupleRoomState,
  memberId: string,
  today: string,
  allPhrases: Phrase[]
): DailyStatus {
  const member = room.members[memberId];
  const partner = getPartnerMember(room, memberId);
  const unlockedCount = Math.min(
    getEffectiveUnlockedCount(room, memberId),
    allPhrases.length
  );
  const lastUnlockDate = getEffectiveLastUnlockDate(room, memberId);

  const memberTestedToday = Boolean(
    member && member.lastQuizDate === today && member.lastQuizPassed
  );
  const partnerUnlockedToday = Boolean(
    partner &&
      ((partner.lastQuizDate === today && partner.lastQuizPassed) ||
        partner.personalLastUnlockDate === today)
  );

  const currentPhrase = unlockedCount > 0 ? allPhrases[unlockedCount - 1] : null;
  const nextPhrase =
    unlockedCount < allPhrases.length ? allPhrases[unlockedCount] : null;

  if (unlockedCount === 0) {
    return {
      stage: 'first_day_welcome',
      unlockedCount: 0,
      currentPhrase: null,
      nextPhrase: allPhrases[0] ?? null,
      partnerUnlockedToday,
      memberTestedToday,
      partnerMember: partner,
    };
  }

  if (unlockedCount >= allPhrases.length) {
    return {
      stage: 'all_completed',
      unlockedCount: allPhrases.length,
      currentPhrase,
      nextPhrase: null,
      partnerUnlockedToday,
      memberTestedToday,
      partnerMember: partner,
    };
  }

  if (!lastUnlockDate || lastUnlockDate < today) {
    return {
      stage: 'quiz_required',
      unlockedCount,
      currentPhrase,
      nextPhrase,
      partnerUnlockedToday,
      memberTestedToday,
      partnerMember: partner,
    };
  }

  return {
    stage: 'unlocked_today',
    unlockedCount,
    currentPhrase,
    nextPhrase,
    partnerUnlockedToday,
    memberTestedToday,
    partnerMember: partner,
  };
}

function shuffle<T>(items: T[], rng = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getPhraseAccuracy(mastery?: PhraseMastery): number {
  if (!mastery || mastery.attempts === 0) return 0.5;
  return mastery.correct / mastery.attempts;
}

export function selectQuizPhrases(
  unlockedPhrases: Phrase[],
  mastery: Record<string, PhraseMastery>,
  maxQuestions = MAX_DAILY_QUIZ_QUESTIONS,
  rng = Math.random
): Phrase[] {
  if (unlockedPhrases.length <= maxQuestions) {
    return shuffle(unlockedPhrases, rng);
  }

  const selected = new Map<string, Phrase>();

  // 1. Always include up to 3 most recently unlocked phrases
  const recent = unlockedPhrases.slice(-3);
  for (const p of recent) {
    selected.set(p.id, p);
  }

  // 2. Prioritize weakest / least-reviewed remaining phrases
  const remaining = unlockedPhrases.filter((p) => !selected.has(p.id));
  const sortedByNeed = [...remaining].sort((a, b) => {
    const accA = getPhraseAccuracy(mastery[a.id]);
    const accB = getPhraseAccuracy(mastery[b.id]);
    if (Math.abs(accA - accB) > 0.05) return accA - accB;
    const revA = mastery[a.id]?.lastReviewed ?? '';
    const revB = mastery[b.id]?.lastReviewed ?? '';
    return revA.localeCompare(revB);
  });

  const needCount = Math.min(4, maxQuestions - selected.size);
  for (const p of sortedByNeed.slice(0, needCount)) {
    selected.set(p.id, p);
  }

  // 3. Fill remaining slots randomly from older phrases for retention
  const rest = shuffle(
    unlockedPhrases.filter((p) => !selected.has(p.id)),
    rng
  );
  for (const p of rest) {
    if (selected.size >= maxQuestions) break;
    selected.set(p.id, p);
  }

  return shuffle(Array.from(selected.values()), rng);
}

export type PracticeFilter = 'mixed' | 'audio_only' | 'de_to_he';

export function generateQuizQuestions(
  unlockedPhrases: Phrase[],
  allPhrases: Phrase[],
  mastery: Record<string, PhraseMastery>,
  options: {
    maxQuestions?: number;
    filter?: PracticeFilter;
    rng?: () => number;
  } = {}
): QuizQuestion[] {
  const {
    maxQuestions = MAX_DAILY_QUIZ_QUESTIONS,
    filter = 'mixed',
    rng = Math.random,
  } = options;

  const targetPhrases = selectQuizPhrases(
    unlockedPhrases,
    mastery,
    maxQuestions,
    rng
  );

  const kindsCycle: QuizQuestionKind[] =
    filter === 'audio_only'
      ? ['audio_to_de']
      : filter === 'de_to_he'
        ? ['de_to_he']
        : ['audio_to_de', 'de_to_he', 'he_to_de'];

  return targetPhrases.map((phrase, idx) => {
    const kind = kindsCycle[idx % kindsCycle.length];

    // Prefer distractors from unlocked phrases first, then same chapter, then all phrases
    const unlockedDistractors = shuffle(
      unlockedPhrases.filter((p) => p.id !== phrase.id),
      rng
    );
    const sameChapterDistractors = shuffle(
      allPhrases.filter(
        (p) =>
          p.id !== phrase.id &&
          p.chapter === phrase.chapter &&
          !unlockedDistractors.some((u) => u.id === p.id)
      ),
      rng
    );
    const otherDistractors = shuffle(
      allPhrases.filter(
        (p) =>
          p.id !== phrase.id &&
          !unlockedDistractors.some((u) => u.id === p.id) &&
          !sameChapterDistractors.some((s) => s.id === p.id)
      ),
      rng
    );

    const distractorPool = [
      ...unlockedDistractors,
      ...sameChapterDistractors,
      ...otherDistractors,
    ].slice(0, 3);

    const optionPhrases = shuffle([phrase, ...distractorPool], rng);

    const quizOptions: QuizOption[] = optionPhrases.map((opt) => {
      if (kind === 'de_to_he') {
        return {
          phraseId: opt.id,
          primaryText: opt.transliteration,
          secondaryText: opt.phonetic,
          hebrewText: opt.hebrew,
        };
      }
      return {
        phraseId: opt.id,
        primaryText: opt.german,
      };
    });

    if (kind === 'audio_to_de') {
      return {
        id: `q-${idx}-${phrase.id}`,
        phraseId: phrase.id,
        kind,
        promptLabel: 'Höre zu & wähle die Bedeutung',
        promptMain: 'Anhören',
        promptSub: phrase.transliteration,
        promptHebrew: phrase.hebrew,
        showAudioPrompt: true,
        options: quizOptions,
        correctPhraseId: phrase.id,
      };
    }

    if (kind === 'de_to_he') {
      return {
        id: `q-${idx}-${phrase.id}`,
        phraseId: phrase.id,
        kind,
        promptLabel: 'Wie sagt man das auf Hebräisch?',
        promptMain: phrase.german,
        showAudioPrompt: false,
        options: quizOptions,
        correctPhraseId: phrase.id,
      };
    }

    return {
      id: `q-${idx}-${phrase.id}`,
      phraseId: phrase.id,
      kind,
      promptLabel: 'Was bedeutet dieser Ausdruck?',
      promptMain: phrase.transliteration,
      promptSub: phrase.phonetic,
      promptHebrew: phrase.hebrew,
      showAudioPrompt: true,
      options: quizOptions,
      correctPhraseId: phrase.id,
    };
  });
}

export function evaluateQuiz(answers: QuizAnswerRecord[]): QuizResult {
  const total = answers.length;
  const correct = answers.filter((a) => a.isCorrect).length;
  const percent = computeQuizPercent(correct, total);
  const passed = isQuizPassed(correct, total);
  return { total, correct, percent, passed, answers };
}

function updateStreak(member: MemberProgress, today: string): number {
  if (member.lastActiveDate === today) {
    return Math.max(1, member.streak);
  }
  const yesterday = getYesterdayDate(today);
  if (member.lastActiveDate === yesterday) {
    return member.streak + 1;
  }
  return 1;
}

function mergeMasteryWithAnswers(
  current: Record<string, PhraseMastery>,
  answers: QuizAnswerRecord[],
  today: string
): Record<string, PhraseMastery> {
  const next: Record<string, PhraseMastery> = { ...current };
  for (const ans of answers) {
    const prev = next[ans.phraseId] ?? {
      correct: 0,
      attempts: 0,
      lastReviewed: null,
    };
    next[ans.phraseId] = {
      correct: prev.correct + (ans.isCorrect ? 1 : 0),
      attempts: prev.attempts + 1,
      lastReviewed: today,
    };
  }
  return next;
}

function appendActivity(
  activity: ActivityEntry[],
  entry: Omit<ActivityEntry, 'id' | 'timestamp'>,
  nowIso: string
): ActivityEntry[] {
  const item: ActivityEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: nowIso,
  };
  return [item, ...activity].slice(0, 30);
}

export function claimFirstDayPhrase(
  room: CoupleRoomState,
  memberId: string,
  today: string,
  allPhrases: Phrase[],
  nowIso = new Date().toISOString()
): { room: CoupleRoomState; unlockedPhrase: Phrase | null } {
  const member = room.members[memberId];
  const firstPhrase = allPhrases[0];
  if (!member || !firstPhrase) {
    return { room, unlockedPhrase: null };
  }

  const nextUnlocked = Math.max(1, room.unlockedCount);
  const nextLastUnlock = room.lastUnlockDate ?? today;

  const updatedMember: MemberProgress = {
    ...member,
    streak: updateStreak(member, today),
    lastActiveDate: today,
    personalUnlockedCount: Math.max(1, member.personalUnlockedCount),
    personalLastUnlockDate: member.personalLastUnlockDate ?? today,
    updatedAt: nowIso,
  };

  const nextRoom: CoupleRoomState = {
    ...room,
    unlockedCount: nextUnlocked,
    lastUnlockDate: nextLastUnlock,
    members: {
      ...room.members,
      [memberId]: updatedMember,
    },
    activity: appendActivity(
      room.activity,
      {
        memberId,
        memberName: member.name,
        type: 'unlock',
        phraseId: firstPhrase.id,
        message: `${member.name} hat Tag 1 gestartet: „${firstPhrase.german}“ (${firstPhrase.transliteration})`,
      },
      nowIso
    ),
    version: room.version + 1,
    updatedAt: nowIso,
  };

  return { room: nextRoom, unlockedPhrase: firstPhrase };
}

export function applyDailyQuizResult(
  room: CoupleRoomState,
  memberId: string,
  result: QuizResult,
  today: string,
  allPhrases: Phrase[],
  nowIso = new Date().toISOString()
): { room: CoupleRoomState; unlockedPhrase: Phrase | null } {
  const member = room.members[memberId];
  if (!member) {
    return { room, unlockedPhrase: null };
  }

  const updatedMastery = mergeMasteryWithAnswers(
    member.mastery,
    result.answers,
    today
  );

  let nextRoomUnlocked = room.unlockedCount;
  let nextRoomLastUnlock = room.lastUnlockDate;
  let nextPersonalUnlocked = member.personalUnlockedCount;
  let nextPersonalLastUnlock = member.personalLastUnlockDate;
  let unlockedPhrase: Phrase | null = null;

  if (result.passed) {
    const canUnlockRoom =
      room.unlockedCount < allPhrases.length &&
      (!room.lastUnlockDate || room.lastUnlockDate < today);

    const canUnlockPersonal =
      member.personalUnlockedCount < allPhrases.length &&
      (!member.personalLastUnlockDate || member.personalLastUnlockDate < today);

    if (room.syncMode === 'shared_unlock') {
      if (canUnlockRoom) {
        nextRoomUnlocked = room.unlockedCount + 1;
        nextRoomLastUnlock = today;
        unlockedPhrase = allPhrases[nextRoomUnlocked - 1] ?? null;
      }
      nextPersonalUnlocked = Math.max(
        member.personalUnlockedCount,
        nextRoomUnlocked
      );
      nextPersonalLastUnlock = today;
    } else {
      // both_pass: each partner unlocks up to today's shared ceiling
      if (canUnlockPersonal) {
        nextPersonalUnlocked = member.personalUnlockedCount + 1;
        nextPersonalLastUnlock = today;
        unlockedPhrase = allPhrases[nextPersonalUnlocked - 1] ?? null;
      }
      if (nextPersonalUnlocked > nextRoomUnlocked) {
        nextRoomUnlocked = nextPersonalUnlocked;
        nextRoomLastUnlock = today;
      }
    }
  }

  const updatedMember: MemberProgress = {
    ...member,
    streak: result.passed ? updateStreak(member, today) : member.streak,
    lastActiveDate: result.passed ? today : member.lastActiveDate,
    lastQuizDate: today,
    lastQuizScore: result.percent,
    lastQuizPassed: result.passed || (member.lastQuizDate === today && member.lastQuizPassed),
    totalQuizzes: member.totalQuizzes + 1,
    personalUnlockedCount: nextPersonalUnlocked,
    personalLastUnlockDate: nextPersonalLastUnlock,
    mastery: updatedMastery,
    updatedAt: nowIso,
  };

  let activityMsg: string;
  let activityType: ActivityEntry['type'];
  if (result.passed && unlockedPhrase) {
    activityType = 'unlock';
    activityMsg = `${member.name} hat den Tages-Test bestanden (${result.percent}%) und „${unlockedPhrase.german}“ freigeschaltet!`;
  } else if (result.passed) {
    activityType = 'quiz_pass';
    activityMsg = `${member.name} hat den Tages-Test mit ${result.percent}% bestanden!`;
  } else {
    activityType = 'quiz_fail';
    activityMsg = `${member.name} hat den Tages-Test geübt (${result.percent}%, Ziel: 80%).`;
  }

  const nextRoom: CoupleRoomState = {
    ...room,
    unlockedCount: nextRoomUnlocked,
    lastUnlockDate: nextRoomLastUnlock,
    members: {
      ...room.members,
      [memberId]: updatedMember,
    },
    activity: appendActivity(
      room.activity,
      {
        memberId,
        memberName: member.name,
        type: activityType,
        score: result.percent,
        phraseId: unlockedPhrase?.id,
        message: activityMsg,
      },
      nowIso
    ),
    version: room.version + 1,
    updatedAt: nowIso,
  };

  return { room: nextRoom, unlockedPhrase };
}

export function applyPracticeResult(
  room: CoupleRoomState,
  memberId: string,
  result: QuizResult,
  today: string,
  nowIso = new Date().toISOString()
): CoupleRoomState {
  const member = room.members[memberId];
  if (!member) return room;

  const updatedMastery = mergeMasteryWithAnswers(
    member.mastery,
    result.answers,
    today
  );

  const updatedMember: MemberProgress = {
    ...member,
    streak: updateStreak(member, today),
    lastActiveDate: today,
    totalQuizzes: member.totalQuizzes + 1,
    mastery: updatedMastery,
    updatedAt: nowIso,
  };

  return {
    ...room,
    members: {
      ...room.members,
      [memberId]: updatedMember,
    },
    activity: appendActivity(
      room.activity,
      {
        memberId,
        memberName: member.name,
        type: 'practice',
        score: result.percent,
        message: `${member.name} hat frei geübt (${result.correct}/${result.total} richtig, ${result.percent}%).`,
      },
      nowIso
    ),
    version: room.version + 1,
    updatedAt: nowIso,
  };
}
