'use strict';
/* DeepFake Hunter: face detection (face-api, runs locally) plus image and timing measurements. */
const Face = (() => {
  let loading = null;
  function load() {
    if (!loading) {
      loading = (async () => {
        await faceapi.tf.ready();
        await faceapi.nets.tinyFaceDetector.loadFromUri('vendor/models');
        await faceapi.nets.faceLandmark68Net.loadFromUri('vendor/models');
      })().catch(e => { loading = null; throw new Error('Could not load the face model. Open the site through a web server or Netlify, not as a local file. ' + e.message); });
    }
    return loading;
  }
  const options = () => new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: .4 });

  function toCanvas(source, sw, sh) {
    const k = Math.min(1, 640 / Math.max(sw, sh));
    const c = document.createElement('canvas');
    c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    c.getContext('2d', { willReadFrequently: true }).drawImage(source, 0, 0, c.width, c.height);
    return c;
  }

  /* Laplacian spread = amount of fine detail. Also returns mean brightness and colour. */
  function stats(img, x0, y0, x1, y1, skip) {
    const { data, width, height } = img;
    const lum = (x, y) => { const i = (y * width + x) * 4; return .299 * data[i] + .587 * data[i + 1] + .114 * data[i + 2]; };
    let n = 0, sum = 0, sq = 0, l = 0, cb = 0, cr = 0;
    for (let y = Math.max(1, y0 | 0); y < Math.min(height - 1, y1 | 0); y++) {
      for (let x = Math.max(1, x0 | 0); x < Math.min(width - 1, x1 | 0); x++) {
        if (skip && x >= skip.x && x <= skip.x + skip.width && y >= skip.y && y <= skip.y + skip.height) continue;
        const v = lum(x, y);
        const d = 4 * v - lum(x - 1, y) - lum(x + 1, y) - lum(x, y - 1) - lum(x, y + 1);
        const i = (y * width + x) * 4;
        n++; sum += d; sq += d * d; l += v;
        cb += -.169 * data[i] - .331 * data[i + 1] + .5 * data[i + 2];
        cr += .5 * data[i] - .419 * data[i + 1] - .081 * data[i + 2];
      }
    }
    if (n < 20) return null;
    return { detail: Math.sqrt(Math.max(0, sq / n - (sum / n) ** 2)), lum: l / n, cb: cb / n, cr: cr / n };
  }

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const centre = pts => ({ x: mean(pts.map(p => p.x)), y: mean(pts.map(p => p.y)) });

  function geometry(p) {
    const eye = e => (dist(e[1], e[5]) + dist(e[2], e[4])) / (2 * dist(e[0], e[3]));
    const le = p.slice(36, 42), re = p.slice(42, 48);
    const c1 = centre(le), c2 = centre(re);
    const mid = centre([c1, c2]), span = dist(c1, c2) || 1, ang = Math.atan2(c2.y - c1.y, c2.x - c1.x);
    /* Face shape with position, size and tilt removed, so only warping remains. */
    const shape = [27, 30, 36, 39, 42, 45, 31, 35].map(i => {
      const x = p[i].x - mid.x, y = p[i].y - mid.y;
      return { x: (x * Math.cos(ang) + y * Math.sin(ang)) / span, y: (y * Math.cos(ang) - x * Math.sin(ang)) / span };
    });
    return {
      ear: (eye(le) + eye(re)) / 2,
      yaw: (p[30].x - p[0].x) / ((p[16].x - p[0].x) || 1),
      mouth: dist(p[62], p[66]) / (dist(p[60], p[64]) || 1),
      shape
    };
  }

  async function analyseFrame(canvas) {
    const found = await faceapi.detectAllFaces(canvas, options()).withFaceLandmarks();
    if (!found.length) return { faces: 0 };
    const main = found.reduce((a, b) => b.detection.box.area > a.detection.box.area ? b : a);
    const box = main.detection.box, p = main.landmarks.positions;
    const img = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    const { x, y, width: bw, height: bh } = box;
    const face = stats(img, x + bw * .15, y + bh * .15, x + bw * .85, y + bh * .85);
    const around = stats(img, x - bw * .4, y - bh * .3, x + bw * 1.4, y + bh * 1.3, box);
    const r = bw * .08;
    const patch = i => stats(img, p[i].x - r, p[i].y - r, p[i].x + r, p[i].y + r);
    const mix = (i, j) => ({ x: (p[i].x + p[j].x) / 2, y: (p[i].y + p[j].y) / 2 });
    const cheek = c => stats(img, c.x - r, c.y - r, c.x + r, c.y + r);
    return {
      faces: found.length, box, points: p, score: main.detection.score, face, around,
      left: cheek(mix(2, 31)), right: cheek(mix(14, 35)), nose: patch(29),
      geo: geometry(p)
    };
  }

  function thumbnail(canvas, f) {
    const c = document.createElement('canvas');
    c.width = 300; c.height = Math.round(300 * canvas.height / canvas.width);
    const g = c.getContext('2d'), k = 300 / canvas.width;
    g.drawImage(canvas, 0, 0, c.width, c.height);
    g.fillStyle = g.strokeStyle = '#22d3ee';
    g.strokeRect(f.box.x * k, f.box.y * k, f.box.width * k, f.box.height * k);
    f.points.forEach(p => g.fillRect(p.x * k - 1, p.y * k - 1, 2, 2));
    return c.toDataURL('image/jpeg', .7);
  }

  function spatialChecks(frames) {
    const ratio = median(frames.filter(f => f.face && f.around).map(f => (f.face.detail + 1) / (f.around.detail + 1)));
    const texture = median(frames.flatMap(f => [f.left, f.right].filter(Boolean).map(s => s.detail)));
    const tone = median(frames.filter(f => f.left && f.right && f.nose).map(f => {
      const d = s => Math.hypot(s.cb - f.nose.cb, s.cr - f.nose.cr);
      return (d(f.left) + d(f.right)) / 2;
    }));
    return [
      { name: 'Face vs surroundings sharpness', weight: 25, severity: ratio ? Math.max(ramp(ratio, .7, .3), ramp(ratio, 3.5, 7)) : 0,
        detail: `Detail ratio ${ratio.toFixed(2)}. A pasted or regenerated face is often much softer or sharper than the rest of the picture. Background blur can also cause this.` },
      { name: 'Skin texture', weight: 20, severity: ramp(texture, 6, 2),
        detail: `Cheek texture ${texture.toFixed(1)}. Very smooth skin can mean generation or heavy filtering.` },
      { name: 'Skin colour consistency', weight: 15, severity: ramp(tone, 12, 26),
        detail: `Colour gap ${tone.toFixed(1)} between cheeks and nose. Large gaps can mean blending or uneven light.` }
    ];
  }

  function blinkCount(ears) {
    const open = median(ears);
    let count = 0, closed = false;
    for (const e of ears) {
      if (!closed && e < open * .75) { count++; closed = true; }
      else if (closed && e > open * .88) closed = false;
    }
    return count;
  }

  function temporalChecks(all, seconds) {
    const seen = all.filter(f => f.faces);
    const jitter = [], flicker = [];
    for (let i = 1; i < all.length; i++) {
      const a = all[i - 1], b = all[i];
      if (!a.faces || !b.faces) continue;
      if (Math.abs(a.geo.yaw - b.geo.yaw) < .05)
        jitter.push(mean(b.geo.shape.map((q, k) => dist(q, a.geo.shape[k]))));
      if (a.face && b.face && a.around && b.around)
        flicker.push(Math.abs((b.face.lum - a.face.lum) - (b.around.lum - a.around.lum)));
    }
    const j = median(jitter), fl = mean(flicker), blinks = blinkCount(seen.map(f => f.geo.ear));
    const present = seen.length / all.length;
    const multi = seen.filter(f => f.faces > 1).length / seen.length;
    return [
      { name: 'Face shape stability', weight: 25, severity: ramp(j, .035, .08),
        detail: `Frame-to-frame warping ${(j * 100).toFixed(1)}%. Face swaps often wobble around eyes and nose.` },
      { name: 'Lighting flicker on face', weight: 15, severity: ramp(fl, 4, 12),
        detail: `Face brightness changes ${fl.toFixed(1)} levels differently from the background.` },
      { name: 'Natural blinking', weight: 15, severity: seconds >= 8 && blinks === 0 ? .8 : 0,
        detail: `${blinks} blink(s) seen in ${seconds.toFixed(1)} s. ${seconds < 8 ? 'Clip is too short to judge blinking.' : 'People normally blink every few seconds.'}` },
      { name: 'KYC framing: face visible', weight: 20, severity: ramp(present, .9, .5),
        detail: `A face was found in ${Math.round(present * 100)}% of frames.` },
      { name: 'KYC framing: single person', weight: 20, severity: ramp(multi, .02, .3),
        detail: `More than one face in ${Math.round(multi * 100)}% of frames.` }
    ];
  }

  async function analyseImage(img, name) {
    await load();
    const canvas = toCanvas(img, img.naturalWidth, img.naturalHeight);
    const f = await analyseFrame(canvas);
    if (!f.faces) return { score: null, reason: 'No face found. Use a clear, front-facing picture.', source: name };
    const checks = spatialChecks([f]);
    checks.push({ name: 'Faces in picture', weight: 10, severity: f.faces > 1 ? .7 : 0, detail: `${f.faces} face(s) found. The largest was analysed.` });
    checks.push({ name: 'Image size', weight: 10, severity: ramp(f.box.width, 110, 50), detail: `Face is ${Math.round(f.box.width)} px wide. Small faces make every check less reliable.` });
    return { score: authenticity(checks), checks, source: name, thumbs: [thumbnail(canvas, f)] };
  }

  const once = (el, ev) => new Promise((ok, no) => {
    const t = setTimeout(() => done(no, new Error('Video took too long to read.')), 10000);
    const done = (fn, v) => { clearTimeout(t); el.removeEventListener(ev, good); el.removeEventListener('error', bad); fn(v); };
    const good = () => done(ok), bad = () => done(no, new Error('This video format cannot be played here. Try MP4 or WEBM.'));
    el.addEventListener(ev, good); el.addEventListener('error', bad);
  });

  async function analyseVideo(url, name, onProgress) {
    await load();
    const v = document.createElement('video');
    v.muted = true; v.preload = 'auto'; v.playsInline = true;
    const ready = once(v, 'loadeddata');
    v.src = url; v.load();
    await ready;
    if (!isFinite(v.duration)) {            // some recorded WEBM files do not store a duration
      const s = once(v, 'seeked'); v.currentTime = 1e7; await s;
    }
    const seconds = Math.min(15, isFinite(v.duration) ? v.duration : v.currentTime);
    if (!v.videoWidth || !(seconds > 0)) throw new Error('No video picture found in this file.');
    const total = Math.max(2, Math.min(120, Math.floor(seconds * 8)));
    const frames = [], thumbs = [];
    for (let i = 0; i < total; i++) {
      const seeked = once(v, 'seeked');
      v.currentTime = (i + .5) * seconds / total;
      await seeked;
      const canvas = toCanvas(v, v.videoWidth, v.videoHeight);
      const f = await analyseFrame(canvas);
      frames.push(f);
      if (f.faces && thumbs.length < 4 && i >= thumbs.length * total / 4) thumbs.push(thumbnail(canvas, f));
      onProgress(Math.round((i + 1) / total * 100));
    }
    const seen = frames.filter(f => f.faces);
    if (seen.length < 2) return { score: null, reason: 'No face found in most frames.', source: name };
    const checks = [...spatialChecks(seen), ...temporalChecks(frames, seconds)];
    return { score: authenticity(checks), checks, source: name, thumbs };
  }

  return { load, toCanvas, analyseFrame, analyseImage, analyseVideo, thumbnail, spatialChecks };
})();

