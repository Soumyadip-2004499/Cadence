import { EQ_BANDS } from './storage';
import type { Track } from '../types';

export interface EngineCallbacks {
  onTimeUpdate: (currentTime: number, duration: number, bufferedEnd: number) => void;
  onPlayStateChange: (isPlaying: boolean) => void;
  onBufferingChange: (isBuffering: boolean) => void;
  onEnded: () => void;
  onError: (message: string) => void;
  onNext?: () => void;
  onPrev?: () => void;
  onSeekTo?: (time: number) => void;
}

class CadenceAudioEngine {
  private audio: HTMLAudioElement;
  private ctx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private preampNode: GainNode | null = null;
  private fadeNode: GainNode | null = null;
  private masterNode: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private callbacks: EngineCallbacks | null = null;
  private freqBuf: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(128));
  private timeBuf: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(128));
  private eqEnabled = false;
  private eqGains: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  private preampDb = 0;
  private volume = 0.78;
  private muted = false;
  private currentTrack: Track | null = null;
  private fadeMs = 160;
  private pausedByUser = false;

  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'metadata';
    this.audio.crossOrigin = 'anonymous';
    this.bindAudioEvents();
  }

  private bindAudioEvents() {
    this.audio.addEventListener('timeupdate', () => {
      this.emitProgress();
    });
    this.audio.addEventListener('loadedmetadata', () => {
      this.emitProgress();
    });
    this.audio.addEventListener('progress', () => {
      this.emitProgress();
    });
    this.audio.addEventListener('playing', () => {
      this.callbacks?.onBufferingChange(false);
      this.callbacks?.onPlayStateChange(true);
      this.updateMediaSessionPlaybackState('playing');
    });
    this.audio.addEventListener('pause', () => {
      this.callbacks?.onPlayStateChange(false);
      this.updateMediaSessionPlaybackState('paused');
    });
    this.audio.addEventListener('waiting', () => {
      if (!this.pausedByUser) {
        this.callbacks?.onBufferingChange(true);
      }
    });
    this.audio.addEventListener('canplay', () => {
      this.callbacks?.onBufferingChange(false);
    });
    this.audio.addEventListener('ended', () => {
      this.callbacks?.onEnded();
    });
    this.audio.addEventListener('error', () => {
      this.callbacks?.onBufferingChange(false);
      const err = this.audio.error;
      if (!err || !this.audio.src) return;
      let msg = 'Unable to play this track right now.';
      if (err.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
        msg = 'Audio stream could not be decoded. Please try refreshing the library.';
      } else if (err.code === MediaError.MEDIA_ERR_NETWORK) {
        msg = 'Network interruption while streaming audio. Check your connection and try again.';
      }
      this.callbacks?.onError(msg);
    });
  }

  private emitProgress() {
    const duration = Number.isFinite(this.audio.duration) ? this.audio.duration : this.currentTrack?.duration || 0;
    const current = Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : 0;
    let bufferedEnd = 0;
    try {
      if (this.audio.buffered.length > 0) {
        bufferedEnd = this.audio.buffered.end(this.audio.buffered.length - 1);
      }
    } catch {
      bufferedEnd = 0;
    }
    this.callbacks?.onTimeUpdate(current, duration, bufferedEnd);

    if ('mediaSession' in navigator && duration > 0 && Number.isFinite(current)) {
      try {
        navigator.mediaSession.setPositionState({
          duration,
          playbackRate: this.audio.playbackRate || 1,
          position: Math.min(current, duration),
        });
      } catch {
        // unsupported on some browsers
      }
    }
  }

  public init(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
    this.bindMediaSessionHandlers();
  }

  private ensureGraph() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      this.sourceNode = ctx.createMediaElementSource(this.audio);
      this.preampNode = ctx.createGain();
      this.fadeNode = ctx.createGain();
      this.masterNode = ctx.createGain();
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqBuf = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.timeBuf = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.filters = EQ_BANDS.map((band) => {
        const f = ctx.createBiquadFilter();
        f.type = band.type;
        f.frequency.value = band.freq;
        f.Q.value = band.type === 'peaking' ? 1.15 : 0.7;
        f.gain.value = 0;
        return f;
      });

      let node: AudioNode = this.sourceNode;
      node.connect(this.preampNode);
      node = this.preampNode;
      for (const f of this.filters) {
        node.connect(f);
        node = f;
      }
      node.connect(this.analyser);
      this.analyser.connect(this.fadeNode);
      this.fadeNode.connect(this.masterNode);
      this.masterNode.connect(ctx.destination);

      this.applyEqNodes();
      this.applyVolumeNode();
    } catch {
      // Fallback: plain HTMLAudioElement playback without EQ
      this.audio.volume = this.muted ? 0 : this.volume;
    }
  }

  private applyEqNodes() {
    if (!this.ctx || !this.preampNode) return;
    const now = this.ctx.currentTime;
    const preampLinear = this.eqEnabled ? Math.pow(10, this.preampDb / 20) : 1;
    this.preampNode.gain.setTargetAtTime(preampLinear, now, 0.025);
    this.filters.forEach((f, idx) => {
      const db = this.eqEnabled ? this.eqGains[idx] ?? 0 : 0;
      f.gain.setTargetAtTime(db, now, 0.025);
    });
  }

  private applyVolumeNode() {
    const target = this.muted ? 0 : this.volume;
    if (this.masterNode && this.ctx) {
      this.audio.volume = 1;
      this.masterNode.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    } else {
      this.audio.volume = target;
    }
  }

  public setEq(enabled: boolean, gains: [number, number, number, number, number], preamp: number) {
    this.eqEnabled = enabled;
    this.eqGains = gains;
    this.preampDb = preamp;
    this.applyEqNodes();
  }

  public setVolume(vol: number, muted = this.muted) {
    this.volume = Math.max(0, Math.min(1, vol));
    this.muted = muted;
    this.applyVolumeNode();
  }

  public setFadeMs(ms: number) {
    this.fadeMs = Math.max(0, Math.min(600, ms));
  }

  public async loadAndPlay(track: Track, resolvedUrl: string) {
    this.ensureGraph();
    this.pausedByUser = false;
    this.currentTrack = track;
    this.callbacks?.onBufferingChange(true);

    // Gentle fade-out before swapping source
    if (this.fadeNode && this.ctx && !this.audio.paused && this.fadeMs > 0) {
      const now = this.ctx.currentTime;
      this.fadeNode.gain.cancelScheduledValues(now);
      this.fadeNode.gain.setValueAtTime(this.fadeNode.gain.value, now);
      this.fadeNode.gain.linearRampToValueAtTime(0.001, now + this.fadeMs / 1000);
      await new Promise((r) => window.setTimeout(r, this.fadeMs));
    }

    this.audio.src = resolvedUrl;
    this.audio.currentTime = 0;
    this.audio.load();
    this.updateMediaSessionMetadata(track);

    if (this.fadeNode && this.ctx) {
      const now = this.ctx.currentTime;
      this.fadeNode.gain.cancelScheduledValues(now);
      this.fadeNode.gain.setValueAtTime(0.001, now);
      this.fadeNode.gain.linearRampToValueAtTime(1, now + Math.max(0.08, this.fadeMs / 1000));
    }

    try {
      await this.audio.play();
    } catch (err) {
      this.callbacks?.onBufferingChange(false);
      if ((err as Error).name !== 'AbortError') {
        this.callbacks?.onPlayStateChange(false);
      }
    }
  }

  public async resume() {
    this.ensureGraph();
    this.pausedByUser = false;
    if (!this.audio.src) return;
    if (this.fadeNode && this.ctx && this.fadeMs > 0) {
      const now = this.ctx.currentTime;
      this.fadeNode.gain.cancelScheduledValues(now);
      this.fadeNode.gain.setValueAtTime(0.001, now);
      this.fadeNode.gain.linearRampToValueAtTime(1, now + this.fadeMs / 1000);
    }
    try {
      await this.audio.play();
    } catch {
      this.callbacks?.onPlayStateChange(false);
    }
  }

  public pause() {
    this.pausedByUser = true;
    if (this.fadeNode && this.ctx && !this.audio.paused && this.fadeMs > 0) {
      const now = this.ctx.currentTime;
      this.fadeNode.gain.cancelScheduledValues(now);
      this.fadeNode.gain.setValueAtTime(this.fadeNode.gain.value, now);
      this.fadeNode.gain.linearRampToValueAtTime(0.001, now + this.fadeMs / 1000);
      window.setTimeout(() => {
        if (this.pausedByUser) {
          this.audio.pause();
          if (this.fadeNode && this.ctx) {
            this.fadeNode.gain.setValueAtTime(1, this.ctx.currentTime);
          }
        }
      }, this.fadeMs + 10);
    } else {
      this.audio.pause();
    }
  }

  public seek(seconds: number) {
    if (!this.audio.src) return;
    const dur = Number.isFinite(this.audio.duration) ? this.audio.duration : this.currentTrack?.duration || 0;
    const clamped = dur > 0 ? Math.max(0, Math.min(dur, seconds)) : Math.max(0, seconds);
    try {
      this.audio.currentTime = clamped;
      this.emitProgress();
    } catch {
      // wait until seekable
    }
  }

  public getFrequencyData(): Uint8Array | null {
    if (!this.analyser || this.audio.paused) return null;
    this.analyser.getByteFrequencyData(this.freqBuf);
    return this.freqBuf;
  }

  public getTimeDomainData(): Uint8Array | null {
    if (!this.analyser || this.audio.paused) return null;
    this.analyser.getByteTimeDomainData(this.timeBuf);
    return this.timeBuf;
  }

  public getCurrentTime(): number {
    return this.audio.currentTime || 0;
  }

  public getDuration(): number {
    return Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
  }

  private bindMediaSessionHandlers() {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', () => this.resume());
      navigator.mediaSession.setActionHandler('pause', () => this.pause());
      navigator.mediaSession.setActionHandler('previoustrack', () => this.callbacks?.onPrev?.());
      navigator.mediaSession.setActionHandler('nexttrack', () => this.callbacks?.onNext?.());
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') {
          this.seek(details.seekTime);
          this.callbacks?.onSeekTo?.(details.seekTime);
        }
      });
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        this.seek(this.audio.currentTime - (details.seekOffset || 10));
      });
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        this.seek(this.audio.currentTime + (details.seekOffset || 10));
      });
    } catch {
      // unsupported handlers on some browsers
    }
  }

  private updateMediaSessionMetadata(track: Track) {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
    try {
      const artwork: MediaImage[] = [];
      if (track.artUrl && !track.artUrl.startsWith('data:image/svg')) {
        artwork.push({ src: track.artUrl, sizes: '512x512', type: 'image/jpeg' });
      }
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album,
        artwork,
      });
    } catch {
      // ignore
    }
  }

  private updateMediaSessionPlaybackState(state: MediaSessionPlaybackState) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = state;
    } catch {
      // ignore
    }
  }
}

export const audioEngine = new CadenceAudioEngine();
