import type { FlyPhase, Species } from '../shared';

export type AudioState = 'locked' | 'on' | 'muted' | 'unavailable';

export type AudioPoint = {
  x: number;
  y: number;
  z: number;
};

export type AudioFrame = {
  species: Species;
  effort: number;
  wingRate: number;
  landed: boolean;
  wind: number;
  gust: AudioPoint;
  head: AudioPoint;
  forward: AudioPoint;
  time: number;
  flyPhase: FlyPhase;
  fly: AudioPoint;
  leaf: AudioPoint;
  leafEnergy: number;
  step: number;
  pluckAge: number;
  pluckDelay: number;
  pluckFrequency: number;
  pluckSharpness: number;
  pluckAt: AudioPoint;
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
  const windPanner = panner(context, 1.4);
  windSource.connect(windFilter);
  windFilter.connect(windGain);
  windGain.connect(windPanner);
  windPanner.connect(master);
  windSource.start();

  const wingGain = context.createGain();
  wingGain.gain.value = 0;
  const wing = context.createOscillator();
  wing.type = 'sawtooth';
  wing.frequency.value = 196;
  const wingHarmonic = context.createOscillator();
  wingHarmonic.type = 'triangle';
  wingHarmonic.frequency.value = 392;
  const harmonicGain = context.createGain();
  harmonicGain.gain.value = 0.22;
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
  const pluckPanner = panner(context, 0.12);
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
  flyFilter.Q.value = 5;
  const flySource = context.createBufferSource();
  flySource.buffer = noiseBuffer(context, 1);
  flySource.loop = true;
  const flyPanner = panner(context, 0.45);
  flySource.connect(flyFilter);
  flyFilter.connect(flyGain);
  flyGain.connect(flyPanner);
  flyPanner.connect(master);
  flySource.start();

  const leafGain = context.createGain();
  leafGain.gain.value = 0;
  const leafFilter = context.createBiquadFilter();
  leafFilter.type = 'lowpass';
  leafFilter.frequency.value = 180;
  const leafSource = context.createBufferSource();
  leafSource.buffer = noiseBuffer(context, 1);
  leafSource.loop = true;
  const leafPanner = panner(context, 0.4);
  leafSource.connect(leafFilter);
  leafFilter.connect(leafGain);
  leafGain.connect(leafPanner);
  leafPanner.connect(master);
  leafSource.start();

  const stepGain = context.createGain();
  stepGain.gain.value = 0;
  const stepOsc = context.createOscillator();
  stepOsc.type = 'sine';
  stepOsc.frequency.value = 90;
  stepOsc.connect(stepGain);
  stepGain.connect(master);
  stepOsc.start();

  let state: AudioState = 'locked';
  let muted = false;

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
      const ear = context.listener;
      ear.positionX.value = frame.head.x;
      ear.positionY.value = frame.head.y;
      ear.positionZ.value = frame.head.z;
      ear.forwardX.value = frame.forward.x;
      ear.forwardY.value = frame.forward.y;
      ear.forwardZ.value = frame.forward.z;
      ear.upX.value = 0;
      ear.upY.value = 1;
      ear.upZ.value = 0;
      const windLevel = 0.035 + frame.wind * 0.11;
      windGain.gain.setTargetAtTime(windLevel, now, 0.08);
      place(windPanner, frame.head.x - frame.gust.x, frame.head.y, frame.head.z - frame.gust.z);
      const flying = frame.species === 'bee' && !frame.landed;
      const wingLevel = frame.species === 'bee' ? (frame.landed ? 0.012 : 0.07 + frame.effort * 0.11) : 0;
      wingGain.gain.setTargetAtTime(wingLevel, now, flying ? 0.04 : 0.08);
      const rate = frame.species === 'bee' ? frame.wingRate : 160;
      wing.frequency.setTargetAtTime(rate, now, 0.04);
      wingHarmonic.frequency.setTargetAtTime(rate * 2, now, 0.04);
      const outgoing = frame.pluckAge >= 0 && frame.pluckAge < 0.055;
      const answering = frame.pluckAge >= frame.pluckDelay;
      const answerT = frame.pluckAge - frame.pluckDelay;
      const pluckLevel = outgoing
        ? 0.16 * (1 - frame.pluckAge / 0.055)
        : answering
          ? 0.2 * Math.exp(-answerT / (frame.pluckSharpness > 8 ? 0.42 : 0.2))
          : 0;
      pluckGain.gain.setTargetAtTime(frame.pluckAge < 0 ? 0 : pluckLevel, now, 0.02);
      pluckFilter.frequency.setTargetAtTime(outgoing ? 360 : frame.pluckFrequency, now, 0.03);
      pluckFilter.Q.setTargetAtTime(outgoing ? 2 : frame.pluckSharpness, now, 0.04);
      place(pluckPanner, frame.pluckAt.x, frame.pluckAt.y, frame.pluckAt.z);
      const struggle = frame.flyPhase === 'caught' ? 0.62 + 0.38 * Math.sin(frame.time * 47) : 1;
      const flyBase = frame.flyPhase === 'caught' ? (frame.species === 'spider' ? 0.22 : 0.07) : frame.flyPhase === 'flying' ? 0.06 : 0;
      flyGain.gain.setTargetAtTime(flyBase * struggle, now, 0.05);
      flyFilter.frequency.setTargetAtTime(frame.flyPhase === 'caught' ? 740 + Math.sin(frame.time * 31) * 160 : 460, now, 0.05);
      place(flyPanner, frame.fly.x, frame.fly.y, frame.fly.z);
      leafGain.gain.setTargetAtTime(0.14 * frame.leafEnergy, now, 0.05);
      place(leafPanner, frame.leaf.x, frame.leaf.y, frame.leaf.z);
      stepGain.gain.setTargetAtTime(frame.species === 'spider' ? frame.step * 0.07 : 0, now, 0.015);
    },
  };
}

function panner(context: AudioContext, refDistance: number): PannerNode {
  const node = context.createPanner();
  node.panningModel = 'HRTF';
  node.distanceModel = 'inverse';
  node.refDistance = refDistance;
  node.maxDistance = 14;
  node.rolloffFactor = 1.15;
  return node;
}

function place(node: PannerNode, x: number, y: number, z: number): void {
  node.positionX.value = x;
  node.positionY.value = y;
  node.positionZ.value = z;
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
