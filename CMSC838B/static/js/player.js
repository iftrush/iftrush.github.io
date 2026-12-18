"use strict";

// One muted video per comparison. Use the audible track as the clock and
// correct the picture instead of interrupting audio with repeated seeks.
class ComparisonPlayer {
  static players = new Set();
  static time(value) {
    const t = Number.isFinite(value) ? Math.round(value * 10) / 10 : 0;
    return Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0');
  }
  constructor(host, onChange) {
    const el = document.querySelector('#player-template').content.firstElementChild.cloneNode(true);
    host.append(el);
    this.el = el;
    this.video = el.querySelector('video');
    this.video.muted = true;
    this.seek = el.querySelector('.seek');
    this.clock = el.querySelector('.clock');
    this.screen = el.querySelector('.screen');
    this.toggle = el.querySelector('.toggle');
    this.message = el.querySelector('.play-error');
    this.sounds = new Map();
    this.playing = false;
    this.change = onChange;
    this.version = 0;
    this.toggle.onclick = this.screen.onclick = () => this.playing ? this.pause() : this.play();
    el.querySelector('.restart').onclick = () => { this.setTime(0); this.play(); };
    this.seek.oninput = () => this.setTime(+this.seek.value);
    this.video.onloadedmetadata = () => this.tick();
    this.video.ontimeupdate = () => this.tick();
    this.video.onended = () => this.pause();
    this.video.onerror = () => this.fail('The video could not load. Select a different sample or reload the page.');
    ComparisonPlayer.players.add(this);
  }
  load(clip, track) {
    this.pause();
    this.sounds.forEach(a => { a.pause(); a.removeAttribute('src'); a.load(); });
    this.sounds.clear();
    this.message.hidden = true;
    this.clip = clip;
    this.path = './static/media/' + clip.key + '/';
    this.video.poster = this.path + 'still.jpg';
    this.video.src = this.path + 'video.mp4';
    this.video.load();
    this.track = track;
    this.audio = this.sound(track);
    this.paint();
    this.tick();
  }
  sound(track) {
    if (!this.sounds.has(track)) {
      const a = new Audio();
      a.preload = 'auto';
      a.src = this.path + track + '.m4a';
      this.sounds.set(track,a);
    }
    return this.sounds.get(track);
  }
  select(track) {
    if (this.track === track && this.playing) return;
    if (track !== this.track) {
      this.audio.pause();
      this.audio = this.sound(track);
      this.track = track;
    }
    this.play();
  }
  paint() {
    const action = this.playing ? 'Pause' : 'Play';
    this.el.classList.toggle('playing',this.playing);
    this.toggle.textContent = action;
    this.screen.setAttribute('aria-label',action + ' video');
    this.change(this.track, this.playing);
  }
  tick() {
    const v = this.video;
    const total = Number.isFinite(v.duration) ? v.duration : 0;
    this.seek.max = total || 1;
    this.seek.value = v.currentTime;
    this.clock.textContent = ComparisonPlayer.time(v.currentTime) + ' / ' + ComparisonPlayer.time(total);
    this.seek.setAttribute('aria-valuetext',v.currentTime.toFixed(1) + ' seconds of ' + total.toFixed(1));
  }
  setTime(t) {
    this.video.playbackRate = 1;
    this.video.currentTime = t;
    this.audio.currentTime = t;
    this.tick();
  }
  play() {
    for (const p of ComparisonPlayer.players) if (p !== this && p.playing) p.pause();
    const v = this.video, a = this.audio, run = ++this.version;
    this.message.hidden = true;
    if (v.ended || v.currentTime >= v.duration - 0.045) this.setTime(0);
    a.currentTime = v.currentTime;
    v.playbackRate = 1;
    this.playing = true;
    this.paint();
    clearInterval(this.monitor);
    Promise.all([v.play(), a.play()]).then(() => {
      if (run !== this.version) return;
      this.monitor = setInterval(() => {
        if (a.paused || a.ended || v.seeking || a.seeking || a.readyState < 2) return;
        const delta = a.currentTime - v.currentTime;
        if (Math.abs(delta) > .16) { v.currentTime = a.currentTime; v.playbackRate = 1; }
        else v.playbackRate = Math.abs(delta) < .025 ? 1 : 1 + delta * .85;
      }, 75);
    }).catch(() => {
      if (run === this.version) this.fail('Playback stopped. Press Play to retry or try another soundtrack.');
    });
  }
  pause() {
    ++this.version;
    clearInterval(this.monitor);
    this.playing = false;
    this.video.pause();
    this.video.playbackRate = 1;
    if (this.audio) this.audio.pause();
    if (this.track) this.paint();
  }
  fail(text) {
    this.pause();
    this.message.textContent = text;
    this.message.hidden = false;
  }
}
window.addEventListener('pagehide', () => ComparisonPlayer.players.forEach(p => p.pause()));
