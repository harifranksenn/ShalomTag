import type { CoupleRoomState, MemberProgress } from '../../shared/types';

function resolveBaseUrl(customUrl: string): string {
  const cleaned = customUrl.trim().replace(/\/+$/, '');
  return cleaned;
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      (data as { error?: string }).error ||
      `Server-Fehler (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export async function createCoupleRoom(
  room: CoupleRoomState,
  serverUrl = ''
): Promise<CoupleRoomState> {
  const base = resolveBaseUrl(serverUrl);
  const res = await fetch(`${base}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ room }),
  });
  const data = await parseJsonResponse<{ room: CoupleRoomState }>(res);
  return data.room;
}

export async function joinCoupleRoom(
  code: string,
  member: MemberProgress,
  localRoom: CoupleRoomState,
  serverUrl = ''
): Promise<CoupleRoomState> {
  const base = resolveBaseUrl(serverUrl);
  const cleanCode = encodeURIComponent(code.trim().toUpperCase());
  const res = await fetch(`${base}/api/rooms/${cleanCode}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ member, localRoom }),
  });
  const data = await parseJsonResponse<{ room: CoupleRoomState }>(res);
  return data.room;
}

export async function syncCoupleRoom(
  code: string,
  room: CoupleRoomState,
  serverUrl = ''
): Promise<CoupleRoomState> {
  const base = resolveBaseUrl(serverUrl);
  const cleanCode = encodeURIComponent(code.trim().toUpperCase());
  const res = await fetch(`${base}/api/rooms/${cleanCode}/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ room }),
  });
  const data = await parseJsonResponse<{ room: CoupleRoomState }>(res);
  return data.room;
}

export async function fetchCoupleRoom(
  code: string,
  serverUrl = ''
): Promise<CoupleRoomState> {
  const base = resolveBaseUrl(serverUrl);
  const cleanCode = encodeURIComponent(code.trim().toUpperCase());
  const res = await fetch(`${base}/api/rooms/${cleanCode}`);
  const data = await parseJsonResponse<{ room: CoupleRoomState }>(res);
  return data.room;
}

export function subscribeCoupleEvents(
  code: string,
  serverUrl: string,
  onRoomUpdate: (room: CoupleRoomState) => void,
  onStatusChange: (connected: boolean) => void
): () => void {
  if (!code || typeof EventSource === 'undefined') {
    onStatusChange(false);
    return () => {};
  }

  const base = resolveBaseUrl(serverUrl);
  const cleanCode = encodeURIComponent(code.trim().toUpperCase());
  const url = `${base}/api/rooms/${cleanCode}/events`;
  const source = new EventSource(url);

  source.addEventListener('open', () => {
    onStatusChange(true);
  });

  source.addEventListener('sync', (evt) => {
    try {
      const room = JSON.parse((evt as MessageEvent).data) as CoupleRoomState;
      onStatusChange(true);
      onRoomUpdate(room);
    } catch {
      // ignore malformed SSE payload
    }
  });

  source.addEventListener('error', () => {
    onStatusChange(false);
  });

  return () => {
    source.close();
    onStatusChange(false);
  };
}
