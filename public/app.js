'use strict';
const app = document.getElementById('app');
let ME = null, adminUnlockedNow = false, CITIES = [], FEDAPAY = false, view = 'home', deferredInstall = null;
const TYPE_LABEL = { evenement: 'Événements', lieu: 'Lieux à louer', produit: 'Acheter et vendre', prestataire: 'Prestataires' };
const ICON = {home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9 21v-6h6v6"/></svg>`, search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>`, plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`, users: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5"/><path d="M16 5a3.5 3.5 0 0 1 0 7M18.5 15.3c1.6.7 2.6 2.2 3 4.7"/></svg>`, user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6"/></svg>`, calendar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`, pin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/></svg>`, bag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1 13H6L5 8Z"/><path d="M8.5 8V6a3.5 3.5 0 0 1 7 0v2"/></svg>`, tool: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 6.5a4 4 0 0 1 5.6-3.7l-3 3 1.4 2.8 3.5-.5a4 4 0 0 1-5.3 4.4L7 22.2a2 2 0 0 1-2.8-2.8l9.7-9.7a4 4 0 0 1 .6-3.2Z"/></svg>`, megaphone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 11 14-5v12L3 13v-2Z"/><path d="M7 13v6a2 2 0 0 0 4 0v-4.5M20 9a4 4 0 0 1 0 6"/></svg>`, message: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5Z"/></svg>`, ticket: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6Z"/><path d="M14 5v2M14 11v2M14 17v2"/></svg>`, camera: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="14" r="3.5"/></svg>`, shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 5.5v5c0 4.8 3 8.4 7 10 4-1.6 7-5.2 7-10v-5L12 3Z"/><path d="m9 12 2 2 4-4"/></svg>`, logout: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/></svg>`, heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5S4 15.5 4 9.8A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7Z"/></svg>`, phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/></svg>`, bell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 9a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/></svg>`, phoneCall: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/></svg>`, mic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`, clip: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m20 12.5-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8L12 4.9a3.7 3.7 0 0 1 5.2 5.2l-8.2 8.2a1.8 1.8 0 0 1-2.6-2.6l7.4-7.4"/></svg>`, send: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4 21.8 12 3.4 3.6l-.01 6.53L14 12 3.39 13.87z"/></svg>`, lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`};
const TYPE_ICON = { evenement: ICON.calendar, lieu: ICON.pin, produit: ICON.bag, prestataire: ICON.tool };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => (n || 0).toLocaleString('fr-FR') + ' FCFA';
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 3200); }
let loadCount = 0;
function loadBar(on) { let b = document.getElementById('loadbar'); if (!b) { b = document.createElement('div'); b.id = 'loadbar'; document.body.appendChild(b); }
  if (on) { loadCount++; b.classList.add('on'); } else { loadCount = Math.max(0, loadCount - 1); if (!loadCount) { b.classList.add('done'); setTimeout(() => b.classList.remove('on','done'), 350); } } }
async function api(path, opts) {
  loadBar(true);
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await fetch(path, { headers: { 'Content-Type': 'application/json', 'x-admin-unlock': localStorage.getItem('connexia_admin_token') || '' }, ...opts });
        const data = await r.json().catch(() => ({}));
        if (r.status >= 500 && attempt === 0) { await new Promise(res => setTimeout(res, 1500)); continue; }
        if (!r.ok) throw new Error(data.error || 'Erreur, réessaie.');
        return data;
      } catch (e) { if (attempt === 0 && e instanceof TypeError) { await new Promise(res => setTimeout(res, 1500)); continue; } throw e; }
    }
  } finally { loadBar(false); }
}
const post = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body || {}) });
function needLogin() { if (ME) return false; toast('Crée ton compte ou connecte-toi d\'abord.'); showAuth('register'); return true; }
/* Photo : compression sur le téléphone avant envoi (max 1200px, JPEG) */
function readPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = img.width * scale; c.height = img.height * scale;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
const avatar = (u, cls) => u && u.photo ? `<img class="avatar ${cls || ''}" src="${u.photo}" alt="">` : `<div class="avatar ${cls || ''}" style="display:flex;align-items:center;justify-content:center;font-weight:700;color:#6d28d9">${esc(((u&&u.firstName)||'?')[0])}</div>`;
const cityOptions = sel => CITIES.map(c => `<option ${c === sel ? 'selected' : ''}>${esc(c)}</option>`).join('');

function renderTop() {
  document.getElementById('top-actions').innerHTML = ME
    ? `<button class="btn top" style="position:relative;background:rgba(255,255,255,.18);color:#fff;padding:8px 12px" onclick="showNotifications()" aria-label="Notifications">${ICON.bell}<span id="notif-badge" style="display:none;position:absolute;top:-6px;right:-6px;background:#ea580c;color:#fff;border-radius:50%;min-width:20px;height:20px;font-size:12px;line-height:20px;text-align:center"></span></button><button class="btn top" onclick="go('account')">${esc(ME.firstName)}</button>`
    : `<button class="btn top" onclick="showAuth('login')">Se connecter</button><button class="btn top" onclick="showAuth('register')">Créer un compte</button>`;
  document.querySelectorAll('#bottomnav button').forEach(b => b.classList.toggle('active', b.dataset.nav === view));
  if (ME) refreshNotifications();
}
document.querySelectorAll('#bottomnav button').forEach(b => b.onclick = () => go(b.dataset.nav));

/* Bouton retour : flèche en haut + bouton retour du téléphone */
const navStack = [];
function updateBackBtn() { const b = document.getElementById('back-btn'); if (b) b.style.display = navStack.length ? 'inline-flex' : 'none'; }
function goBack() {
  const prev = navStack.pop(); updateBackBtn();
  if (!prev) { go('home'); return; }
  view = prev.view; app.innerHTML = prev.html; window.scrollTo(0, prev.scroll || 0); renderTop(); updateBackBtn();
}
document.addEventListener('click', e => {
  const el = e.target.closest('button, a, [onclick]');
  if (!el || el.id === 'back-btn') return;
  const before = { html: app.innerHTML, view, scroll: window.scrollY };
  setTimeout(() => {
    if (app.innerHTML !== before.html && before.html.indexOf('Chargement') === -1) {
      navStack.push(before); if (navStack.length > 30) navStack.shift();
      history.pushState({ connexia: navStack.length }, '');
      updateBackBtn();
    }
  }, 700);
}, true);
window.addEventListener('popstate', () => { if (navStack.length) goBack(); });

let lastUnread = 0;
async function refreshNotifications() {
  if (!ME) return;
  try {
    const d = await api('/api/notifications');
    const b = document.getElementById('notif-badge');
    if (b) { b.textContent = d.unread; b.style.display = d.unread ? 'block' : 'none'; }
    if (d.unread > lastUnread && d.notifications[0]) { toast(d.notifications[0].text); if (window.Notification && Notification.permission === 'granted') { try { new Notification('CONNEXIA', { body: d.notifications[0].text }); } catch (e) {} } }
    lastUnread = d.unread;
  } catch (e) {}
}
setInterval(refreshNotifications, 30000);
function urlBase64ToUint8Array(base64) { const pad = '='.repeat((4 - base64.length % 4) % 4); const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, c => c.charCodeAt(0)); }
async function enablePhoneNotifications() {
  if (!window.Notification) { toast('Ton navigateur ne permet pas les alertes.'); return; }
  const r = await Notification.requestPermission();
  if (r !== 'granted') { toast('Alertes refusées, tu verras quand même la cloche orange.'); return; }
  try {
    const reg = await navigator.serviceWorker.ready;
    const { key } = await api('/api/push/key');
    if (key && reg.pushManager) {
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) });
      await post('/api/push/subscribe', { subscription: sub.toJSON() });
      toast('Alertes activées, même application fermée.');
      return;
    }
  } catch (e) {}
  toast('Alertes activées quand l\'application est ouverte.');
}
async function showNotifications() {
  const d = await api('/api/notifications');
  app.innerHTML = `<h1>Notifications</h1><div class="card"><p class="muted">Active les alertes pour être prévenu sur ton téléphone quand quelqu'un t'écrit.</p><button class="btn" onclick="enablePhoneNotifications()">Activer les alertes sur mon téléphone</button></div>` + (d.notifications.length
    ? d.notifications.map(n => `<div class="card" style="${n.read ? '' : 'border-left:4px solid #ea580c'}"><p>${esc(n.text)}</p><p class="muted small">${new Date(n.createdAt).toLocaleString('fr-FR')}</p></div>`).join('')
    : '<div class="empty"><h3>Aucune notification</h3><p class="muted">Quand quelqu\'un t\'écrit ou t\'invite, ça apparaîtra ici.</p></div>');
  await post('/api/notifications/read'); lastUnread = 0; refreshNotifications();
}
function go(v, arg) { view = v; renderTop(); window.scrollTo(0, 0); ({ home: showHome, search: () => showSearch(arg), publish: showPublish, community: showCommunity, account: showAccount }[v] || showHome)(); }

