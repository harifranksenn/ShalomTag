import { describe, expect, it } from 'vitest';
import {
  decodeSyncSnapshot,
  encodeSyncSnapshot,
  mergeRoomStates,
} from '../src/engine/syncMerge';
import { createMemberProgress } from '../src/services/storage';
import type { CoupleRoomState } from '../shared/types';

describe('Couple Sync Merge & Offline Share-Code', () => {
  it('merges independent offline progress from husband and wife without data loss', () => {
    const husband = createMemberProgress('m1', 'Thomas', '#1B3B6F');
    husband.streak = 4;
    husband.lastQuizDate = '2026-12-23';
    husband.lastQuizScore = 90;
    husband.lastQuizPassed = true;
    husband.mastery = {
      p01: { correct: 3, attempts: 3, lastReviewed: '2026-12-23' },
    };

    const wife = createMemberProgress('m2', 'Anna', '#0F766E');
    wife.streak = 5;
    wife.lastQuizDate = '2026-12-23';
    wife.lastQuizScore = 100;
    wife.lastQuizPassed = true;
    wife.mastery = {
      p01: { correct: 4, attempts: 4, lastReviewed: '2026-12-23' },
      p02: { correct: 2, attempts: 2, lastReviewed: '2026-12-23' },
    };

    const localRoom: CoupleRoomState = {
      code: 'SHALOM-7777',
      syncMode: 'shared_unlock',
      unlockedCount: 4,
      lastUnlockDate: '2026-12-23',
      members: { m1: husband },
      activity: [
        {
          id: 'a1',
          memberId: 'm1',
          memberName: 'Thomas',
          type: 'unlock',
          message: 'Thomas hat Tag 4 freigeschaltet',
          timestamp: '2026-12-23T08:10:00.000Z',
        },
      ],
      version: 3,
      updatedAt: '2026-12-23T08:10:00.000Z',
    };

    const remoteRoom: CoupleRoomState = {
      code: 'SHALOM-7777',
      syncMode: 'shared_unlock',
      unlockedCount: 5,
      lastUnlockDate: '2026-12-24',
      members: { m2: wife },
      activity: [
        {
          id: 'a2',
          memberId: 'm2',
          memberName: 'Anna',
          type: 'unlock',
          message: 'Anna hat Tag 5 freigeschaltet',
          timestamp: '2026-12-24T09:00:00.000Z',
        },
      ],
      version: 4,
      updatedAt: '2026-12-24T09:00:00.000Z',
    };

    const merged = mergeRoomStates(localRoom, remoteRoom);
    expect(merged.unlockedCount).toBe(5);
    expect(merged.lastUnlockDate).toBe('2026-12-24');
    expect(Object.keys(merged.members).sort()).toEqual(['m1', 'm2']);
    expect(merged.members.m1.lastQuizScore).toBe(90);
    expect(merged.members.m2.lastQuizScore).toBe(100);
    expect(merged.activity.map((a) => a.id)).toEqual(['a2', 'a1']);
  });

  it('roundtrips UTF-8 German & Hebrew text through ST1 Share-Code', () => {
    const m1 = createMemberProgress('m1', 'Jürgen', '#1B3B6F');
    const room: CoupleRoomState = {
      code: 'SHALOM-9999',
      syncMode: 'both_pass',
      unlockedCount: 3,
      lastUnlockDate: '2026-12-23',
      members: { m1 },
      activity: [
        {
          id: 'act1',
          memberId: 'm1',
          memberName: 'Jürgen',
          type: 'unlock',
          message: 'Jürgen lernte „Guten Tag“ (שָׁלוֹם)',
          timestamp: '2026-12-23T10:00:00.000Z',
        },
      ],
      version: 2,
      updatedAt: '2026-12-23T10:00:00.000Z',
    };

    const encoded = encodeSyncSnapshot(room);
    expect(encoded.startsWith('ST1:')).toBe(true);
    const decoded = decodeSyncSnapshot(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded?.code).toBe('SHALOM-9999');
    expect(decoded?.syncMode).toBe('both_pass');
    expect(decoded?.unlockedCount).toBe(3);
    expect(decoded?.members.m1.name).toBe('Jürgen');
    expect(decoded?.activity[0].message).toContain('שָׁלוֹם');
    expect(decodeSyncSnapshot('INVALID-CODE')).toBeNull();
  });
});