/* Live challenge-response check through the camera. */
const Kyc = (() => {
  const tasks = {
    blink: 'Blink your eyes slowly',
    left: 'Turn your head to YOUR LEFT',
    right: 'Turn your head to YOUR RIGHT',
    mouth: 'Open your mouth wide'
  };
  let stream = null, run = 0;

  function stop() {
    run++;
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null;
  }

  async function start(video, say) {
    stop();
    const me = run;
    say('Loading face model…');
    await Face.load();
    if (!navigator.mediaDevices) throw new Error('Camera needs https or localhost.');
    const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    if (me !== run) { media.getTracks().forEach(t => t.stop()); return null; }
    stream = media;
    video.srcObject = stream; video.hidden = false;
    await video.play();

    const order = Object.keys(tasks).map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(a => a[1]).slice(0, 3);
    const done = [], frames = [], thumbs = [];
    let checked = 0, crowded = 0;

    const look = async () => {
      await sleep(60);
      const canvas = Face.toCanvas(video, video.videoWidth, video.videoHeight);
      const f = await Face.analyseFrame(canvas);
      checked++;
      if (f.faces > 1) crowded++;
      return [canvas, f];
    };

    for (const [n, task] of order.entries()) {
      const step = `Step ${n + 1} of ${order.length}: `;
      /* First return to a neutral pose, and record what "eyes open" looks like. */
      const open = [];
      let until = Date.now() + 8000;
      while (me === run && open.length < 5 && Date.now() < until) {
        say('Look straight at the camera…');
        const [canvas, f] = await look();
        if (f.faces === 1 && Math.abs(f.geo.yaw - .5) < .13 && f.geo.mouth < .4) {
          open.push(f.geo.ear); frames.push(f);
          if (thumbs.length <= n) thumbs.push(Face.thumbnail(canvas, f));
        }
      }
      const base = median(open);
      let passed = false;
      until = Date.now() + 9000;
      while (me === run && base && !passed && Date.now() < until) {
        say(step + tasks[task]);
        const [, f] = await look();
        if (f.faces !== 1) continue;
        const g = f.geo;
        passed = task === 'blink' ? g.ear < base * .78 : task === 'left' ? g.yaw > .66 : task === 'right' ? g.yaw < .34 : g.mouth > .45;
      }
      if (me !== run) return null;
      done.push({ task, passed });
      say(passed ? '✅ Good' : '❌ Not detected');
      await sleep(700);
    }
    stop();

    if (!frames.length) return { score: null, reason: 'No steady front-facing face was seen. Improve the light and try again.', source: 'Live camera' };
    const checks = done.map(d => ({ name: `Challenge: ${tasks[d.task]}`, weight: 25, severity: d.passed ? 0 : 1, detail: d.passed ? 'Performed on request.' : 'Not detected within the time limit.' }));
    checks.push({ name: 'Only one person', weight: 20, severity: ramp(crowded / checked, .02, .25), detail: `Extra faces in ${Math.round(crowded / checked * 100)}% of checks.` });
    checks.push(...Face.spatialChecks(frames).map(c => ({ ...c, weight: c.weight / 2 })));
    return { score: authenticity(checks), checks, source: 'Live camera', thumbs };
  }

  return { start, stop };
})();
