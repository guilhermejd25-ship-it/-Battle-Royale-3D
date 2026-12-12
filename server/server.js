import http from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import { randomBytes } from "node:crypto";

const PORT = Number(process.env.PORT || 10000);
const MAX_PLAYERS = 20;
const TICK_MS = 66; // ~15 atualizações por segundo
const MAX_COORD = 145;
const rooms = new Map();

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    return res.end(JSON.stringify({
      ok: true,
      service: "battle-royale-realtime",
      rooms: rooms.size,
      players: [...rooms.values()].reduce((n, room) => n + room.players.size, 0)
    }));
  }
  res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
  res.end("Battle Royale 3D realtime server");
});

const wss = new WebSocketServer({ server, maxPayload: 2048, perMessageDeflate: false });
const code = () => randomBytes(3).toString("hex").toUpperCase();
const send = (ws, data) => {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
};
const snapshot = room => [...room.players.values()].map(p => ({
  id: p.id, name: p.name, x: p.x, z: p.z, rot: p.rot
}));
function broadcast(room, data, except = null) {
  const payload = JSON.stringify(data);
  for (const p of room.players.values()) {
    if (p.ws !== except && p.ws.readyState === WebSocket.OPEN) p.ws.send(payload);
  }
}
function leave(ws) {
  const room = rooms.get(ws.roomCode);
  if (!room) { ws.roomCode = null; return; }
  room.players.delete(ws.playerId);
  ws.roomCode = null;
  if (!room.players.size) rooms.delete(room.code);
  else broadcast(room, { type: "players", players: snapshot(room) });
}
function cleanName(value) {
  return String(value || "Jogador").replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 16) || "Jogador";
}
function bounded(value, fallback, limit) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(-limit, Math.min(limit, n)) : fallback;
}

wss.on("connection", ws => {
  ws.isAlive = true;
  ws.lastStateAt = 0;
  ws.on("pong", () => { ws.isAlive = true; });

  ws.on("message", raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); }
    catch { return send(ws, { type: "error", message: "Mensagem inválida." }); }
    if (!msg || typeof msg.type !== "string") return;

    if (msg.type === "create") {
      leave(ws);
      let roomCode;
      do { roomCode = code(); } while (rooms.has(roomCode));
      const room = { code: roomCode, players: new Map() };
      rooms.set(roomCode, room);
      ws.playerId = randomBytes(8).toString("hex");
      ws.roomCode = roomCode;
      room.players.set(ws.playerId, {
        ws, id: ws.playerId, name: cleanName(msg.name), x: 0, z: 0, rot: 0
      });
      return send(ws, { type: "joined", room: roomCode, id: ws.playerId, players: snapshot(room) });
    }

    if (msg.type === "join") {
      const roomCode = String(msg.room || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
      const room = rooms.get(roomCode);
      if (!room) return send(ws, { type: "error", message: "Sala não encontrada. Confira o código." });
      if (room.players.size >= MAX_PLAYERS) return send(ws, { type: "error", message: "Sala cheia." });
      leave(ws);
      ws.playerId = randomBytes(8).toString("hex");
      ws.roomCode = roomCode;
      room.players.set(ws.playerId, {
        ws, id: ws.playerId, name: cleanName(msg.name), x: 0, z: 0, rot: 0
      });
      send(ws, { type: "joined", room: roomCode, id: ws.playerId, players: snapshot(room) });
      return broadcast(room, { type: "players", players: snapshot(room) }, ws);
    }

    if (msg.type === "state" && ws.roomCode) {
      const now = Date.now();
      if (now - ws.lastStateAt < TICK_MS) return;
      ws.lastStateAt = now;
      const room = rooms.get(ws.roomCode);
      const p = room?.players.get(ws.playerId);
      if (!p) return;
      p.x = bounded(msg.x, p.x, MAX_COORD);
      p.z = bounded(msg.z, p.z, MAX_COORD);
      p.rot = bounded(msg.rot, p.rot, Math.PI * 100);
      p.name = cleanName(msg.name || p.name);
      return broadcast(room, { type: "players", players: snapshot(room) }, ws);
    }

    if (msg.type === "leave") {
      leave(ws);
      return send(ws, { type: "left" });
    }
  });

  ws.on("close", () => leave(ws));
  ws.on("error", () => leave(ws));
});

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) { ws.terminate(); continue; }
    ws.isAlive = false;
    if (ws.readyState === WebSocket.OPEN) ws.ping();
  }
}, 25000);

server.listen(PORT, "0.0.0.0", () => console.log("Battle Royale realtime server listening on " + PORT));
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    clearInterval(heartbeat);
    for (const ws of wss.clients) ws.close(1001, "Servidor encerrando");
    server.close(() => process.exit(0));
  });
}
