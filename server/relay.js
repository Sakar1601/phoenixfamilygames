// Local relay, so the console, six laptops and the projector can talk over the hall network with no internet.
// Added to both `npm run dev` and `npm run preview`. Two channels: up (to the console) and down (from it).
import { WebSocketServer } from 'ws';
import os from 'os';

function attach(server) {
  if (!server.httpServer) return;
  const wss = new WebSocketServer({ noServer: true, maxPayload: 512 * 1024 });
  const rooms = new Map();
  server.httpServer.on('upgrade', (req, sock, head) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname !== '/__relay') return;
    // only pages served from this machine may connect
    let same = false; try { same = new URL(req.headers.origin).host === req.headers.host; } catch { /* no origin */ }
    if (!same) { sock.destroy(); return; }
    wss.handleUpgrade(req, sock, head, (ws) => {
      const room = u.searchParams.get('room') || 'x', role = u.searchParams.get('role');
      if (!rooms.has(room)) rooms.set(room, new Set());
      const set = rooms.get(room); ws.role = role; ws.alive = true; set.add(ws);
      ws.on('pong', () => { ws.alive = true; });
      ws.on('error', () => {});
      ws.on('close', () => set.delete(ws));
      ws.on('message', (buf) => {
        const s = buf.toString(), up = s.startsWith('u');
        if (!up && role !== 'host') return; // only the console may publish state
        for (const c of set) if (c !== ws && c.readyState === 1 && (up ? c.role === 'host' : c.role !== 'host')) c.send(s.slice(1));
      });
    });
  });
  const beat = setInterval(() => rooms.forEach((set) => set.forEach((ws) => { if (!ws.alive) { ws.terminate(); set.delete(ws); return; } ws.alive = false; ws.ping(); })), 5000);
  server.httpServer.on('close', () => clearInterval(beat));
  server.middlewares.use('/__relay/info', (req, res) => {
    const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254')).map((i) => i.address);
    res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store');
    res.end(JSON.stringify({ relay: true, ips }));
  });
}
export const relay = () => ({ name: 'show-relay', configureServer: attach, configurePreviewServer: attach });