async function showHome() {
  const { listings } = await api('/api/listings?type=evenement');
  app.innerHTML = `
    <h1>Tu cherches quoi aujourd'hui ?</h1>
    <p class="muted">Événements, lieux, produits et prestataires près de chez toi, au Bénin.</p>
    <div class="composer"><input type="text" id="home-q" placeholder="Chercher un événement, un produit…"><button class="btn" onclick="showSearch(null, document.getElementById('home-q').value)">Chercher</button></div>
    <div class="tiles">${Object.keys(TYPE_LABEL).map(t => `<button class="tile" onclick="go('search','${t}')"><span>${TYPE_ICON[t]}</span>${TYPE_LABEL[t]}</button>`).join('')}</div>
    <h2> Les rendez-vous à venir</h2>
    ${listings.length ? listings.map(listingCard).join('') : emptyHtml('evenement')}
    <h2>Comment ça marche</h2>
    <div class="steps"><div><b>1</b>Crée ton compte gratuit</div><div><b>2</b>Cherche ou publie ton annonce</div><div><b>3</b>Réserve, discute, rencontre</div></div>
    <div class="card center"><h3>Installe l'application CONNEXIA</h3><p class="muted small">Ajoute CONNEXIA sur ton écran d'accueil pour l'ouvrir comme une vraie application.</p>
    <button class="btn violet" onclick="installApp()">Installer l'application</button></div>
    <div class="card center"><h3>Le créateur</h3>
    <img src="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAcFBQYFBAcGBgYIBwcICxILCwoKCxYPEA0SGhYbGhkWGRgcICgiHB4mHhgZIzAkJiorLS4tGyIyNTEsNSgsLSz/2wBDAQcICAsJCxULCxUsHRkdLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCz/wAARCAHgAeADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDz/FOApcUoFfTo7hOaXbTgKUCmMaBilp2KXFMBuKUDmnYoAoATmjmn7aXFMBmDmlxTsUuKYhoFG2ngUYoCw0CnYpcUoFAxuKWnbaXbQMZijFPxRj2ouAyjFPxQR7UXAZijFPxQFpCG4oxzT9tG2gBuKMU7bS7aAGYpcU/bS4pAR4pcU/FG2gBoFLilxS4oAbijFOxShaQDMUmKeRRigZHikNPxTSKYDcUnSn4pMUAJzSYzTsUYoAbim4p5FJimIbimkU+kIosBEaTpUhWmkUgGHNNOTTyKQigCLFIakIppFAEZpCKeRSEUCI8U0ipMUhFICE89aaRUpFMIpEsugU4CgCngUzQaBTsU4ClApiG4pcU7bShaAG7aULTsUuKaAbijFPxRimMaBS4p2KXFFxDQtLtpwFLigY3bS4p2KMUANxS4p2KMUhDcUYp2KMUANxRin4oxSAZilxTsUuKAG4oxTsUuKYDMUuKdigCgBuKMU8Cl20gGbaMVJto20AR49qMVJtoxQAzHFKBTsUAUgGkU0ipCKaRQhkeKQipMU3FUIZijFOxRigBuKTFPxSYoAaRSYp+KTFAxhFNIqQikxQBFikIqQim4oERkU0ipSKaRigCIikIqQimkUwIyOaQin4pCKBERFNxUpFNIqRkZFMIqUimkUiS4BTgKAKcBQWwAOadigCnAUxCAUuKUCnAUDG4pQKdilxTAbtpdtOxRigBu2lxTsUuKAG4pcU7FKFouA3FGKftpdtADMUYp+KXFAhmKNtPxS4pAR7aXbT8UuPagCPbS7afijFADNtG2n4oxQAzFKFp2KXFADcUuKdijFADcUYqKS7tof9ZcRJ9WFRLq+nOxUXsOR/tVDnFbsXMi1jijFJHJHKMxyK49jmpAKq47jMUAU/FKBSAYVphFTEUwjmmMjxSFak20hFMCPaaQipMUYpgRYoxTytGKAIyKTFPIpMUwGYpCKfikxQAwimkVIRTSKAI8U0ipCKaRQBGRSEZp5FJigViMimkVKRTSKBERFNIqQ000ARkU3FSEU3FSMuAU4CgCnAUAAFOApQKcBQMQCloxS4piExTsUoFKBQAmKMU7FLjmkMaBTgKUCnYoAaBS4p2KMUCExS4pQKdikAzFGKkxQBQAzbS7afijFAhm2lAp+KNtIYzaKXbT9tGKBDMUm2pMUbaYEe2lxRI6QxtJIwVFGST2FcVrniiW7Y21iWji6Fh95/8ACsa1aNJXkRKVja1XxNbaexihC3E3s3Cn3rkb7XL68bdJdOq54VOB/wDXqkkErMSUbA64BOaT7K+R+7YnpjBrxquKlUer0MXzMjcsfvEg579TSH5VJ9D+VST2VxEgZ0KKepzzUBXywSv3B+prnTuQ01uOinmgdXilaNx0weRXQ6Z40urUpHep58QGCw++P8a5csykg5/xpgcEgNyemc1rCrKDvFgm1sevafqVpqcAltZQ47r/ABL9RVwCvH7K+uNPnE1vIY3U4OO9ekeH/EttrSeXjyrpR80Z7+pFerQxSqe7LRnRCd9GbDCmEVKRTSK6zUZikIp+KTFMYwrTSKkIpCKoCMikp5FJimIYRSYp5FJigZGRSYqTFJimBGRTSKkIppFAEZFMI5qUimkUARkU0ipCKaRTAYRSU7FJikxWGEUwipcU0igCIim4qQimkUmBcAp4FNAqQUhhilxQBTgKYCAUuKUCnAUAIBSgUoFOxQITFKBSgUuKQCYpQKUCnYoENxS4pwFLikA0ClxTsUuKQDcUuKcBS4oAZil20/FLigBm2lxTwKMUANxRinYpcUgIyKMVIRWJ4p1BrLSTHExWa4PlqR1Hqf8APrUzmoRcn0JbsYGv6pJq97/Z9o3+jo2GYH7x/wAKv6P4ZhtowzgySN3NJ4c0oRj5lB9T7119vbfMABXyOKxMqsmd2HoJe9LcpQaVEo4iUk+oqR9JhfJMCbvXb0rpLaw3KOATT5LHYudvP0rlUWdLkjh7rwzazTiV1yQMbegpJ/DulS2yoYBGV/iTgmuouLf5c9xWNdBlrVSaMXCMuhyeoeFbJVPku27tmuXvdClgYlRlfTrXfXD81nzIHBzWkajRhOjF9DgJIXhyrocUWt5NY3UdzbyFJYzkEf56V0OqW2Of5jNc5cRbJDgAc9BXXCd9Tz5w5Geu6NqkesaVFdoAC3DAdmHUVexXnvw91IQ6jNYOcJONyZ/vD/61eikV79Cp7SCZtCV0R4oxT8UEVuWRkU0ipCOKYRTAbim4p9GKYXI8UmKeRSGmAykIpxFJVAMxTSKkppFAyMimkVIRTCKAGEU0inkU0imAwikp5FNxQA0imkU+kIpARFaaRzUpFMIpEltRThSDpTwKRQoFOAoAp1ABilAoxThQIMUYpwFKBQAgFLilFLikIAKXFKBmlxQAgFKBTqUCkA0ClAp2KXFACAUuKXFKBSAQCjFOxSigY3FLinYpQKQDcUbafilxRcVyMrXI6+jXvii2t1+7AgY/UmuxK1hGFRr95N3wi/pXn5jNxoOxVKHPNRNHSbTyIUQDj+tb9pb5kHFZNncxREBj8x7V0mmIlxhwwIPvXySd3dnrySSsjWsYFEYOOafdQBkJAGAKvRW6xxA5HFNn2eSfyrqTVjjadzlrxFRDkDIrmb5OCc5+ldffW7SqCO5x+NYN7ZFEIwc4B5rGUjohE46f72DUBFaF5ARKeMVRZCDVRkTONjPvYRLFtPY9a5m8sW3vjb8uea7ZYRIwzVPUtHWNGkEZYMBjFdMJWOGrC5xujymy8QWchH3ZV/U4Nez4rxq5iX+1YwvQyqvP1r2YLgAe1e7gHeLOWno2hpFNNSEU0ivRNhhGaaRTyKQj1piI8UYp+KQimMYRTSKeRSUwIiKSpCKaRTAYRTSKfSEUxjDTCKkIppFNDIyKaRUhU00rTAYRTSKeRSUAMIptSYphFADSKYakIppFIksinqKYvIqRRUjHAU4UgpwFIQYpwFKKdQAlOAoApcUCDFKKAKcBSGAFKBS4pQKBBilApQKUCkAmKUClxS4oGIBTgKULTgKQhuKXbTsUoFADQKUCnYpdtIQ3FGKdilxQBFIG2Hb97HGfWsu71HTvtzxpbLCRgzyuWY7sYwBuA6AfnWrOSkTsoywUkCub8gXMNzK6EPKqSn6kEf0rx8yqKKUX1NKVNzldM3dJi0u8cj7SEY8ZMYP8zTNVgOmAtaXtuwA6Bdp+vDH+VcPpunajqfiGLTbZIxLK21XuXMcK+5PeodeuLm0v49Ka3tW1GOdreWKC3eMqQ21TuJIbd14FeVGDY51IxfX8TtbHx3f2cyi5WSaBe8TbyPwOD+Vdvp3iSz1jTRc2lwk6HqVPQ+h9DXjtjbX0d5JBPE6yxcsp68HHHrz6Vr6X4TGqmZ4QYvP3zuwYgEZwMAfSsJwSd2dVOba0/E9Fu9USCFG5Y5ztAya57UvFtoiEuhLDscD8K86W2TS76aESymIg5jMhKsR0yPxNN+0tPOIYoywzjbGuKI0FJXbCWIlFuNrM3bnxhYSSMPJYccEkc1nnX4JvuxPtPfFaYtksLEyz2duGAzh7tN//AHyetYUtzpl4cTWyRsx+UlNp/Aiq9nGLskR7WcldyRuabMlx8ygjHrWpcgSWxRhke1cKYdStNXtYtInlkWYkmNiGwB1OW+tb92viCPeW8uOM5+9jOPwrdQ8zB1G3Zo5CeMya9Ci5LfaFAz/vV69ivLvDsUV/4rto3WUsjGUknKkjn8OcV6mBxXt4KPLFs547tjSKaRUhFIRXoGhERTSKlxTSKYyLFGKfikIpiIyKQinkU0imAw00inkUmKZRGRTTUmKaF3NimgGqhY1KsAA5qdIwq0yWQJxVFjfLX0pjQqajNwc09JgxwaYaEEkJXmoCK0iAwqnNHtamJogxSEU6kNIRGRSEU+mGkIsLUi0xetSCoExwpwFIKeKAFApwFIKcBQIBTgKBTqQABSgUAU4CgAApcUAU4CkAAUoFKBSgUDAClxSgU7FIm4gFLilApcUgEAp2OaUCgCkIMUoFKBSgUAJijFOxS4pBcgn+WFmPYVRtrfYySsD5JTy5CP4R1B+gOR+NXb44s3/L9a0PD8Qf39q+czadqsI+R6GEjeEmUX8P3MeJ7CeHcedsg4P4is+90fV7yWN7mCxiZPuyhyWH0713X9gSuc2sggB5IHA/LpVC6068tmy2qWsX0h3Mf5V56qcqKdLnZyN1pXlWMVpEJJJpW2qdxJb1wD0AyTmtRbKfTdOYRuI2MYiUJ0RQOFH+ea1bWyCSmZ5HuJnG3zHAB2+gA4ApdStn8gjHHrXNUrOT8jqpUFDfc8j1K0mhuG3gskrDDZwA3OM/nU2hW8L3HlX1y9rEOWSNfmf6sOcfSt6/s1lSSKVdyHIrIjzEAl5FJIq/duIV3Ef7yjkH3Ga66Vb3bHHWw/v8yLfjy30bUYrX+wVt7OEIiT20Y3LKVJIbeRvBOeRk5wPSufj0iSWNV06COFFT99HcOXWUk/wjHy47c5rUmg024bJuoHJ/i/1bfiDikSxsYJNySFmA/hJNbe1exzewjuirpavZ3QViQ0YxzzjPbP4V1Opv52npIG5281h2sJ3Zb7zHLfWtW7bbp+w+lJS5mXy8sTi7qzGmWqaoqyMFbaQhKjcecE/TtXoPhy9fUfD9rdOu1pF6Zz0OK4Ga+XUdD1GwZVElszMmBgsM9/X/AANei6NZiy0Sztxx5cSg/XHNepl/M5sxmkrWLVIRT8Uhr2iBmKaRTyKQimBGRSEVIeaaRQMjIpuKkIppFMCMimmpCKaQTTGR1JEmWzT0gLHkVYWMKMUykRsMLWdMcsa03XINZ8qEOeKpDZBQODTiKTbmmItRfMlNnTK1JCu1Kc4yKCzMI5ppFWpYO4qBlIpkkRFMI4qXFNIpCJlFSCmLUgqCRwFPFNWnikIUU8U0U8CgBaUUAc04CgAApwFAFOxSAAKcBxQBzTqQCAU4CgClApCAClxSgUoFAgxTsUYpQKQBilxS4pcUhCAUtLijFABS0UuKQFPUiVsJSBk4/rS6DqotupFT3Kb7aReuVIriFmlhnYAnGa+dzWlepGSPQwlRJOLPRr7xayReXE2CeAVPNMsTEkkc947FZW+eRudua4vw+rXt213ckiNWIjXHX3ru0lgEOGKsrDBVuQfwrxZ32Z6EGnqjVefRba6jZbgyDqR3qt4n1zTJ7RYLNCrZzlu3sK5ZvDFp9oe6tppYRncAjHAPsKwdXs9dbzDbMs8Y6MRjH4U+RvRdSedJ3d3Y3LOGCSVnmcNGF5HU5rF1mFtLhTUUXZE8gTHYmuXGo6xbfuJZtvb5VxTXjvL2RRNK7opzgnvWsaVnqzOVfmVktTt7GWw1S3DSxR78YORUNzp8CufKAA9BXPwyPYgEE47irJ1oEA7qjkd9DT2itruai2AjUSYGB3qhq9wPJCqc8VDPrjSRbM1ntLLKjNHE0zqCwRRkmu2CPNqSuzE0y3l8yW/ud3n3MnlJHjrnv+Ar15VwgHoK4zQdN+03iSKWdAdxVkI2fia7avay+LSlJ9TnnbYYRTcU80Bc16hJEaaRUxib0ppjYdqYEWKQg08ikxmgCMim4zVgQlqlSADrTKRTWEtUy24FWdoHakNO47EW3FIRTnYAc1XknA6UDuPNQyxBqZ9oJNOEwNUO5XNsaeluF5NT7x60xpFA607gGMUh6VC9x6UwXHrVFXJiKjeIN2qRXDUpGaLgUZICvSoGUitMrUMkINMViEU8CminCsjIeKeKYBUgoAUCn0i04CgBRTgKQCngUgFxSgUAU8CkAAUtGKUCkIAKcBxQBTgKBBS4paXFIQgp1KFpQKQCAU4CgClApAJTsUuKUCkA3FKBS4pcUgGMOK5C9tdlzIv91jXZEVz+uQmG5SYD5ZBg/WvMzKm5U1JdDow8kpWfUqwSfZrNvKQsyAlVFP0fxYl5KIUt2E2OYTGxcdjxRYsplXPrXYaK9ra6ql8kKLdEbfMxyCRj8iK+e0e56Mea+jIo9UtgNlzbNFg7WEkbJg/Wq17qljYwAW7PLv52lhtH445r12x1WxkjzqFmihpDIW27k+7gE/lj8qyhong/UNVv7y6sNPNqEjCORtG4lt3HbotXy3SMXVlFu6f5ngV2bWeVpJEGSc/K3So4ZLHp56x9sMMV61q+ieEobNZbHS4Jh9rO4FNuIwW5GRyOmK8s8U+H47qaX7MsVnG8rsiwg5Ck8Ak9AB6URtezLfO1zJfoZt5JEJtiyK2fQ1myptd9p46inQ6TFpqlVkaU93Y9T7e1NkPGM1sklscrk3uRJlpK63wjbb72SYjiNcD6muVj4OK9C8K23laMshHzSsW/DoK7sHDmqJ9jGeiNYimkZqUikC5OK99MxEji3GpxCq1JGm0UyaTb0pXGBUU0oCKrmY05JjnmqGK0ANIIAKnBDCkxTGR7MdqQinscCoJJgvQ0DByB3qvLPjgUySYsagbJqguI8jN3qIinmkNUIjIpDTiKQimURknNISTTiKQ0wIyKaRUlIRTBDFcqanjnzwarkU3kGmUmaAYMODSGqaSspqdZg3WmVchHSnrTQKetYmQ8CngU0CnjrQIcBTxSL0pwFMQoFOAoApwFIYoFOFApQKQgxS4pQKcBSEAFOAoApwFIBAKcBShacBSEJilC04ClxU3AQDFLinBaULQA3FOApcUoFIBuKMU/FG2kAzFU9TsxeWEkXRsZU+hFWrm5gs4DNcSrFGO7GsfRJJfHXjGy0Oz3xWDMZLqTozRLy30B6fjUVHHlalsK9tTDsJCJAp4YHBrpI3kRA684HI9RWJr1oNO1C7ktFzDFM6qF5woY4/StnQ7yG/tYznG7rz0r5CceqPXpzvozrNH8cRpbC2kmXKjG2TAI/A1PN4rt0ifiLAYkFQPSucvfCVvqCFi459a5u++H7xf6ubg8gZNUndamnM4vRF3W/F2+aREkARupz1/Cuan1J7gHk4Pc0kvhqS0f5yDSNaiNcHtTjyrYipOctZFCdiwrOc4ar106oDzjFZzMGOQa3SOGUtSe1QyygCvTtDeCTRbcQSrIEXa205ww6g+9eeaegRM8ZP6Vu3d43h+/8P6/9yx123MV0q/d8yM7RJ9SpUn6GvQwlRQlZ9TnqS2O0Ip0Qy4pEZJolkjdXRhlWU5BFPj+Vq9kksEYXNUZeWrQHzLVOaLDdKEwKxWm4qQjBpAhJ4FWMng+7T3OBmliTYvNRXDYGKRRWmlJOBVY89alIzTCKsCJhTCKlYUwimNEZppFSYpNhPQUwIiKaasi3Yil+y0xlMimkVd+y8002tMZSIpKtNbGoHiZT0poCIimEVIRTSKYyMijpTyKaRTAmAp6ikApwFZEjhT1HNNFPWgkeKcKQU4UAOWngU1RTwKQCgU8CkApwFITClAoFOApAAFPHSkAp4pAAGaeBSAU4CpEAFOApQKcBSATFLig8DJOBWZe+JNI08kTXsZcfwR/O36UmxXNQCnBa4i++ILFimnWRb/bmP8AQVlSa7rWoZMt6Yoz/DENtTzDUWz0O51Czs/+Pi5jjPoTz+VYGo+MokBSwi8xv+ejjC/gO9cptJ6kt7k5Jo8uldmqprqF5c3Woz+ZcytK/bPQfQV6v8ENIc2+v6nHH+9EItYWPqcsQPyX868qCAHI6jivpP4VaV/Zfw8scj5rotcN+JwP0ArlxDtC3czrPlieE6FdPdQ3VrejM0c8sUgbrkORWVLLJ4Z1ZoyWa1fBVh2JrrPiZp//AAi/xWmlij8u01VBcDA4L5w/9D+NRz29vq+nNFJyGXqK+fbUZNS2O6CdSClHdC2fi7MSgPu46k0sniQyHl8+wrg9T8NXVg7Cxkfbk45zWLPLq1udrSltpNUqMZbMTxE4fFE72/1cMSS3Fc9fa4ifKCCfrXNyXd7Ku2SQ81XEZBJdtxPrWsaUY7mE8RKeyL0t40zls4jB4z1IqMXiock5xVN2J4qF8kVZjsaD6je6jPFptgh825cRKF6sScYr1n40aOug/DjwnpqDLW0xTPv5fNV/gF4ElvNWk8WX9uRZ2gMdoXH+slPDMPZRxn1PtWl+0Ze7zoVgO3mTn9FH9a3pLUxbvI818N+MLvw/MIZAZ7Fzkx55X3X/AAr1XTdStNWslurOYSxN6dQfQjsa8LZAyAVa0rV77Q7wXFlKUfoynlWHoR3r0oVOXRl2se+ROOhqRkDV55pHxKt5mVdRtmgY9ZIvmX8R1H613en6lZanCJLO6iuFxzsbJH1HUV0KSexSHG2XNCwKtWCKa3AqrjIXwoqjMdze1TTSEnFQYqkBFjFMIqVhTCKsZERSBCx4FTLGWNWFhCgcU7gVkt/WpREF7VNikIouURYxTSKkIppplEZFNI4qQ0w0wQw0xkB7VIRTSKZRVktwelVXiKmtMio2QMOaq4rGWRTWq3NAV5HSqzDrTESr0p4601aeBWRmOFPUU1RUgpgKKeKaKeopAOFPHWmgU8CkA6nCkFOApEigU4CgCnCkACnAUAUpIVSxIAHJNTcBwFV7rUrKwGbu6ih74ZufyrhPEPi29uLvydOna3gDbQy/ef3zXOyRyTymSZ2kduSzHJNZufYErnoNz4+0mBisImuT/srgfrWZcfEO6kBFpp6J6NIxb9BXLR2gHOKtx2/TildstQFvdS1XVj/pd3IyH/lmvyr+QqGGyUckVfSEY6UuzmixaikVJClugKpuGfmx1x61aiKvGGQhkPQikePIwBzTILWWB2ZDsRuq+/rSK2LKqe44pNwPCjcfapEiQ8vlzjvTjx0GBTGMKOY/vYPYCvrPQ7QWHhnTbTGDDbRofqFGa+XNJtTf63YWa8medI/zYCvrCQrFCcnCqO/YVx4p7I5MQ9UjyP8AaA0w3PhS21ONB5lhMG3bcnY2FPPbnbXl/h3UleBVk/MV79qK2/jPQtT0e6Hkxyo0QOMkA/df37HFeEat4E1zwRIhvlSezZtsd3AcxsfQ55U+x/WvGrwurnTg6ii+Vmrd2Xnxb4SG746GuN1aDDMsseG9xzXYWMpkhUZycVV1O2MoIYA/UZrijPlZ6k4cyPNprYAkgVUeFieldZdad8xwgx7Vny2RQfdxXUp3OKVKxz/2Yk816B8MPhTceN703l75ltotu2JJAMNMf7iH+Z7fWt3wF8JX12KDW9dl+y6M3zJEp/e3I9v7qk9+p7ete5W15Fp0EVta2scFhEoSOKMYCKPSuiMW9WcVWaXuxLItbXTdNhsbOBLe2gURxxIMKqjoK+dvjzMLnx1aQZyILYDH1NfRMrCZ1IOVPIPqK+YvivP9q+JV7g58pVT6dTXbRWpzw3OJERX6VE8fNXQuKR4NwyBXXY6CkF28irdpPLBIs0ErxSL0ZGII/EVVnmhg/wBY3zf3RyTUtmZpX3eSYoj/AHjyfwpJ62J62Oy0r4g6rZFUuwt9F/t/K/5j+tddZeNtI1FQhlNrKf4Jhgfn0ryvZxRsrVSaKsey5VxuUhgehHINNK15Xp+r3+lsDa3DKn9w8qfwrqNP8dQyYS/gMTf34+R+XWtlNAdURxTVQs1Mtru3vYhLbTJKh7qc4q7FGAM1pcEIkYUU4jinkYppoKIzTTxSucDNVJp88CqQ7j5JVWq73IzxULEseaYRVILkpuTTftPNQsOKaRVBcuLOpp2QelZ/Ip6TFTQUmXaQ01HDjNONBQxlBGKzrhNrGtM1n3Ry/FNAwUYp4pop4qDEevSnimrTxQA4CngU0U8UgHAU8U1RTwOaQhwFOApBTwKQgFPApAKeKkAArI8U3htNDdVOHmPlj6d/0rZFcr4zIkltIgw4DMR+VS9gSuzi3tt1xDxjgmrqWox0pzKFvIF/2Wq2ExUJG6RXWDFSonbFSY5pcYplDCMCkVcybfQZp5HtSRY+0AeoIoAkAxnaB+FIy+/FKTzinY5oGIE4HpSFPlp496axNIDp/hhYG++I+loRlYGac/RVJ/nivdde1DzkaygOSf8AWEdvavGfhLFJJ4zkCMUzbFC69QCRnHpnFe9R6ZawxbUjAPr3rzsS7zscNZ++YGl2rKI7lV+dPkkHqOxqXxJpUOueH9Q05kAaaElPZxyD+YFbsNosRJUdeopJYRGQdoYdq5nFNWMVJp3Pm/T4tgXax47GtGSAydRmuzv/AIXbJrifTL9t7uXWCdflGTnG4f4Vy9za3mm3Jtb63eCZex6EeoPce9eRVpyhuj6KjXhV+FmLNYBmOBWj4P8ABkWv+Ic3sRaxtB5ky9A5z8qfj39galY8j5ea6jwPrDWupppssCvb3cnXoyNjj8OKKMlzpSHiVJU247nW3ChnRFQKsYCoiDCoB0AHYUyfCptPJPRRWnfzW1lauyoBnge9UtPtzKDczdW+6K9rc+cuSWW5bTEn3o88e3UV8teMZReeN9XnU5BuCoP0wP6V9Wi03rIxOAUIP0xXyPfYe9nfOd0jNn1ySa6KC3NaWruU9tLt4qUJk0zlXw3Suqx0WIBYwef5wjHmYxn1qYLjjGKlUDtzTbpkhtnlf+EcfWi1hbCBc0uyiDLxKzDBIyRUpFMZEVzUbJzVgrUbDJoCwWt1cWUwltpXicd1OK6nS/H00LLHqcSvH0MqDDD3x3rkiOajmXJRfU/p1oTa2Eex2GqWWqxNJZzrKF4YDgj6irB4FeW+E9QOn+I7fLYjnPlOPXPT9cV6hO21TXRB8yAp3EuTgVVI5qVuWNMIrULkZpjCpDTDTAYeaaRxTzTSKoZGRTSKkIphFA0LHIUNTC5GOarGmmmUiw9zkYFU3YnJNONNNAFgU8U0CngVBmOFPFNAqRRQA4U8CkFPApCFAp4pAOacKkQ4U8U0U4UAPHSnAUgp4FSBFc3EdpayXEpwka7jXm11fvf6g9zIfmc8D0HYV13jSby9DEKthppAMeoHNcXBFjBxWcnqXBdSaTm5tWPfI/Srm4elUbohDbHHSTH58VaJxSNUSBuelITz6VGGpwNMZJx3pgAE0Z9/6UmSTihsoyn0YGkBICCxBqQDH4ioA37w/WpkXd0oAcB3qPuBUxGBgCoWXJJ6UwZ6b8FbbfrN/c44QKgP4Z/rXtrmvKvgfbr/AGLezkctcHn6ACvVX6V5dZ3mzzqrvNiq3NDANwehpitkUFsCsjIEiUkhhkiuR+JekpceHhqKL+9sWBJH9wnB/I4P512Kj5gag1KzTUNMurOQZW4iaM/iMVE480XFmtKbpzUl0PCoVWRQfWuu8H6ODdtqkoxHBkRE93PU/gP51y3hWzm1S7SzXKspIlb+4B94/wCe9ehajcpaWUdpbLsjA2Io7CuLD0Ly5n0PXxmItHkjuyG5um1LUAgJ8mM8D1rdRv3aqOAKy9JsdsYdhyea10jJcACvTPEbK3ie+/snwTq16DhorV9v+8RtH6kV8myDLGvpL4w3v2L4ePADhrydIvwGWP8A6CK+cG69K6qC92500V7tyMLil2AjnmnCnKK6DdDYogmeeDVHU/3tzbWw/ibe30H/ANetPbWXbf6TqVxcfwp+7T8Ov61Muwpdi6qhRSNwaG60hOTxTAUnioi1Oyc0xqAEHJ61CxJuX9I0/U//AFhUo6+wqDdi2395mL/h0H8qTEIsnlTRyA4ZGDD8DXs00oliV1PDAMPxrxInLc16xol39s8P2Uucnygp+o4/pWlF6sC0abT2phrpQhhFMIqUimMKoZGRTTTzTTTQxhph6081GaY0NNIaU000xjT1pppTTT0pjLgFPApAKeBUGQoFSLTBUgqQHCnqKaKetIBwpwpBSikIfTlFIKeopMBwpWYIhZjhVGSaBUN/EZtMuYl4LxsB+VSxHAaxqratqDSn/VIdsa+3rUKDKjFVIlOF9cc1bUgCs0dEVYr6jlbTd/cYN+tWS2TVXUCGspFz1U0ttL5sETZ+8gP6UuodS2DxSjJpgPFOWmMfih+Vb2oFSbQVPfigYwY3nirES4B5qsOXH4VZXOcUAiUjGc1Efv0/POTUbnCSE9gTTBnuvwbtTb+DoXIx55aT/wAeNehuOK5P4aW/2fwLpSnr9nQn8Rn+tdY1eRUd5M8uWrZEuQfanN/OhhxTQc8VJJIrYUUjb2mAXdtznkcAUiZGRUo4wc0mCPO9I0ltCudaZ12SXd/IU9REDlfzJP5CriWn2q6ViDgVp3IW5u5Zm55OKs6fADk4q4pRVkVKTk7slt7fy4OnarFvEN2T2qw8YEVMi4pXJPIfj1qC+ZpGng/dWSdh9SFH8jXibcmvQvjLqBvPiHdRg5W1ijhHt8u4/qxrzw5ya9CmrQSO2CtFCgZ6VKBkUiCpNvFamqKmozG10+WQfexhfqelV9Pg+y2KIeuOfrTdRY3Oo29qOUj/AHr/ANKtOeMCo3dyN2NY1GDzTieaYTzTAc1RucClzUcrcUgIppSts+PvN8q/U8U68CxuIl+7GoX8hUMJ83UYUP3Y8yt+HT9cU2Ry8hY9zUtiGEc16L4Hm83w+Yyc+VKR+B5rzs12PgC7Aubq0J++odfqOD/OrpO0gex2jDimEVIaYa7AGmozUhpjVSGhhphp5phpjGGozUhqM1Q0NNNNONMNBQ09aa3SnU09KoC+op4FIKcKyMhQKkUU0CnikA4CnrTVFPFIBRzTwKaBzUlIQAc1IBTQKetSIcBWZ4i1IabpEjBsSy/In9TWoK878dXzXOtraRn5YVA/E8n+lRJ2QLVmXHJl8A9asEjHuKqwxCJeeTUwO4YqDoRDdHMZHYiodKfdZICfuEr+Rp90Qq4qlpEmDOn92TP5io6kt6m2DzUq1XjOTVgcVoih4p4ORUWfWpE+bmmMEXgH2qZATTRxF15DEVIhpDFI5NR3eVtXP95eKlPX60y5G/yUHO91X82Apiex9R+GrYWugWkQGNkKLj6KK1G+8Kg09dtmgHTFSM2ZfpXjPVnlDzTVUBs07tTM/NQAp4bimXchisJH7hakIziq+pMPsyRd3b9BSAyIoiItxHJ5rV0+ArDk9SagjQYArSgGIhVNgJKPlxUcafOAalkrO1m9Gm6BqF8Tj7PbySD6hTj9aS10Cx8t+Lr7+0/FmqXmcia5kYfTccfpisPHNT3LlpTk5qEDNeta2h6Nug5RUrMFUseMUzHNQXqXFzGLS1QvPN8gGQMDuSTwABk5ovZBsjPsW86ae7I/1rfL/ujgVbZ62x4VhOnWq6ZqlneXbAq9usgXLDtGxwGPbrz2zWLeWV1p91JbXcDwTR4LIw5XPSpSsiFsQk85pM0xmGfvCk3Ds1ADycVBK/anu/FUppgqsT2GahuwNklicx3s/qREv8z/AEqPPNLEfL0WEfxSkyH8aYoz3pdBIfWt4YuvsniSycnCtJ5bfRuKygKfG5jlR1OCjBh+BzTWjKPZ5U2moDV5R50Kv/eUGqskRU13oSITTGp5pjVSGhhphp5phplDDUZqQ00IWNUCI8ZNPEDMKsxwBRk1LjFBSRmvAy9qiPFajAEYIqjcJtbimOxbApwFIOtOFZmKHCniminCkA9RT6aop4pAKvWn01aeKQhwp4pg608CpEOyFUsewzXlF5IZ9SubpuskhOfbNdv4s1r+zbEW8R/fzgjP91fWvP1ZpOO1ZSZcF1JVcu3tVlQFWook24NSSHC0kaooXkgBPeszS5iNVmT+8ufy/wD11ZvX5b2rK0+XGtwns5KfnWUnqYyep2MAGwE1OOaiTAAA7U8t2Fbm44VIOMGmA9KUHFAEy8q3sf6VIuDUMZyHH0NSJnPNICUDn1p1onm6tp0Z/ju4l/8AHxTVOV/CptL+bxFpK+t5F/6EKUtmKb0Pqm1G21Qe1NAzLUkWBbJj0po+9Xjnlkh6Uw9acTxUXJamBMpqreYe5Rf7q5q0q1UYFruVvTigBsafhV9QBGKqgbU571YU/IKGAj81xnxVvfsXw5vwDhrhkgH4sCf0Brsia8q+Ol+I9I0rTweZZnmYeyjA/wDQjWlJXmi6avJHhMx/eE01DSynLGmj2r0juJQe9N0W3uNZ8Uy6fbDczWkqdcfMynb+u0fie2abM4jhLMcADJrD0+VzI9yrMkjsWBU4I9OfpUyeqRMn0PUtfkv7jTnj0/U7GDRxapEbGZlWWGVMZjEeNwk3Dgj161HaWXiO1ju4L2Oa8uZwk7iO6RGkBVk8uUSD5kGOg6duuRzMPi/U49Okt2KPPwEvGUGeNfQP16cA9QCcda5+afkkkkk8kmm2hHrLi9812ufDepXgkcMzuIpHjGWZVXaeVQsuPUEjjiqssFlPpt0P+EeurKaYHZLJp29CW4VgdpxkAdO+eea8s+2zREMkzqR3DEU7/hIdSRdq6hdADjAmbHr61N0SdvfWnh6O9DXtlJa28Lr5i/YpY2dhvD/RSxVgM8KoHavMtSIjlktkkWQBzGHU8MM4yK6CPxz4hWQMmtXe9Rj5pN2R7561y9zK1xqzSOcszF2OOpPNZza6Et6GjI+5kjH3UUKKcq7agtzuk9TVlsg80yxccZpoOKUGk6g0DR7jp7btOtz6xL/IVK6AjpWf4en+0aBZSZzmFf5VotXagiVJLfniq7wMO1aJqMirTLsZpib0pphY9q0SB6UwgVVx2KQtietSrEFqY0wmncaQ00w04mmMR3plCE4FUbpstUs04XgVSZix5qhNmoKctNp4FZmI4U4daQU4UgHinimCnCkIeop4popwpMGOWn5ABJ6DmmiszxHfCx0OZwcPIPLT6moYjhNbvW1TVppyfkztQf7IqsiBQMU0Yx1qVOBk9KxN0rDwdqgmq00rEHHSnOxc1DKQkRoYNmXfShImJ6mseCUpewvnBEgP61a1ObcQorPQF5kXuWA/Wueb1OaT1PQI2wOetSA5OarpVha6TqHg8U4HJpvanDANMCWIjefcVMDzioI2/eL75FPL4agCwOBVjQxu8YaMv/T5H/OqYYnnPSrnhxs+NdFz/wA/Sn+dTN+6yZ/Cz6oiOYlHtQ3BqO1O6IGpZOBXkHmgW+WmgUnUUo9KYD0JpiJy59TUq4ApFGAfekAzAx60/dlQBSFePeo2cLxQA6vCPjfeifxfBbK2Ra2ygj0LEsf0Ir3QMWNfMfxBvjqXjfV585X7Q0an2X5R/wCg11YZe9c3oL3rnJyctQg5pD1pd21M12nUZutznyFgU/NMwQfTvUMMAt12hifwqtcT/addUZ+SHj8epq5Iw5wwrJO7bM93cYze7/gR/hULhS2SHP8AwL/61O3jGBzTcsT9xsf7poAidEYZZD/30agaKPtGPxJ/xq0xYjGxvyqFiR/Dj6kVLERqVjO5I0VvXHNZ28vcu3cnFXpWO0k4AxWbbHMoJ9ayk9UiHujodNhEURc9cdabM26QmpIZAtqarltxNb9DQeDSn71IvFD9RSGj1bwTMG8MWwJ5Tcv6muhJzXHeB5D/AMI+OekjCumE5Wu2GyGiyaaahFyO9Hnqe9XYocaaaaZV9aY0ygdaooUmmGo3uVqtJck9KYXLLuqjrVGa5J4FMeRm6moW61QXEJycmm96U03vTQjYA5p4pB1pwrIgUU8U0U4UCHCnCminikIeKeKYtPFSwY4CuI8a3/najHaKflgXLf7x/wDrV2k0y29vJM5wsalia8rublru7muZPvSsWqJMcVqMXgZpDIScCmEsxwKmjhwKyNRyKcc1R1KYIpFaMjCKMk1zOpXG5mOaUnZEzdkZlzIXlJpLPm9gH/TRf51E54Jp1k3+mwf9dF/nXG3qcrep3a9anj5FV4hkDNWkGK7kdqHNnGRSKSG9qUmkB6mmBIrAMD71LJgv6Yqs3K9amkbkEdxmgCQHIzV7w6f+Kz0c+lyD/OqAPyVb0BtvjDSuek2f0qJ/CyJ/Cz6ssjm2U1JL0qlpku+1X6VcfnivKe55w0NxilX1pAMU9eBQA4daTdSbsZPtVV5m+lAFgyYI5qCSQeZyaheVlOc9KpySs0xNUkBeurxLPT7m6c/LBE0p/wCAgn+lfJ17M00rSOcs5LMfcnJr6E8eag1j4D1Ns4MsYgH/AAIgfyzXztOcmuzDxsmzqoLRsrY5+tVr+cW1q8h6IKsk45rn9euS/l2qn7x3N9K2k7I1k7Ir6UrbmlblnOSa0ZGYdCRUFmgSIVK56mojorELREJlf+8ajaQnqT+dPLVG2KQDMk980xqfxnimN0pAQ3BxA59qoWilpgB61avGxAw9aj0xcz59KxfxpGb+JGrIxVFQdqagofBapI0wuetbmgDg0r9KD1pGGVoGdz8P5i2nXUB/gkDfmP8A61dYa4X4ezYvryI/xRqw/A//AF67pjXZSd4oaGk1Gxp7VGxrUpDGY560xiaU01qoBhpDSmmGmUIajank8VGTzTAa3SmZp5BNPSAnrVIZqrTxTB1p4rEzHDpThTRThxQIcKeKaKetIQ4U8U1aeOKliZzvjPUVttLW0Vv3lweR/sjrXBgbzV/xBfHUtcmkByiHYn0FVIkIHSsJO7NIrQkSMCpGYIuTTSwjXLcVn3d7nIBpN2LbsNv7wlSAa566cseavyv5hyazLlv3hHpWMmYSdyvIflpbU4u4P+ui/wA6R+Vq94e0mfWtahtLfAYZkJPQBRk/yrkd3JJHO9zsIjjIJqyj8c5xVFHzk1OjY49a9JHemTFuKUHFRh96KfUU4HHFAyQkYp7cxI2faoiOM09WH2fH91qBEit8oFT6Q5/4SjTiOokzVEyYXHpVvw7mbxlpqj/nqM/Som/dZE3ofVOjD/QkJ9BWietU9NwtlGParvavLe554zPzUoYc0xutCjigCQkeW1Vzg9qlx+7amID6UAV7hQkOcd6rQW7Sybj0q/cR7oR/vCpo0WNAO9VcR5b8abwWvh/T7BeDczmRh7IMfzavD5OtenfGu++0eMbezB+W0tlyP9piWP6ba8zcV6FJWgjvpq0EU5nCg1yZc3mpSTdVzhfpW1rl35Foyqfmf5RWTp8eFFTN3diZu7saMfypTXY088LgVC9MCPdimuw9KGOBUeTnkcZqQHU1zgUbjmopH7UAUr58qF96l04YyaqXLbpcelXLEfJWEdajMt5F6Mbm56VbI2rxUVuuTVmQYFdKNSs1HUUrcimjpSGdB4Gl2eI9v/PSJh/I/wBK9DY15n4PfZ4tss9HZk/NTXqkkGOldVF+6NblQnio2NWTCSaBb+tdBRTNMY1fMCiongB6VQ7FImmE1O8DA0iwE9aYyvgnoKcsBPWrSxKtOxigqxCsKrTulOJqMnFUUW1p4pi08VkYDhThTRTqQmPFPWmU9akRIKr6pci00m5mJxtQ4+tTiuO8ZeIbVV/s1JlDA5lOf0qZOyEcwFOckYzUhkESZ6moIrmGTpKrfQ1ORGRk9Kwv2NjOuZpZScZqiYJWboa3WMIHao5ri2hQsxFS13JaMYQMDzWNO2ZGPvWtfa1GUZIU5PGawmctXNUklojnnJLRAWyK9h+FXhKXTrObV76IpPdJshRhyqHqfx/lXkdjA9zqFvAgJeSRVAHua+ooV2Ii/wB0AUYePNLmfQiOup4rIvl3Dr/dYj9acG6U/UV8rVbtD1WVx+pqurfN6V1naieJvlwexNTpzVaIgk85OTVhaBjzyabnarc0bsVCzbgfpQDGNLmtfwOd3jmxJ5wx/ka54vtYjvW/4CVpPGNmyjPzc1nUfusxm9D6q0582sf0rRXkVnacm21X6VoLXnM4hrD5qeBxRS9qQCIMqc0wA9qljw2RThGFHrSAjKEj8c0ybJjyvWp3OEqrLOltbzTSfchRpD9AM/0poD5s+IWof2h491ecHKrMYh9EAX+lclcSbEzmrl1O11dyzvktK5cn1JOawtbuxbWzEH5j8q/WvW+GJ6Pwo57Upzd6gQDlE4H9at2ibQKo20eTk1pxDArCOupgtXce/SoWqRj7VExGaplETUwkZFPZhUeQWqRCNioZMVK5A71VmbGaQFCQ7pWPvWnYD5RWX1f8a1rIcCsKWrbM4bmpEu0UyVyTgUF8DGaag3Nk11GwgBI5oFSuPlqDoaGBoeH38rxNp7f9N1/nXsrV4lp7+VrNlJ6TIf8Ax4V7YTkcVvR2Gtxp6VC8gUVI5wtZs8hLGupFkzXIpBKrd6pk00OVOaody+cGmGmxvuXNKTigoD0phNNklCjrVOS4JPFMLliSZVHWqklwT0qNmJ6mmGqFc3x1pwpg608VkZDx0p3emilpAx4qRajFSLUkj1614x4g0Vv+Er1CS4JZPOLADqQea9nXrXlGuzNca7en5S3mkYJ6Y4rGtFSSuFk9znpYbdflisWz/eL4ojj1KL5oyAno7cfma0AL6IZRofpsxUM0pkYHUbLzVHRlJ4rmcUOxC17Iv/HxEU/2lO5ar3I+0LlZdwqaWCwZv9EklgY/wjkflVG4tZ7Y+YR8v95Bx+IqW31JbZXeHBA/Go9gzinTTliCSCSO1Qlyc+9YylFGUmj1P4beBZoLhNb1SIxlRm2ibrz/ABn+leqrWF4RvTf+EtNuGOWaBQT7jj+lbqV3U4qMVYpLQ8d8Q/J4jvwOP3zfzrOU5PNaHiUgeJL7v++as1Dz7UnudC2LUK7QfrVhGwKrxg44qQ9KZYOTio1POM049KaF5qSSrN8spFdz8JYI5PFBaT+EcVwt2Csze/Nd38JeddJ7gZrKo9DGezPpmyKLAB7VOXXPXFU7Uh4F+lSMh9a4WjkLHmL/AHhQZBjgg1WHoaft4pATwuNxGeamLAdTVFBtfipGUtzRYCV3GTgiuY8daj9h8DazNnB+zmNT7t8v9a6BjtXhfxrzv4tah5fgj7OeDd3KJ+C5Y/yFaU43kkXBXkjwyQhIi5ridWuzd35APyJwK6TX70WtmUX778CuRhQlsmu2q+h1VH0LduuAKuKMCoYVGKsdBSRKInNQtmpnqI9aGMhxz1pu0qT9KkPBqMnlqQiN8nnNVLhsL1q05zxVKYFpNo6niom7IUtEV15YVs2YworMuLWSxv5rWYASQuUYD1BxWraD5RWVFEUy4Iy7YqZYwopqHbTjIPxrrRsMlziqzdasscrk9aruKTAVG2zRP/dcH9a9qgl3DmvEh94fUGvY4ZCoU+wroodRrcuy8qay5RhjWlu3LVSeLcciupFspmmGpWibPSlWEkgmmCJIBhKSeTapxTx8oqpcSbjimWQOxJ5qM9aUmkoJENNNLSGmBvDGaeKjFPBrMzJBThTAacKQDwKetRg09etSSSjrXkfiO1RPFt8QxXMmeD6gV64teYeK4zH4rus/xbWH5CsqmqAowbwAvDD3qyXijH7yJaihU4BBwfWpntPNHL1n0NkVLmW3EEhtgkcxHysRXNXc2phSJWLoe45FdLNo5fpJiqFxZpYxuZLsZAyFrOcW/Izmmzlicnmt3wdotlr/AIhjsL24eBHUldg5Yjnb7cZqlJcpIDuiRvcitnwFYi/8a2QjPl+STMSPRe1ckafvq+pzctme46Zp9vpenQ2VqmyCFdqgnNX0PNQqakU16ZqeM+IGJ8RX2Rz5zfzqrEK0PFS+X4sv1xjMmfzAqjCOM1l1NkTJ161ISKYmAM04/WgoY54p8VN6mpY0/KhAUdTG10b1FegfCGH/AE+WXHoK4PU03Kp7A16j8I7TFuzEYJIIrCsc9U9zsCfLXPTFXgARVGzU+Uo9quj5a4mcohUVGxIqU9KjY5oARG+fFP8ANwKhGfNGKlK8nNADXlBU8dq8e+NF6nmaTa7gFjSSdvxIA/ka9gaMMua+a/jvqpHjF7KNv9VBHG3tkbsf+PVvR0lc1paSueXajdm+vXkJO0cKPaoY0wc0qx4UE1KgFbbu7Nd9SWPgVIxwKRFpzDg1YyBjUZNSNUZpAM6mmHHJ96eWxUTHj86QDGPFVYh5moRL6yKP1qwx4JPQVWtD/wATG3P/AE1X+dZzInsWvEWf+Es1QN1+1Sf+hGprM8CtH4iaY2m+O7w4xHdEXCH/AHuv65rMsz+7BpQVpNMUDQwSAKeIyOabHKuMd/ep1dSOtdCNiIqQKgbrVx9uKqSdeAaGBDyDXr0Z/cof9kfyryIsB1FeuRMGt42XoUBH5VvQ6jRYjmxxUnmKRVInFN8xhXUUmXDio2YAVWMzetRNKx70yrks0/UCqhJJ5pSaYTTADTTS0hpgJSUGkzzQBuinA4NMFOHWszIlBp4qMU4UhjwaetRing1LESg1wXjyEJrMEw/5aRYP4Gu7U1yPj+HMFlP/AHWZD+PNRNaAcpErsMA1KHuIevNRQOU5wSKuxTRyDGRn0NYo1RWfUCBhxtNY99ZRXk7yeadzdOa6B7eJzyAarGxtlfcRzUyTe4pRb3OVm06YLhCrDpVzwlqMug+K7O5Zfk3+XJ/utwagvS4upFTIXOBVMs63CEk/eBP51zyST5jmklufSynIqUHFVrY5gjPqo/lU4ruKPK/GsW3xddHH3grf+OisxcKlb3jcB/FbjA/1SZrBfk1n1No7Dl+tOY01cYzQ+QKRQitlumMVbjOEz61VjXcwHTNZ9/8AaonFzI00UJZkixwDjHOO45FS5cuom7GneKGt2r2T4cW4gsEx1AFeFQXrzxFHHzibaR7V7v8AD2dZNPjYd8Vz1ZXsc9V3R6zanES1ZDZqvaYaFas7a5WcwZpjninE4qNmNAAg/eqamX529qgU/OMirDHAwKAI5ThgBXx98T52vPiNrLyNk/a5FH0U7R+iivsBhl1r4+8ezpbfFDWp/IjnC3s2I5RlT8x6j9a2pdTWmcvvXOM1LGB1pC0kjliVTJztQYAp6DA5OSa6EbEq4ApHbIpR0prVQyFhUZqQ81G1IQw80zHAp560zPFICGY/uz9Kq2x231ufSRT+tWJ/9WaqxnbcRMezg/rWVQzmeh/GR1Oq6VgDPkMSe/3q46w+4Aa7L4vwM8+j3YH7to2jz7gg/wBa4q0fAGCK0l/EkOO5rlUEQNQvKuflBp0MqyLterSRIRwK0tc1KJlb0pvmE1oPbgjjFVHtsDilZhqQTcx5xXqOlS+dotlJ/ehX+VeWSFlRl716P4akL+GbEnqEx+RNb0H7zBGoxqMmlY0wmuwqwGozSk00mhFIaTTSaCaaaoYE000tNNAAaTPNITTc80gN9etPBqMdaeDUGRIKeKjU1Ip5pAPpwplOBqWA8Gue8cpv8Pq2PuSqf510ArN8TwCfw1dr1KrvH4GplqmI85tnB+UmrQjXg45qhBy3XkVcVmUetc6NkSup2ZzVVywPrVnzAy1XkGTx0pgzHvoh5zHbjPNZd2gXaR6Vv3iZRWxntWHejAPtWM0YSR9B6RL5uj2cmc74UP8A46KvqawvCk5n8Kaa/rAo/SteaYQW8kp6IpY/hXUtUI838VzrN4mu3ByFITP0FYatk80+edp5nkc/NIxY/iaYnJ61mzdEifMvFK5wPakjHHrTWzk0hlmAAnJ7d6XUry7Gk/Y44UniBYgZ2suTn8RnP5/TDo12QjPWmNIN1DV1YGrmfoGnSvqUaSjLkNMwHbAwK9t8B272+loemDXmngy3+16xqE2MhYwgP4//AK69w8M6cI7VI9vauGfxHHUdtDs9Nl3W61pA5FYtirWx2N07VroQV4rJmIjioyCKmNRueKQDQfn/AAqwvI5qqAd4NT/MAMelAC4BYfWvjXxwd/j3WWY5P2yb/wBDNfZPIxn1r4w8UNu8VapI5yxupSf++zW9Fbm1PqZZ9hSjio1JY5qUCuhGo8HimuaceBTCSaYyInmmGpGqM0hDT2qPHyinE4NRg5QZpAQTj5DVJ+Bn0q/MMo30qi3SsqhEz1b4jXcM3gHTGZQzzPGyH0+Qk15lbj51PvXV+K7o3Xw/8NODkKpQ/UDH9K5a1AOM+tazd5iTNNQhOefwq1Esichjj3qKIZXA4qbzQowOTVo2FnufLX3rMmv5AeM1e+V2+YZoaGJl5VaTuxbmQLlmky4616d4YIPhu12nIw3/AKEa87uLaJeRn8q7rwZJu8PhD/yzkYfyP9a1oaSBbm+ajY09jxUZ612mg00hpTTG6U0MaetJSmmk1QxDTSaXNNY0gGk03PNKxpmeaYjoAaeDUYNSLUGZItPFRing1IEgNOFMBp4pAOBqO9i+0adcQ/342X9KeKkU0hHjgDRvu5yOCKv29wj4B4q34hsl0/X54sYST94n0P8A9fNZ/wBl53LXLZpmiZdaNG7VXeFgflNLFI68EZxTpJ9q5Ipl6FOeM+U6n0zWFcxBtwPGRW3JdhyR61ghLieVwBna2DWcrGMj2T4fszeCNP39VVgPoGOK1tfl8rw9etu2/uyM/Xiub+GuqC88PNZtgSWLlD7qeQf51Y+IN9JbeH1giPzTyYI9QOcVtF2iQjg2POKFOD1qhBfBzzyR1B6irgZWwwNZ3ub3LcJyvpT0XMo9BUcXGPpUu7YhJ79KoYXEu3gVVkk/dMc1FLNl6WACe5hiPRm+b6VEpW1IbPQfhhphaOUsOWKbv1Ne8aPYiNAcduK8m+GsW+C8mxgCYAflXsWnzful+lcDd9Tim7suSQDbSRMRwTU28MKixg5qSSRuajIJNKGpwIpAJxUozgY9KjC804ttCigBQ5LAGvjLxhGYvGGrRf3buUf+Pmvshmwa+QfH8Xk/EDXEIxi9l4+rE10UuptT6nOKMU8Hmkpe9bmo/qKafanimsKYyJuaYakbgVExxSAY3WocYAz6VIW+aoyeR9KkQx+QfpVJu9Xic5qk1RMmR1qQi/8AhHvHLafdk/gf/wBquftVAANaul3Eg+G2twrnaLmEk/Xr/IVj2pOBVJ3t6ExNiHHrVnaMdMmq0HKjjkVYBORitkbIY0IYZ6VEQI+M5qd8461Ufr3zSYBJMqLwoJrr/Bj79GlYgA+cf5CuKfBNdp4K/wCQHIfWZv5CtKPxgtzoGPFMJp7GozXaWIaa1LmmnpTQ0NNNNKaaaoYh6UwmlY00mkA0mmE05jUZNBJ0KmpFNQA1KpqSSYU8GogaeDUiJAaeDUYpwpASinCoxTwaQjkfiHYtJp9vfxcSQPsJ9j/9euPtNTwNkwKn1r1bU7JdR0u4tW/5aIQPY9v1rykW2GZHGGU4Ix3rnqJp3RSLyypLyGU+4NDw+YuN3FU/sC8YJUn0px05l6zED61N32L1Ibu1WDbISxXuV5xWbNqtraxzJbo7PJ1ZuMVtxacvUyOR9ain01dxzhl9xmokpPYhp9Cz8Kb118T3MBb5Z4CSM9SCP8TXUeP5Fe5tLduR5bMR9T/9auDDjTb+1mt3W2kWVf3gGNozyfpW/wCKdTF74tuFVgyRIqKQeCMZ/rRD3Y8rM4qzszn7mzEZ8xgSP+ei/wBajDvGePnU9x1rTQnpTHtYicoTEx64GVP4U7GvL2H2dyJioHJHGf8AGpLyYL8o7UyCJLOF5mC+ZJxle/vWfNOHcknrQ3ZDvZagz5Oat6VzfBv7q/zrOJzWp4fhe41OONQSXOKxqP3TKT0Pffhxpnk6AXI/1kgY/lXoVvHsGO1ZHhTTTZ+H4IyOeproVj4Fc19DkerHq+BQWzTMY4oBqQFzinK+e9MJpAOaBE240+QgAGq4f5ualkwYxQMrNIxPA718q/ExCPiTrgIwftTH88GvqwqFfHc18ufFlQnxQ1wDp5wP/ji1vS3ZrT3OMPyimAkmhnzSLya2NiYUjEmgcCkamMYTUbDINOY0w9DSERBHYkIuTSG2cZMk0Uf41Iqbs5zj/f20hSFOFWNfcDcf1pAQtHEQdszyt/sLxVF1IJBG368mr8koxj5mx6nAqhI55xx9Kzku5EjX0O7SHQNftpCcTQRlR/tCRef1qpbAVnxStGHVTxINrfmD/StOz7UUndEwNSHgCrI2kVBGtTHgYrpRuhsrADiqryZOAKmfmoWA64pNgVZWOD2rtfBP/IBb/rs38hXEykCu48Grt8Pg/wB6VjV0PiBbm+ajJpzGoya7iwprUtMJpoaEJprGgmmE0xgTUbNSk1GTQICc00mgmmk0COgFSrUK1KtSSyUU8VEDUgpASA08VGDTwakQ8U4GmA04UgJAa8y8VwnS/EkpPEVx+9X+v616YDXI/EDTftFjbXgGRCxRvof/AK4rKotBHKpcCYjDgCrCRxbgfvN6saxo7YK3BIrQth8w9uc1imaJmkcIoOcn+VVLyQrAGPfirC9OaZcL50RTHBqymc5c27TK7N6VT06ZxfAOxJ4GTV/UbhlJijHPQ1lxhob2Mt3rmlo0znejudUBSNJjjpTUfMQYelRvISrFug/nWxvcr39wS20E4FZbSZkAYsF7kdfwqy+XfPNMVxbyxymFJQGBZH6MM9KxldmMtSFWmVd//LLdt+brXsfw38Dyz3VjfyKdmwSH6nnFebaRYN4s8U29na2gt4WYM0auXIAAHU8819d+GtKtdF0mCByvmIo6VhKXRmM3ZGvZ2witEjHGBUvlEGnLLGAMU5pVYdKxMiBlFQsMHipXbngU0KTyaYEY5pd1BOOAKVEJPNACHOORmlUsq5OcCrMajGaW4QG1bGBjBouBnCVjKWI718y/GWMx/E/VCf4xG/5xrX1AI8oMDnrXzb8dkx8TpSAF3WsJP/fOP6VtT3Nae55iFdifkb8qlRSuMgj6ipSXYZaQ9MccUwKM5yfxNbm1h+aYx5pSaaaYxjGo2PFPY1GaQhO2KjbjmpDTCBzmkBXcZOaqv3q4RjORVN6zmRLYiX74rWsx0rKX74rYsx/KoodRQNWIcVI4+amwnHFPfG6uw3K8g5qFiQDVl6rSHg0mSVpcY6V2/g//AJF1P+ujfzrh3yVJrufCYx4chPqzH9a0ofENGyTTSaDTc12lgTTCacTUZNUMRjUZNOJqMmgTEY0wmlppNACE00mlJqMmkB0gqRetRLUi0hEop46VGKeKBDwaeDUYp47VIiQU4UwU4GkA8Gor21jv7Ca1lGUlUqfb3qQU4dalgeRTwtZ3s1rL/rIXKN7+9TRHCjFXPGVi8HimSUjak6iRSO/GD+orNjJB65FcuzsVFmpGQRzT2AA4qskgKgZ6VZBzHmrNDD1C12Xe/GQ/NYuoDDggYxXW30YltwQPmWuavVLRscYFYzRjNGjZTF7JST2onb90FB5PJrN026IhEJ6k4FXrg/McUk7ocXdFdjtFUp5ieM9KszuAhJNZU8mfxrOcuVXIm7Fiw1m/0i9F1p909vMvR0617V4C+PsIdLTxfCc9FvYVyP8AgaD+Y/KvBqfGAD83FcfM27nM3c+6dH8R6PrluJtK1G3vIjz+6kDY+o6itRJUJ++K+C7e4mtLhZrWeSCVejxOVYfiK7DR/i34z0VkCau15Ev/ACzu1EgI+v3v1qhWPssJu5GDTWVjwBgetfP+jftIgIi6vokiAjmS1kDD/vlsfzrvbD44eD71RuvZrY/9NoGH6jIosFj0IW5608IV61zVl8Q/DWoYFtrdk5PbzgD+RrUTV7e5GYZ0k91YH+VFmFi3JOsf19qqNeSyy4A/djr9KUXEbOM4x9asF4BZSgY3Mh/lQAxZSVGBxXzx8eITH8QIpiOJrKMg/QsP6V75HN8gGa8T+P8AHnV9HuOMNbyJn6Nn/wBmran8RcNzx8vk4oJFNIozW5uOzTXOaKTvQMY3WmMeKe3FMJoEMOc0w5HepG5qLac9aQDTjBqm/erhXOaqPxmonsTIgX7wrcsv9WDWH/FW9ZDESg+1Z0OpFM04lyAaJPvGljI4FEgCtk12nQV5Gw2M1A/Iqw6oTnNVpmUHAqGSV52whArvPDHHhq1z6N/6Ea8+kb0r0Pw+Nnh6zH/TPP6mtaHxDjuaLGm5oJpua7iwY1GTSsaYxpgITTCaCaaTQICaYTQTTSaQwJphNBNNzzQB/9k=" alt="Loïc Juvenal, fondateur de CONNEXIA" style="width:150px;height:150px;object-fit:cover;border-radius:50%;border:4px solid #6d28d9">
    <p><strong>Loïc Juvenal</strong> <span class="badge">Fondateur</span><br><span class="muted">Abomey-Calavi, Bénin</span></p>
    <p>Je suis Loïc Juvenal. Aujourd'hui, on est tous connectés sur nos téléphones, mais déconnectés dans la vraie vie. J'ai créé CONNEXIA pour remettre la vraie connexion au centre : sortir, se voir, se parler, acheter local.</p>
    <p class="muted">Événements, lieux à louer, produits et prestataires de ta ville, au même endroit. <strong>Là où ta ville se rencontre.</strong></p>
    <div class="actions" style="justify-content:center"><a class="btn" href="https://wa.me/2290151589091" target="_blank" rel="noopener">Écrire à Loïc sur WhatsApp</a>
    <a class="btn ghost" href="https://whatsapp.com/channel/0029VbE7dN377qVaHTcy6y3" target="_blank" rel="noopener">Rejoindre la chaîne WhatsApp</a></div></div>
    <div class="card"><h3>Questions fréquentes</h3>
    <details><summary><strong>C'est quoi CONNEXIA ?</strong></summary><p>La plateforme béninoise pour trouver des événements, louer un lieu, acheter et vendre, et rencontrer des prestataires près de chez toi.</p></details>
    <details><summary><strong>Comment acheter un ticket ?</strong></summary><p>Ouvre l'événement, choisis ton ticket et paie. Tu reçois un QR code unique, scanné une seule fois à l'entrée.</p></details>
    <details><summary><strong>Comment publier mon annonce ?</strong></summary><p>Touche Publier, remplis le strict nécessaire : titre, photo, prix, ville, date. Après validation, ton annonce apparaît pour tout le monde.</p></details>
    <details><summary><strong>C'est quoi la commission de 10 % ?</strong></summary><p>Sur chaque ticket vendu, CONNEXIA prend 10 % et l'organisateur reçoit 90 %.</p></details>
    <details><summary><strong>Comment installer l'application ?</strong></summary><p>Touche « Installer l'application » ci-dessus, ou dans Chrome : menu ⋮ puis « Ajouter à l'écran d'accueil ».</p></details></div>`;
}
function emptyHtml(type) {
  return `<div class="empty"><h3>Bientôt ici</h3><p class="muted">Sois le premier à publier dans cette rubrique.</p><button class="btn" onclick="go('publish')">Publier</button></div>`;
}
function listingCard(l) {
  return `<article class="card listing" onclick="showListing('${l.id}')">
    ${l.photo ? `<img class="cover" src="${l.photo}" alt="">` : ''}
    <span class="badge">${TYPE_ICON[l.type]} ${TYPE_LABEL[l.type]}</span>
    <h3>${esc(l.title)}</h3>
    <p class="muted small">${esc(l.city)}${l.date ? ' · ' + esc(l.date) : ''}${l.extra ? ' · ' + esc(l.extra) : ''}</p>
    <p class="price">${l.price ? money(l.price) : 'Gratuit'}</p></article>`;
}
async function showSearch(type, q) {
  view = 'search'; renderTop();
  app.innerHTML = `<h1>Chercher</h1>
    <input type="text" id="q" placeholder="Mot-clé…" value="${esc(q || '')}">
    <div class="filters"><select id="f-type"><option value="">Toutes les rubriques</option>${Object.keys(TYPE_LABEL).map(t => `<option value="${t}" ${t === type ? 'selected' : ''}>${TYPE_LABEL[t]}</option>`).join('')}</select>
    <select id="f-city"><option value="">Toutes les villes</option>${cityOptions('')}</select></div>
    <button class="btn block" style="margin-top:12px" onclick="runSearch()">Chercher</button><div id="results"></div>`;
  runSearch();
}
async function runSearch() {
  const type = document.getElementById('f-type').value, city = document.getElementById('f-city').value, q = document.getElementById('q').value;
  const { listings } = await api(`/api/listings?type=${encodeURIComponent(type)}&city=${encodeURIComponent(city)}&q=${encodeURIComponent(q)}`);
  if (listings.length) { document.getElementById('results').innerHTML = listings.map(listingCard).join(''); return; }
  const all = (await api('/api/listings')).listings;
  document.getElementById('results').innerHTML = `<div class="empty"><h3>Aucun résultat pour cette recherche</h3>
    <p class="muted">Essaie une autre ville ou une autre rubrique, ou publie la première annonce ici.</p>
    <div class="actions" style="justify-content:center"><button class="btn ghost" onclick="showSearch()">Tout afficher</button><button class="btn" onclick="go('publish')">Publier</button></div></div>`
    + (all.length ? '<h2>En attendant, regarde ce qui est déjà sur CONNEXIA</h2>' + all.map(listingCard).join('') : '');
}
async function likeListing(id) { if (needLogin()) return; await post('/api/listings/' + id + '/like'); showListing(id); }
async function commentListing(id) { try { await post('/api/listings/' + id + '/comments', { text: v('lc') }); showListing(id); } catch (e) { toast(e.message); } }
async function showListing(id) {
  const { listing: l } = await api('/api/listings/' + id);
  app.innerHTML = `<button class="btn ghost small-btn" onclick="go('search')">← Retour</button>
    <article class="card">${l.photo ? `<img class="cover" style="width:100%;border-radius:12px" src="${l.photo}" alt="">` : ''}
    <span class="badge">${TYPE_ICON[l.type]} ${TYPE_LABEL[l.type]}</span><h1>${esc(l.title)}</h1>
    <p class="muted">${esc(l.city)}${l.date ? ' · ' + esc(l.date) : ''}${l.extra ? ' · ' + esc(l.extra) : ''}${l.ownerName ? ' · par ' + esc(l.ownerName) : ''}</p>
    <p>${esc(l.description)}</p><p class="price">${l.price ? money(l.price) : 'Gratuit'}</p>
    <a class="btn ghost block" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(l.title + ' — ' + (l.price ? money(l.price) : 'Gratuit') + ' · ' + l.city + (l.date ? ' · ' + l.date : '') + '\nVoir sur CONNEXIA : https://connexia229.vercel.app')}">Partager sur WhatsApp / en statut</a>
    ${l.type === 'evenement' ? `<label>Nombre de tickets</label><input type="number" id="qty" value="1" min="1" max="10">
      <button class="btn block" onclick="buyTicket('${l.id}')">Acheter un ticket</button>
      <button class="btn ghost block" onclick="showGroup('${l.id}')">Groupe de discussion de l'événement</button>
      <p class="muted small center">${FEDAPAY ? 'Paiement Mobile Money via FedaPay.' : 'Mode test : paiement simulé, aucun argent prélevé. Le vrai paiement Mobile Money arrive bientôt.'}</p>`
      : (l.ownerId !== 'system' ? `<button class="btn block" onclick="openChat('${l.ownerId}')">Écrire au vendeur</button>` : '')}
    <div class="actions"><button onclick="likeListing('${l.id}')">${l.likedByMe ? '♥' : '♡'} J'aime · ${(l.likes || []).length}</button><button onclick="document.getElementById('lc').focus()">Commentaires · ${(l.comments || []).length}</button></div>
    ${(l.comments || []).map(c => `<div class="comment"><strong>${esc(c.authorName)}</strong> ${esc(c.text)}</div>`).join('')}
    ${ME ? `<div class="composer" style="margin-top:8px"><input type="text" id="lc" placeholder="Ton commentaire…"><button class="btn small-btn" onclick="commentListing('${l.id}')">Envoyer</button></div>` : '<p class="muted small">Connecte-toi pour aimer et commenter.</p>'}
    </article>`;
}
async function buyTicket(listingId) {
  if (needLogin()) return;
  try {
    const r = await post('/api/tickets', { listingId, quantity: parseInt(document.getElementById('qty').value, 10) || 1 });
    toast(r.note);
    if (r.paymentUrl) { location.href = r.paymentUrl; return; }
    showMyTickets();
  } catch (e) { toast(e.message); }
}

