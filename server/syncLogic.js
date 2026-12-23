/**
 * Server-side deterministic conflict-free merge logic for ShalomTag couple rooms.
 * Mirrors src/engine/syncMerge.ts so server & clients always converge cleanly.
 */

const ROOM_WORDS = [
  'SHALOM',
  'BOKER',
  'LAILA',
  'TODA',
  'KAFEE',
  'YAM',
  'OR',
  'MAZAL',
  'SABABA',
  'YALLA',
  'NEGEV',
  'GALIL',
];

export function generateRoomCode() {
  const word = ROOM_WORDS[Math.floor(Math.random() * ROOM_WORDS.length)];
  const num = String(Math.floor(1000 + Math.random() * 9000));
  return `${word}-${num}`;
}

export function normalizeRoomCode(code) {
  return String(code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

function maxDate(a, b) {
  if (!a) return b || null;
  if (!b) return a || null;
  return a >= b ? a : b;
}

function mergeMastery(a = {}, b = {}) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const merged = {};
  for (const key of keys) {
    const ma = a[key];
    const mb = b[key];
    if (!ma) {
      merged[key] = { ...mb };
    } else if (!mb) {
      merged[key] = { ...ma };
    } else {
      merged[key] = {
        correct: Math.max(Number(ma.correct) || 0, Number(mb.correct) || 0),
        attempts: Math.max(Number(ma.attempts) || 0, Number(mb.attempts) || 0),
        lastReviewed: maxDate(ma.lastReviewed, mb.lastReviewed),
      };
    }
  }
  return merged;
}

function mergeMember(a, b) {
  const aUpdated = a.updatedAt || '';
  const bUpdated = b.updatedAt || '';
  const newer = aUpdated >= bUpdated ? a : b;
  const lastQuizDate = maxDate(a.lastQuizDate, b.lastQuizDate);
  const quizSource =
    a.lastQuizDate === lastQuizDate && b.lastQuizDate === lastQuizDate
      ? newer
      : a.lastQuizDate === lastQuizDate
        ? a
        : b;

  return {
    id: a.id,
    name: String(newer.name || 'Partner').slice(0, 40),
    avatarColor: newer.avatarColor || '#1B3B6F',
    streak: Math.max(Number(a.streak) || 0, Number(b.streak) || 0),
    lastActiveDate: maxDate(a.lastActiveDate, b.lastActiveDate),
    lastQuizDate,
    lastQuizScore: quizSource.lastQuizScore ?? null,
    lastQuizPassed:
      a.lastQuizDate === b.lastQuizDate
        ? Boolean(a.lastQuizPassed || b.lastQuizPassed)
        : Boolean(quizSource.lastQuizPassed),
    totalQuizzes: Math.max(Number(a.totalQuizzes) || 0, Number(b.totalQuizzes) || 0),
    personalUnlockedCount: Math.max(
      Number(a.personalUnlockedCount) || 0,
      Number(b.personalUnlockedCount) || 0
    ),
    personalLastUnlockDate: maxDate(a.personalLastUnlockDate, b.personalLastUnlockDate),
    mastery: mergeMastery(a.mastery, b.mastery),
    updatedAt: aUpdated >= bUpdated ? aUpdated : bUpdated,
  };
}

function mergeActivity(a = [], b = []) {
  const map = new Map();
  for (const item of [...a, ...b]) {
    if (item && item.id) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values())
    .sort((x, y) => String(y.timestamp || '').localeCompare(String(x.timestamp || '')))
    .slice(0, 30);
}

export function mergeRoomStates(serverRoom, clientRoom) {
  const nowIso = new Date().toISOString();
  const sUpdated = serverRoom.updatedAt || '';
  const cUpdated = clientRoom.updatedAt || '';
  const newerMeta = sUpdated >= cUpdated ? serverRoom : clientRoom;

  const memberIds = new Set([
    ...Object.keys(serverRoom.members || {}),
    ...Object.keys(clientRoom.members || {}),
  ]);
  const members = {};
  for (const id of memberIds) {
    const ms = serverRoom.members?.[id];
    const mc = clientRoom.members?.[id];
    if (ms && mc) {
      members[id] = mergeMember(ms, mc);
    } else {
      members[id] = { ...(ms || mc) };
    }
  }

  return {
    code: serverRoom.code,
    syncMode:
      newerMeta.syncMode === 'both_pass' ? 'both_pass' : 'shared_unlock',
    unlockedCount: Math.max(
      Number(serverRoom.unlockedCount) || 0,
      Number(clientRoom.unlockedCount) || 0
    ),
    lastUnlockDate: maxDate(serverRoom.lastUnlockDate, clientRoom.lastUnlockDate),
    members,
    activity: mergeActivity(serverRoom.activity, clientRoom.activity),
    version: Math.max(Number(serverRoom.version) || 1, Number(clientRoom.version) || 1) + 1,
    updatedAt: newerMeta.updatedAt || nowIso,
  };
}
