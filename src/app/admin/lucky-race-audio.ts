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
  playNotes(audio, [[0, 392, .12], [.14, 523, .12], [.28, 784, .24]]);
  const { context, volume } = audio;
  const playAt = context.currentTime + .25;
  const engine = context.createOscillator();
  const envelope = context.createGain();
  const filter = context.createBiquadFilter();
  engine.type = "sawtooth";
  filter.type = "lowpass";
  filter.frequency.value = 215;
  engine.frequency.setValueAtTime(52, playAt);
  engine.frequency.linearRampToValueAtTime(96, playAt + seconds * .6);
  engine.frequency.linearRampToValueAtTime(63, playAt + seconds - .35);
  envelope.gain.setValueAtTime(.001, playAt);
  envelope.gain.linearRampToValueAtTime(.052, playAt + .35);
  envelope.gain.exponentialRampToValueAtTime(.001, playAt + seconds - .25);
  engine.connect(filter).connect(envelope).connect(volume);
  engine.start(playAt);
  engine.stop(playAt + seconds - .22);
}

export function soundRaceFinish(audio: RaceAudio | null) {
  if (!audio) return;
  playNotes(audio, [[0, 523, .22], [.14, 659, .22], [.28, 784, .24], [.42, 1047, .56]]);
}
