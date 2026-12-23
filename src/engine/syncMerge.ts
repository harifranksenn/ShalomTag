import type {
  ActivityEntry,
  CoupleRoomState,
  MemberProgress,
  PhraseMastery,
} from '../../shared/types';

function maxDate(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return a >= b ? a : b;
}

function mergeMastery(
  a: Record<string, PhraseMastery>,
  b: Record<string, PhraseMastery>
): Record<string, PhraseMastery> {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const merged: Record<string, PhraseMastery> = {};
  for (const key of keys) {
    const ma = a[key];
    const mb = b[key];
    if (!ma) {
      merged[key] = { ...mb };
    } else if (!mb) {
      merged[key] = { ...ma };
    } else {
      merged[key] = {
        correct: Math.max(ma.correct, mb.correct),
        attempts: Math.max(ma.attempts, mb.attempts),
        lastReviewed: maxDate(ma.lastReviewed, mb.lastReviewed),
      };
    }
  }
  return merged;
}

function mergeMember(a: MemberProgress, b: MemberProgress): MemberProgress {
  const newer = a.updatedAt >= b.updatedAt ? a : b;
  const lastQuizDate = maxDate(a.lastQuizDate, b.lastQuizDate);
  const quizSource =
    a.lastQuizDate === lastQuizDate && b.lastQuizDate === lastQuizDate
      ? newer
      : a.lastQuizDate === lastQuizDate
        ? a
        : b;

  return {
    id: a.id,
    name: newer.name,
    avatarColor: newer.avatarColor,
    streak: Math.max(a.streak, b.streak),
    lastActiveDate: maxDate(a.lastActiveDate, b.lastActiveDate),
    lastQuizDate,
    lastQuizScore: quizSource.lastQuizScore,
    lastQuizPassed:
      a.lastQuizDate === b.lastQuizDate
        ? a.lastQuizPassed || b.lastQuizPassed
        : quizSource.lastQuizPassed,
    totalQuizzes: Math.max(a.totalQuizzes, b.totalQuizzes),
    personalUnlockedCount: Math.max(
      a.personalUnlockedCount,
      b.personalUnlockedCount
    ),
    personalLastUnlockDate: maxDate(
      a.personalLastUnlockDate,
      b.personalLastUnlockDate
    ),
    mastery: mergeMastery(a.mastery, b.mastery),
    updatedAt: a.updatedAt >= b.updatedAt ? a.updatedAt : b.updatedAt,
  };
}

function mergeActivity(
  a: ActivityEntry[],
  b: ActivityEntry[]
): ActivityEntry[] {
  const map = new Map<string, ActivityEntry>();
  for (const item of [...a, ...b]) {
    map.set(item.id, item);
  }
  return Array.from(map.values())
    .sort((x, y) => y.timestamp.localeCompare(x.timestamp))
    .slice(0, 30);
}

/**
 * Deterministic, monotonic conflict-free merge of two couple room states.
 * Never loses unlocked expressions, partner stats, or mastery progress.
 */
export function mergeRoomStates(
  local: CoupleRoomState,
  remote: CoupleRoomState
): CoupleRoomState {
  const newerMeta = local.updatedAt >= remote.updatedAt ? local : remote;

  const memberIds = new Set([
    ...Object.keys(local.members),
    ...Object.keys(remote.members),
  ]);
  const members: Record<string, MemberProgress> = {};
  for (const id of memberIds) {
    const ml = local.members[id];
    const mr = remote.members[id];
    if (ml && mr) {
      members[id] = mergeMember(ml, mr);
    } else {
      members[id] = { ...(ml ?? mr) };
    }
  }

  return {
    code: remote.code || local.code,
    syncMode: newerMeta.syncMode,
    unlockedCount: Math.max(local.unlockedCount, remote.unlockedCount),
    lastUnlockDate: maxDate(local.lastUnlockDate, remote.lastUnlockDate),
    members,
    activity: mergeActivity(local.activity, remote.activity),
    version: Math.max(local.version, remote.version),
    updatedAt: newerMeta.updatedAt,
  };
}

/**
 * Compact UTF-8 safe base64url encoding for serverless Share-Code / WhatsApp sync.
 */
function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64url: string): string {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeSyncSnapshot(room: CoupleRoomState): string {
  const compact: CoupleRoomState = {
    ...room,
    activity: room.activity.slice(0, 10),
  };
  return `ST1:${toBase64Url(JSON.stringify(compact))}`;
}

export function decodeSyncSnapshot(code: string): CoupleRoomState | null {
  try {
    const trimmed = code.trim();
    const embeddedMatch = trimmed.match(/ST1:([A-Za-z0-9_-]+)/);
    const payload = embeddedMatch ? embeddedMatch[1] : trimmed;
    const parsed = JSON.parse(fromBase64Url(payload)) as CoupleRoomState;
    if (
      !parsed ||
      typeof parsed.unlockedCount !== 'number' ||
      typeof parsed.members !== 'object'
    ) {
      return null;
    }
    return {
      code: parsed.code || 'LOKAL',
      syncMode: parsed.syncMode === 'both_pass' ? 'both_pass' : 'shared_unlock',
      unlockedCount: Math.max(0, parsed.unlockedCount),
      lastUnlockDate: parsed.lastUnlockDate ?? null,
      members: parsed.members ?? {},
      activity: Array.isArray(parsed.activity) ? parsed.activity : [],
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
