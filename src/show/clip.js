// The intro clip, played from YouTube on the console. Nothing is downloaded or copied.
export const INTRO_ID = '-5k9aZDjOVc';
export const INTRO_MS = 23000;

export class Clip {
  constructor(box) {
    this.box = box; this.ready = false; this.failed = false; this.vol = 70;
    const make = () => {
      const el = document.createElement('div'); box.append(el);
      this.yt = new window.YT.Player(el, { videoId: INTRO_ID, playerVars: { playsinline: 1, rel: 0, origin: location.origin }, events: { onReady: () => { this.ready = true; this.yt.setVolume(this.vol); }, onError: () => { this.failed = true; } } });
    };
    // the background music may be loading the same YouTube script, so wait for it instead of taking over
    let n = 0; const wait = setInterval(() => {
      if (window.YT?.Player) { clearInterval(wait); make(); }
      else if (++n > 60) { clearInterval(wait); this.failed = true; }
      else if (n === 8 && !document.querySelector('script[src*="youtube.com/iframe_api"]')) { const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s); }
    }, 250);
  }
  level(v) { this.vol = Math.round(v * 100); if (this.ready) this.yt.setVolume(this.vol); }
  play() { if (!this.ready || this.failed) return false; this.yt.seekTo(0, true); this.yt.setVolume(this.vol); this.yt.playVideo(); return true; }
  stop() { if (this.ready) this.yt.pauseVideo(); }
}
