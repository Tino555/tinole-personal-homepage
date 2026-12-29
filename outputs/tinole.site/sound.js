'use strict';
// A tiny sequencer. Chords, tempo and melody change with the landscape.
const sound = (() => {
  const music = [
    { step: 0.385, bass: [48, 43, 45, 41, 48, 47, 45, 41], notes: [72, 76, 79, 83, 84, 88, 91] },
    { step: 0.32, bass: [50, 47, 43, 45, 50, 42, 43, 45], notes: [69, 71, 74, 76, 78, 81, 86] },
    { step: 0.46, bass: [45, 41, 48, 43, 45, 41, 48, 43], notes: [69, 72, 74, 76, 79, 81, 84] },
  ];
  const melody = [
    2,
    4,
    5,
    null,
    4,
    null,
    3,
    2,
    1,
    null,
    2,
    3,
    null,
    1,
    0,
    null,
    2,
    4,
    6,
    null,
    5,
    4,
    null,
    2,
    1,
    null,
    0,
    null,
    null,
    2,
    1,
    null,
  ];
  let audio,
    master,
    delay,
    index = 0,
    beat = 0,
    when = 0,
    playing = false;
  function voice(note, at, length, volume, type = 'sine') {
    const osc = audio.createOscillator(),
      gain = audio.createGain();
    osc.type = type;
    osc.frequency.value = 440 * 2 ** ((note - 69) / 12);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.022);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain);
    gain.connect(master);
    gain.connect(delay);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }
  function schedule() {
    if (!playing || audio.state !== 'running') return;
    const piece = music[index];
    when = Math.max(when, audio.currentTime);
    while (when < audio.currentTime + 0.15) {
      const bar = Math.floor(beat / 8),
        step = beat % 8,
        bass = piece.bass[bar];
      if (!step) {
        voice(bass - 12, when, piece.step * 11, 0.12);
        voice(bass, when, piece.step * 9, 0.043, 'triangle');
        voice(bass + 7, when + 0.03, piece.step * 8, 0.055);
      }
      if (step === 4) voice(bass + 12, when, 1.7, 0.055);
      const m = melody[beat % 32];
      if (m !== null) {
        const note = piece.notes[bar < 4 ? m : Math.max(0, m - 1)];
        voice(note, when, 1.86, 0.065);
        voice(note + 12, when, 0.58, 0.012, 'triangle');
      }
      when += piece.step;
      beat = (beat + 1) % 64;
    }
  }
  function initialize() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    audio = new Audio();
    master = audio.createGain();
    master.gain.value = 0;
    master.connect(audio.destination);
    delay = audio.createDelay();
    delay.delayTime.value = 0.49;
    const echo = audio.createGain();
    echo.gain.value = 0.23;
    delay.connect(echo);
    echo.connect(master);
    echo.connect(delay);
    setInterval(schedule, 75);
    document.addEventListener('visibilitychange', () => {
      if (!playing) return;
      if (document.hidden) audio.suspend();
      else audio.resume();
    });
  }
  async function toggle() {
    if (!audio) initialize();
    if (!playing) await audio.resume();
    playing = !playing;
    master.gain.setTargetAtTime(playing ? 0.7 : 0, audio.currentTime, 0.055);
    if (!playing)
      setTimeout(() => {
        if (!playing) audio.suspend();
      }, 360);
    else {
      when = audio.currentTime;
      beat = 0;
      schedule();
    }
    return playing;
  }
  function chime(notes) {
    if (!playing) return;
    notes.forEach((note, i) => voice(note, audio.currentTime + 0.092 * i, 0.67, 0.086));
  }
  return {
    toggle,
    chime,
    scene(i) {
      index = i % music.length;
      beat = 0;
      if (playing) when = audio.currentTime + 0.14;
    },
  };
})();
