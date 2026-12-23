import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PHRASES } from '../src/data/phrases';
import {
  applyDailyQuizResult,
  claimFirstDayPhrase,
  evaluateQuiz,
  generateQuizQuestions,
  getDailyStatus,
  isQuizPassed,
} from '../src/engine/learningEngine';
import { createMemberProgress } from '../src/services/storage';
import type { CoupleRoomState } from '../shared/types';

function makeRoom(syncMode: 'shared_unlock' | 'both_pass' = 'shared_unlock'): CoupleRoomState {
  const m1 = createMemberProgress('m1', 'Thomas', '#1B3B6F');
  const m2 = createMemberProgress('m2', 'Anna', '#0F766E');
  return {
    code: 'SHALOM-1234',
    syncMode,
    unlockedCount: 0,
    lastUnlockDate: null,
    members: { m1, m2 },
    activity: [],
    version: 1,
    updatedAt: '2026-12-23T08:00:00.000Z',
  };
}

describe('Curriculum & Audio Assets', () => {
  it('contains 60 valid everyday Hebrew expressions starting with user examples', () => {
    expect(PHRASES).toHaveLength(60);
    expect(PHRASES[0].german).toContain('Guten Tag');
    expect(PHRASES[1].german).toContain('Wie geht es Ihnen');
    expect(PHRASES[2].german).toContain('Gute Nacht');

    const ids = new Set<string>();
    PHRASES.forEach((p, idx) => {
      expect(p.day).toBe(idx + 1);
      expect(ids.has(p.id)).toBe(false);
      ids.add(p.id);
      expect(p.german.length).toBeGreaterThan(1);
      expect(p.transliteration.length).toBeGreaterThan(1);
      expect(p.hebrew.length).toBeGreaterThan(1);
      expect(p.ttsHebrew.length).toBeGreaterThan(1);
    });
  });

  it('has all 120 generated native Hebrew MP3 files on disk (female + male)', () => {
    const root = path.resolve(process.cwd(), 'public', 'audio');
    for (const p of PHRASES) {
      for (const gender of ['female', 'male']) {
        const filePath = path.join(root, gender, `${p.id}.mp3`);
        expect(fs.existsSync(filePath), `Missing ${filePath}`).toBe(true);
        expect(fs.statSync(filePath).size).toBeGreaterThan(1000);
      }
    }
  });
});

describe('80% Quiz Threshold & Daily Unlock Gate', () => {
  it('enforces exact >= 80% threshold', () => {
    expect(isQuizPassed(0, 0)).toBe(false);
    expect(isQuizPassed(0, 1)).toBe(false);
    expect(isQuizPassed(1, 1)).toBe(true);
    expect(isQuizPassed(2, 3)).toBe(false); // 66.7%
    expect(isQuizPassed(3, 4)).toBe(false); // 75%
    expect(isQuizPassed(4, 5)).toBe(true);  // 80%
    expect(isQuizPassed(7, 10)).toBe(false); // 70%
    expect(isQuizPassed(8, 10)).toBe(true);  // 80%
    expect(isQuizPassed(10, 10)).toBe(true); // 100%
  });

  it('progresses Day 1 welcome -> Day 2 quiz gate -> unlock on >=80% only', () => {
    let room = makeRoom('shared_unlock');
    const day1 = '2026-12-23';
    const day2 = '2026-12-24';

    // Day 1 starts at first_day_welcome
    expect(getDailyStatus(room, 'm1', day1, PHRASES).stage).toBe('first_day_welcome');

    // Claim Day 1 phrase ("Guten Tag / Hallo")
    const claimed = claimFirstDayPhrase(room, 'm1', day1, PHRASES);
    room = claimed.room;
    expect(claimed.unlockedPhrase?.id).toBe('p01');
    expect(getDailyStatus(room, 'm1', day1, PHRASES).stage).toBe('unlocked_today');

    // On Day 2, daily quiz is required
    const day2Status = getDailyStatus(room, 'm1', day2, PHRASES);
    expect(day2Status.stage).toBe('quiz_required');
    expect(day2Status.unlockedCount).toBe(1);

    // Generate quiz with only 1 unlocked phrase -> still 4 distinct MC options!
    const questions = generateQuizQuestions(PHRASES.slice(0, 1), PHRASES, {});
    expect(questions).toHaveLength(1);
    expect(questions[0].options).toHaveLength(4);
    expect(
      questions[0].options.filter((o) => o.phraseId === questions[0].correctPhraseId)
    ).toHaveLength(1);

    // Failing quiz (0%) must NOT unlock Day 2 phrase
    const failedResult = evaluateQuiz([
      {
        questionId: questions[0].id,
        phraseId: questions[0].phraseId,
        selectedPhraseId: 'p02',
        isCorrect: false,
      },
    ]);
    expect(failedResult.passed).toBe(false);
    const afterFail = applyDailyQuizResult(room, 'm1', failedResult, day2, PHRASES);
    room = afterFail.room;
    expect(afterFail.unlockedPhrase).toBeNull();
    expect(room.unlockedCount).toBe(1);
    expect(getDailyStatus(room, 'm1', day2, PHRASES).stage).toBe('quiz_required');

    // Passing quiz (100% >= 80%) unlocks Day 2 phrase ("Wie geht es Ihnen?")
    const passedResult = evaluateQuiz([
      {
        questionId: questions[0].id,
        phraseId: questions[0].phraseId,
        selectedPhraseId: questions[0].correctPhraseId,
        isCorrect: true,
      },
    ]);
    expect(passedResult.passed).toBe(true);
    const afterPass = applyDailyQuizResult(room, 'm1', passedResult, day2, PHRASES);
    room = afterPass.room;
    expect(afterPass.unlockedPhrase?.id).toBe('p02');
    expect(room.unlockedCount).toBe(2);
    expect(room.members.m1.streak).toBe(2);
    expect(getDailyStatus(room, 'm1', day2, PHRASES).stage).toBe('unlocked_today');

    // Partner m2 in shared_unlock mode also sees Day 2 unlocked AND partnerUnlockedToday = true
    const partnerStatus = getDailyStatus(room, 'm2', day2, PHRASES);
    expect(partnerStatus.stage).toBe('unlocked_today');
    expect(partnerStatus.unlockedCount).toBe(2);
    expect(partnerStatus.partnerUnlockedToday).toBe(true);
    expect(partnerStatus.memberTestedToday).toBe(false);
  });

  it('requires both partners to pass individually in both_pass sync mode', () => {
    let room = makeRoom('both_pass');
    const day1 = '2026-12-23';
    const day2 = '2026-12-24';

    room = claimFirstDayPhrase(room, 'm1', day1, PHRASES).room;
    room = claimFirstDayPhrase(room, 'm2', day1, PHRASES).room;

    const passRes = evaluateQuiz([
      { questionId: 'q1', phraseId: 'p01', selectedPhraseId: 'p01', isCorrect: true },
    ]);
    room = applyDailyQuizResult(room, 'm1', passRes, day2, PHRASES).room;

    expect(getDailyStatus(room, 'm1', day2, PHRASES).stage).toBe('unlocked_today');
    // m2 still needs to pass their own >=80% quiz
    const m2Status = getDailyStatus(room, 'm2', day2, PHRASES);
    expect(m2Status.stage).toBe('quiz_required');
    expect(m2Status.partnerUnlockedToday).toBe(true);
  });
});
