// The questions, pictures and clips of The Big Guess. Used only by the console.
// Files chosen on the Game content page stay in this browser; files in public/media work too.
import base from '../data/guess.json';

const KINDS = ['kirtan', 'mandir', 'prasang', 'country'];
export const NEEDS = { kirtan: 'audio', mandir: 'image', prasang: 'image' };
const KEY = 'phx_guess';
const db = () => new Promise((ok, no) => { const r = indexedDB.open('phx_media', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('f', mode), q = fn(t.objectStore('f')); t.oncomplete = () => ok(q.result); t.onerror = () => no(t.error); }); };
const dataUrl = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
// big photos are made smaller so they reach the projector quickly
async function shrink(file) {
  const img = await createImageBitmap(file), k = Math.min(1, 1100 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  for (const q of [0.8, 0.65, 0.45]) { const b = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', q)); if (b.size < 170000 || q === 0.45) return b; }
}
// the dev server answers a missing file with the app page, so the type is checked too
const probe = async (path) => { try { const r = await fetch(path, { method: 'HEAD' }); return r.ok && /^(image|audio)\//.test(r.headers.get('content-type') || ''); } catch { return false; } };

export class Content {
  constructor() {
    let saved = {}; try { saved = JSON.parse(localStorage[KEY] || '{}'); } catch { /* start fresh */ }
    this.edits = saved.edits || {}; this.added = saved.added || []; this.files = {}; this.urls = {}; this.inPublic = {}; this.changed = () => {};
  }
  save() { try { localStorage[KEY] = JSON.stringify({ edits: this.edits, added: this.added }); } catch { /* storage full */ } this.changed(); }
  async load() {
    await Promise.all(this.all().filter((q) => NEEDS[q.kind]).map(async (q) => {
      try { const f = await tx('readonly', (s) => s.get(q.id)); if (f) this.keep(q.id, f); } catch { /* private window */ }
      if (q.file && !this.files[q.id] && await probe('media/' + q.file)) this.inPublic[q.id] = 'media/' + q.file;
    }));
    this.changed();
  }
  keep(id, blob) { if (this.urls[id]) URL.revokeObjectURL(this.urls[id]); this.files[id] = blob; this.urls[id] = URL.createObjectURL(blob); }
  all() {
    const out = [];
    for (const kind of KINDS) {
      const fixed = base[kind].map((q) => ({ id: q.id, kind, title: q.options[q.answer], wrong: q.options.filter((_, i) => i !== q.answer), emoji: q.emoji || '', explain: q.explain || '', file: q.media }));
      for (const q of [...fixed, ...this.added.filter((x) => x.kind === kind).map((x) => ({ title: '', wrong: [], emoji: '', explain: '', ...x, added: true }))]) out.push({ ...q, ...this.edits[q.id] });
    }
    return out;
  }
  list(kind) { return this.all().filter((q) => q.kind === kind).map((q) => ({ ...q, ready: !!q.title && (kind !== 'country' || !!q.emoji) && (!NEEDS[kind] || !!this.files[q.id] || !!this.inPublic[q.id]), own: !!this.files[q.id] })); }
  // ready questions with the right answer first, then three wrong ones
  deck() {
    const out = [];
    for (const kind of KINDS) {
      const list = this.list(kind), pool = [...new Set([...list.map((q) => q.title), ...list.flatMap((q) => q.wrong)].filter(Boolean))];
      for (const q of list) {
        if (!q.ready) continue;
        const own = q.wrong.filter((w) => w && w !== q.title), others = pool.filter((w) => w !== q.title && !own.includes(w)).sort(() => Math.random() - 0.5);
        const wrong = [...new Set([...own, ...others])].slice(0, 3); if (wrong.length < 3) continue;
        out.push({ id: q.id, kind, options: [q.title, ...wrong], emoji: q.emoji, explain: this.edits[q.id]?.title != null ? '' : q.explain, src: this.files[q.id] ? null : this.inPublic[q.id] || null, media: !!NEEDS[kind] });
      }
    }
    return out;
  }
  async setFile(id, kind, file) {
    const blob = file && (NEEDS[kind] === 'image' ? await shrink(file) : file);
    if (blob) { this.keep(id, blob); try { await tx('readwrite', (s) => s.put(blob, id)); } catch { /* kept until the page closes */ } } else { delete this.files[id]; if (this.urls[id]) URL.revokeObjectURL(this.urls[id]); delete this.urls[id]; try { await tx('readwrite', (s) => s.delete(id)); } catch { /* nothing to remove */ } }
    this.changed();
  }
  edit(id, field, value) {
    const v = field === 'wrong' ? value.split(',').map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 3) : value.trim().slice(0, 80);
    this.edits[id] = { ...this.edits[id], [field]: v };
    if (field !== 'wrong' && !v) delete this.edits[id][field];
    this.save();
  }
  add(kind) { this.added.push({ id: 'X' + Date.now().toString(36), kind }); this.save(); }
  remove(id) { this.added = this.added.filter((q) => q.id !== id); delete this.edits[id]; this.setFile(id, null, null); this.save(); }
  // for the clip player here and the picture on the projector
  url(id) { return this.urls[id] || this.inPublic[id] || null; }
  async picture(id) { return this.files[id] ? dataUrl(this.files[id]) : null; }
}
