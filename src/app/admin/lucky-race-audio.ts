import { raceLaunch, type RaceImpactKind } from "@/lib/lucky-race";

export type RaceAudio = { context: AudioContext; volume: GainNode };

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
    volume.gain.value = .62;
    volume.connect(context.destination);
    void context.resume().catch(() => {});
    return { context, volume };
  } catch {
    return null;
  }
}

function playNotes(audio: RaceAudio, notes: [number, number, number][]) {
  const { context, volume } = audio;
  for (const [offset, frequency, length] of notes) {
    const playAt = context.currentTime + offset;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.value = frequency;
    envelope.gain.setValueAtTime(.001, playAt);
    envelope.gain.exponentialRampToValueAtTime(.18, playAt + .015);
    envelope.gain.exponentialRampToValueAtTime(.001, playAt + length);
    oscillator.connect(envelope).connect(volume);
    oscillator.start(playAt);
    oscillator.stop(playAt + length + .02);
  }
}

export function soundRaceStart(audio: RaceAudio | null, seconds: number) {
  if (!audio) return;
  const release = raceLaunch.readyMs / 1000;
  playNotes(audio, [[0, 262, .18], [release - raceLaunch.yellowMs / 1000, 392, .18], [release, 784, .30]]);
  const { context, volume } = audio;
  const playAt = context.currentTime + release;
  const engine = context.createOscillator();
  const envelope = context.createGain();
  const filter = context.createBiquadFilter();
  engine.type = "sawtooth";
  filter.type = "lowpass";
  filter.frequency.value = 215;
  engine.frequency.setValueAtTime(52, playAt);
  engine.frequency.linearRampToValueAtTime(88, playAt + seconds * .76);
  engine.frequency.linearRampToValueAtTime(119, playAt + seconds - .35);
  envelope.gain.setValueAtTime(.001, playAt);
  envelope.gain.linearRampToValueAtTime(.052, playAt + .35);
  envelope.gain.setValueAtTime(.052, playAt + seconds - .38);
  envelope.gain.exponentialRampToValueAtTime(.001, playAt + seconds - .22);
  engine.connect(filter).connect(envelope).connect(volume);
  engine.start(playAt);
  engine.stop(playAt + seconds - .22);
}

const impactNotes: Record<RaceImpactKind, [number, number, number][]> = {
  bump: [[0, 114, .15], [.04, 165, .10]],
  kick: [[0, 205, .09], [.06, 136, .10]],
  gift: [[0, 420, .11], [.06, 630, .14]],
  helmet: [[0, 233, .11], [.06, 294, .12]],
  sandal: [[0, 350, .07], [.04, 260, .10]],
  pinecone: [[0, 220, .09], [.05, 175, .11]],
  water: [[0, 690, .07], [.05, 370, .16]],
  pedestrian: [[0, 554, .11], [.09, 740, .17]],
  animal: [[0, 310, .09], [.06, 165, .18]],
};

export function soundRaceImpact(audio: RaceAudio | null, kind: RaceImpactKind) {
  if (audio?.context.state === "running") playNotes(audio, impactNotes[kind]);
}

export function soundRaceFinish(audio: RaceAudio | null) {
  if (!audio) return;
  playNotes(audio, [[0, 523, .22], [.14, 659, .22], [.28, 784, .24], [.42, 1047, .56]]);
}
