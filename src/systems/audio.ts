import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';
import type { WeaponId } from '../types';

export class SoundEngine {
  public readonly manager: AudioManager;
  private noiseBuffer: AudioBuffer | null = null;
  private currentBgm: string | null = null;
  private loaded = false;

  constructor() {
    this.manager = createAudio({
      bgmVolume: 0.4,
      sfxVolume: 0.75,
      muteStorageKey: 'stickman_strike_muted',
      defaultSfxMinGapMs: 25,
    });
  }

  public async preload(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.manager.load({
      menu: 'assets/audio/bgm_menu.mp3',
      combat: 'assets/audio/bgm_combat.mp3',
    });
  }

  public unlock(): void {
    this.manager.unlock();
    this.ensureNoiseBuffer();
  }

  public playBgm(track: 'menu' | 'combat'): void {
    if (this.currentBgm === track) return;
    this.currentBgm = track;
    this.manager.playBgm(track, { loop: true, fadeMs: 450 });
  }

  public setVolumes(bgm: number, sfx: number): void {
    this.manager.setBgmVolume(bgm);
    this.manager.setSfxVolume(sfx);
  }

  public toggleMute(): boolean {
    return this.manager.toggleMute();
  }

  public isMuted(): boolean {
    return this.manager.isMuted();
  }

  private ensureNoiseBuffer(): AudioBuffer | null {
    const ctx = this.manager.context;
    if (!ctx) return null;
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  public playShot(weaponId: WeaponId, volumeScale = 1.0): void {
    const ctx = this.manager.context;
    const out = this.manager.sfxGain;
    if (!ctx || !out || this.manager.isMuted()) return;
    const noise = this.ensureNoiseBuffer();
    if (!noise) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.45 * volumeScale, now);
    master.connect(out);

    if (weaponId === 'plasma_rifle') {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.16);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.55, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g).connect(master);
      osc.start(now);
      osc.stop(now + 0.19);
      return;
    }

    // Layered gunfire: filtered noise burst + low punch oscillator
    const profiles: Record<WeaponId, { freq: number; q: number; dur: number; punch: number; gain: number }> = {
      pistol: { freq: 1400, q: 1.1, dur: 0.12, punch: 150, gain: 0.7 },
      assault_rifle: { freq: 1150, q: 0.9, dur: 0.15, punch: 130, gain: 0.85 },
      smg: { freq: 1750, q: 1.3, dur: 0.09, punch: 175, gain: 0.65 },
      shotgun: { freq: 620, q: 0.6, dur: 0.28, punch: 85, gain: 1.2 },
      sniper: { freq: 880, q: 0.7, dur: 0.34, punch: 72, gain: 1.25 },
      lmg: { freq: 950, q: 0.8, dur: 0.17, punch: 112, gain: 0.92 },
      plasma_rifle: { freq: 1200, q: 1.0, dur: 0.15, punch: 150, gain: 0.8 },
    };
    const p = profiles[weaponId];

    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(p.freq * (0.94 + Math.random() * 0.12), now);
    filter.Q.setValueAtTime(p.q, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(p.gain, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + p.dur);
    src.connect(filter).connect(ng).connect(master);
    src.start(now);
    src.stop(now + p.dur + 0.02);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(p.punch, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.09);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.65 * p.gain, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(og).connect(master);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playHit(headshot: boolean): void {
    const ctx = this.manager.context;
    const out = this.manager.sfxGain;
    if (!ctx || !out || this.manager.isMuted()) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (headshot) {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(2200, now + 0.06);
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.25);

      // Slow-mo bass drop thump
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(125, now);
      sub.frequency.exponentialRampToValueAtTime(36, now + 0.32);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.45, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      sub.connect(sg).connect(out);
      sub.start(now);
      sub.stop(now + 0.35);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  }

  public playReload(): void {
    const ctx = this.manager.context;
    const out = this.manager.sfxGain;
    if (!ctx || !out || this.manager.isMuted()) return;
    const now = ctx.currentTime;
    for (const offset of [0, 0.24]) {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(offset === 0 ? 480 : 720, now + offset);
      osc.frequency.exponentialRampToValueAtTime(220, now + offset + 0.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(g).connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    }
  }

  public playExplosion(): void {
    const ctx = this.manager.context;
    const out = this.manager.sfxGain;
    if (!ctx || !out || this.manager.isMuted()) return;
    const noise = this.ensureNoiseBuffer();
    if (!noise) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = noise;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(420, now);
    flt.frequency.exponentialRampToValueAtTime(60, now + 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.85, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    src.connect(flt).connect(g).connect(out);
    src.start(now);
    src.stop(now + 0.78);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(95, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.75, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    sub.connect(sg).connect(out);
    sub.start(now);
    sub.stop(now + 0.6);
  }

  public playBossRoar(): void {
    const ctx = this.manager.context;
    const out = this.manager.sfxGain;
    if (!ctx || !out || this.manager.isMuted()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.linearRampToValueAtTime(52, now + 0.75);
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(420, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    osc.connect(flt).connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.82);
  }

  public playUiClick(): void {
    const ctx = this.manager.context;
    const out = this.manager.sfxGain;
    if (!ctx || !out || this.manager.isMuted()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.04);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playVictory(won: boolean): void {
    const ctx = this.manager.context;
    const out = this.manager.sfxGain;
    if (!ctx || !out || this.manager.isMuted()) return;
    const now = ctx.currentTime;
    const notes = won ? [440, 554, 659, 880] : [330, 294, 247, 196];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, now + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.25);
      osc.connect(g).connect(out);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.26);
    });
  }
}
