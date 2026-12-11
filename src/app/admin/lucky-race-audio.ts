import { raceLaunch, type RaceImpactKind } from "@/lib/lucky-race";

export type RaceSound = RaceImpactKind | "throw" | "dodge" | "jump" | "sprint";
type RaceTiming = { startedAt: number; durationMs: number };
type RacePlayback = RaceTiming & { music?: AudioBufferSourceNode; engine?: OscillatorNode };
export type RaceAudio = {
  context: AudioContext;
  volume: GainNode;
  musicVolume: GainNode;
  buffer?: Promise<AudioBuffer | null>;
  noise?: AudioBuffer;
  race?: RacePlayback;
};
type Note = [offset: number, pitch: number, length: number, endPitch?: number, wave?: OscillatorType, gain?: number];
type Noise = [length: number, frequency: number, gain: number];

const musicLevel = .29;
const raceMusic = "/audio/lucky-draw-pho-vui.mp3";
const musicLoopSeconds = 20;

function loadMusic(audio: RaceAudio) {
  if (!audio.buffer) {
    audio.buffer = fetch(raceMusic).then(response => {
      if (!response.ok) throw new Error("Race music is unavailable");
      return response.arrayBuffer();
    }).then(data => audio.context.decodeAudioData(data)).catch(() => {
      audio.buffer = undefined;
      return null;
    });
  }
  return audio.buffer;
}

export function enableRaceAudio(previous: RaceAudio | null) {
  if (previous) {
    void previous.context.resume().catch(() => {});
    previous.volume.gain.setTargetAtTime(.62, previous.context.currentTime, .02);
    return previous;
  }
  if (typeof AudioContext === "undefined") return null;
  try {
    const context = new AudioContext();
    const volume = context.createGain();
    const musicVolume = context.createGain();
    volume.gain.value = .62;
    musicVolume.gain.value = musicLevel;
    musicVolume.connect(volume).connect(context.destination);
    void context.resume().catch(() => {});
    const audio = { context, volume, musicVolume };
    void loadMusic(audio);
    return audio;
  } catch {
    return null;
  }
}

function playNotes(audio: RaceAudio, notes: Note[]) {
  const { context, volume } = audio;
  const now = context.currentTime;
  for (const [offset, frequency, length, endPitch, wave = "triangle", level = .18] of notes) {
    const playAt = now + offset;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, playAt);
    if (endPitch) oscillator.frequency.exponentialRampToValueAtTime(endPitch, playAt + length);
    envelope.gain.setValueAtTime(.001, playAt);
    envelope.gain.exponentialRampToValueAtTime(level, playAt + .01);
    envelope.gain.exponentialRampToValueAtTime(.001, playAt + length);
    oscillator.connect(envelope).connect(volume);
    oscillator.start(playAt);
    oscillator.stop(playAt + length + .02);
  }
}

function playNoise(audio: RaceAudio, [length, frequency, level]: Noise) {
  const { context, volume } = audio;
  if (!audio.noise) {
    audio.noise = context.createBuffer(1, Math.ceil(context.sampleRate * .34), context.sampleRate);
    const samples = audio.noise.getChannelData(0);
    for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
  }
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const envelope = context.createGain();
  const now = context.currentTime;
  source.buffer = audio.noise;
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  filter.Q.value = .75;
  envelope.gain.setValueAtTime(level, now);
  envelope.gain.exponentialRampToValueAtTime(.001, now + length);
  source.connect(filter).connect(envelope).connect(volume);
  source.start(now);
  source.stop(now + length);
}

async function playRaceMusic(audio: RaceAudio, race: RacePlayback) {
  const buffer = await loadMusic(audio);
  if (!buffer || audio.race !== race || audio.context.state === "closed") return;
  const sinceStart = (performance.now() - race.startedAt) / 1000;
  const remaining = race.durationMs / 1000 - Math.max(0, sinceStart);
  if (remaining < .25) return;
  const { context, musicVolume } = audio;
  const playAt = context.currentTime + Math.max(0, -sinceStart);
  const end = playAt + remaining;
  const fade = context.createGain();
  fade.gain.setValueAtTime(0, playAt);
  fade.gain.linearRampToValueAtTime(1, playAt + Math.min(.22, remaining * .25));
  fade.gain.setValueAtTime(1, end - Math.min(.56, remaining * .25));
  fade.gain.linearRampToValueAtTime(0, end);
  const music = context.createBufferSource();
  music.buffer = buffer;
  music.loop = true;
  // Keep the beat continuous on decoders that expose the MP3 encoder padding.
  music.loopStart = Math.min(.034, Math.max(0, buffer.duration - musicLoopSeconds));
  music.loopEnd = Math.min(buffer.duration, music.loopStart + musicLoopSeconds);
  music.connect(fade).connect(musicVolume);
  music.start(playAt, music.loopStart + Math.max(0, sinceStart) % (music.loopEnd - music.loopStart));
  music.stop(end + .02);
  race.music = music;
}

