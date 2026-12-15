import { EqualizerPreset } from '../types/media';
import { sendMpv } from './mpvVideo';

export const ISO_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export const EQUALIZER_PRESETS: Record<string, EqualizerPreset> = {
  flat: {
    name: 'Flat',
    gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    preamp: 1.0,
  },
  bassBoost: {
    name: 'Bass Boost',
    gains: [6, 5, 4, 2, 0, 0, 0, 0, 0, 0],
    preamp: 1.0,
  },
  trebleBoost: {
    name: 'Treble Boost',
    gains: [0, 0, 0, 0, 0, 1, 3, 5, 6, 7],
    preamp: 1.0,
  },
  rock: {
    name: 'Rock',
    gains: [4.5, 3, -1.5, -2, -0.5, 2.5, 5, 6.5, 7, 7],
    preamp: 1.0,
  },
  pop: {
    name: 'Pop',
    gains: [-1.5, -1, 2, 4, 4.5, 3, -1, -1.5, -1.5, -2],
    preamp: 1.0,
  },
  jazz: {
    name: 'Jazz',
    gains: [3.5, 2.5, 1, 1.5, -1.5, -1.5, 0, 1.5, 3, 3.5],
    preamp: 1.0,
  },
  classical: {
    name: 'Classical',
    gains: [4.5, 3.5, 3, 2.5, -1.5, -1.5, 0, 2, 3, 3.5],
    preamp: 1.0,
  },
  vocal: {
    name: 'Vocal / Dialogue',
    gains: [-2.5, -3, -1, 3, 5, 5, 4, 2, -1, -2.5],
    preamp: 1.05,
  },
  voice: {
    name: 'Voice',
    gains: [-2, -2, 0, 0, 2, 3, 4, 2, 0, 0],
    preamp: 1.0,
  },
  electronic: {
    name: 'Electronic / Club',
    gains: [6, 5.5, 2, 0, 1.5, 3, 4, 4.5, 5, 2],
    preamp: 1.0,
  },
  acoustic: {
    name: 'Acoustic',
    gains: [3, 2, 1, 2, 2.5, 2.5, 3, 3.5, 3, 1.5],
    preamp: 1.0,
  },
  vlcDefault: {
    name: 'VLC Default',
    gains: [2, 1.5, 0, 0, 0, 0, 0, 1, 2, 2.5],
    preamp: 1.0,
  },
};

// The equalizer, bass boost, preamp and balance run in the mpv helper as one audio filter chain.
// This class keeps the settings and sends the whole chain to mpv whenever one of them changes.
class AudioEngine {
  private currentGains: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  private currentPreamp: number = 1.0;
  private isEqEnabled: boolean = true;
  private isBassBoostEnabled: boolean = false;
  private panValue: number = 0;

  // Sends the current settings, for when the desktop bridge becomes available.
  public sync(): void {
    this.push();
  }

  private push(): void {
    sendMpv({
      type: 'audio',
      gains: this.isEqEnabled ? [...this.currentGains] : this.currentGains.map(() => 0),
      preamp: this.currentPreamp,
      bass: this.isBassBoostEnabled,
      pan: this.panValue,
    });
  }

  public setBandGain(bandIndex: number, requestedGainDb: number): void {
    if (!Number.isFinite(requestedGainDb)) return;
    const gainDb = Math.max(-12, Math.min(12, requestedGainDb));
    if (bandIndex >= 0 && bandIndex < this.currentGains.length) {
      this.currentGains[bandIndex] = gainDb;
      this.push();
    }
  }

  public applyPreset(gains: number[], preamp: number = 1.0): void {
    this.currentGains = [...gains];
    this.currentPreamp = Math.max(0.1, Math.min(2.5, preamp));
    this.push();
  }

  public setPreamp(preampValue: number): void {
    if (!Number.isFinite(preampValue)) return;
    this.currentPreamp = Math.max(0.1, Math.min(2.5, preampValue));
    this.push();
  }

  public setEqEnabled(enabled: boolean): void {
    this.isEqEnabled = enabled;
    this.push();
  }

  public setBassBoost(enabled: boolean): void {
    this.isBassBoostEnabled = enabled;
    this.push();
  }

  public setStereoPan(pan: number): void {
    if (!Number.isFinite(pan)) return;
    this.panValue = Math.max(-1, Math.min(1, pan));
    this.push();
  }

  public getCurrentGains(): number[] {
    return [...this.currentGains];
  }

  public getCurrentPreamp(): number {
    return this.currentPreamp;
  }

  public getIsEqEnabled(): boolean {
    return this.isEqEnabled;
  }

  public getIsBassBoostEnabled(): boolean {
    return this.isBassBoostEnabled;
  }

  public getPanValue(): number {
    return this.panValue;
  }
}

export const audioEngine = new AudioEngine();
