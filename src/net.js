// Transport. Supabase Realtime in production, BroadcastChannel for local testing.
// Channels: up (everyone -> host, sent over plain HTTP so phones never receive each other's answers),
//           down (host -> everyone, low rate), ctl (host -> screen and laptops only, higher rate).
import { createClient } from '@supabase/supabase-js';

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_KEY;
const params = new URLSearchParams(location.search);
export const ROOM = params.get('room') || 'phx26';
export const LOCAL = params.has('local') || !URL_ || !KEY;

export class Net {
  constructor() {
    this.h = {};            // event -> handlers
    this.offset = 0;        // host clock minus local clock
    this.status = 'connecting';
  }
  on(ev, fn) { (this.h[ev] ||= []).push(fn); return this; }
  emit(ev, data) { (this.h[ev] || []).forEach((f) => f(data)); }
  setStatus(s) { this.status = s; this.emit('status', s); }
  srvNow() { return Date.now() + this.offset; }

  // roles: 'host' listens on up, publishes down+ctl. others listen on down (+ctl if wantCtl), send on up.
  async start(role, { wantCtl = false } = {}) {
    this.role = role;
    if (LOCAL) return this.startLocal(role, wantCtl);
    this.sb = createClient(URL_, KEY, { realtime: { params: { eventsPerSecond: 40 } }, auth: { persistSession: false } });
    const mk = (n) => this.sb.channel(`${ROOM}:${n}`, { config: { broadcast: { self: false, ack: false } } });
    const subscribe = (ch) => new Promise((res) => ch.subscribe((s) => { if (s === 'SUBSCRIBED') res(true); if (s === 'SUBSCRIBED' || s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') this.setStatus(s === 'SUBSCRIBED' ? 'online' : 'reconnecting'); }));
    this.up = mk('up'); this.down = mk('down'); this.ctlc = mk('ctl');
    if (role === 'host') {
      this.up.on('broadcast', { event: 'm' }, ({ payload }) => this.emit('up', payload));
      await subscribe(this.up); await subscribe(this.down); await subscribe(this.ctlc);
    } else {
      this.down.on('broadcast', { event: 's' }, ({ payload }) => this.gotState(payload));
      await subscribe(this.down);
      if (wantCtl) { this.ctlc.on('broadcast', { event: 'c' }, ({ payload }) => this.emit('ctl', payload)); await subscribe(this.ctlc); }
    }
    this.setStatus('online');
  }
  startLocal(role, wantCtl) {
    this.bc = { up: new BroadcastChannel(ROOM + 'up'), down: new BroadcastChannel(ROOM + 'down'), ctl: new BroadcastChannel(ROOM + 'ctl') };
    if (role === 'host') this.bc.up.onmessage = (e) => this.emit('up', e.data);
    else {
      this.bc.down.onmessage = (e) => this.gotState(e.data);
      if (wantCtl) this.bc.ctl.onmessage = (e) => this.emit('ctl', e.data);
    }
    this.setStatus('online');
  }
  gotState(p) {
    if (p && p.now) this.offset = p.now - Date.now();
    this.emit('state', p);
  }
  // upstream
  send(msg) {
    if (LOCAL) { this.bc.up.postMessage(msg); return; }
    const go = (n) => this.up.httpSend('m', msg).catch(() => { if (n < 2) setTimeout(() => go(n + 1), 400 + Math.random() * 600); });
    if (this.role === 'host') this.up.send({ type: 'broadcast', event: 'm', payload: msg });
    else go(0);
  }
  // downstream (host only)
  pubState(state) {
    const p = { ...state, now: Date.now() };
    if (LOCAL) { this.bc.down.postMessage(p); return; }
    this.down.send({ type: 'broadcast', event: 's', payload: p });
  }
  pubCtl(c) {
    const p = { ...c, now: Date.now() };
    if (LOCAL) { this.bc.ctl.postMessage(p); return; }
    this.ctlc.send({ type: 'broadcast', event: 'c', payload: p });
  }
}
