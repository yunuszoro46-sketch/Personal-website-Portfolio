/** Easy on the ears: every song passes here. Sharp highs are softened and sudden loud parts are held down, before the volume. */
export function comfort(c: BaseAudioContext): { in: AudioNode; out: GainNode } {
  const air = c.createBiquadFilter(), hold = c.createDynamicsCompressor(), out = c.createGain();
  air.type = 'highshelf'; air.frequency.value = 5200; air.gain.value = -4;
  hold.threshold.value = -24; hold.knee.value = 18; hold.ratio.value = 4; hold.attack.value = 0.02; hold.release.value = 0.6;
  // The browser makes a held sound louder again by itself; this takes that back
  const even = c.createGain(); even.gain.value = 0.72;
  air.connect(hold).connect(even).connect(out); return { in: air, out };
}