/* Auth */
function showAuth(mode) {
  view = 'account'; renderTop();
  if (mode === 'login') {
    app.innerHTML = `<h1>Se connecter</h1><div class="card">
      <label>Ton numéro de téléphone</label><input id="a-phone" type="tel" autocomplete="tel" placeholder="+229 …">
      <label>Mot de passe</label><input id="a-pw" type="password" autocomplete="current-password">
      <button class="btn block" onclick="doLogin()">Se connecter</button>
      <p class="center small">Pas encore de compte ? <a href="#" onclick="showAuth('register');return false">Crée ton compte gratuit</a></p></div>`;
  } else {
    app.innerHTML = `<h1>Crée ton compte gratuit</h1><div class="card">
      <label>Prénom</label><input id="a-first" autocomplete="given-name">
      <label>Nom</label><input id="a-last" autocomplete="family-name">
      <label>Téléphone</label><input id="a-phone" type="tel" autocomplete="tel" placeholder="+229 …">
      <label>Mot de passe (6 caractères minimum)</label><input id="a-pw" type="password" autocomplete="new-password">
      <label>Ta ville</label><select id="a-city">${cityOptions('Abomey-Calavi')}</select>
      <label>Bio (si tu veux)</label><input id="a-bio" placeholder="Dis qui tu es en une phrase" maxlength="160">
      <label>Photo de profil (si tu veux)</label><input id="a-photo" type="file" accept="image/*">
      <button class="btn block" onclick="doRegister()">Créer mon compte</button>
      <p class="center small">Déjà un compte ? <a href="#" onclick="showAuth('login');return false">Se connecter</a></p></div>`;
  }
}
async function doRegister() {
  try {
    const photo = await readPhoto(document.getElementById('a-photo').files[0]);
    const r = await post('/api/register', { firstName: v('a-first'), lastName: v('a-last'), phone: v('a-phone'), password: v('a-pw'), city: v('a-city'), bio: v('a-bio'), photo });
    ME = r.user; renderTop(); toast('Bienvenue sur CONNEXIA, ' + ME.firstName + ' '); go('account');
  } catch (e) { toast(e.message); }
}
async function doLogin() {
  try { const r = await post('/api/login', { phone: v('a-phone'), password: v('a-pw') }); ME = r.user; renderTop(); toast('Content de te revoir, ' + ME.firstName + ' '); go('account'); }
  catch (e) { toast(e.message); }
}
const v = id => document.getElementById(id).value.trim();
async function doLogout() { await post('/api/logout'); ME = null; renderTop(); go('home'); }

