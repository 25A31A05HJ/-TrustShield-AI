'use strict';
(() => {
  const pages = ['home', 'face', 'kyc', 'voice', 'report'];
  $('who').textContent = sessionStorage.getItem('ts_user') || '';
  $('logout').onclick = () => { Kyc.stop(); sessionStorage.clear(); location.href = 'index.html'; };

  function route() {
    const page = pages.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
    pages.forEach(p => { $(p).hidden = p !== page; });
    document.querySelectorAll('nav a').forEach(a => a.classList.toggle('active', a.hash === '#' + page));
    Background.set(page);
    if (page !== 'kyc') endKyc();
    if (page === 'report') renderReport();
    window.scrollTo(0, 0);
  }

  function dropZone(zone, input, handle) {
    input.onchange = () => { if (input.files[0]) handle(input.files[0]); input.value = ''; };
    ['dragover', 'dragleave', 'drop'].forEach(type => zone.addEventListener(type, e => {
      e.preventDefault();
      zone.classList.toggle('over', type === 'dragover');
      if (type === 'drop' && e.dataTransfer.files[0]) handle(e.dataTransfer.files[0]);
    }));
  }

  /* ---------- DeepFake Hunter ---------- */
  let faceBusy = false, faceUrl = '';
  async function checkFace(file) {
    if (faceBusy) return;
    const isVideo = file.type.startsWith('video/');
    if (!isVideo && !file.type.startsWith('image/')) { $('faceStatus').textContent = 'Please choose a photo or video file.'; return; }
    faceBusy = true;
    if (faceUrl) URL.revokeObjectURL(faceUrl);
    faceUrl = URL.createObjectURL(file);
    $('faceResult').innerHTML = '';
    const el = document.createElement(isVideo ? 'video' : 'img');
    el.src = faceUrl;
    if (isVideo) el.controls = true; else { el.className = 'preview'; el.alt = 'Uploaded picture'; }
    $('facePreview').replaceChildren(el);
    $('faceStatus').textContent = 'Analysing… the first run also loads the model.';
    $('faceProg').hidden = !isVideo; $('faceProg').value = 0;
    try {
      let result;
      if (isVideo) result = await Face.analyseVideo(faceUrl, file.name, p => { $('faceProg').value = p; });
      else { await el.decode(); result = await Face.analyseImage(el, file.name); }
      Case.face = result; saveCase();
      $('faceResult').innerHTML = resultHTML('Face and video check', result);
      if (isVideo) {                       // one upload, both engines
        $('faceStatus').textContent = 'Checking the soundtrack with VoiceGuard…';
        try {
          const voice = Voice.score(await Voice.measure(file), file.name + ' soundtrack');
          Case.voice = voice; saveCase();
          $('faceResult').innerHTML += resultHTML('VoiceGuard check of the soundtrack', voice);
        } catch (e) {
          Case.voice = null; saveCase();
          $('faceResult').innerHTML += `<div class="card glass"><p class="muted">Soundtrack not checked: ${esc(e.message)}</p></div>`;
        }
      }
      $('faceStatus').innerHTML = 'Done. <a class="btn" href="#report">Open report</a>';
    } catch (e) {
      $('faceStatus').textContent = e.message || 'Could not analyse this file.';
    } finally {
      faceBusy = false; $('faceProg').hidden = true;
    }
  }

  /* ---------- Live KYC ---------- */
  function endKyc() {
    Kyc.stop();
    $('cam').hidden = true; $('kycStart').disabled = false; $('kycStop').disabled = true; $('challenge').textContent = '';
  }
  $('kycStart').onclick = async () => {
    $('kycStart').disabled = true; $('kycStop').disabled = false; $('kycResult').innerHTML = '';
    try {
      const r = await Kyc.start($('cam'), t => { $('challenge').textContent = t; });
      if (!r) return;
      endKyc();
      Case.kyc = r; saveCase();
      $('kycResult').innerHTML = resultHTML('Live KYC check', r);
    } catch (e) {
      endKyc();
      $('challenge').textContent = e.name === 'NotAllowedError' ? 'Camera permission was denied. Allow it in the browser and try again.'
        : e.name === 'NotFoundError' ? 'No camera found on this device.' : e.message;
    }
  };
  $('kycStop').onclick = endKyc;

  /* ---------- VoiceGuard ---------- */
  let lastVoice = null, reference = null, voiceUrl = '', voiceJob = 0;
  function showVoice(name) {
    const result = Voice.score(lastVoice, name);
    const match = reference && Voice.compare(lastVoice, reference);
    if (match && result.checks) { result.checks.push(match); result.score = authenticity(result.checks); }
    Case.voice = result; saveCase();
    $('voiceResult').innerHTML = resultHTML('VoiceGuard check', result);
  }
  let lastName = '';
  async function checkVoice(blob, name) {
    const job = ++voiceJob;
    lastVoice = null; lastName = name;
    $('voiceResult').innerHTML = '';
    if (voiceUrl) URL.revokeObjectURL(voiceUrl);
    voiceUrl = URL.createObjectURL(blob);
    $('player').src = voiceUrl; $('player').hidden = false;
    $('voiceStatus').textContent = 'Analysing voice…';
    try {
      const m = await Voice.measure(blob);
      if (job !== voiceJob) return;
      lastVoice = m; showVoice(name);
      $('voiceStatus').textContent = 'Done. See the result below.';
    } catch (e) { if (job === voiceJob) $('voiceStatus').textContent = e.message; }
  }
  $('refFile').onchange = async () => {
    const file = $('refFile').files[0];
    reference = null;
    if (file) {
      $('voiceStatus').textContent = 'Reading the genuine sample…';
      try { reference = await Voice.measure(file); $('voiceStatus').textContent = reference.voiced < 2 ? 'Genuine sample needs at least 2 seconds of clear speech.' : 'Genuine sample ready.'; }
      catch (e) { $('voiceStatus').textContent = e.message; }
    }
    if (lastVoice) showVoice(lastName);
  };

  let recorder = null;
  $('recBtn').onclick = async () => {
    if (recorder) { recorder.stop(); return; }
    $('recBtn').disabled = true;
    try {
      if (!navigator.mediaDevices || !window.MediaRecorder) throw new Error('Recording needs https or localhost in a current browser.');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const parts = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = e => parts.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const type = recorder.mimeType;
        recorder = null;
        $('recBtn').textContent = '🔴 Record with microphone';
        checkVoice(new Blob(parts, { type }), 'Microphone recording');
      };
      recorder.start();
      $('recBtn').textContent = '⏹ Stop and analyse';
      $('voiceStatus').textContent = 'Recording… speak for at least 5 seconds.';
    } catch (e) {
      recorder = null;
      $('voiceStatus').textContent = e.name === 'NotAllowedError' ? 'Microphone permission was denied.' : e.message;
    } finally { $('recBtn').disabled = false; }
  };

  function scriptHTML(s) {
    const cls = s.risk >= 55 ? 'poor' : s.risk >= 25 ? 'mid' : 'good';
    return `<h2 class="${cls}">Scam language risk: ${s.risk}/100</h2><p>${s.html}</p>` +
      (s.hits.length ? s.hits.map(h => `<div class="check"><strong>${esc(h.name)}</strong><span class="poor">+${h.weight}</span><p>Matched: ${esc(h.words.join(', '))}</p></div>`).join('')
        : '<p class="muted">No known scam phrases found (English and a few Hindi/Telugu words are covered).</p>');
  }
  $('scriptBtn').onclick = () => {
    const text = $('script').value.trim();
    if (!text) { $('scriptResult').innerHTML = '<p class="error">Type or paste some words first.</p>'; return; }
    Case.script = Voice.scam(text); saveCase();
    $('scriptResult').innerHTML = scriptHTML(Case.script);
  };

  /* ---------- Report ---------- */
  function combinedRisk() {
    const risks = [Case.face, Case.kyc, Case.voice].filter(r => r && r.score !== null).map(r => 100 - r.score);
    if (Case.script) risks.push(Case.script.risk);
    return risks.length ? Math.round(.7 * Math.max(...risks) + .3 * mean(risks)) : null;
  }
  function renderReport() {
    const risk = combinedRisk();
    const cls = risk >= 55 ? 'poor' : risk >= 30 ? 'mid' : 'good';
    const label = risk >= 55 ? 'High risk' : risk >= 30 ? 'Review needed' : 'Low risk';
    let html = `<div class="card glass"><h2>Identity fraud evidence report</h2><p class="muted">${esc(new Date().toLocaleString())} · Reviewer: ${esc($('who').textContent)}</p>` +
      (risk === null ? '<p>No results yet. Run a Face, Live KYC or Voice check first.</p>'
        : `<div class="score"><div class="ring ${cls}" style="--v:${risk}"><b>${risk}</b></div><div><h2 class="${cls}">${label}</h2><p class="muted">Combined fraud risk out of 100. Screening aid only, not proof.</p></div></div>`) + '</div>';
    if (Case.face) html += resultHTML('Face and video check', Case.face);
    if (Case.kyc) html += resultHTML('Live KYC check', Case.kyc);
    if (Case.voice) html += resultHTML('VoiceGuard check', Case.voice);
    if (Case.script) html += `<div class="card glass"><h3>Scam language check</h3>${scriptHTML(Case.script)}</div>`;
    $('reportBody').innerHTML = html;
  }
  const fields = { caseRef: 'ref', decision: 'decision', notes: 'notes' };
  function fillFields() { for (const [id, key] of Object.entries(fields)) $(id).value = Case[key]; }
  for (const [id, key] of Object.entries(fields)) $(id).oninput = () => { Case[key] = $(id).value; saveCase(); };
  $('printBtn').onclick = () => window.print();
  $('exportBtn').onclick = () => {
    const data = { exported: new Date().toISOString(), reviewer: $('who').textContent, combinedRisk: combinedRisk(), ...Case };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, (k, v) => k === 'thumbs' || k === 'html' ? undefined : v, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'trustshield-report.json' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  $('clearBtn').onclick = () => {
    if (!confirm('Clear all results for this case?')) return;
    Case = emptyCase(); saveCase(); fillFields(); renderReport();
    ['faceResult', 'kycResult', 'voiceResult', 'scriptResult', 'facePreview'].forEach(id => { $(id).innerHTML = ''; });
    $('faceStatus').textContent = ''; $('voiceStatus').textContent = ''; $('script').value = ''; $('player').hidden = true; lastVoice = null;
  };

  dropZone($('faceDrop'), $('faceFile'), checkFace);
  dropZone($('voiceDrop'), $('voiceFile'), f => checkVoice(f, f.name));
  window.addEventListener('hashchange', route);
  fillFields();
  route();
})();
