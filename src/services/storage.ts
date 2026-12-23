import type {
  CoupleRoomState,
  LocalAppState,
  MemberProgress,
} from '../../shared/types';

const STORAGE_KEY = 'shalomtag_state_v1';

export const AVATAR_COLORS = [
  '#1B3B6F',
  '#0F766E',
  '#B45309',
  '#7C3AED',
  '#BE185D',
  '#0369A1',
];

export function generateMemberId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `m_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createMemberProgress(
  id: string,
  name: string,
  avatarColor: string
): MemberProgress {
  return {
    id,
    name,
    avatarColor,
    streak: 0,
    lastActiveDate: null,
    lastQuizDate: null,
    lastQuizScore: null,
    lastQuizPassed: false,
    totalQuizzes: 0,
    personalUnlockedCount: 0,
    personalLastUnlockDate: null,
    mastery: {},
    updatedAt: new Date().toISOString(),
  };
}

export function createInitialAppState(): LocalAppState {
  const memberId = generateMemberId();
  const avatarColor = AVATAR_COLORS[0];
  const nowIso = new Date().toISOString();
  const member = createMemberProgress(memberId, 'Ich', avatarColor);

  const room: CoupleRoomState = {
    code: '',
    syncMode: 'shared_unlock',
    unlockedCount: 0,
    lastUnlockDate: null,
    members: {
      [memberId]: member,
    },
    activity: [],
    version: 1,
    updatedAt: nowIso,
  };

  return {
    memberId,
    memberName: 'Ich',
    avatarColor,
    onboarded: false,
    room,
    isConnectedToServer: false,
    lastSyncedAt: null,
    pendingSync: false,
    settings: {
      voice: 'female',
      autoPlayAudio: true,
      showHebrewScript: true,
      syncServerUrl: '',
      demoDayOffset: 0,
    },
  };
}

export function loadAppState(): LocalAppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialAppState();
    const parsed = JSON.parse(raw) as LocalAppState;
    if (!parsed || !parsed.memberId || !parsed.room) {
      return createInitialAppState();
    }
    const base = createInitialAppState();
    return {
      ...base,
      ...parsed,
      settings: {
        ...base.settings,
        ...(parsed.settings || {}),
      },
      room: {
        ...base.room,
        ...parsed.room,
        members: parsed.room.members || base.room.members,
        activity: Array.isArray(parsed.room.activity) ? parsed.room.activity : [],
      },
    };
  } catch {
    return createInitialAppState();
  }
}

export function saveAppState(state: LocalAppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota exceeded or private mode; fail safely
  }
}
