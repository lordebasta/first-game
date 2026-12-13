// Original soundscape. The repeating notes are intentionally sparse so the diary stays quiet.
const progression = [
  [55, 110, 164.81, 261.63],
  [55, 130.81, 174.61, 246.94],
  [49, 98, 146.83, 220],
  [55, 123.47, 164.81, 233.08],
];
let context;
let master;
let timer;
let nextChord = 0;
let step = 0;

function tone(hertz, begin, duration, level, attack, type = 'sine') {
  const source = context.createOscillator();
  const envelope = context.createGain();
  source.type = type;
  source.frequency.value = hertz;
  envelope.gain.setValueAtTime(0.0001, begin);
  envelope.gain.exponentialRampToValueAtTime(level, begin + attack);
  envelope.gain.exponentialRampToValueAtTime(0.0001, begin + duration);
  source.connect(envelope).connect(master);
  source.start(begin);
  source.stop(begin + duration);
}

function schedule() {
  while (nextChord <= context.currentTime + 1.5) {
    for (const [index, note] of progression[step].entries()) {
      tone(note, nextChord + index * 0.28, 12 - index, [0.048, 0.026, 0.014, 0.009][index], 2.4);
    }
    tone(progression[step][2] * 2, nextChord + 3.2, 4, .011, .09, 'triangle');
    step = (step + 1) % progression.length;
    nextChord += 9;
  }
}

export const audio = {
  async toggle() {
    if (timer) {
      clearInterval(timer);
      timer = undefined;
      master.gain.setTargetAtTime(0, context.currentTime, .14);
      return false;
    }
    try {
      context ??= new AudioContext();
      await context.resume();
      master = context.createGain();
      master.gain.value = 0.72;
      master.connect(context.destination);
      step = 0;
      nextChord = context.currentTime + .06;
      schedule();
      timer = setInterval(schedule, 1000);
      return true;
    } catch {
      return false;
    }
  },

  notice() {
    if (!timer) return;
    const begin = context.currentTime + .025;
    tone(392, begin, .43, .033, .018, 'triangle');
    tone(523.25, begin + .11, .38, .018, .024);
  },
};
