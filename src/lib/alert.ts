let audio: AudioContext | null = null;

/** A short buzz where the browser supports it. iPhones ignore this, so every tap also moves on screen. */
export function buzz(pattern: number | number[] = 12) {
  navigator.vibrate?.(pattern);
}

/** Browsers only allow sound that was unlocked by a tap, so call this when a timer starts. */
export function unlockSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    // No sound support. The screen and the buzz still announce the end.
  }
}

/** Three soft rising notes. */
export function chime() {
  buzz([180, 90, 180]);
  if (!audio || audio.state !== 'running') return;
  for (const [i, frequency] of [523, 659, 784].entries()) {
    const start = audio.currentTime + i * 0.22;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.18, start + 0.03);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.9);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 1);
  }
}
