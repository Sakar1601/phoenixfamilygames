// Connects a screen to the console. Three ways, tried in this order:
//   1. Supabase Realtime, when VITE_SUPABASE_URL and VITE_SUPABASE_KEY are set (the online site)
//   2. the relay built into the local server (same Wi-Fi, no internet needed)
//   3. tabs of one browser (?local)
// up: everyone to the console. down: the console to everyone.
const params = new URLSearchParams(location.search);
const ROOM = (params.get('room') || 'phx26') + '-show';
const { VITE_SUPABASE_URL: SB_URL, VITE_SUPABASE_KEY: SB_KEY } = import.meta.env;

export class Link {
  constructor(role) { this.role = role; this.offset = 0; this.online = false; this.last = 0; this.onmsg = () => {}; this.onstatus = () => {}; this.ips = []; }
  set(on) { if (this.online !== on) { this.online = on; this.onstatus(on); } }
  // host clock, as seen from here
  now() { return Date.now() + this.offset; }
  got(m) { if (this.role !== 'host') { if (m && m.now) { const o = m.now - Date.now(); this.offset = this.last ? Math.max(o, this.offset - 20) : o; this.last = Date.now(); } } this.onmsg(m); }
  async start() {
    if (params.has('local')) return this.tabs();
    if (SB_URL && SB_KEY) return this.supabase();
    let info = null;
    for (let i = 0; i < 20 && !info; i++) { // a dropped request on busy Wi-Fi must not cut this screen off, so try again
      let r; try { r = await fetch('/__relay/info'); } catch { await new Promise((ok) => setTimeout(ok, 700)); continue; }
      try { info = await r.json(); } catch { break; } // static hosting: there is no relay
    }
    if (info && info.relay) { this.ips = info.ips; return this.relay(); }
    return this.tabs();
  }
  relay() {
    this.kind = 'relay';
    return new Promise((ready) => {
      const open = () => {
        const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/__relay?room=${ROOM}&role=${this.role}`);
        ws.onopen = () => { this.ws = ws; this.set(true); ready(); };
        ws.onmessage = (e) => this.got(JSON.parse(e.data));
        ws.onclose = () => { this.set(false); setTimeout(open, 1000); };
        // an iPad that was asleep can hold a dead connection: if nothing arrives for a while, start a new one
        const opened = Date.now(), t = setInterval(() => { if (ws.readyState > 1) clearInterval(t); else if (this.role !== 'host' && this.last && Date.now() - Math.max(this.last, opened) > 10000) ws.close(); }, 2000);
      };
      open();
    });
  }
  tabs() {
    this.kind = 'tabs';
    this.u = new BroadcastChannel(ROOM + 'up'); this.d = new BroadcastChannel(ROOM + 'down');
    (this.role === 'host' ? this.u : this.d).onmessage = (e) => this.got(e.data);
    this.set(true);
  }
  async supabase() {
    this.kind = 'supabase';
    const { createClient } = await import('@supabase/supabase-js');
    const sb = createClient(SB_URL, SB_KEY, { realtime: { params: { eventsPerSecond: 40 } }, auth: { persistSession: false } });
    const mk = (n) => sb.channel(`${ROOM}:${n}`, { config: { broadcast: { self: false, ack: false } } });
    const join = (ch) => new Promise((ok) => ch.subscribe((s) => { this.set(s === 'SUBSCRIBED'); if (s === 'SUBSCRIBED') ok(); }));
    this.u = mk('up'); this.d = mk('down');
    if (this.role === 'host') { this.u.on('broadcast', { event: 'm' }, ({ payload }) => this.got(payload)); await join(this.u); await join(this.d); }
    else { this.d.on('broadcast', { event: 'm' }, ({ payload }) => this.got(payload)); await join(this.d); }
  }
  up(m) { this.out('u', m); }
  down(m) { this.out('d', { ...m, now: Date.now() }); }
  out(ch, m) {
    if (this.kind === 'relay') { if (this.ws && this.ws.readyState === 1) this.ws.send(ch + JSON.stringify(m)); }
    else if (this.kind === 'tabs') this[ch].postMessage(m);
    else if (this.kind === 'supabase') { if (ch === 'u' && this.role !== 'host') this.u.httpSend('m', m).catch(() => {}); else this[ch].send({ type: 'broadcast', event: 'm', payload: m }); }
  }
}
