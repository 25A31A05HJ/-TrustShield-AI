'use strict';
/* Shared case data, scoring and result cards. */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;
const std = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); };
const median = a => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
/* 0 when v is at or beyond "fine", 1 when at or beyond "bad" (works in both directions). */
const ramp = (v, fine, bad) => Math.max(0, Math.min(1, (v - fine) / (bad - fine)));
const sleep = ms => new Promise(r => setTimeout(r, ms));

const emptyCase = () => ({ face: null, kyc: null, voice: null, script: null, ref: '', decision: 'Pending', notes: '' });
let Case = emptyCase();
try { Case = Object.assign(emptyCase(), JSON.parse(sessionStorage.getItem('ts_case'))); } catch { /* start fresh */ }
function saveCase() {
  try { sessionStorage.setItem('ts_case', JSON.stringify(Case)); } catch { /* storage full or blocked: kept in memory */ }
}

/* checks: [{name, severity 0..1, weight, detail}] */
function authenticity(checks) {
  const penalty = checks.reduce((s, c) => s + c.severity * c.weight, 0);
  return Math.round(Math.max(0, 100 - penalty));
}
const verdict = score => score >= 70 ? ['good', 'No strong warning signs'] : score >= 45 ? ['mid', 'Needs human review'] : ['poor', 'Suspicious'];
const flag = s => s < .25 ? ['good', 'OK'] : s < .65 ? ['mid', 'Check'] : ['poor', 'Warning'];

function resultHTML(title, r) {
  if (r.score === null) return `<div class="card glass"><h3>${esc(title)}: inconclusive</h3><p class="muted">${esc(r.reason)}</p></div>`;
  const [cls, label] = verdict(r.score);
  return `<div class="card glass">
    <h3>${esc(title)}</h3>
    <div class="score"><div class="ring ${cls}" style="--v:${r.score}"><b>${r.score}</b></div>
      <div><h2 class="${cls}">${label}</h2><p class="muted">Authenticity confidence out of 100 · ${esc(r.source)}</p></div></div>
    ${r.checks.map(c => { const [k, t] = flag(c.severity); return `<div class="check"><strong>${esc(c.name)}</strong><span class="${k}">${t}</span><p>${esc(c.detail)}</p></div>`; }).join('')}
    ${r.thumbs && r.thumbs.length ? `<div class="thumbs">${r.thumbs.map(t => `<img src="${t}" alt="Analysed frame with face outline">`).join('')}</div>` : ''}
  </div>`;
}