/* Publier */
const PUBLISH_FIELDS = {
  evenement: { title: 'Nom de ton événement', titlePh: 'Ex : Soirée grillades à Calavi', price: 'Prix du ticket en FCFA (0 si gratuit)', desc: "Décris ton événement : ambiance, artistes, programme…", descPh: 'Ex : Ambiance, DJ, grillades, entrée avec ticket QR…' },
  lieu: { title: 'Nom du lieu à louer', titlePh: 'Ex : Salle de fête climatisée à Calavi', price: 'Prix de location en FCFA (par jour)', desc: 'Décris le lieu et ses équipements', descPh: 'Ex : Clim, chaises et tables incluses, grand parking…' },
  produit: { title: 'Nom du produit', titlePh: 'Ex : iPhone 12, 128 Go, bon état', price: 'Prix de vente en FCFA', desc: 'Décris le produit', descPh: 'Ex : Batterie 90 %, vendu avec chargeur…' },
  prestataire: { title: 'Ton service en une phrase', titlePh: 'Ex : DJ animateur pour mariages et anniversaires', price: 'Ton tarif à partir de (FCFA)', desc: 'Décris ta prestation : ce que tu fais, ton expérience', descPh: 'Ex : 5 ans d\'expérience, je me déplace avec mon matériel…' }
};
const sel = (id, label, opts) => `<label>${label}</label><select id="${id}">${opts.map(o => `<option>${o}</option>`).join('')}</select>`;
const inp = (id, label, ph, type) => `<label>${label}</label><input id="${id}" ${type ? `type="${type}"` : ''} placeholder="${ph || ''}">`;
const RUBRIQUE_FIELDS = {
  evenement: () => sel('f-kind', "Type d'événement", ['Concert / Spectacle','Soirée / Fête','Conférence','Formation / Atelier','Mariage / Cérémonie','Sport','Religieux','Autre événement'])
    + inp('f-place', 'Lieu précis', 'Ex : Salle des fêtes, Godomey')
    + inp('f-time', "Heure de début", 'Ex : 19h00')
    + inp('f-capacity', 'Nombre de places / tickets disponibles', 'Ex : 300', 'number'),
  lieu: () => sel('f-kind', 'Type de lieu', ['Salle de fête','Espace plein air / Jardin','Salle de conférence','Bureau / Local','Studio / Appartement','Terrain','Autre lieu'])
    + inp('f-capacity', 'Capacité (nombre de personnes)', 'Ex : 200', 'number')
    + inp('f-area', 'Quartier', 'Ex : Godomey, près du carrefour')
    + sel('f-equip', 'Équipements inclus', ['Chaises et tables','Climatisation','Sono / Micro','Parking','Cuisine','Tout inclus','À préciser dans la description']),
  produit: () => sel('f-kind', 'Catégorie du produit', ['Téléphone / Électronique','Mode / Vêtements','Maison / Meubles','Beauté','Alimentation','Véhicule','Autre produit'])
    + sel('f-state', 'État du produit', ['Neuf','Occasion, très bon état','Occasion, bon état','À réparer'])
    + inp('f-qty', 'Quantité disponible', 'Ex : 1', 'number')
    + sel('f-delivery', 'Livraison', ['Retrait chez le vendeur','Livraison possible','Livraison gratuite dans la ville']),
  prestataire: () => sel('f-kind', 'Ton métier', ['DJ / Animation','Photographe / Vidéaste','Traiteur / Cuisine','Décoration','Maquillage / Coiffure','Mécanicien','Plombier','Électricien','Menuisier','Couturier / Tailleur','Graphiste / Design','Cours / Formation','Transport / Livraison','Autre métier'])
    + inp('f-zone', 'Zone où tu te déplaces', 'Ex : Cotonou et Calavi')
    + inp('f-exp', "Années d'expérience", 'Ex : 5 ans')
    + sel('f-dispo', 'Disponibilités', ['Tous les jours','Week-ends','Sur rendez-vous','En urgence aussi'])
};
function showPublish() {
  if (needLogin()) return;
  app.innerHTML = `<h1>Publier une annonce</h1><p class="muted">Chaque rubrique a ses propres champs. Ton annonce apparaîtra après validation.</p><div class="card">
    <label>Rubrique</label><select id="p-type" onchange="adaptPublish(this.value)">
      ${Object.keys(TYPE_LABEL).map(t => `<option value="${t}">${TYPE_ICON[t]} ${TYPE_LABEL[t]}</option>`).join('')}</select>
    <label id="p-title-label">Titre</label><input id="p-title">
    <label>Photo</label><input id="p-photo" type="file" accept="image/*">
    <div id="p-fields"></div>
    <label id="p-price-label">Prix en FCFA</label><input id="p-price" type="number" min="0" value="0">
    <label>Ville</label><select id="p-city">${cityOptions(ME.city)}</select>
    <div id="p-date-wrap"><label>Date de l'événement</label><input id="p-date" placeholder="Ex : Samedi 14 août 2027"></div>
    <label id="p-desc-label">Description</label><textarea id="p-desc" rows="3"></textarea>
    <button class="btn block" onclick="doPublish()">Publier</button></div>`;
  adaptPublish('evenement');
}
function adaptPublish(type) {
  const f = PUBLISH_FIELDS[type];
  document.getElementById('p-title-label').textContent = f.title;
  document.getElementById('p-title').placeholder = f.titlePh;
  document.getElementById('p-price-label').textContent = f.price;
  document.getElementById('p-desc-label').textContent = f.desc;
  document.getElementById('p-desc').placeholder = f.descPh;
  document.getElementById('p-date-wrap').style.display = type === 'evenement' ? 'block' : 'none';
  document.getElementById('p-fields').innerHTML = RUBRIQUE_FIELDS[type]();
}
function collectExtra() {
  const labels = { 'f-kind':'', 'f-place':'Lieu : ', 'f-time':'Heure : ', 'f-capacity':'Places : ', 'f-area':'Quartier : ', 'f-equip':'Équipements : ', 'f-state':'État : ', 'f-qty':'Quantité : ', 'f-delivery':'', 'f-zone':'Zone : ', 'f-exp':'Expérience : ', 'f-dispo':'Dispo : ' };
  return Object.keys(labels).map(id => { const el = document.getElementById(id); return el && el.value.trim() ? labels[id] + el.value.trim() : ''; }).filter(Boolean).join(' · ');
}
async function doPublish() {
  try {
    const photo = await readPhoto(document.getElementById('p-photo').files[0]);
    const r = await post('/api/listings', { type: v('p-type'), title: v('p-title'), price: v('p-price'), city: v('p-city'), date: v('p-date'), extra: collectExtra(), description: v('p-desc'), photo });
    toast(r.message); go('account');
  } catch (e) { toast(e.message); }
}

