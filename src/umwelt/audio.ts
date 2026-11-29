import type { FlyPhase, Species } from '../shared';

export type AudioState = 'locked' | 'on' | 'muted' | 'unavailable';

export type AudioFrame = {
  species: Species;
  thrust: number;
  landed: boolean;
  wind: number;
  yaw: number;
  flyPhase: FlyPhase;
  flyAzimuth: number;
  pluckAzimuth: number | null;
  pluckStrength: number;
};

export type GardenAudio = {
  readonly state: AudioState;
  unlock(): void;
  toggleMute(): void;
  update(frame: AudioFrame): void;
};

export function createGardenAudio(): GardenAudio {
  const Context = window.AudioContext;
  if (Context === undefined) {
    return {
      state: 'unavailable',
      unlock(): void {},
      toggleMute(): void {},
      update(): void {},
    };
  }
  let context: AudioContext;
  try {
    context = new Context();
  } catch {
    return {
      state: 'unavailable',
      unlock(): void {},
      toggleMute(): void {},
      update(): void {},
    };
  }

  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);

  const windGain = context.createGain();
  windGain.gain.value = 0;
  const windFilter = context.createBiquadFilter();
  windFilter.type = 'lowpass';
  windFilter.frequency.value = 420;
  const windSource = context.createBufferSource();
  windSource.buffer = noiseBuffer(context, 2);
  windSource.loop = true;
  windSource.connect(windFilter);
  windFilter.connect(windGain);
  windGain.connect(master);
  windSource.start();

  const wingGain = context.createGain();
  wingGain.gain.value = 0;
  const wing = context.createOscillator();
  wing.type = 'triangle';
  wing.frequency.value = 196;
  const wingHarmonic = context.createOscillator();
  wingHarmonic.type = 'sine';
  wingHarmonic.frequency.value = 392;
  const harmonicGain = context.createGain();
  harmonicGain.gain.value = 0.35;
  wing.connect(wingGain);
  wingHarmonic.connect(harmonicGain);
  harmonicGain.connect(wingGain);
  wingGain.connect(master);
  wing.start();
  wingHarmonic.start();

  const pluckGain = context.createGain();
  pluckGain.gain.value = 0;
  const pluckFilter = context.createBiquadFilter();
  pluckFilter.type = 'bandpass';
  pluckFilter.frequency.value = 280;
  pluckFilter.Q.value = 8;
  const pluckSource = context.createBufferSource();
  pluckSource.buffer = noiseBuffer(context, 1);
  pluckSource.loop = true;
  const pluckPanner = context.createPanner();
  pluckPanner.panningModel = 'HRTF';
  pluckPanner.distanceModel = 'inverse';
  pluckPanner.refDistance = 1;
  pluckSource.connect(pluckFilter);
  pluckFilter.connect(pluckGain);
  pluckGain.connect(pluckPanner);
  pluckPanner.connect(master);
  pluckSource.start();

  const flyGain = context.createGain();
  flyGain.gain.value = 0;
  const flyFilter = context.createBiquadFilter();
  flyFilter.type = 'bandpass';
  flyFilter.frequency.value = 640;
  flyFilter.Q.value = 4;
  const flySource = context.createBufferSource();
  flySource.buffer = noiseBuffer(context, 1);
  flySource.loop = true;
  const flyPanner = context.createPanner();
  flyPanner.panningModel = 'HRTF';
  flyPanner.distanceModel = 'inverse';
  flyPanner.refDistance = 1;
  flySource.connect(flyFilter);
  flyFilter.connect(flyGain);
  flyGain.connect(flyPanner);
  flyPanner.connect(master);
  flySource.start();

  let state: AudioState = 'locked';
  let muted = false;

  const place = (panner: PannerNode, azimuth: number): void => {
    panner.positionX.value = Math.sin(azimuth);
    panner.positionY.value = 0;
    panner.positionZ.value = -Math.cos(azimuth);
  };

  return {
    get state() {
      return state;
    },
    unlock(): void {
      if (state === 'unavailable') return;
      void context.resume();
      if (!muted) {
        state = 'on';
        master.gain.value = 1;
      }
    },
    toggleMute(): void {
      if (state === 'unavailable') return;
      void context.resume();
      muted = !muted;
      state = muted ? 'muted' : 'on';
      master.gain.value = muted ? 0 : 1;
    },
    update(frame: AudioFrame): void {
      if (state !== 'on') return;
      const now = context.currentTime;
      const windLevel = 0.015 + frame.wind * 0.04;
      windGain.gain.setTargetAtTime(windLevel, now, 0.08);
      const flying = frame.species === 'bee' && !frame.landed;
      const wingLevel = frame.species === 'bee' ? (frame.landed ? 0.012 : 0.03 + Math.abs(frame.thrust) * 0.05) : 0;
      wingGain.gain.setTargetAtTime(wingLevel, now, 0.05);
      wing.frequency.setTargetAtTime(flying ? 188 + frame.wind * 24 + Math.abs(frame.thrust) * 30 : 160, now, 0.05);
      const pluckLevel = frame.pluckStrength > 0 ? 0.12 * frame.pluckStrength : 0;
      pluckGain.gain.setTargetAtTime(pluckLevel, now, 0.03);
      if (frame.pluckAzimuth !== null) place(pluckPanner, frame.pluckAzimuth - frame.yaw);
      const flyLevel = frame.flyPhase === 'caught' ? (frame.species === 'spider' ? 0.09 : 0.02) : frame.flyPhase === 'flying' ? 0.025 : 0;
      flyGain.gain.setTargetAtTime(flyLevel, now, 0.05);
      flyFilter.frequency.setTargetAtTime(frame.flyPhase === 'caught' ? 720 : 480, now, 0.05);
      place(flyPanner, frame.flyAzimuth - frame.yaw);
    },
  };
}

function noiseBuffer(context: AudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  let value = 0.23;
  for (let index = 0; index < length; index += 1) {
    value = (value * 16807 + 11) % 2147483647;
    data[index] = value / 2147483647 * 2 - 1;
  }
  return buffer;
}
