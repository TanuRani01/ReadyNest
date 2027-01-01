// Works with any design of login.html, signup.html and forgot.html
(() => {
  const path = location.pathname.toLowerCase();
  const page = path.includes('signup') ? 'register' : path.includes('forgot') ? 'reset' : 'login';
  const all = [...document.querySelectorAll('input')].filter(i => !['checkbox', 'radio', 'hidden', 'submit', 'button'].includes(i.type));
  const isEmail = i => i.type === 'email' || /mail/i.test(i.placeholder + i.id + i.name);
  const email = all.find(isEmail);
  const passwords = all.filter(i => i.type === 'password');
  const name = all.find(i => !isEmail(i) && i.type !== 'password');
  const words = { register: /sign\s?up|register|create/i, login: /sign\s?in|log\s?in/i, reset: /reset|send|change|submit/i }[page];
  const button = [...document.querySelectorAll('button, input[type="submit"]')]
    .find(b => words.test(b.textContent + b.value));
  if (!email || !button) return alert('auth.js could not find the email box or the button on this page.');

  // Adds a box in the same style as the email box, if the design lacks it
  function addBox(type, placeholder) {
    const box = email.cloneNode();
    box.type = type;
    box.value = '';
    box.id = box.name = '';
    box.placeholder = placeholder;
    box.style.margin = '0 0 16px';
    button.before(box);
    return box;
  }
  const code = page === 'register' ? null : document.getElementById('code') || addBox('text', '6-digit authenticator code');
  const password = page === 'reset' ? passwords[0] || addBox('password', 'New password') : passwords[0];

  const msg = document.createElement('p');
  msg.style.cssText = 'margin:12px 0;text-align:center;color:white;word-break:break-all';
  button.after(msg);

  // Draws the QR code in the browser, so the key is not sent anywhere else
  function showQr(mail, secret, after) {
    const box = document.createElement('div');
    box.style.cssText = 'background:#fff;padding:12px;width:max-content;margin:12px auto';
    after.after(box);
    const lib = document.createElement('script');
    lib.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
    lib.onload = () => new QRCode(box, { width: 160, height: 160,
      text: `otpauth://totp/ReadyNest:${encodeURIComponent(mail)}?secret=${secret}&issuer=ReadyNest` });
    document.head.append(lib);
  }

  // Capture phase, so this runs instead of any older script on the page
  document.addEventListener('click', async e => {
    if (!button.contains(e.target)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const data = { email: email.value, password: password?.value || '' };
    if (page === 'register') {
      data.name = name?.value || '';
      if (passwords[1] && passwords[1].value !== data.password) return void (msg.textContent = 'Passwords do not match.');
    } else data.code = code.value.trim();
    msg.textContent = 'Please wait...';
    try {
      const res = await fetch('/api/' + page, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
      });
      const out = await res.json();
      if (res.ok && page === 'login') location.href = 'dashboard.html';
      else if (res.ok && page === 'register') msg.textContent =
        'Scan this with Google Authenticator (+ then Scan a QR code), then go to Login. Key: ' + out.secret;
      if (res.ok && page === 'register') showQr(data.email.trim().toLowerCase(), out.secret, msg);
      else alert(msg.textContent = out.message || 'Something went wrong (error ' + res.status + ').');
    } catch {
      alert(msg.textContent = 'Cannot reach the server. Start it and open http://127.0.0.1:8080');
    }
  }, true);
})();