export function soundRaceStart(audio: RaceAudio | null, timing: RaceTiming) {
  if (!audio || audio.race?.startedAt === timing.startedAt) return;
  const release = (timing.startedAt - performance.now()) / 1000;
  const seconds = timing.durationMs / 1000;
  const remaining = seconds + Math.min(0, release);
  if (remaining < .25) return;
  const race: RacePlayback = { ...timing };
  audio.race = race;
  const startNotes: Note[] = [
    [release - raceLaunch.readyMs / 1000, 262, .19],
    [release - raceLaunch.yellowMs / 1000, 392, .2],
    [release, 784, .31], [release + .06, 1047, .33, undefined, "sine", .10],
  ];
  playNotes(audio, startNotes.filter(([offset]) => offset >= -.07).map(([offset, ...tone]) => [Math.max(0, offset), ...tone]));
  void playRaceMusic(audio, race);

  const { context, volume } = audio;
  const playAt = context.currentTime + Math.max(0, release);
  const end = playAt + remaining;
  const engine = context.createOscillator();
  const envelope = context.createGain();
  const filter = context.createBiquadFilter();
  engine.type = "sawtooth";
  filter.type = "lowpass";
  filter.frequency.value = 215;
  engine.frequency.setValueAtTime(52 + 45 * (1 - remaining / seconds), playAt);
  engine.frequency.linearRampToValueAtTime(88, playAt + remaining * .75);
  engine.frequency.linearRampToValueAtTime(119, end);
  envelope.gain.setValueAtTime(.001, playAt);
  envelope.gain.linearRampToValueAtTime(.040, playAt + Math.min(.30, remaining * .2));
  envelope.gain.setValueAtTime(.040, end - Math.min(.35, remaining * .2));
  envelope.gain.exponentialRampToValueAtTime(.001, end);
  engine.connect(filter).connect(envelope).connect(volume);
  engine.start(playAt);
  engine.stop(end + .02);
  race.engine = engine;
}

const effects: Record<RaceSound, { notes: Note[]; noise?: Noise }> = {
  bump: { notes: [[0, 156, .18, 58, "triangle", .28], [.055, 214, .12, 120]], noise: [.15, 630, .22] },
  kick: { notes: [[0, 250, .10, 116, "triangle", .23], [.05, 345, .15, 155]], noise: [.07, 1200, .17] },
  gift: { notes: [[0, 523, .12], [.06, 659, .16], [.13, 1047, .19]], noise: [.09, 2500, .12] },
  helmet: { notes: [[0, 442, .13, 247], [.07, 352, .17, 156]], noise: [.12, 1250, .12] },
  sandal: { notes: [[0, 380, .12, 105, "triangle", .24], [.07, 270, .19, 615]], noise: [.075, 850, .15] },
  pinecone: { notes: [[0, 310, .08, 175], [.075, 232, .11, 110]], noise: [.10, 740, .13] },
  water: { notes: [[0, 790, .13, 330, "sine"], [.09, 610, .14, 225, "sine"]], noise: [.23, 2600, .28] },
  pedestrian: { notes: [[0, 554, .12, undefined, "sine"], [.085, 740, .15, undefined, "sine"]] },
  animal: { notes: [[0, 475, .14, 155], [.095, 165, .23, 382]], noise: [.13, 500, .19] },
  throw: { notes: [[0, 360, .17, 960, "sine", .10]], noise: [.15, 1700, .13] },
  dodge: { notes: [[0, 392, .11, 820, "sine"], [.08, 1047, .15, undefined, "sine", .12]] },
  jump: { notes: [[0, 280, .20, 920, "sine", .17], [.12, 660, .16, 1150, "triangle", .09]] },
  sprint: { notes: [[0, 150, .24, 500, "triangle", .13], [.14, 398, .24, 970, "sine", .12]], noise: [.20, 1650, .08] },
};

export function soundRaceEffect(audio: RaceAudio | null, kind: RaceSound) {
  if (audio?.context.state !== "running") return;
  const { notes, noise } = effects[kind];
  playNotes(audio, notes);
  if (noise) playNoise(audio, noise);
  if (audio.race?.music) {
    const now = audio.context.currentTime;
    audio.musicVolume.gain.cancelScheduledValues(now);
    audio.musicVolume.gain.setTargetAtTime(.15, now, .015);
    audio.musicVolume.gain.setTargetAtTime(musicLevel, now + .15, .10);
  }
}

export function soundRaceFinish(audio: RaceAudio | null) {
  if (!audio) return;
  const race = audio.race;
  audio.race = undefined;
  race?.music?.stop();
  race?.engine?.stop();
  playNotes(audio, [[0, 523, .18], [.095, 659, .20], [.195, 784, .21], [.32, 1047, .54],
    [.32, 523, .45, undefined, "sine", .11], [.32, 659, .46, undefined, "sine", .11], [.32, 784, .46, undefined, "sine", .11]]);
}
