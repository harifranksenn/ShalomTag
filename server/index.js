import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { RoomStore } from './db.js';
import { normalizeRoomCode } from './syncLogic.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

export function createApp(options = {}) {
  const dbPath =
    options.dbPath ||
    process.env.SHALOMTAG_DB_PATH ||
    path.join(ROOT, 'server', 'data', 'shalomtag.db');

  const store = new RoomStore(dbPath);
  const app = express();

  // Map<roomCode, Set<Response>> for real-time Server-Sent Events
  const sseClients = new Map();

  function broadcastRoom(room) {
    const clients = sseClients.get(room.code);
    if (!clients || clients.size === 0) return;
    const payload = `event: sync\ndata: ${JSON.stringify(room)}\n\n`;
    for (const res of clients) {
      try {
        res.write(payload);
      } catch {
        clients.delete(res);
      }
    }
  }

  app.use(express.json({ limit: '512kb' }));

  // Permissive CORS for mobile PWA connecting from separate static host if configured
  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      app: 'ShalomTag',
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/rooms', (req, res) => {
    try {
      const { room } = req.body || {};
      const created = store.createRoom(room);
      res.status(201).json({ room: created });
    } catch (err) {
      console.error('POST /api/rooms error:', err);
      res.status(500).json({ error: 'Raum konnte nicht erstellt werden.' });
    }
  });

  app.get('/api/rooms/:code', (req, res) => {
    const room = store.getRoom(req.params.code);
    if (!room) {
      res.status(404).json({ error: 'Paar-Code wurde nicht gefunden.' });
      return;
    }
    res.json({ room });
  });

  app.post('/api/rooms/:code/join', (req, res) => {
    const { member, localRoom } = req.body || {};
    if (!member || !member.id || !member.name) {
      res.status(400).json({ error: 'Ungültige Profildaten beim Beitreten.' });
      return;
    }
    const merged = store.joinRoom(req.params.code, member, localRoom);
    if (!merged) {
      res.status(404).json({ error: 'Paar-Code wurde nicht gefunden.' });
      return;
    }
    broadcastRoom(merged);
    res.json({ room: merged });
  });

  app.post('/api/rooms/:code/sync', (req, res) => {
    const { room } = req.body || {};
    if (!room || typeof room !== 'object') {
      res.status(400).json({ error: 'Fehlende Synchronisationsdaten.' });
      return;
    }
    const merged = store.syncRoom(req.params.code, room);
    if (!merged) {
      res.status(404).json({ error: 'Paar-Code wurde nicht gefunden.' });
      return;
    }
    broadcastRoom(merged);
    res.json({ room: merged });
  });

  app.get('/api/rooms/:code/events', (req, res) => {
    const code = normalizeRoomCode(req.params.code);
    const room = store.getRoom(code);
    if (!room) {
      res.status(404).json({ error: 'Paar-Code wurde nicht gefunden.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    if (!sseClients.has(code)) {
      sseClients.set(code, new Set());
    }
    sseClients.get(code).add(res);

    // Send initial state snapshot immediately
    res.write(`event: sync\ndata: ${JSON.stringify(room)}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      const set = sseClients.get(code);
      if (set) {
        set.delete(res);
        if (set.size === 0) sseClients.delete(code);
      }
    });
  });

  // Serve built PWA static frontend in production (dist/)
  const distDir = path.join(ROOT, 'dist');
  if (fs.existsSync(distDir)) {
    app.use(
      express.static(distDir, {
        maxAge: '7d',
        setHeaders(res, filePath) {
          if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return { app, store };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const port = Number(process.env.PORT || 3001);
  const host = process.env.HOST || '0.0.0.0';
  const { app } = createApp();
  app.listen(port, host, () => {
    console.log(`ShalomTag server listening on http://${host}:${port}`);
  });
}
