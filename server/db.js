import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  generateRoomCode,
  mergeRoomStates,
  normalizeRoomCode,
} from './syncLogic.js';

export class RoomStore {
  constructor(dbPath) {
    const dir = path.dirname(dbPath);
    if (dbPath !== ':memory:') {
      fs.mkdirSync(dir, { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS couple_rooms (
        code TEXT PRIMARY KEY,
        state_json TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    this.getStmt = this.db.prepare(
      'SELECT code, state_json, version, updated_at FROM couple_rooms WHERE code = ?'
    );
    this.insertStmt = this.db.prepare(
      'INSERT INTO couple_rooms (code, state_json, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
    );
    this.updateStmt = this.db.prepare(
      'UPDATE couple_rooms SET state_json = ?, version = ?, updated_at = ? WHERE code = ?'
    );
  }

  getRoom(rawCode) {
    const code = normalizeRoomCode(rawCode);
    if (!code) return null;
    const row = this.getStmt.get(code);
    if (!row) return null;
    return JSON.parse(row.state_json);
  }

  createRoom(initialRoom) {
    const nowIso = new Date().toISOString();
    let code = generateRoomCode();
    for (let i = 0; i < 10; i += 1) {
      if (!this.getStmt.get(code)) break;
      code = generateRoomCode();
    }

    const room = {
      code,
      syncMode: initialRoom?.syncMode === 'both_pass' ? 'both_pass' : 'shared_unlock',
      unlockedCount: Math.max(0, Number(initialRoom?.unlockedCount) || 0),
      lastUnlockDate: initialRoom?.lastUnlockDate ?? null,
      members: initialRoom?.members || {},
      activity: Array.isArray(initialRoom?.activity) ? initialRoom.activity.slice(0, 30) : [],
      version: 1,
      updatedAt: nowIso,
    };

    this.insertStmt.run(code, JSON.stringify(room), room.version, nowIso, nowIso);
    return room;
  }

  joinRoom(rawCode, member, localRoomSnapshot) {
    const code = normalizeRoomCode(rawCode);
    const existing = this.getRoom(code);
    if (!existing) return null;

    const nowIso = new Date().toISOString();
    const joinActivity = {
      id: `${Date.now()}-join-${Math.random().toString(36).slice(2, 6)}`,
      memberId: member.id,
      memberName: member.name,
      type: 'join',
      message: `${member.name} ist dem Paar-Lernraum beigetreten!`,
      timestamp: nowIso,
    };

    const incoming = {
      code,
      syncMode: existing.syncMode,
      unlockedCount: Math.max(
        existing.unlockedCount,
        Number(localRoomSnapshot?.unlockedCount) || 0
      ),
      lastUnlockDate: localRoomSnapshot?.lastUnlockDate ?? existing.lastUnlockDate,
      members: {
        ...(localRoomSnapshot?.members || {}),
        [member.id]: {
          ...member,
          updatedAt: nowIso,
        },
      },
      activity: [joinActivity, ...(localRoomSnapshot?.activity || [])],
      version: existing.version,
      updatedAt: nowIso,
    };

    const merged = mergeRoomStates(existing, incoming);
    this.updateStmt.run(JSON.stringify(merged), merged.version, merged.updatedAt, code);
    return merged;
  }

  syncRoom(rawCode, clientRoom) {
    const code = normalizeRoomCode(rawCode);
    const existing = this.getRoom(code);
    if (!existing) return null;

    const merged = mergeRoomStates(existing, clientRoom);
    this.updateStmt.run(JSON.stringify(merged), merged.version, merged.updatedAt, code);
    return merged;
  }

  close() {
    this.db.close();
  }
}
