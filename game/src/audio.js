// Tiny synthesized sound effects (WebAudio, no files): a pluck when a syllable lands right, a
// low buzz when it lands wrong, a little arpeggio when a word is finished, a sigh on timeout.
export function createAudio() {
  let context = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (AudioContext === undefined) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function tone(frequency, start, duration, type, gain) {
    const audio = ensure();
    if (audio === null) return;
    try {
      const oscillator = audio.createOscillator();
      const envelope = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      envelope.gain.setValueAtTime(0.0001, audio.currentTime + start);
      envelope.gain.exponentialRampToValueAtTime(gain, audio.currentTime + start + 0.02);
      envelope.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + start + duration);
      oscillator.connect(envelope).connect(audio.destination);
      oscillator.start(audio.currentTime + start);
      oscillator.stop(audio.currentTime + start + duration + 0.05);
    } catch {
      // Sound is garnish: a failure here never stops the game.
    }
  }

  return {
    unlock() {
      const audio = ensure();
      if (audio !== null && audio.state === 'suspended') audio.resume().catch(() => {});
    },
    catch() {
      tone(660, 0, 0.12, 'sine', 0.12);
      tone(990, 0.05, 0.14, 'sine', 0.08);
    },
    wrong() {
      tone(160, 0, 0.25, 'sawtooth', 0.07);
    },
    solved() {
      tone(523, 0, 0.14, 'sine', 0.12);
      tone(659, 0.1, 0.14, 'sine', 0.12);
      tone(784, 0.2, 0.22, 'sine', 0.12);
    },
    timeout() {
      tone(330, 0, 0.3, 'triangle', 0.08);
      tone(220, 0.15, 0.35, 'triangle', 0.08);
    },
  };
}