/* Communauté */

let STATUSES = [];
async function loadStatuses() { STATUSES = (await api('/api/statuses')).statuses; }
function showStatusForm() {
  document.getElementById('status-view').innerHTML = `<label>Ton statut</label><input id="status-text" placeholder="Ex : En route pour la soirée !">
    <label>Photo (optionnel)</label><input id="status-photo" type="file" accept="image/*">
    <button class="btn block" onclick="doStatus()">Publier mon statut (24 h)</button>`;
}
async function doStatus() {
  try { const photo = await readPhoto(document.getElementById('status-photo').files[0]); await post('/api/statuses', { text: v('status-text'), photo }); toast('Statut publié pour 24 h.'); showCommunity(); }
  catch (e) { toast(e.message); }
}
async function viewStatus(id) {
  await loadStatuses();
  const st = STATUSES.find(x => x.id === id); if (!st) return;
  if (ME && st.author.id !== ME.id) post('/api/statuses/' + id + '/view').catch(() => {});
  document.getElementById('status-view').innerHTML = `<div class="card center">${st.photo ? `<img src="${st.photo}" style="width:100%;border-radius:12px" alt="">` : ''}<p><strong>${esc(st.author.firstName)} ${esc(st.author.lastName)}</strong></p><p>${esc(st.text)}</p>
    <p class="muted small">${new Date(st.createdAt).toLocaleString('fr-FR')}${st.viewers ? ' · Vu par ' + st.views + ' personne(s)' + (st.viewers.length ? ' : ' + esc(st.viewers.join(', ')) : '') : ''}</p></div>`;
}
async function showGroup(listingId) {
  if (needLogin()) return;
  const g = await api('/api/groups/' + listingId);
  app.innerHTML = `<button class="btn ghost small-btn" onclick="showListing('${listingId}')">← Événement</button>
    <h1>Groupe : ${esc(g.title)}</h1><p class="muted">${g.members} membre(s) · discutez avant, pendant et après l'événement.</p>
    <div class="chat">${g.messages.map(m => `<div class="bubble ${m.fromId === ME.id ? 'mine' : ''}"><strong class="small">${esc(m.author.firstName)}</strong><br>${m.text ? esc(m.text) : ''}${m.photo ? `<img src="${m.photo}" alt="">` : ''}${m.audio ? voiceHtml(m) : ''}</div>`).join('') || '<p class="muted center">Sois le premier à écrire dans le groupe.</p>'}</div>
    <div class="chat-composer"><button type="button" class="chat-icon" title="Photo" onclick="photoChoice('group','${listingId}')">${ICON.camera}</button>
    <input type="text" id="group-text" placeholder="Écris au groupe…" onkeydown="if(event.key==='Enter')sendGroupText('${listingId}')">
    <button class="chat-send" onclick="sendGroupText('${listingId}')" title="Envoyer">${ICON.send}</button></div>`;
  window.scrollTo(0, document.body.scrollHeight);
}
async function sendGroupText(listingId) { try { await post('/api/groups/' + listingId, { text: v('group-text') }); showGroup(listingId); } catch (e) { toast(e.message); } }
async function sendGroupPhoto(input, listingId) { try { const photo = await readPhoto(input.files[0]); await post('/api/groups/' + listingId, { photo }); showGroup(listingId); } catch (e) { toast(e.message); } }
async function showCommunity() {
  const { posts } = await api('/api/posts'); const statuses = (await api('/api/statuses').catch(() => ({ statuses: [] }))).statuses;
  const myFriends = ME ? (await api('/api/friends').catch(() => ({ friends: [] }))).friends : [];
  app.innerHTML = `<h1>Communauté</h1><div class="card"><h3>Statuts (24 h)</h3>
    <div style="display:flex;gap:14px;overflow-x:auto;padding:6px 2px">
    ${ME ? `<div class="center" style="min-width:72px;cursor:pointer" onclick="showStatusForm()"><div class="avatar big" style="margin:auto;border:3px dashed #ea580c;display:flex;align-items:center;justify-content:center;font-size:26px;color:#ea580c">+</div><div class="small">Mon statut</div></div>` : ''}
    ${statuses.map(st => `<div class="center" style="min-width:72px;cursor:pointer" onclick="viewStatus('${st.id}')">${st.photo ? `<img class="avatar big" style="border:3px solid #6d28d9" src="${st.photo}" alt="">` : `<div class="avatar big" style="margin:auto;border:3px solid #6d28d9;display:flex;align-items:center;justify-content:center;font-weight:700;color:#6d28d9">${esc((st.author.firstName || '?')[0])}</div>`}<div class="small">${esc(st.author.firstName)}</div></div>`).join('') || '<p class="muted small">Aucun statut pour le moment.</p>'}
    </div><div id="status-view"></div></div><div class="card center"><h3>Invite tes amis sur CONNEXIA</h3><p class="muted">Plus on est nombreux, plus ça vit : discutez, publiez, rencontrez-vous dans la vraie vie.</p><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Rejoins-moi sur CONNEXIA Là où ta ville se rencontre : événements, lieux, produits et prestataires près de chez toi. https://connexia229.vercel.app')}">Inviter sur WhatsApp</a></div>
    ${ME ? `<div class="card"><label>Quoi de neuf, ${esc(ME.firstName)} ?</label><textarea id="post-text" rows="2" placeholder="Écris ta publication…"></textarea>
      <label>Photo ou vidéo courte</label><input id="post-photo" type="file" accept="image/*,video/*">
      ${myFriends.length ? `<label>Identifier des amis</label><div class="tag-picker">${myFriends.map(f => `<label class="tag-chip"><input type="checkbox" class="post-tag" value="${f.id}"> ${esc(f.firstName)} ${esc(f.lastName)}</label>`).join('')}</div>` : ''}
      <button class="btn block" onclick="doPost()">Publier</button></div>`
      : `<div class="empty"><h3>Rejoins la communauté</h3><p class="muted">Crée ton compte pour publier, aimer et commenter.</p><button class="btn" onclick="showAuth('register')">Créer mon compte</button></div>`}
    <div id="feed">${posts.length ? posts.map(postHtml).join('') : `<div class="empty"><h3>Sois le premier à publier</h3><p class="muted">Le fil attend ta première publication.</p></div>`}</div>`;
}
function postHtml(p) {
  const a = p.author || { firstName: 'Membre', lastName: '' };
  return `<article class="card"><div class="row">${avatar(a)}<div class="grow"><strong>${esc(a.firstName)} ${esc(a.lastName)}</strong><div class="muted small">${new Date(p.createdAt).toLocaleString('fr-FR')}</div></div></div>
    ${p.text ? `<p>${esc(p.text)}</p>` : ''}${p.tags && p.tags.length ? `<p class="muted small">Avec ${p.tags.map(t => '<strong>' + esc(t.name) + '</strong>').join(', ')}</p>` : ''}${p.photo ? `<img class="post-photo" src="${p.photo}" alt="">` : ''}${p.video ? `<video class="post-photo" controls playsinline preload="metadata" src="${p.video}"></video>` : ''}
    <div class="actions"><button onclick="likePost('${p.id}')">${p.likedByMe ? '♥' : '♡'} ${p.likes.length}</button><button onclick="document.getElementById('c-${p.id}').focus()">${p.comments.length}</button></div>
    ${p.comments.map(c => `<div class="comment"><strong>${esc(c.authorName)}</strong> ${esc(c.text)}</div>`).join('')}
    ${ME ? `<div class="composer" style="margin-top:8px"><input type="text" id="c-${p.id}" placeholder="Ton commentaire…"><button class="btn small-btn" onclick="commentPost('${p.id}')">Envoyer</button></div>` : ''}
    </article>`;
}
async function readVideo(file) { if (!file) return ''; if (file.size > 6 * 1024 * 1024) throw new Error('Vidéo trop lourde : courte, 6 Mo maximum (environ 30 secondes).');
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); }); }
async function doPost() {
  try { const f = document.getElementById('post-photo').files[0];
    const isVideo = f && f.type.startsWith('video/');
    const photo = isVideo ? '' : await readPhoto(f);
    const video = isVideo ? await readVideo(f) : '';
    const tags = [...document.querySelectorAll('.post-tag:checked')].map(x => x.value);
    await post('/api/posts', { text: v('post-text'), photo, video, tags }); toast('Publication envoyée'); showCommunity(); }
  catch (e) { toast(e.message); }
}
async function likePost(id) { if (needLogin()) return; await post(`/api/posts/${id}/like`); showCommunity(); }
async function commentPost(id) { try { await post(`/api/posts/${id}/comments`, { text: v('c-' + id) }); showCommunity(); } catch (e) { toast(e.message); } }

