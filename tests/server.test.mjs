import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../server/index.js';

function startTestServer() {
  const { app, store } = createApp({ dbPath: ':memory:' });
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        store,
        baseUrl: `http://127.0.0.1:${addr.port}`,
      });
    });
  });
}

test('Sync server creates room, joins partner, merges progress, and broadcasts SSE', async () => {
  const { server, store, baseUrl } = await startTestServer();
  try {
    // 1. Health check
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);

    // 2. Husband creates a couple room
    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room: {
          syncMode: 'shared_unlock',
          unlockedCount: 1,
          lastUnlockDate: '2026-12-23',
          members: {
            m1: {
              id: 'm1',
              name: 'Thomas',
              avatarColor: '#1B3B6F',
              streak: 1,
              lastActiveDate: '2026-12-23',
              lastQuizDate: null,
              lastQuizScore: null,
              lastQuizPassed: false,
              totalQuizzes: 0,
              personalUnlockedCount: 1,
              personalLastUnlockDate: '2026-12-23',
              mastery: {},
              updatedAt: '2026-12-23T08:00:00.000Z',
            },
          },
          activity: [],
        },
      }),
    });
    assert.equal(createRes.status, 201);
    const { room: created } = await createRes.json();
    assert.match(created.code, /^[A-Z]+-\d{4}$/);
    assert.equal(created.unlockedCount, 1);

    // 3. Wife joins the room
    const joinRes = await fetch(`${baseUrl}/api/rooms/${created.code}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        member: {
          id: 'm2',
          name: 'Anna',
          avatarColor: '#0F766E',
          streak: 0,
          lastActiveDate: null,
          lastQuizDate: null,
          lastQuizScore: null,
          lastQuizPassed: false,
          totalQuizzes: 0,
          personalUnlockedCount: 0,
          personalLastUnlockDate: null,
          mastery: {},
          updatedAt: '2026-12-23T08:05:00.000Z',
        },
        localRoom: { unlockedCount: 0, members: {}, activity: [] },
      }),
    });
    assert.equal(joinRes.status, 200);
    const { room: joined } = await joinRes.json();
    assert.deepEqual(Object.keys(joined.members).sort(), ['m1', 'm2']);

    // 4. Open SSE stream as Wife and verify Husband's sync broadcasts in real time
    const sseEvents = [];
    const sseDone = new Promise((resolve, reject) => {
      const req = http.get(`${baseUrl}/api/rooms/${created.code}/events`, (res) => {
        res.setEncoding('utf8');
        let buffer = '';
        res.on('data', (chunk) => {
          buffer += chunk;
          const parts = buffer.split('\n\n');
          buffer = parts.pop() || '';
          for (const part of parts) {
            const dataLine = part
              .split('\n')
              .find((l) => l.startsWith('data: '));
            if (dataLine) {
              sseEvents.push(JSON.parse(dataLine.slice(6)));
              if (sseEvents.length >= 2) {
                req.destroy();
                resolve();
              }
            }
          }
        });
      });
      req.on('error', (err) => {
        if (sseEvents.length < 2) reject(err);
      });
    });

    // Wait briefly so initial SSE snapshot arrives, then push husband's quiz pass
    await new Promise((r) => setTimeout(r, 120));
    const syncRes = await fetch(`${baseUrl}/api/rooms/${created.code}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room: {
          ...joined,
          unlockedCount: 2,
          lastUnlockDate: '2026-12-24',
          members: {
            ...joined.members,
            m1: {
              ...joined.members.m1,
              streak: 2,
              lastQuizDate: '2026-12-24',
              lastQuizScore: 100,
              lastQuizPassed: true,
              totalQuizzes: 1,
              updatedAt: '2026-12-24T08:15:00.000Z',
            },
          },
          updatedAt: '2026-12-24T08:15:00.000Z',
        },
      }),
    });
    assert.equal(syncRes.status, 200);

    await sseDone;
    assert.equal(sseEvents.length, 2);
    assert.equal(sseEvents[1].unlockedCount, 2);
    assert.equal(sseEvents[1].members.m1.lastQuizScore, 100);
    assert.equal(sseEvents[1].members.m2.name, 'Anna');

    // 5. Missing room returns 404
    const notFound = await fetch(`${baseUrl}/api/rooms/NONEXISTENT-0000`);
    assert.equal(notFound.status, 404);
  } finally {
    server.close();
    store.close();
  }
});
