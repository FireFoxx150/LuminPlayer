import { EqualizerPreset } from '../types/media';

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

class AudioEngine {
  private ctx: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private currentElement: HTMLMediaElement | null = null;
  private preampGain: GainNode | null = null;
  private filterNodes: BiquadFilterNode[] = [];
  private bassBoostNode: BiquadFilterNode | null = null;
  private pannerNode: StereoPannerNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;

  private currentGains: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  private currentPreamp: number = 1.0;
  private isEqEnabled: boolean = true;
  private isBassBoostEnabled: boolean = false;
  private panValue: number = 0;

  // Initialize and connect to HTML5 media element
  public attachMediaElement(element: HTMLMediaElement): void {
    if (this.currentElement === element && this.source) {
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }

      if (this.ctx.state === 'suspended') {
        const resumeOnEvent = () => {
          this.ctx?.resume();
          window.removeEventListener('click', resumeOnEvent);
          window.removeEventListener('keydown', resumeOnEvent);
        };
        window.addEventListener('click', resumeOnEvent);
        window.addEventListener('keydown', resumeOnEvent);
      }

      // Check if element already has a source
      if (this.currentElement !== element) {
        this.currentElement = element;
        // Cut the previous element's chain before anything else: if creating the
        // new source fails below, the old element must not stay audible.
        this.disconnectAll();
        this.source = null;
        // In Web Audio, createMediaElementSource can only be called once per media element
        try {
          this.source = this.ctx.createMediaElementSource(element);
        } catch {
          // If already created on this element, continue using existing setup
        }
      }

      this.setupAudioGraph();
    } catch (err) {
      console.warn('AudioEngine Web Audio setup warning:', err);
    }
  }

  private setupAudioGraph(): void {
    if (!this.ctx || !this.source) return;

    try {
      // Disconnect previous graph if any
      this.disconnectAll();

      // 1. Preamp Gain Node (Volume Overdrive up to 200%)
      this.preampGain = this.ctx.createGain();
      this.preampGain.gain.setValueAtTime(this.currentPreamp, this.ctx.currentTime);

      // 2. 10-Band Biquad Filters
      this.filterNodes = ISO_FREQUENCIES.map((freq, index) => {
        const filter = this.ctx!.createBiquadFilter();
        if (index === 0) {
          filter.type = 'lowshelf';
        } else if (index === ISO_FREQUENCIES.length - 1) {
          filter.type = 'highshelf';
        } else {
          filter.type = 'peaking';
          filter.Q.value = 1.414; // Optimum octave bandwidth
        }
        filter.frequency.setValueAtTime(freq, this.ctx!.currentTime);
        filter.gain.setValueAtTime(this.isEqEnabled ? this.currentGains[index] : 0, this.ctx!.currentTime);
        return filter;
      });

      // 3. Dedicated Bass Booster filter (low shelf at 80Hz)
      this.bassBoostNode = this.ctx.createBiquadFilter();
      this.bassBoostNode.type = 'lowshelf';
      this.bassBoostNode.frequency.setValueAtTime(80, this.ctx.currentTime);
      this.bassBoostNode.gain.setValueAtTime(this.isBassBoostEnabled ? 6.0 : 0.0, this.ctx.currentTime);

      // 4. Stereo Panner Node (check browser support)
      if (this.ctx.createStereoPanner) {
        this.pannerNode = this.ctx.createStereoPanner();
        this.pannerNode.pan.setValueAtTime(this.panValue, this.ctx.currentTime);
      }

      // 5. Analyser Node for Visualizer
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.82;

      // 6. Dynamics Compressor to prevent harsh clipping when overdrive is used
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-3, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(15, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.25, this.ctx.currentTime);

      // 7. Master Gain
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(1.0, this.ctx.currentTime);

      // Connect Chain:
      // Source -> Preamp -> Filter 0 -> ... -> Filter 9 -> BassBoost -> Panner -> Analyser -> Compressor -> MasterGain -> Destination
      let lastNode: AudioNode = this.source;
      lastNode.connect(this.preampGain);
      lastNode = this.preampGain;

      for (const filter of this.filterNodes) {
        lastNode.connect(filter);
        lastNode = filter;
      }

      lastNode.connect(this.bassBoostNode);
      lastNode = this.bassBoostNode;

      if (this.pannerNode) {
        lastNode.connect(this.pannerNode);
        lastNode = this.pannerNode;
      }

      lastNode.connect(this.analyser);
      lastNode = this.analyser;

      lastNode.connect(this.compressor);
      lastNode = this.compressor;

      lastNode.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    } catch (e) {
      console.warn('AudioEngine chain setup error:', e);
    }
  }

  private disconnectAll(): void {
    try {
      this.source?.disconnect();
      this.preampGain?.disconnect();
      this.filterNodes.forEach((f) => f.disconnect());
      this.bassBoostNode?.disconnect();
      this.pannerNode?.disconnect();
      this.analyser?.disconnect();
      this.compressor?.disconnect();
      this.masterGain?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  }

  public resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public setBandGain(bandIndex: number, requestedGainDb: number): void {
    if (!Number.isFinite(requestedGainDb)) return;
    const gainDb = Math.max(-12, Math.min(12, requestedGainDb));
    if (bandIndex >= 0 && bandIndex < this.currentGains.length) {
      this.currentGains[bandIndex] = gainDb;
      if (this.ctx && this.filterNodes[bandIndex] && this.isEqEnabled) {
        this.filterNodes[bandIndex].gain.setTargetAtTime(gainDb, this.ctx.currentTime, 0.05);
      }
    }
  }

  public applyPreset(gains: number[], preamp: number = 1.0): void {
    this.currentGains = [...gains];
    this.currentPreamp = preamp;
    if (this.ctx) {
      if (this.preampGain) {
        this.preampGain.gain.setTargetAtTime(preamp, this.ctx.currentTime, 0.05);
      }
      this.filterNodes.forEach((filter, idx) => {
        const gain = this.isEqEnabled ? (gains[idx] ?? 0) : 0;
        filter.gain.setTargetAtTime(gain, this.ctx!.currentTime, 0.05);
      });
    }
  }

  public setPreamp(preampValue: number): void {
    if (!Number.isFinite(preampValue)) return;
    this.currentPreamp = Math.max(0.1, Math.min(2.5, preampValue));
    if (this.ctx && this.preampGain) {
      this.preampGain.gain.setTargetAtTime(this.currentPreamp, this.ctx.currentTime, 0.05);
    }
  }

  public setEqEnabled(enabled: boolean): void {
    this.isEqEnabled = enabled;
    if (this.ctx) {
      this.filterNodes.forEach((filter, idx) => {
        const targetGain = enabled ? (this.currentGains[idx] ?? 0) : 0;
        filter.gain.setTargetAtTime(targetGain, this.ctx!.currentTime, 0.05);
      });
    }
  }

  public setBassBoost(enabled: boolean): void {
    this.isBassBoostEnabled = enabled;
    if (this.ctx && this.bassBoostNode) {
      this.bassBoostNode.gain.setTargetAtTime(enabled ? 6.0 : 0.0, this.ctx.currentTime, 0.05);
    }
  }

  public setStereoPan(pan: number): void {
    this.panValue = Math.max(-1, Math.min(1, pan));
    if (this.ctx && this.pannerNode) {
      this.pannerNode.pan.setTargetAtTime(this.panValue, this.ctx.currentTime, 0.05);
    }
  }

  public getFrequencyData(): Uint8Array | null {
    if (!this.analyser) return null;
    const buffer = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(buffer);
    return buffer;
  }

  public getTimeDomainData(): Uint8Array | null {
    if (!this.analyser) return null;
    const buffer = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteTimeDomainData(buffer);
    return buffer;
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
