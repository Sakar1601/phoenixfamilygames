// Background music that plays from the console: BAPS lofi on YouTube, or your own files.
// The built-in music and all game sounds are in music.js, played from the console too.
const BAPS = ['ji7_YHWpfcw', 'ZbHtk3NgbW4']; // "Satpurush's Love" and "Rajipo", lofi uploads by BAPS America
// while any game is on only the game's own sound plays, so yours waits until the lobby

export class Tunes {
  constructor({ box, note, fail }) { this.box = box; this.note = note; this.fail = fail; this.duck = 1; this.a = null; this.files = []; this.at = 0; this.skipped = false; setInterval(() => this.fade(), 80); }
  sync(a, step) {
    this.want = step ? 0 : 1; const was = this.a; this.a = { ...a };
    if (was && was.src === a.src && was.on === a.on) return;
    this.box.hidden = a.src !== 'baps';
    if (a.src === 'baps' && a.on) this.youtube(); else if (this.ready) this.yt.pauseVideo();
    if (a.src === 'files' && a.on) this.file(this.at); else this.el?.pause();
  }
  fade() { if (!this.a) return; const d = this.want - this.duck; this.duck += Math.sign(d) * Math.min(Math.abs(d), 0.035); const v = this.a.mute ? 0 : this.a.music * this.duck, k = Math.round(v * 100); if (k === this.k) return; this.k = k; if (this.ready) this.yt.setVolume(k); if (this.el) this.el.volume = v; }
  // browsers only allow sound after a press, so the console calls this on the first one
  kick() { if (!this.a || !this.a.on) return; if (this.a.src === 'baps') { if (this.ready && this.yt.getPlayerState() !== 1) this.yt.playVideo(); } else if (this.a.src === 'files' && this.el && this.el.paused) this.el.play().catch(() => {}); }
  drop(why) { try { this.yt?.destroy(); } catch { /* already gone */ } this.yt = null; this.ready = false; this.loading = null; this.box.innerHTML = ''; this.fail(why); }
  youtube() {
    if (this.ready) return this.yt.playVideo(); if (this.yt) return; this.note('Loading BAPS lofi from YouTube.');
    this.loading ||= new Promise((ok, no) => { if (window.YT?.Player) return ok(); window.onYouTubeIframeAPIReady = ok; const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = no; document.head.append(s); setTimeout(no, 9000); });
    this.loading.then(() => {
      if (this.yt || this.a.src !== 'baps' || !this.a.on) return; this.box.innerHTML = '<div></div>';
      this.yt = new window.YT.Player(this.box.firstChild, { videoId: BAPS[0], playerVars: { playlist: BAPS.join(','), loop: 1, playsinline: 1, rel: 0, autoplay: 1, origin: location.origin }, events: {
        onReady: () => { this.ready = true; this.k = -1; this.yt.playVideo(); this.note('BAPS lofi, by BAPS America on YouTube. Plays from this computer.'); },
        onError: (e) => { if (!this.skipped) { this.skipped = true; this.yt.nextVideo(); } else this.drop(`YouTube did not play this (code ${e.data}), so the built-in music is on.`); } } });
    }, () => { this.loading = null; if (this.a.src === 'baps') this.fail('YouTube could not load, so the built-in music is on.'); });
  }
  setFiles(l) { this.files = [...l]; this.at = 0; if (this.a.on) this.file(0); }
  file(i) {
    if (!this.files.length) return this.note('Choose one or more music files.'); this.at = i % this.files.length; this.el ||= Object.assign(new Audio(), { onended: () => this.file(this.at + 1) });
    const f = this.files[this.at]; if (this.cur !== f) { this.cur = f; if (this.url) URL.revokeObjectURL(this.url); this.el.src = this.url = URL.createObjectURL(f); } this.k = -1; this.el.play().catch(() => this.note('This file could not play.')); this.note(f.name);
  }
}
