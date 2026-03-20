const { WebSocketServer } = require('ws');
const jwt = require('jsonwebtoken');
const { query } = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET || 'uhi_hmis_secret_key_2025';

// Client registry: Map<ws, { userId, role, room }>
const clients = new Map();

function setupWebSocket(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', async (ws, req) => {
    // Extract token from query string: ws://host/ws?token=xxx
    const url    = new URL(req.url, 'ws://localhost');
    const token  = url.searchParams.get('token');

    let user = null;
    if (token) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const res = await query('SELECT id, username, role FROM users WHERE id = $1 AND is_active = TRUE', [decoded.userId]);
        if (res.rows.length) user = res.rows[0];
      } catch {}
    }

    clients.set(ws, { user, rooms: new Set(['public']) });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());

        // Join a room (e.g. 'queue', 'alerts', 'lab')
        if (msg.type === 'join' && msg.room) {
          const info = clients.get(ws);
          if (info) info.rooms.add(msg.room);
          ws.send(JSON.stringify({ type: 'joined', room: msg.room }));
        }

        // Ping / heartbeat
        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
        }
      } catch {}
    });

    ws.on('close', () => clients.delete(ws));
    ws.on('error', () => clients.delete(ws));

    // Send welcome
    ws.send(JSON.stringify({
      type: 'connected',
      user: user ? { username: user.username, role: user.role } : null,
      ts: Date.now(),
    }));
  });

  console.log('[WS] WebSocket server ready at /ws');
  return wss;
}

// Broadcast to all clients in a room
function broadcast(room, payload) {
  const msg = JSON.stringify({ ...payload, ts: Date.now() });
  for (const [ws, info] of clients.entries()) {
    if (ws.readyState === 1 && info.rooms.has(room)) {
      ws.send(msg);
    }
  }
}

// Broadcast to specific role
function broadcastToRole(role, payload) {
  const msg = JSON.stringify({ ...payload, ts: Date.now() });
  for (const [ws, info] of clients.entries()) {
    if (ws.readyState === 1 && info.user?.role === role) {
      ws.send(msg);
    }
  }
}

// Targeted events
const WS = {
  // Queue changed (new token, called, done)
  queueUpdate: (data) => broadcast('queue', { type: 'queue_update', data }),

  // New alert raised
  newAlert: (alert) => {
    broadcast('alerts', { type: 'new_alert', data: alert });
    if (alert.target_role) broadcastToRole(alert.target_role, { type: 'new_alert', data: alert });
  },

  // Lab result entered
  labResult: (result) => broadcast('lab', { type: 'lab_result', data: result }),

  // Bed status changed
  bedUpdate: (bed) => broadcast('ipd', { type: 'bed_update', data: bed }),

  // OT status changed
  otUpdate: (otCase) => broadcast('ot', { type: 'ot_update', data: otCase }),

  connectedCount: () => clients.size,
};

module.exports = { setupWebSocket, broadcast, broadcastToRole, WS };
