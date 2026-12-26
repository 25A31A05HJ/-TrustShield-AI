'use strict';
(() => {
  const $ = id => document.getElementById(id);
  let signUp = false;
  Background.set('login');
  if (sessionStorage.getItem('ts_user')) location.replace('app.html');

  const users = () => { try { return JSON.parse(localStorage.getItem('ts_users')) || {}; } catch { return {}; } };
  const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

  async function hash(password, salt) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256));
  }
  function enter(name) {
    sessionStorage.setItem('ts_user', name);
    location.href = 'app.html';
  }
  function mode(up) {
    signUp = up;
    $('tabUp').classList.toggle('active', up);
    $('tabIn').classList.toggle('active', !up);
    $('nameRow').hidden = !up;
    $('submit').textContent = up ? 'Create account' : 'Sign in';
    $('msg').textContent = '';
  }
  $('tabIn').onclick = () => mode(false);
  $('tabUp').onclick = () => mode(true);
  $('demo').onclick = () => enter('Demo Reviewer');

  $('authForm').onsubmit = async e => {
    e.preventDefault();
    const email = $('email').value.trim().toLowerCase();
    const pass = $('pass').value;
    const name = $('name').value.trim();
    const fail = t => { $('msg').textContent = t; };
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail('Enter a valid email address.');
    if (pass.length < 6) return fail('Password needs at least 6 characters.');
    try {
      const all = users();
      if (signUp) {
        if (!name) return fail('Enter your name.');
        if (all[email]) return fail('That email already has an account. Sign in instead.');
        const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
        all[email] = { name, salt, hash: await hash(pass, salt) };
        localStorage.setItem('ts_users', JSON.stringify(all));
        return enter(name);
      }
      const u = all[email];
      if (!u || u.hash !== await hash(pass, u.salt)) return fail('Wrong email or password.');
      enter(u.name);
    } catch {
      fail('This browser blocked sign-in. Open the site over https, or use the demo.');
    }
  };
})();
