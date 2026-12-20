// Procedural WebAudio: engine thrum tied to throttle, rain hiss that
// rises inside the shaft, hail ticks on the skin, distant thunder after
// each lightning strike, and a soft chime when a probe threads the ring.
// No audio files, no network.
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, rainGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    const master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    engine = ctx.createOscillator(); engine.type = "sawtooth"; engine.frequency.value = 62;
    const engineFilter = ctx.createBiquadFilter(); engineFilter.type = "lowpass"; engineFilter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
    engine.connect(engineFilter).connect(engineGain).connect(master);
    engine.start();
    // Looped noise buffer for rain and hail wash.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.04 * white) / 1.04; data[i] = last * 3.2; }
    const rain = ctx.createBufferSource(); rain.buffer = buffer; rain.loop = true;
    const rainFilter = ctx.createBiquadFilter(); rainFilter.type = "bandpass"; rainFilter.frequency.value = 1800;
    rainGain = ctx.createGain(); rainGain.gain.value = 0.0;
    rain.connect(rainFilter).connect(rainGain).connect(master);
    rain.start();
    ctx._master = master;
    return true;
  }

  function blip(freq, dur, type = "sine", gain = 0.16) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g).connect(ctx._master);
    osc.start(); osc.stop(ctx.currentTime + dur);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    update(state) {
      if (!ctx || muted) return;
      const p = state.plane;
      engine.frequency.value = 52 + p.throttle * 58 + p.spd * 0.12;
      engineGain.gain.value = state.status === "flying" ? 0.045 + p.throttle * 0.05 : 0.012;
      rainGain.gain.value = state.inHail * 0.22 + state.gust * 0.05;
    },
    event(name) {
      if (!ctx || muted) return;
      if (name === "drop") blip(320, 0.18, "triangle", 0.12);
      else if (name === "hit") { blip(880, 0.22); setTimeout(() => blip(1320, 0.3), 110); }
      else if (name === "miss") blip(196, 0.3, "triangle", 0.12);
      else if (name === "hailhit") blip(2400 + Math.random() * 900, 0.05, "square", 0.028);
      else if (name === "win") { blip(660, 0.25); setTimeout(() => blip(990, 0.4), 150); }
      else if (name === "crash" || name === "lose") blip(98, 0.7, "sawtooth", 0.14);
      else if (name === "thunder") {
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = "sine"; osc.frequency.setValueAtTime(64, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(34, ctx.currentTime + 1.6);
        g.gain.setValueAtTime(0.2, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.8);
        osc.connect(g).connect(ctx._master); osc.start(); osc.stop(ctx.currentTime + 1.9);
      }
    },
  };
}