/* Compte */
async function showAccount() {
  if (!ME) return showAuth('register');
  const fr = await api('/api/friends').catch(() => ({ count: 0, incoming: [] }));
  const scanner = await api('/api/my/scanner').catch(() => ({ enabled: false, listings: [] }));
  app.innerHTML = `<div class="card center">${avatar(ME, 'big')}<h1>${esc(ME.firstName)} ${esc(ME.lastName)}${ME.isAdmin ? ' <span class="badge">Admin</span>' : ''}</h1>
    <p class="muted">${esc(ME.city)}${ME.bio ? ' · ' + esc(ME.bio) : ''}</p><p><strong>${fr.count}</strong> ami(s)</p><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Rejoins-moi sur CONNEXIA Là où ta ville se rencontre : événements, lieux, produits et prestataires près de chez toi. https://connexia229.vercel.app')}">Inviter mes amis sur WhatsApp</a></div>
    ${fr.incoming.length ? `<div class="card"><h3>Invitations reçues (${fr.incoming.length})</h3>${fr.incoming.map(r => `<div class="row">${avatar(r.from)}<div class="grow"><strong>${esc(r.from.firstName)} ${esc(r.from.lastName)}</strong></div><button class="btn small-btn" onclick="respondFriend('${r.id}',true)">Accepter</button><button class="btn ghost small-btn" onclick="respondFriend('${r.id}',false)">Refuser</button></div>`).join('')}</div>` : ''}
    <button class="menu-entry" onclick="showProfileEdit()"><span class="menu-icon">${ICON.user}</span>Mon profil (photo, bio)</button>
    <button class="menu-entry" onclick="showMyListings()"><span class="menu-icon">${ICON.megaphone}</span>Mes annonces</button>
    <button class="menu-entry" onclick="go('publish')"><span class="menu-icon">${ICON.plus}</span>Publier une annonce</button>
    <button class="menu-entry" onclick="showFriends()"><span class="menu-icon">${ICON.users}</span>Mes amis et invitations</button>
    <button class="menu-entry" onclick="showConversations()"><span class="menu-icon">${ICON.message}</span>Mes messages</button>
    <button class="menu-entry" onclick="showMyTickets()"><span class="menu-icon">${ICON.ticket}</span>Mes tickets</button>
    ${scanner.enabled ? `<button class="menu-entry" onclick="showScanner()"><span class="menu-icon">${ICON.camera}</span>Scanner les tickets de ma publication</button>` : ''}
    ${ME.isAdmin ? `<button class="menu-entry" onclick="enterAdmin()"><span class="menu-icon">${ICON.shield}</span>Admin (Loïc)</button>` : ''}
    <button class="menu-entry" onclick="toggleBasic()"><span class="menu-icon">${ICON.phone}</span>Mode basique (économise les données) : ${localStorage.getItem('connexia_basic') ? 'activé' : 'désactivé'}</button>
    <button class="menu-entry" onclick="doLogout()"><span class="menu-icon">${ICON.logout}</span>Se déconnecter</button>`;
}
function showProfileEdit() {
  app.innerHTML = `<h1>Mon profil</h1><div class="card center"><div id="profile-photo-preview" onclick="document.getElementById('e-photo').click()" style="cursor:pointer" title="Toucher pour changer la photo">${avatar(ME, 'big')}</div><p class="muted small">Touche ta photo pour la changer</p><button class="btn ghost" onclick="document.getElementById('e-photo').click()">Choisir une photo (galerie ou appareil)</button></div><div class="card">
    <label>Prénom</label><input id="e-first" value="${esc(ME.firstName)}">
    <label>Nom</label><input id="e-last" value="${esc(ME.lastName)}">
    <label>Bio</label><input id="e-bio" value="${esc(ME.bio || '')}" maxlength="160" placeholder="Dis qui tu es en une phrase">
    <label>Ville</label><select id="e-city">${cityOptions(ME.city)}</select>
    <input id="e-photo" type="file" accept="image/*" style="display:none" onchange="previewProfilePhoto(this)">
    <button class="btn block" onclick="doProfile()">Enregistrer</button></div>
    ${ME.mustChangePassword ? `<div class="card"><h3>Choisis ton nouveau mot de passe</h3><p class="muted">Tu te connectes avec un code temporaire donné par l'admin. Choisis maintenant ton propre mot de passe.</p>` : '<div style="display:none"><div class="card"><h3>Changer mon mot de passe</h3>'}
    <label>Mot de passe actuel</label><input id="pw-current" type="password" autocomplete="current-password">
    <label>Nouveau mot de passe</label><input id="pw-next" type="password" autocomplete="new-password" placeholder="6 caractères minimum">
    <button class="btn block" onclick="doChangePassword()">Changer mon mot de passe</button></div>${ME.mustChangePassword ? '' : '</div>'}`;
}
async function previewProfilePhoto(input) {
  const file = input.files[0]; if (!file) return;
  const data = await readPhoto(file);
  document.getElementById('profile-photo-preview').innerHTML = `<img class="avatar big" src="${data}" alt="">`;
  toast('Nouvelle photo prête, touche Enregistrer ');
}
async function doChangePassword() {
  try { await post('/api/profile/password', { current: v('pw-current'), next: v('pw-next') }); toast('Mot de passe changé.'); ME.mustChangePassword = false; go('account'); }
  catch (e) { toast(e.message); }
}
async function doProfile() {
  try {
    const file = document.getElementById('e-photo').files[0];
    const body = { firstName: v('e-first'), lastName: v('e-last'), bio: v('e-bio'), city: v('e-city') };
    if (file) body.photo = await readPhoto(file);
    const r = await post('/api/profile', body); ME = r.user; renderTop(); toast('Profil mis à jour '); go('account');
  } catch (e) { toast(e.message); }
}
async function showMyListings() {
  const { listings } = await api('/api/my/listings');
  app.innerHTML = `<h1>Mes annonces</h1>${listings.length ? listings.map(l => `<div class="card"><span class="badge ${l.status === 'pending' ? 'pending' : l.status === 'refused' ? 'refused' : ''}">${l.status === 'approved' ? 'En ligne' : l.status === 'pending' ? 'En attente de validation' : 'Refusée'}</span><h3>${esc(l.title)}</h3><p class="muted small">${TYPE_LABEL[l.type]} · ${esc(l.city)} · ${money(l.price)}</p>${l.ticketStats ? `<p>Tickets vendus : <strong>${l.ticketStats.sold}</strong> · Scannés : <strong>${l.ticketStats.scanned}</strong> · Restants : <strong>${l.ticketStats.remaining}</strong></p><button class="btn small-btn" onclick="showScanner()">Scanner mes tickets</button>` : ''}</div>`).join('') : emptyHtml()}`;
}
async function showFriends() {
  const fr = await api('/api/friends');
  app.innerHTML = `<h1>Mes amis (${fr.count})</h1>
    ${fr.incoming.length ? `<div class="card"><h3>Invitations reçues</h3>${fr.incoming.map(r => `<div class="row">${avatar(r.from)}<div class="grow"><strong>${esc(r.from.firstName)} ${esc(r.from.lastName)}</strong></div><button class="btn small-btn" onclick="respondFriend('${r.id}',true)">Accepter</button><button class="btn ghost small-btn" onclick="respondFriend('${r.id}',false)">Refuser</button></div>`).join('')}</div>` : ''}
    <div class="card"><label>Chercher une personne par prénom ou nom</label><div class="composer"><input type="text" id="friend-q" placeholder="Ex : Aïcha"><button class="btn" onclick="searchPeople()">Chercher</button></div><div id="people"></div></div>
    ${fr.friends.length ? fr.friends.map(u => `<div class="card row">${avatar(u)}<div class="grow"><strong>${esc(u.firstName)} ${esc(u.lastName)}</strong><div class="muted small">${esc(u.city)}${u.bio ? ' · ' + esc(u.bio) : ''}</div></div><button class="btn small-btn" onclick="openChat('${u.id}')">Écrire</button></div>`).join('') : `<div class="empty"><h3>Pas encore d'amis ici</h3><p class="muted">Cherche une personne ci-dessus et envoie-lui une invitation.</p></div>`}`;
  window._outgoing = fr.outgoing; window._friendIds = fr.friends.map(u => u.id);
}
async function searchPeople() {
  const { users } = await api('/api/users?q=' + encodeURIComponent(v('friend-q')));
  const others = users.filter(u => u.id !== ME.id);
  document.getElementById('people').innerHTML = others.length ? others.map(u => `<div class="row" style="margin-top:12px">${avatar(u)}<div class="grow"><strong>${esc(u.firstName)} ${esc(u.lastName)}</strong><div class="muted small">${esc(u.city)}</div></div>
    ${window._friendIds.includes(u.id) ? '<span class="badge">Ami</span>' : window._outgoing.includes(u.id) ? '<span class="badge pending">Invitation envoyée</span>' : `<button class="btn small-btn" onclick="addFriend('${u.id}')">Ajouter</button>`}</div>`).join('')
    : '<p class="muted">Personne trouvée avec ce nom pour le moment.</p>';
}
async function addFriend(id) { try { await post('/api/friends/request', { toId: id }); toast('Invitation envoyée'); showFriends(); } catch (e) { toast(e.message); } }
async function respondFriend(requestId, accept) { await post('/api/friends/respond', { requestId, accept }); toast(accept ? 'Vous êtes amis ' : 'Invitation refusée'); showAccount(); }

/* Messages */
async function showConversations() {
  const { conversations } = await api('/api/messages/conversations');
  app.innerHTML = `<h1>Mes messages</h1>${conversations.length ? conversations.map(c => `<div class="card row" onclick="openChat('${c.user.id}')" style="cursor:pointer">${avatar(c.user)}<div class="grow"><strong>${esc(c.user.firstName)} ${esc(c.user.lastName)}</strong><div class="muted small">${esc(c.preview)}</div></div></div>`).join('')
    : `<div class="empty"><h3>Aucune discussion</h3><p class="muted">Ajoute des amis, puis écris-leur ici.</p><button class="btn" onclick="showFriends()">Trouver des amis</button></div>`}`;
}
let chatWith = null, recorder = null, recordChunks = [], chatTimer = null;
function msgTime(ts) { return new Date(ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }
function dayLabel(ts) { const d = new Date(ts), now = new Date(); const same = (a,b) => a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate();
  if (same(d, now)) return "Aujourd'hui"; const y = new Date(now); y.setDate(now.getDate()-1); if (same(d, y)) return 'Hier';
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }
function voiceHtml(m) { const bars = Array.from({length: 28}, (_, i) => { const h = 6 + Math.abs(Math.sin((m.id.charCodeAt(i % m.id.length) + i * 7))) * 20; return `<span style="height:${h.toFixed(0)}px"></span>`; }).join('');
  return `<div class="voice"><button class="voice-play" onclick="playVoice(this)" aria-label="Écouter le vocal">▶</button><div class="voice-wave">${bars}</div><span class="voice-time">0:00</span><audio preload="metadata" src="${m.audio}" onloadedmetadata="this.parentElement.querySelector('.voice-time').textContent=fmtDur(this.duration)" ontimeupdate="voiceProgress(this)" onended="this.parentElement.querySelector('.voice-play').textContent='▶'"></audio></div>`; }
function photoChoice(kind, listingId) {
  const old = document.getElementById('photo-choice'); if (old) old.remove();
  const handler = kind === 'group' ? `sendGroupPhoto(this,'${listingId}')` : 'sendPhoto(this)';
  const accept = kind === 'group' ? 'image/*' : 'image/*,video/*';
  const div = document.createElement('div'); div.id = 'photo-choice'; div.className = 'sheet-backdrop';
  div.innerHTML = `<div class="sheet"><h3>Envoyer une photo</h3>
    <label class="sheet-btn">Prendre une photo maintenant<input type="file" accept="image/*" capture="environment" hidden onchange="${handler};document.getElementById('photo-choice').remove()"></label>
    <label class="sheet-btn">Choisir dans la galerie<input type="file" accept="${accept}" hidden onchange="${handler};document.getElementById('photo-choice').remove()"></label>
    <button class="sheet-btn ghost" onclick="document.getElementById('photo-choice').remove()">Annuler</button></div>`;
  div.onclick = e => { if (e.target === div) div.remove(); };
  document.body.appendChild(div);
}
function fmtDur(d) { if (!isFinite(d)) return '0:00'; const s = Math.round(d); return Math.floor(s/60) + ':' + String(s%60).padStart(2,'0'); }
async function playVoice(btn) { const a = btn.parentElement.querySelector('audio');
  if (!a.paused) { a.pause(); btn.textContent = '▶'; return; }
  document.querySelectorAll('audio').forEach(x => { if (x !== a && !x.paused) { x.pause(); const b = x.parentElement.querySelector('.voice-play'); if (b) b.textContent = '▶'; } });
  if (a.src.startsWith('data:')) { try { const blob = await (await fetch(a.src)).blob(); a.src = URL.createObjectURL(blob); } catch (e) {} }
  try { await a.play(); btn.textContent = '❚❚'; } catch (e) { toast('Lecture impossible, réessaie.'); } }
function voiceProgress(a) { const w = a.parentElement.querySelector('.voice-wave'); const t = a.parentElement.querySelector('.voice-time'); if (t) t.textContent = fmtDur(a.currentTime); if (w && a.duration) { const n = Math.floor(a.currentTime / a.duration * w.children.length); [...w.children].forEach((b, i) => b.classList.toggle('played', i <= n)); } }
function ticks(m) { if (m.fromId !== ME.id) return ''; if (m.status === 'read') return '<span class="ticks read">✓✓</span>'; if (m.status === 'delivered') return '<span class="ticks">✓✓</span>'; return '<span class="ticks">✓</span>'; }
function chatHtml(messages) { let lastDay = ''; return messages.map(m => { const day = dayLabel(m.createdAt); const sep = day !== lastDay ? `<div class="day-sep">${day}</div>` : ''; lastDay = day;
  return sep + `<div class="bubble ${m.fromId === ME.id ? 'mine' : ''}" data-mid="${m.id}">${m.deleted ? '<em class="muted">Ce message a été supprimé</em>' : `${m.forwarded ? '<div class="fwd">Transféré</div>' : ''}${m.replyTo ? `<div class="quote">${esc(m.replyTo.text)}</div>` : ''}${m.text ? esc(m.text) : ''}${m.photo ? `<img src="${m.photo}" alt="">` : ''}${m.video ? `<video controls playsinline preload="metadata" src="${m.video}" style="max-width:100%;border-radius:10px"></video>` : ''}${m.audio ? voiceHtml(m) : ''}${m.file ? `<a href="${m.file}" download="${esc(m.fileName || 'fichier')}" style="display:block;font-weight:700">Télécharger : ${esc(m.fileName || 'fichier')}</a>` : ''}${m.edited ? '<span class="edited">modifié</span>' : ''}`}<button class="msg-menu-btn" onclick="msgMenu('${m.id}')" aria-label="Options du message">⋮</button><span class="msg-meta">${msgTime(m.createdAt)} ${ticks(m)}</span></div>`; }).join(''); }
let chatMessages = [], replyToMsg = null;
function msgMenu(mid) { const m = chatMessages.find(x => x.id === mid); if (!m || m.deleted) return;
  const mine = m.fromId === ME.id; const canEdit = mine && m.text && Date.now() - m.createdAt < 15*60*1000;
  let sheet = document.getElementById('msg-sheet'); if (sheet) sheet.remove();
  sheet = document.createElement('div'); sheet.id = 'msg-sheet'; sheet.className = 'sheet-wrap';
  sheet.innerHTML = `<div class="sheet" onclick="event.stopPropagation()">
    <button onclick="replyMsg('${m.id}')">Répondre</button>
    ${m.text ? `<button onclick="copyMsg('${m.id}')">Copier</button>` : ''}
    <button onclick="forwardMsg('${m.id}')">Transférer</button>
    ${m.text ? `<button onclick="shareMsg('${m.id}')">Partager</button>` : ''}
    ${canEdit ? `<button onclick="editMsg('${m.id}')">Modifier</button>` : ''}
    <button class="danger" onclick="deleteMsg('${m.id}', ${mine})">Supprimer</button>
    <button onclick="closeSheet()">Annuler</button></div>`;
  sheet.onclick = closeSheet; document.body.appendChild(sheet); }
function closeSheet() { const s = document.getElementById('msg-sheet'); if (s) s.remove(); }
function replyMsg(mid) { closeSheet(); replyToMsg = chatMessages.find(x => x.id === mid); const bar = document.getElementById('reply-bar');
  if (bar && replyToMsg) { bar.hidden = false; bar.querySelector('span').textContent = replyToMsg.text || (replyToMsg.photo ? 'Photo' : replyToMsg.audio ? 'Vocal' : 'Fichier'); }
  const input = document.getElementById('msg-text'); if (input) input.focus(); }
function cancelReply() { replyToMsg = null; const bar = document.getElementById('reply-bar'); if (bar) bar.hidden = true; }
async function copyMsg(mid) { closeSheet(); const m = chatMessages.find(x => x.id === mid); try { await navigator.clipboard.writeText(m.text); toast('Message copié.'); } catch (e) { toast('Copie impossible sur ce téléphone.'); } }
async function shareMsg(mid) { closeSheet(); const m = chatMessages.find(x => x.id === mid);
  if (navigator.share) { try { await navigator.share({ text: m.text }); } catch (e) {} }
  else window.open('https://wa.me/?text=' + encodeURIComponent(m.text), '_blank'); }
async function editMsg(mid) { closeSheet(); const m = chatMessages.find(x => x.id === mid); const text = prompt('Modifier ton message :', m.text); if (!text || text === m.text) return;
  try { await api('/api/messages/one/' + mid, { method: 'PATCH', body: JSON.stringify({ text }) }); openChat(chatWith); } catch (e) { toast(e.message); } }
function deleteMsg(mid, mine) { const sheet = document.getElementById('msg-sheet'); if (!sheet) return;
  sheet.querySelector('.sheet').innerHTML = '<div class="sheet-title">Supprimer ce message ?</div>' +
    (mine ? `<button class="danger" onclick="doDelete('${mid}','all')">Supprimer pour tout le monde</button>` : '') +
    `<button onclick="doDelete('${mid}','me')">Supprimer pour moi seul</button><button onclick="closeSheet()">Annuler</button>`; }
async function doDelete(mid, scope) { closeSheet();
  try { await api('/api/messages/one/' + mid, { method: 'DELETE', body: JSON.stringify({ scope }) }); openChat(chatWith); } catch (e) { toast(e.message); } }
async function forwardMsg(mid) { const m = chatMessages.find(x => x.id === mid);
  try { const { conversations } = await api('/api/messages/conversations');
    const sheet = document.getElementById('msg-sheet'); if (!sheet) return;
    sheet.querySelector('.sheet').innerHTML = '<div class="sheet-title">Transférer à…</div>' +
      (conversations.length ? conversations.map(c => `<button onclick="doForward('${mid}','${c.user.id}')">${esc(c.user.firstName)} ${esc(c.user.lastName)}</button>`).join('') : '<div class="sheet-title">Aucune discussion pour le moment.</div>') +
      '<button onclick="closeSheet()">Annuler</button>';
  } catch (e) { toast(e.message); } }
async function doForward(mid, toId) { closeSheet(); const m = chatMessages.find(x => x.id === mid);
  try { await post('/api/messages/' + toId, { text: m.text || '', photo: m.photo || '', audio: m.audio || '', file: m.file || '', fileName: m.fileName || '', forwarded: true }); toast('Message transféré.'); } catch (e) { toast(e.message); } }
async function openChat(userId) {
  if (needLogin()) return;
  chatWith = userId;
  const { messages, user, online } = await api('/api/messages/' + userId); chatMessages = messages; replyToMsg = null;
  app.innerHTML = `<button class="btn ghost small-btn" onclick="showConversations()">← Messages</button>
    <div class="row" style="margin-top:12px">${avatar(user)}<div><h2 style="margin:0">${esc(user.firstName)} ${esc(user.lastName)}</h2><div class="muted small">${online ? 'En ligne' : ''}</div></div><button class="chat-icon call-btn" onclick="startCall('${user.id}','${esc(user.firstName)} ${esc(user.lastName)}')" title="Appel vocal">${ICON.phoneCall}</button></div>
    <div class="chat" id="chat-box">${messages.length ? chatHtml(messages) : '<p class="muted center">Dis bonjour</p>'}</div>
    <div id="reply-bar" class="reply-bar" hidden><span></span><button onclick="cancelReply()" aria-label="Annuler la réponse">✕</button></div>
    <div class="chat-composer">
      <button type="button" class="chat-icon" title="Photo ou vidéo" onclick="photoChoice('chat')">${ICON.camera}</button>
      <label class="chat-icon" title="Fichier PDF ou document">${ICON.clip}<input type="file" accept=".pdf,.doc,.docx,.txt" hidden onchange="sendFile(this)"></label>
      <input type="text" id="msg-text" placeholder="Écris ton message…" onkeydown="if(event.key==='Enter')sendText()">
      <button class="chat-icon" id="mic-btn" title="Maintiens pour enregistrer un vocal">${ICON.mic}</button><div id="rec-hint" class="rec-hint" hidden>Glisse vers le haut pour verrouiller · relâche pour envoyer</div>
    <div id="rec-panel" class="rec-panel" hidden>
      <div class="rec-top"><span id="rec-time">0:00</span><div id="rec-wave" class="rec-wave"></div></div>
      <div class="rec-actions">
        <button class="rec-trash" onclick="cancelRecord()" title="Supprimer le vocal">🗑</button>
        <button class="rec-pause" id="rec-pause" onclick="pauseRecord()">❚❚&nbsp; Pause</button>
        <button class="rec-send" onclick="sendRecord()" title="Envoyer le vocal">${ICON.send}</button>
      </div>
    </div>
      <button class="chat-send" onclick="sendText()" title="Envoyer">${ICON.send}</button>
    </div>`;
  window.scrollTo(0, document.body.scrollHeight);
  bindMic();
  clearInterval(chatTimer);
  chatTimer = setInterval(async () => { if (!document.getElementById('chat-box') || chatWith !== userId) { clearInterval(chatTimer); return; }
    try { const r = await api('/api/messages/' + userId); chatMessages = r.messages; const box = document.getElementById('chat-box'); if (box && !document.getElementById('msg-sheet')) box.innerHTML = r.messages.length ? chatHtml(r.messages) : '<p class="muted center">Dis bonjour</p>'; } catch (e) {} }, 5000);
}
async function sendText() { const text = v('msg-text'); if (!text) return; await post('/api/messages/' + chatWith, { text, replyTo: replyToMsg ? replyToMsg.id : null }); replyToMsg = null; openChat(chatWith); }
async function sendFile(input) {
  const f = input.files[0]; if (!f) return;
  if (f.size > 1800000) { toast('Fichier trop lourd, 2 Mo maximum.'); return; }
  try {
    const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
    await post('/api/messages/' + chatWith, { file: data, fileName: f.name }); openChat(chatWith);
  } catch (e) { toast(e.message); }
}
async function sendPhoto(input) { try { const f = input.files[0]; if (f && f.type.startsWith('video/')) { const video = await readVideo(f); await post('/api/messages/' + chatWith, { video }); } else { const photo = await readPhoto(f); await post('/api/messages/' + chatWith, { photo }); } openChat(chatWith); } catch (e) { toast(e.message); } }
let recLocked = false, recStartY = 0, recCancelled = false, recTimer = null, recSeconds = 0, recPaused = false, recAnim = null, recDownAt = 0, recStopPending = false;
function showRecPanel(show) { const p = document.getElementById('rec-panel'); if (p) p.hidden = !show; const h = document.getElementById('rec-hint'); if (h && show) h.hidden = true;
  if (show) { const w = document.getElementById('rec-wave'); if (w) w.innerHTML = ''; const t = document.getElementById('rec-time'); if (t) t.textContent = '0:00'; const b = document.getElementById('rec-pause'); if (b) b.innerHTML = '❚❚&nbsp; Pause'; } }
function pauseRecord() { if (!recorder) return; const b = document.getElementById('rec-pause');
  if (recorder.state === 'recording') { recorder.pause(); recPaused = true; if (b) b.innerHTML = '▶&nbsp; Reprendre'; }
  else if (recorder.state === 'paused') { recorder.resume(); recPaused = false; if (b) b.innerHTML = '❚❚&nbsp; Pause'; } }
function cancelRecord() { recCancelled = true; recLocked = false; if (recorder && recorder.state !== 'inactive') recorder.stop(); showRecPanel(false); }
function sendRecord() { recCancelled = false; recLocked = false; if (recorder && recorder.state !== 'inactive') recorder.stop(); showRecPanel(false); }
async function startRecord() {
  const btn = document.getElementById('mic-btn');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = ['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
    recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined); recordChunks = [];
    recorder.ondataavailable = e => { if (e.data.size) recordChunks.push(e.data); };
    recorder.onstop = async () => {
      stream.getTracks().forEach(t => t.stop()); clearInterval(recTimer); cancelAnimationFrame(recAnim); showRecPanel(false);
      if (btn) btn.classList.remove('recording');
      const hint = document.getElementById('rec-hint'); if (hint) hint.hidden = true;
      if (recCancelled) { toast('Vocal annulé.'); return; }
      const blob = new Blob(recordChunks, { type: recorder.mimeType || 'audio/webm' });
      if (!blob.size) return toast('Vocal trop court, maintiens le micro.');
      if (blob.size > 1500000) return toast('Vocal trop long, réessaie plus court.');
      const reader = new FileReader();
      reader.onload = async () => { try { await post('/api/messages/' + chatWith, { audio: reader.result }); openChat(chatWith); } catch (e) { toast(e.message); } };
      reader.readAsDataURL(blob);
    };
    recorder.start(250);
    if (recStopPending) { recStopPending = false; setTimeout(() => { if (recorder && recorder.state === 'recording' && !recLocked) recorder.stop(); }, 400); }
    recSeconds = 0; recPaused = false;
    clearInterval(recTimer);
    recTimer = setInterval(() => { if (!recPaused) { recSeconds++; const t = document.getElementById('rec-time'); if (t) t.textContent = fmtDur(recSeconds); } }, 1000);
    try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); const src = ctx.createMediaStreamSource(stream); const an = ctx.createAnalyser(); an.fftSize = 64; src.connect(an);
      const data = new Uint8Array(an.frequencyBinCount);
      const draw = () => { const w = document.getElementById('rec-wave'); if (!w || !recorder || recorder.state === 'inactive') return; an.getByteFrequencyData(data);
        const avg = data.reduce((a,b)=>a+b,0)/data.length; const bar = document.createElement('span'); bar.style.height = Math.max(4, Math.min(34, avg)) + 'px'; w.appendChild(bar);
        while (w.children.length > 42) w.removeChild(w.firstChild);
        recAnim = requestAnimationFrame(draw); };
      draw();
    } catch (e) {}
    if (btn) btn.classList.add('recording');
    const hint = document.getElementById('rec-hint'); if (hint) { hint.hidden = false; hint.textContent = 'Glisse vers le haut pour verrouiller · relâche pour envoyer'; }
  } catch (e) { toast('Micro refusé. Autorise le micro dans Chrome pour envoyer un vocal.'); }
}
function bindMic() {
  const btn = document.getElementById('mic-btn'); if (!btn) return;
  btn.addEventListener('pointerdown', e => { e.preventDefault(); recLocked = false; recCancelled = false; recStopPending = false; recStartY = e.clientY; recDownAt = Date.now(); try { btn.setPointerCapture(e.pointerId); } catch (err) {} startRecord(); });
  btn.addEventListener('pointermove', e => { if (!recorder || recorder.state !== 'recording') return;
    if (recStartY - e.clientY > 60 && !recLocked) { recLocked = true; showRecPanel(true); } });
  const release = () => { const quick = Date.now() - recDownAt < 350;
    if (quick && !recLocked) { recLocked = true; showRecPanel(true); return; }
    if (recLocked) return;
    if (recorder && recorder.state === 'recording') recorder.stop(); else recStopPending = true; };
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
}

/* Appels vocaux */
let pc = null, callId = null, callTimer = null, callSeconds = 0, callPoll = null, localStream = null, seenIce = 0;
function callOverlay(name, status, buttons) {
  let o = document.getElementById('call-overlay'); if (o) o.remove();
  o = document.createElement('div'); o.id = 'call-overlay'; o.className = 'call-overlay';
  o.innerHTML = `<div class="call-name">${esc(name)}</div><div class="call-status" id="call-status">${status}</div><div class="call-actions">${buttons}</div><audio id="call-audio" autoplay></audio>`;
  document.body.appendChild(o);
}
function closeCall() {
  clearInterval(callPoll); clearInterval(callTimer);
  if (pc) { pc.close(); pc = null; }
  if (localStream) { localStream.getTracks().forEach(t => t.stop()); localStream = null; }
  const o = document.getElementById('call-overlay'); if (o) o.remove();
  callId = null; seenIce = 0;
}
async function endCall(status) { if (callId) { try { await post('/api/calls/' + callId + '/end', { status: status || 'ended' }); } catch (e) {} } closeCall(); }
function newPc() {
  pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  pc.ontrack = e => { const a = document.getElementById('call-audio'); if (a) a.srcObject = e.streams[0]; startCallTimer(); };
  pc.onicecandidate = e => { if (e.candidate && callId) post('/api/calls/' + callId + '/ice', { candidate: e.candidate }).catch(() => {}); };
  pc.onconnectionstatechange = () => { if (pc && ['disconnected','failed','closed'].includes(pc.connectionState)) { toast('Appel terminé.'); closeCall(); } };
  return pc;
}
function startCallTimer() { if (callTimer) return; callSeconds = 0;
  callTimer = setInterval(() => { callSeconds++; const el = document.getElementById('call-status'); if (el) el.textContent = fmtDur(callSeconds); }, 1000); }
async function pollCall() {
  if (!callId || !pc) return;
  try { const d = await api('/api/calls/' + callId);
    if (d.status === 'refused') { toast('Appel refusé.'); closeCall(); return; }
    if (d.status === 'ended') { toast('Appel terminé.'); closeCall(); return; }
    if (d.answer && !pc.currentRemoteDescription) await pc.setRemoteDescription(d.answer);
    const ice = d.ice || [];
    for (let i = seenIce; i < ice.length; i++) { try { await pc.addIceCandidate(ice[i]); } catch (e) {} }
    seenIce = ice.length;
  } catch (e) {}
}
async function startCall(userId, name) {
  try {
    localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    newPc(); localStream.getTracks().forEach(t => pc.addTrack(t, localStream));
    const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
    const d = await post('/api/calls', { toId: userId, offer });
    callId = d.callId;
    callOverlay(name, 'Appel en cours…', `<button class="call-end" onclick="endCall()">Raccrocher</button>`);
    const a = document.getElementById('call-audio'); if (a && pc) pc.ontrack = e => { a.srcObject = e.streams[0]; startCallTimer(); };
    clearInterval(callPoll); callPoll = setInterval(pollCall, 1500);
    setTimeout(() => { if (callId && !callTimer) { toast('Pas de réponse.'); endCall(); } }, 60000);
  } catch (e) { toast('Micro refusé. Autorise le micro pour appeler.'); closeCall(); }
}
async function acceptCall() {
  const inc = window._incomingCall; if (!inc) return;
  try {
    localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    callId = inc.id; newPc(); localStream.getTracks().forEach(t => pc.addTrack(t, localStream));
    await pc.setRemoteDescription(inc.offer);
    const answer = await pc.createAnswer(); await pc.setLocalDescription(answer);
    await post('/api/calls/' + callId + '/answer', { answer });
    callOverlay(inc.from.firstName + ' ' + inc.from.lastName, 'Connexion…', `<button class="call-end" onclick="endCall()">Raccrocher</button>`);
    const a = document.getElementById('call-audio'); if (a && pc) pc.ontrack = e => { a.srcObject = e.streams[0]; startCallTimer(); };
    clearInterval(callPoll); callPoll = setInterval(pollCall, 1500);
  } catch (e) { toast('Micro refusé. Autorise le micro pour répondre.'); endCall('refused'); }
}
async function refuseCall() { const inc = window._incomingCall; window._incomingCall = null;
  if (inc) { try { await post('/api/calls/' + inc.id + '/end', { status: 'refused' }); } catch (e) {} } closeCall(); }
async function checkIncomingCall() {
  if (!ME || callId || document.getElementById('call-overlay')) return;
  try { const d = await api('/api/calls/incoming'); if (!d.call) return;
    window._incomingCall = d.call;
    callOverlay(d.call.from.firstName + ' ' + d.call.from.lastName, 'Appel vocal entrant…',
      `<button class="call-accept" onclick="acceptCall()">Répondre</button><button class="call-end" onclick="refuseCall()">Refuser</button>`);
    if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 400]);
  } catch (e) {}
}
setInterval(checkIncomingCall, 4000);

/* Tickets + scanner */
async function showMyTickets() {
  const { tickets } = await api('/api/my/tickets');
  app.innerHTML = `<h1>Mes tickets</h1>${tickets.length ? tickets.map(t => `<div class="card center"><h3>${esc(t.listingTitle)}</h3>
    <span class="badge ${t.used ? 'refused' : ''}">${t.used ? 'Déjà utilisé' : t.status === 'test_paid' ? 'Mode test — payé (simulé)' : t.status === 'paid' ? 'Payé' : 'En attente de paiement'}</span>
    <img class="qr" src="${t.qr}" alt="QR code du ticket"><p><strong>${esc(t.code)}</strong></p><p class="muted small">Présente ce QR code à l'entrée. Il ne marche qu'une seule fois.</p></div>`).join('')
    : `<div class="empty"><h3>Aucun ticket</h3><p class="muted">Choisis un événement et achète ton ticket.</p><button class="btn" onclick="go('search','evenement')">Voir les événements</button></div>`}`;
}
let scanStream = null;
async function showScanner() {
  const scanner = await api('/api/my/scanner').catch(() => ({ enabled: false, listings: [] }));
  if (!scanner.enabled) {
    app.innerHTML = `<h1>Scanner un ticket</h1><div class="empty"><h3>Pas de scanner pour le moment</h3><p class="muted">Le scanner apparaît seulement quand tu as une publication événement validée qui vend des tickets. Chaque vendeur scanne uniquement les tickets de sa propre publication.</p><button class="btn" onclick="go('publish')">Publier un événement</button></div>`;
    return;
  }
  app.innerHTML = `<h1>Scanner mes tickets</h1><p class="muted">Tu peux scanner uniquement les tickets de tes publications ci-dessous.</p>
    ${scanner.listings.map(l => `<div class="card"><h3>${esc(l.title)}</h3><p class="muted small">${esc(l.city)}${l.date ? ' · ' + esc(l.date) : ''} · ${money(l.price)}</p><p>Vendus : <strong>${l.sold}</strong> · Scannés : <strong>${l.scanned}</strong> · Restants : <strong>${l.remaining}</strong></p></div>`).join('')}
    <button class="btn block" onclick="startCamera()">Ouvrir la caméra pour scanner</button>
    <video id="scan-video" class="scanner" playsinline style="display:none;margin-top:12px"></video>
    <div id="scan-result"></div>
    <div class="card"><label>Ou tape le code du ticket</label><div class="composer"><input type="text" id="scan-code" placeholder="CNX-…"><button class="btn" onclick="doScan(document.getElementById('scan-code').value)">Vérifier</button></div></div>`;
}
async function startCamera() {
  const video = document.getElementById('scan-video');
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    video.srcObject = scanStream; video.style.display = 'block'; await video.play();
    if (!('BarcodeDetector' in window)) { toast('Caméra ouverte, mais ce téléphone ne lit pas les QR tout seul : tape le code ci-dessous.'); return; }
    const detector = new BarcodeDetector({ formats: ['qr_code'] });
    const tick = async () => {
      if (!scanStream) return;
      try { const codes = await detector.detect(video); if (codes.length) { stopCamera(); return doScan(codes[0].rawValue); } } catch (e) {}
      requestAnimationFrame(tick);
    };
    tick();
  } catch (e) { toast('Caméra refusée ou introuvable. Tape le code du ticket ci-dessous.'); }
}
function stopCamera() { if (scanStream) { scanStream.getTracks().forEach(t => t.stop()); scanStream = null; } }
async function doScan(code) {
  try {
    const r = await post('/api/tickets/scan', { code });
    document.getElementById('scan-result').innerHTML = `<div class="scan-result ${r.result === 'accepted' ? 'ok' : 'ko'}">${r.result === 'accepted' ? '' : 'Refusé :'} ${esc(r.message)}</div>`;
  } catch (e) {
    const el = document.getElementById('scan-result');
    if (el) el.innerHTML = `<div class="scan-result ko">${esc(e.message)}</div>`; else toast(e.message);
  }
}

/* Admin : verrou empreinte / code PIN */
async function fingerprintUnlock() {
  const credId = localStorage.getItem('connexia_admin_cred');
  if (!credId || !window.PublicKeyCredential) return false;
  try {
    const idBytes = Uint8Array.from(atob(credId), c => c.charCodeAt(0));
    await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ id: idBytes, type: 'public-key' }], userVerification: 'required', timeout: 60000 } });
    return !!localStorage.getItem('connexia_admin_token');
  } catch (e) { return false; }
}
async function enableFingerprint() {
  try {
    const cred = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'CONNEXIA' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'admin', displayName: 'Admin CONNEXIA' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' }, timeout: 60000 } });
    localStorage.setItem('connexia_admin_cred', btoa(String.fromCharCode(...new Uint8Array(cred.rawId))));
    toast('Empreinte activée ');
  } catch (e) { toast('Empreinte non activée sur cet appareil, le code PIN reste actif.'); }
}
async function showAdminLock(pinSet) {
  app.innerHTML = `<div class="card center"><div style="font-size:48px"></div><h1>Espace admin verrouillé</h1>
    <p class="muted">${pinSet ? 'Entre ton code PIN ou utilise ton empreinte.' : 'Crée ton code PIN admin (4 à 8 chiffres). Retiens-le bien.'}</p>
    <input id="admin-pin" type="password" inputmode="numeric" autocomplete="off" placeholder="Code PIN" style="text-align:center;font-size:22px;letter-spacing:6px">
    <div class="actions" style="justify-content:center;margin-top:12px"><button onclick="unlockAdmin()">Déverrouiller</button>
    ${localStorage.getItem('connexia_admin_cred') ? '<button onclick="unlockAdminFingerprint()">Empreinte</button>' : ''}</div></div>`;
}
async function unlockAdminFingerprint() { if (await fingerprintUnlock()) { adminUnlockedNow = true; showAdmin(); } else toast('Empreinte refusée, entre ton code PIN.'); }
function lockAdminNow() { adminUnlockedNow = false; localStorage.removeItem('connexia_admin_token'); go('account'); toast('Admin verrouillé.'); }
async function unlockAdmin() {
  try {
    const r = await post('/api/admin/unlock', { pin: document.getElementById('admin-pin').value.trim() });
    localStorage.setItem('connexia_admin_token', r.token);
    if (window.PublicKeyCredential && !localStorage.getItem('connexia_admin_cred')) { await enableFingerprint(); }
    adminUnlockedNow = true; showAdmin();
  } catch (e) { toast(e.message); }
}
async function resetUserPassword(userId, name) {
  const pw = prompt('Nouveau mot de passe temporaire pour ' + name + ' (6 caractères minimum). Tu le lui enverras sur WhatsApp, il le changera après.');
  if (!pw) return;
  try { await post('/api/admin/users/reset-password', { userId, password: pw }); toast('Mot de passe changé pour ' + name + '. Envoie-le-lui sur WhatsApp.'); }
  catch (e) { toast(e.message); }
}
function enterAdmin() { adminUnlockedNow = false; showAdmin(); }
async function showAdmin() {
  const lock = await api('/api/admin/lock-status');
  if (!adminUnlockedNow || !lock.unlocked) return showAdminLock(lock.pinSet);
  const d = await api('/api/admin/overview');
  app.innerHTML = `<div class="row"><h1 class="grow">Admin</h1><button class="btn ghost small-btn" onclick="lockAdminNow()">Verrouiller</button></div>
    <div class="card center" style="background:linear-gradient(135deg,#5b21b6,#7c3aed);color:#fff"><div class="small">Argent des ventes de tickets</div><div style="font-size:34px;font-weight:800">${money(d.totals.sales || 0)}</div><div class="small">${d.totals.paidTickets || 0} ticket(s) payé(s)</div></div>
    <div class="grid"><div class="card center"><div class="muted small">Ta commission CONNEXIA (10 %)</div><div style="font-size:22px;font-weight:800;color:#ea580c">${money(d.totals.commission)}</div></div>
    <div class="card center"><div class="muted small">À reverser aux organisateurs (90 %)</div><div style="font-size:22px;font-weight:800">${money(d.totals.organizerDue || 0)}</div></div></div>
    <div class="card"><p><strong>${d.totals.users}</strong> utilisateurs · <strong>${d.totals.listings}</strong> annonces · <strong>${d.totals.tickets}</strong> tickets</p><p class="muted small">Paiement Mobile Money réel bientôt, dès que FedaPay valide le compte.</p></div>
    <h2>Annonces en attente (${d.pending.length})</h2>
    ${d.pending.length ? d.pending.map(l => `<div class="card"><h3>${esc(l.title)}</h3><p class="muted small">${TYPE_LABEL[l.type]} · ${esc(l.city)} · ${money(l.price)} · par ${esc(l.ownerName || '')}</p><p>${esc(l.description)}</p>
      <div class="actions"><button onclick="decide('${l.id}',true)">Valider</button><button onclick="decide('${l.id}',false)">Refuser</button></div></div>`).join('') : '<p class="muted">Rien en attente. </p>'}
    <h2>Utilisateurs</h2><div class="composer" style="margin-bottom:10px"><input type="text" id="admin-user-q" placeholder="Rechercher un utilisateur par nom ou numéro…" oninput="filterAdminUsers(this.value)"></div><div id="admin-users">${d.users.map(u => `<div class="card row admin-user" data-search="${esc((u.firstName + ' ' + u.lastName + ' ' + u.phone).toLowerCase())}">${avatar(u)}<div class="grow"><strong>${esc(u.firstName)} ${esc(u.lastName)}</strong><div class="muted small">${esc(u.phone)} · ${esc(u.city)}</div></div><button class="btn ghost small-btn" onclick="resetUserPassword('${u.id}','${esc(u.firstName)}')">Mot de passe oublié</button></div>`).join('')}</div><p class="muted" id="admin-users-empty" hidden>Aucun utilisateur trouvé.</p>
    <h2>Tickets récents</h2>${d.tickets.length ? d.tickets.map(t => `<div class="card"><strong>${esc(t.listingTitle)}</strong><div class="muted small">${esc(t.code)} · ${money(t.price)} · commission ${money(t.commission)} · organisateur ${money(t.organizerAmount)} · ${t.used ? 'utilisé' : t.status}</div></div>`).join('') : '<p class="muted">Aucun ticket pour le moment.</p>'}`;
}
function filterAdminUsers(q) { q = q.trim().toLowerCase(); let visible = 0;
  document.querySelectorAll('.admin-user').forEach(el => { const show = !q || el.dataset.search.includes(q); el.style.display = show ? '' : 'none'; if (show) visible++; });
  const empty = document.getElementById('admin-users-empty'); if (empty) empty.hidden = visible > 0; }
async function decide(listingId, approve) { await post('/api/admin/listings/decide', { listingId, approve }); toast(approve ? 'Annonce validée ' : 'Annonce refusée'); showAdmin(); }

/* Installation PWA */
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; showInstallBanner(); });
function showInstallBanner() {
  if (window.matchMedia('(display-mode: standalone)').matches || sessionStorage.getItem('connexia_install_closed')) return;
  if (document.getElementById('install-banner')) return;
  const b = document.createElement('div'); b.id = 'install-banner';
  b.innerHTML = '<div class="grow"><strong>Installe CONNEXIA</strong><div class="small">Sur ton écran d\'accueil, comme une vraie application.</div></div><button onclick="installApp()">Installer</button><button class="banner-close" onclick="closeInstallBanner()" aria-label="Fermer">×</button>';
  document.body.appendChild(b);
  setTimeout(() => { const el = document.getElementById('install-banner'); if (el) el.remove(); }, 5000);
}
function closeInstallBanner() { sessionStorage.setItem('connexia_install_closed','1'); const b=document.getElementById('install-banner'); if(b)b.remove(); }
setTimeout(showInstallBanner, 1200);
async function installApp() {
  if (deferredInstall) { deferredInstall.prompt(); return; }
  toast('Sur Android/Chrome : menu ⋮ puis « Installer l\'application ». Sur iPhone/Safari : Partager puis « Sur l\'écran d\'accueil ».');
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

(async () => {
  const me = await api('/api/me');
  ME = me.user; CITIES = me.cities; FEDAPAY = me.fedapay;
  renderTop(); go('home');
  if (location.search.includes('paiement=retour')) toast('Retour du paiement : vérifie tes tickets dans Compte → Mes tickets.');
})();

/* Mode basique : texte seulement, économise les données, session de 30 minutes */
let basicTimer = null;
function applyBasic() {
  const on = !!localStorage.getItem('connexia_basic');
  document.body.classList.toggle('basic', on);
  let bar = document.getElementById('basic-bar');
  if (on && !bar) { bar = document.createElement('div'); bar.id = 'basic-bar'; bar.textContent = 'Mode basique : texte seulement, tu économises tes données.'; document.body.appendChild(bar); }
  if (!on && bar) bar.remove();
  clearTimeout(basicTimer);
  if (on) basicTimer = setTimeout(basicPause, 30 * 60 * 1000);
}
function toggleBasic() {
  if (localStorage.getItem('connexia_basic')) { localStorage.removeItem('connexia_basic'); toast('Mode basique désactivé, photos de retour.'); }
  else { localStorage.setItem('connexia_basic', '1'); toast('Mode basique activé : texte seulement pendant 30 minutes.'); }
  applyBasic(); showAccount();
}
function basicPause() {
  let o = document.getElementById('basic-pause'); if (o) o.remove();
  o = document.createElement('div'); o.id = 'basic-pause'; o.className = 'call-overlay';
  o.innerHTML = `<div class="call-name">Session basique terminée</div><div class="call-status">Tu as utilisé CONNEXIA en mode basique pendant 30 minutes.<br>Reconnecte-toi en mode basique pour continuer, ou passe en mode normal avec les photos.</div>
    <div class="call-actions"><button class="call-accept" onclick="basicResume()">Continuer en mode basique</button><button class="call-end" style="background:#fff;color:#6d28d9" onclick="basicNormal()">Mode normal</button></div>`;
  document.body.appendChild(o);
}
function basicResume() { const o = document.getElementById('basic-pause'); if (o) o.remove(); applyBasic(); toast('Nouvelle session basique de 30 minutes.'); }
function basicNormal() { localStorage.removeItem('connexia_basic'); const o = document.getElementById('basic-pause'); if (o) o.remove(); applyBasic(); location.reload(); }
applyBasic();
