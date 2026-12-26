'use strict';
/* VoiceGuard: acoustic measurements and scam-phrase detection, all in the browser. */
const Voice = (() => {
  const RATE = 16000, SIZE = 640, HOP = 160;   // 40 ms frames every 10 ms

  async function decode(blob) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    try { return await ctx.decodeAudioData(await blob.arrayBuffer()); }
    catch { throw new Error('No readable audio in this file. Try WAV or MP3.'); }
    finally { ctx.close(); }
  }

  async function resample(buf) {
    const length = Math.ceil(Math.min(buf.duration, 60) * RATE);
    const off = new OfflineAudioContext(1, length, RATE);
    const src = off.createBufferSource();
    src.buffer = buf; src.connect(off.destination); src.start();
    return (await off.startRendering()).getChannelData(0);
  }

  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const a = -2 * Math.PI / len;
      for (let i = 0; i < n; i += len) {
        for (let k = 0; k < len / 2; k++) {
          const c = Math.cos(a * k), s = Math.sin(a * k), p = i + k, q = p + len / 2;
          const tr = re[q] * c - im[q] * s, ti = re[q] * s + im[q] * c;
          re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
        }
      }
    }
  }

  /* Power spectrum of one Hann-windowed block. */
  function spectrum(x, start, n) {
    const re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = (x[start + i] || 0) * (.5 - .5 * Math.cos(2 * Math.PI * i / (n - 1)));
    fft(re, im);
    return Float64Array.from({ length: n / 2 }, (_, i) => re[i] * re[i] + im[i] * im[i]);
  }

  /* Highest frequency below which 99.5% of the energy sits, using the loudest parts. */
  function bandwidth(data, rate) {
    const n = 2048, total = new Float64Array(n / 2);
    for (let s = 0; s + n < Math.min(data.length, rate * 60); s += n) {
      spectrum(data, s, n).forEach((v, i) => { total[i] += v; });
    }
    const sum = total.reduce((a, b) => a + b, 0);
    let acc = 0;
    for (let i = 0; i < total.length; i++) { acc += total[i]; if (acc >= sum * .995) return i * rate / n; }
    return rate / 2;
  }

  function pitchOf(x, start) {
    const lo = Math.floor(RATE / 400), hi = Math.ceil(RATE / 60), n = SIZE - hi;
    const r = new Float64Array(hi + 2);
    let e0 = 0;
    for (let i = 0; i < n; i++) e0 += x[start + i] ** 2;
    let best = 0;
    for (let lag = lo; lag <= hi; lag++) {
      let xy = 0, e1 = 0;
      for (let i = 0; i < n; i++) { const b = x[start + i + lag]; xy += x[start + i] * b; e1 += b * b; }
      r[lag] = xy / (Math.sqrt(e0 * e1) || 1);
      if (r[lag] > best) best = r[lag];
    }
    if (best < .55) return null;
    for (let lag = lo + 1; lag < hi; lag++) {        // first strong peak avoids octave errors
      if (r[lag] >= best * .9 && r[lag] >= r[lag - 1] && r[lag] >= r[lag + 1]) {
        const d = r[lag - 1] - 2 * r[lag] + r[lag + 1];
        const shift = d ? .5 * (r[lag - 1] - r[lag + 1]) / d : 0;
        return RATE / (lag + shift);
      }
    }
    return null;
  }

  /* Rough voice colour: average log energy in mel bands, turned into cepstral values. */
  function timbre(x, starts) {
    const bands = 24, n = 1024;
    const mel = f => 2595 * Math.log10(1 + f / 700), inv = m => 700 * (10 ** (m / 2595) - 1);
    const edges = Array.from({ length: bands + 2 }, (_, i) => Math.round(inv(mel(100) + i * (mel(7000) - mel(100)) / (bands + 1)) * n / RATE));
    const avg = new Array(bands).fill(0);
    const step = Math.max(1, Math.floor(starts.length / 300));
    let count = 0;
    for (let k = 0; k < starts.length; k += step) {
      const p = spectrum(x, starts[k], n);
      for (let b = 0; b < bands; b++) {
        let e = 0;
        for (let i = edges[b]; i <= edges[b + 2]; i++) e += p[i] || 0;
        avg[b] += Math.log(e + 1e-10);
      }
      count++;
    }
    return Array.from({ length: 12 }, (_, c) => avg.reduce((s, v, b) => s + v / count * Math.cos(Math.PI * (c + 1) * (b + .5) / bands), 0));
  }

  async function measure(blob) {
    const buf = await decode(blob);
    if (buf.duration < 1) throw new Error('Recording is too short.');
    const x = await resample(buf);
    const rms = [];
    for (let s = 0; s + SIZE <= x.length; s += HOP) {
      let e = 0;
      for (let i = 0; i < SIZE; i++) e += x[s + i] ** 2;
      rms.push(Math.sqrt(e / SIZE));
    }
    const sorted = [...rms].sort((a, b) => a - b);
    const loud = sorted[Math.floor(sorted.length * .95)] || 0;
    const floor = sorted[Math.floor(sorted.length * .05)] || 0;
    const gate = Math.max(.004, loud * .1);

    const pitch = [], starts = [], jit = [], shim = [], pauses = [];
    let prev = null, silent = 0, spoke = false;
    for (let k = 0; k < rms.length; k++) {
      if (rms[k] < gate) { silent++; prev = null; continue; }
      if (spoke && silent >= 15) pauses.push(silent / 100);
      silent = 0; spoke = true;
      const f = pitchOf(x, k * HOP);
      if (!f) { prev = null; continue; }
      pitch.push(f); starts.push(k * HOP);
      if (prev && Math.abs(f - prev.f) / prev.f < .2) {
        jit.push(Math.abs(1 / f - 1 / prev.f) * prev.f);
        shim.push(Math.abs(rms[k] - prev.a) / prev.a);
      }
      prev = { f, a: rms[k] };
      if (k % 200 === 0) await sleep(0);           // keep the page responsive
    }
    const mid = median(pitch);
    const tones = pitch.map(f => 12 * Math.log2(f / mid)).filter(t => Math.abs(t) < 12);
    return {
      duration: buf.duration, voiced: pitch.length / 100, pitch: mid, spread: std(tones),
      jitter: median(jit), shimmer: median(shim), pauses,
      floorDb: 20 * Math.log10(floor + 1e-9), band: bandwidth(buf.getChannelData(0), buf.sampleRate),
      rate: buf.sampleRate, timbre: starts.length ? timbre(x, starts) : null
    };
  }

  function score(m, name) {
    if (m.voiced < 2) return { score: null, reason: 'Less than 2 seconds of clear voiced speech was found. Use a longer, louder recording.', source: name };
    const pauseCv = m.pauses.length >= 4 ? std(m.pauses) / mean(m.pauses) : null;
    const checks = [
      { name: 'Pitch variation', weight: 25, severity: ramp(m.spread, 1.8, .6),
        detail: `${m.spread.toFixed(1)} semitones around ${Math.round(m.pitch)} Hz. A very flat delivery can indicate synthesis or reading.` },
      { name: 'Micro pitch jitter', weight: 20, severity: ramp(m.jitter, .007, .002),
        detail: `${(m.jitter * 100).toFixed(2)}%. Human vocal cords are never perfectly steady.` },
      { name: 'Loudness shimmer', weight: 15, severity: ramp(m.shimmer, .045, .015),
        detail: `${(m.shimmer * 100).toFixed(1)}%. Unusually smooth loudness can indicate generated audio.` },
      { name: 'Background noise', weight: 15, severity: ramp(m.floorDb, -70, -90),
        detail: `Quietest parts at ${Math.round(m.floorDb)} dB. Perfect digital silence is unusual in a real room, though noise removal also causes it.` },
      { name: 'Frequency range', weight: 10, severity: m.rate >= 32000 ? ramp(m.band, 7000, 3500) : 0,
        detail: `Most energy is below ${(m.band / 1000).toFixed(1)} kHz. Some voice generators and all phone calls cut high frequencies.` },
      { name: 'Pause rhythm', weight: 15, severity: pauseCv === null ? 0 : ramp(pauseCv, .35, .1),
        detail: pauseCv === null ? 'Too few pauses to judge.' : `Pause length variation ${pauseCv.toFixed(2)}. Very evenly spaced pauses can be machine-like.` }
    ];
    return { score: authenticity(checks), checks, source: `${name} (${m.duration.toFixed(1)} s)` };
  }

  function compare(a, b) {
    if (!a.timbre || !b.timbre || a.voiced < 2 || b.voiced < 2) return null;
    const gap = Math.sqrt(mean(a.timbre.map((v, i) => (v - b.timbre[i]) ** 2)));
    const semis = Math.abs(12 * Math.log2(a.pitch / b.pitch));
    const severity = Math.max(ramp(gap, 1.5, 4), ramp(semis, 3, 7));
    return { name: 'Match with genuine sample', weight: 30, severity,
      detail: `Voice colour gap ${gap.toFixed(1)}, pitch gap ${semis.toFixed(1)} semitones. A rough comparison: a good clone can match, and a different microphone can cause a gap.` };
  }

  const RULES = [
    ['Asks for OTP, PIN or password', 35, /\b(otp|one[- ]time pass\w*|pin|cvv|password|passcode|verification code)\b/gi],
    ['Asks for money or payment', 25, /\b(send|transfer|pay|deposit)\b[^.?!]{0,40}(money|amount|rupees|rs\.?|₹|\$|fee|fine|funds)|\b(upi|gift ?cards?|bitcoin|crypto)\b/gi],
    ['Creates urgency', 15, /\b(urgent(ly)?|immediately|right now|within \d+ (minutes?|hours?)|last chance|hurry|jaldi|turant|ventane)\b/gi],
    ['Threatens a penalty', 20, /\b(blocked|suspended|arrest(ed)?|legal action|police|court|penalty|deactivated|seized|digital arrest)\b/gi],
    ['Claims authority or family identity', 15, /\b(bank|manager|officer|customs|cbi|rbi|income tax|courier|customer care|your (son|daughter|boss)|it'?s me|this is (mom|dad))\b/gi],
    ['Asks for secrecy', 20, /\b(don'?t tell|do not tell|keep (this|it) (secret|between us)|do not disconnect|don'?t hang up)\b/gi],
    ['Asks to install or click', 20, /\b(anydesk|teamviewer|screen shar\w*|install (the|this) app|click (the|this) link|apk)\b/gi],
    ['Offers a prize or refund', 15, /\b(lottery|prize|won|cashback|refund|reward)\b/gi]
  ];

  function scam(text) {
    const hits = [], spans = [];
    for (const [name, weight, re] of RULES) {
      const found = [...text.matchAll(re)];
      if (!found.length) continue;
      hits.push({ name, weight, words: [...new Set(found.map(m => m[0].toLowerCase()))] });
      found.forEach(m => spans.push([m.index, m.index + m[0].length]));
    }
    spans.sort((a, b) => a[0] - b[0]);
    let html = '', at = 0;
    for (const [s, e] of spans) {
      if (s < at) continue;
      html += esc(text.slice(at, s)) + '<mark>' + esc(text.slice(s, e)) + '</mark>';
      at = e;
    }
    return { risk: Math.min(100, hits.reduce((t, h) => t + h.weight, 0)), hits, html: html + esc(text.slice(at)) };
  }

  return { measure, score, compare, scam };
})();
