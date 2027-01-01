'use strict';
const app = document.getElementById('app');
let ME = null, CITIES = [], FEDAPAY = false, view = 'home', deferredInstall = null;
const TYPE_LABEL = { evenement: 'Événements', lieu: 'Lieux à louer', produit: 'Acheter et vendre', prestataire: 'Prestataires' };
const TYPE_ICON = { evenement: '🎉', lieu: '🏠', produit: '🛍️', prestataire: '🛠️' };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => (n || 0).toLocaleString('fr-FR') + ' FCFA';
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 3200); }
async function api(path, opts) {
  const r = await fetch(path, { headers: { 'Content-Type': 'application/json', 'x-admin-unlock': localStorage.getItem('connexia_admin_token') || '' }, ...opts });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Erreur, réessaie.');
  return data;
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
const avatar = (u, cls) => u && u.photo ? `<img class="avatar ${cls || ''}" src="${u.photo}" alt="">` : `<div class="avatar ${cls || ''}" style="display:flex;align-items:center;justify-content:center;font-size:24px">👤</div>`;
const cityOptions = sel => CITIES.map(c => `<option ${c === sel ? 'selected' : ''}>${esc(c)}</option>`).join('');

function renderTop() {
  document.getElementById('top-actions').innerHTML = ME
    ? `<button class="btn top" onclick="go('account')">${esc(ME.firstName)}</button>`
    : `<button class="btn top" onclick="showAuth('login')">Se connecter</button><button class="btn top" onclick="showAuth('register')">Créer un compte</button>`;
  document.querySelectorAll('#bottomnav button').forEach(b => b.classList.toggle('active', b.dataset.nav === view));
}
document.querySelectorAll('#bottomnav button').forEach(b => b.onclick = () => go(b.dataset.nav));
function go(v, arg) { view = v; renderTop(); window.scrollTo(0, 0); ({ home: showHome, search: () => showSearch(arg), publish: showPublish, community: showCommunity, account: showAccount }[v] || showHome)(); }

async function showHome() {
  const { listings } = await api('/api/listings?type=evenement');
  app.innerHTML = `
    <h1>Tu cherches quoi aujourd'hui ?</h1>
    <p class="muted">Événements, lieux, produits et prestataires près de chez toi, au Bénin.</p>
    <div class="composer"><input type="text" id="home-q" placeholder="Chercher un événement, un produit…"><button class="btn" onclick="showSearch(null, document.getElementById('home-q').value)">Chercher</button></div>
    <div class="tiles">${Object.keys(TYPE_LABEL).map(t => `<button class="tile" onclick="go('search','${t}')"><span>${TYPE_ICON[t]}</span>${TYPE_LABEL[t]}</button>`).join('')}</div>
    <h2>🎉 Les rendez-vous à venir</h2>
    ${listings.length ? listings.map(listingCard).join('') : emptyHtml('evenement')}
    <h2>Comment ça marche</h2>
    <div class="steps"><div><b>1</b>Crée ton compte gratuit</div><div><b>2</b>Cherche ou publie ton annonce</div><div><b>3</b>Réserve, discute, rencontre</div></div>
    <div class="card center"><h3>📲 Installe l'application CONNEXIA</h3><p class="muted small">Ajoute CONNEXIA sur ton écran d'accueil pour l'ouvrir comme une vraie application.</p>
    <button class="btn violet" onclick="installApp()">Installer l'application</button></div>
    <div class="card"><h3>Le créateur</h3><p>Je suis <strong>Loïc Juvenal</strong>, d'Abomey-Calavi. J'ai créé CONNEXIA pour remettre la vraie connexion au centre : sortir, se voir, se parler, acheter local.</p>
    <a class="btn ghost" href="https://whatsapp.com/channel/0029VbE7dN377qVaHTcy6y3" target="_blank" rel="noopener">Rejoindre la chaîne WhatsApp</a></div>`;
}
function emptyHtml(type) {
  return `<div class="empty"><p style="font-size:40px;margin:0">🌱</p><h3>Bientôt ici</h3><p class="muted">Sois le premier à publier dans cette rubrique.</p><button class="btn" onclick="go('publish')">Publier</button></div>`;
}
function listingCard(l) {
  return `<article class="card listing" onclick="showListing('${l.id}')">
    ${l.photo ? `<img class="cover" src="${l.photo}" alt="">` : ''}
    <span class="badge">${TYPE_ICON[l.type]} ${TYPE_LABEL[l.type]}</span>
    <h3>${esc(l.title)}</h3>
    <p class="muted small">📍 ${esc(l.city)}${l.date ? ' · 📅 ' + esc(l.date) : ''}</p>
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
  document.getElementById('results').innerHTML = listings.length ? listings.map(listingCard).join('') : emptyHtml(type);
}
async function showListing(id) {
  const { listing: l } = await api('/api/listings/' + id);
  app.innerHTML = `<button class="btn ghost small-btn" onclick="go('search')">← Retour</button>
    <article class="card">${l.photo ? `<img class="cover" style="width:100%;border-radius:12px" src="${l.photo}" alt="">` : ''}
    <span class="badge">${TYPE_ICON[l.type]} ${TYPE_LABEL[l.type]}</span><h1>${esc(l.title)}</h1>
    <p class="muted">📍 ${esc(l.city)}${l.date ? ' · 📅 ' + esc(l.date) : ''}${l.ownerName ? ' · par ' + esc(l.ownerName) : ''}</p>
    <p>${esc(l.description)}</p><p class="price">${l.price ? money(l.price) : 'Gratuit'}</p>
    ${l.type === 'evenement' ? `<label>Nombre de tickets</label><input type="number" id="qty" value="1" min="1" max="10">
      <button class="btn block" onclick="buyTicket('${l.id}')">🎟️ Acheter un ticket</button>
      <p class="muted small center">${FEDAPAY ? 'Paiement Mobile Money via FedaPay.' : 'Mode test : paiement simulé, aucun argent prélevé. Le vrai paiement Mobile Money arrive bientôt.'}</p>`
      : (l.ownerId !== 'system' ? `<button class="btn block" onclick="openChat('${l.ownerId}')">💬 Écrire au vendeur</button>` : '')}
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
    ME = r.user; renderTop(); toast('Bienvenue sur CONNEXIA, ' + ME.firstName + ' 🎉'); go('account');
  } catch (e) { toast(e.message); }
}
async function doLogin() {
  try { const r = await post('/api/login', { phone: v('a-phone'), password: v('a-pw') }); ME = r.user; renderTop(); toast('Content de te revoir, ' + ME.firstName + ' 👋'); go('account'); }
  catch (e) { toast(e.message); }
}
const v = id => document.getElementById(id).value.trim();
async function doLogout() { await post('/api/logout'); ME = null; renderTop(); go('home'); }

/* Publier */
function showPublish() {
  if (needLogin()) return;
  app.innerHTML = `<h1>Publier une annonce</h1><p class="muted">Titre, photo, prix, ville — c'est tout. Ton annonce apparaîtra après validation.</p><div class="card">
    <label>Rubrique</label><select id="p-type" onchange="document.getElementById('p-date-wrap').style.display=this.value==='evenement'?'block':'none'">
      ${Object.keys(TYPE_LABEL).map(t => `<option value="${t}">${TYPE_ICON[t]} ${TYPE_LABEL[t]}</option>`).join('')}</select>
    <label>Titre</label><input id="p-title" placeholder="Ex : Soirée grillades à Calavi">
    <label>Photo</label><input id="p-photo" type="file" accept="image/*" capture="environment">
    <label>Prix en FCFA (0 si gratuit)</label><input id="p-price" type="number" min="0" value="0">
    <label>Ville</label><select id="p-city">${cityOptions(ME.city)}</select>
    <div id="p-date-wrap"><label>Date de l'événement</label><input id="p-date" placeholder="Ex : Samedi 14 août 2027"></div>
    <label>Description courte</label><textarea id="p-desc" rows="3"></textarea>
    <button class="btn block" onclick="doPublish()">Publier</button></div>`;
}
async function doPublish() {
  try {
    const photo = await readPhoto(document.getElementById('p-photo').files[0]);
    const r = await post('/api/listings', { type: v('p-type'), title: v('p-title'), price: v('p-price'), city: v('p-city'), date: v('p-date'), description: v('p-desc'), photo });
    toast(r.message); go('account');
  } catch (e) { toast(e.message); }
}

/* Communauté */
async function showCommunity() {
  const { posts } = await api('/api/posts');
  app.innerHTML = `<h1>Communauté</h1>
    ${ME ? `<div class="card"><label>Quoi de neuf, ${esc(ME.firstName)} ?</label><textarea id="post-text" rows="2" placeholder="Écris ta publication…"></textarea>
      <label>Photo (galerie ou appareil photo)</label><input id="post-photo" type="file" accept="image/*">
      <button class="btn block" onclick="doPost()">Publier</button></div>`
      : `<div class="empty"><h3>Rejoins la communauté</h3><p class="muted">Crée ton compte pour publier, aimer et commenter.</p><button class="btn" onclick="showAuth('register')">Créer mon compte</button></div>`}
    <div id="feed">${posts.length ? posts.map(postHtml).join('') : `<div class="empty"><h3>Sois le premier à publier</h3><p class="muted">Le fil attend ta première publication.</p></div>`}</div>`;
}
function postHtml(p) {
  const a = p.author || { firstName: 'Membre', lastName: '' };
  return `<article class="card"><div class="row">${avatar(a)}<div class="grow"><strong>${esc(a.firstName)} ${esc(a.lastName)}</strong><div class="muted small">${new Date(p.createdAt).toLocaleString('fr-FR')}</div></div></div>
    ${p.text ? `<p>${esc(p.text)}</p>` : ''}${p.photo ? `<img class="post-photo" src="${p.photo}" alt="">` : ''}
    <div class="actions"><button onclick="likePost('${p.id}')">${p.likedByMe ? '❤️' : '🤍'} ${p.likes.length}</button><button onclick="document.getElementById('c-${p.id}').focus()">💬 ${p.comments.length}</button></div>
    ${p.comments.map(c => `<div class="comment"><strong>${esc(c.authorName)}</strong> ${esc(c.text)}</div>`).join('')}
    ${ME ? `<div class="composer" style="margin-top:8px"><input type="text" id="c-${p.id}" placeholder="Ton commentaire…"><button class="btn small-btn" onclick="commentPost('${p.id}')">Envoyer</button></div>` : ''}
    </article>`;
}
async function doPost() {
  try { const photo = await readPhoto(document.getElementById('post-photo').files[0]); await post('/api/posts', { text: v('post-text'), photo }); toast('Publication envoyée ✅'); showCommunity(); }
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
    <p class="muted">📍 ${esc(ME.city)}${ME.bio ? ' · ' + esc(ME.bio) : ''}</p><p><strong>${fr.count}</strong> ami(s)</p></div>
    ${fr.incoming.length ? `<div class="card"><h3>🤝 Invitations reçues (${fr.incoming.length})</h3>${fr.incoming.map(r => `<div class="row">${avatar(r.from)}<div class="grow"><strong>${esc(r.from.firstName)} ${esc(r.from.lastName)}</strong></div><button class="btn small-btn" onclick="respondFriend('${r.id}',true)">Accepter</button><button class="btn ghost small-btn" onclick="respondFriend('${r.id}',false)">Refuser</button></div>`).join('')}</div>` : ''}
    <button class="menu-entry" onclick="showProfileEdit()"><span>👤</span>Mon profil (photo, bio)</button>
    <button class="menu-entry" onclick="showMyListings()"><span>📢</span>Mes annonces</button>
    <button class="menu-entry" onclick="go('publish')"><span>➕</span>Publier une annonce</button>
    <button class="menu-entry" onclick="showFriends()"><span>🤝</span>Mes amis et invitations</button>
    <button class="menu-entry" onclick="showConversations()"><span>💬</span>Mes messages</button>
    <button class="menu-entry" onclick="showMyTickets()"><span>🎟️</span>Mes tickets</button>
    ${scanner.enabled ? `<button class="menu-entry" onclick="showScanner()"><span>📷</span>Scanner les tickets de ma publication</button>` : ''}
    ${ME.isAdmin ? `<button class="menu-entry" onclick="showAdmin()"><span>🛡️</span>Admin (Loïc)</button>` : ''}
    <button class="menu-entry" onclick="doLogout()"><span>🚪</span>Se déconnecter</button>`;
}
function showProfileEdit() {
  app.innerHTML = `<h1>Mon profil</h1><div class="card center">${avatar(ME, 'big')}</div><div class="card">
    <label>Prénom</label><input id="e-first" value="${esc(ME.firstName)}">
    <label>Nom</label><input id="e-last" value="${esc(ME.lastName)}">
    <label>Bio</label><input id="e-bio" value="${esc(ME.bio || '')}" maxlength="160" placeholder="Dis qui tu es en une phrase">
    <label>Ville</label><select id="e-city">${cityOptions(ME.city)}</select>
    <label>Nouvelle photo de profil</label><input id="e-photo" type="file" accept="image/*">
    <button class="btn block" onclick="doProfile()">Enregistrer</button></div>`;
}
async function doProfile() {
  try {
    const file = document.getElementById('e-photo').files[0];
    const body = { firstName: v('e-first'), lastName: v('e-last'), bio: v('e-bio'), city: v('e-city') };
    if (file) body.photo = await readPhoto(file);
    const r = await post('/api/profile', body); ME = r.user; renderTop(); toast('Profil mis à jour ✅'); go('account');
  } catch (e) { toast(e.message); }
}
async function showMyListings() {
  const { listings } = await api('/api/my/listings');
  app.innerHTML = `<h1>Mes annonces</h1>${listings.length ? listings.map(l => `<div class="card"><span class="badge ${l.status === 'pending' ? 'pending' : l.status === 'refused' ? 'refused' : ''}">${l.status === 'approved' ? 'En ligne' : l.status === 'pending' ? 'En attente de validation' : 'Refusée'}</span><h3>${esc(l.title)}</h3><p class="muted small">${TYPE_LABEL[l.type]} · ${esc(l.city)} · ${money(l.price)}</p>${l.ticketStats ? `<p>🎟️ Tickets vendus : <strong>${l.ticketStats.sold}</strong> · Scannés : <strong>${l.ticketStats.scanned}</strong> · Restants : <strong>${l.ticketStats.remaining}</strong></p><button class="btn small-btn" onclick="showScanner()">📷 Scanner mes tickets</button>` : ''}</div>`).join('') : emptyHtml()}`;
}
async function showFriends() {
  const fr = await api('/api/friends');
  app.innerHTML = `<h1>Mes amis (${fr.count})</h1>
    ${fr.incoming.length ? `<div class="card"><h3>Invitations reçues</h3>${fr.incoming.map(r => `<div class="row">${avatar(r.from)}<div class="grow"><strong>${esc(r.from.firstName)} ${esc(r.from.lastName)}</strong></div><button class="btn small-btn" onclick="respondFriend('${r.id}',true)">Accepter</button><button class="btn ghost small-btn" onclick="respondFriend('${r.id}',false)">Refuser</button></div>`).join('')}</div>` : ''}
    <div class="card"><label>Chercher une personne par prénom ou nom</label><div class="composer"><input type="text" id="friend-q" placeholder="Ex : Aïcha"><button class="btn" onclick="searchPeople()">Chercher</button></div><div id="people"></div></div>
    ${fr.friends.length ? fr.friends.map(u => `<div class="card row">${avatar(u)}<div class="grow"><strong>${esc(u.firstName)} ${esc(u.lastName)}</strong><div class="muted small">${esc(u.city)}${u.bio ? ' · ' + esc(u.bio) : ''}</div></div><button class="btn small-btn" onclick="openChat('${u.id}')">💬 Écrire</button></div>`).join('') : `<div class="empty"><h3>Pas encore d'amis ici</h3><p class="muted">Cherche une personne ci-dessus et envoie-lui une invitation.</p></div>`}`;
  window._outgoing = fr.outgoing; window._friendIds = fr.friends.map(u => u.id);
}
async function searchPeople() {
  const { users } = await api('/api/users?q=' + encodeURIComponent(v('friend-q')));
  const others = users.filter(u => u.id !== ME.id);
  document.getElementById('people').innerHTML = others.length ? others.map(u => `<div class="row" style="margin-top:12px">${avatar(u)}<div class="grow"><strong>${esc(u.firstName)} ${esc(u.lastName)}</strong><div class="muted small">${esc(u.city)}</div></div>
    ${window._friendIds.includes(u.id) ? '<span class="badge">Ami</span>' : window._outgoing.includes(u.id) ? '<span class="badge pending">Invitation envoyée</span>' : `<button class="btn small-btn" onclick="addFriend('${u.id}')">Ajouter</button>`}</div>`).join('')
    : '<p class="muted">Personne trouvée avec ce nom pour le moment.</p>';
}
async function addFriend(id) { try { await post('/api/friends/request', { toId: id }); toast('Invitation envoyée 🤝'); showFriends(); } catch (e) { toast(e.message); } }
async function respondFriend(requestId, accept) { await post('/api/friends/respond', { requestId, accept }); toast(accept ? 'Vous êtes amis 🎉' : 'Invitation refusée'); showAccount(); }

/* Messages */
async function showConversations() {
  const { conversations } = await api('/api/messages/conversations');
  app.innerHTML = `<h1>Mes messages</h1>${conversations.length ? conversations.map(c => `<div class="card row" onclick="openChat('${c.user.id}')" style="cursor:pointer">${avatar(c.user)}<div class="grow"><strong>${esc(c.user.firstName)} ${esc(c.user.lastName)}</strong><div class="muted small">${esc(c.preview)}</div></div></div>`).join('')
    : `<div class="empty"><h3>Aucune discussion</h3><p class="muted">Ajoute des amis, puis écris-leur ici.</p><button class="btn" onclick="showFriends()">Trouver des amis</button></div>`}`;
}
let chatWith = null, recorder = null, recordChunks = [];
async function openChat(userId) {
  if (needLogin()) return;
  chatWith = userId;
  const { messages, user } = await api('/api/messages/' + userId);
  app.innerHTML = `<button class="btn ghost small-btn" onclick="showConversations()">← Messages</button>
    <div class="row" style="margin-top:12px">${avatar(user)}<h2 style="margin:0">${esc(user.firstName)} ${esc(user.lastName)}</h2></div>
    <div class="chat">${messages.map(m => `<div class="bubble ${m.fromId === ME.id ? 'mine' : ''}">${m.text ? esc(m.text) : ''}${m.photo ? `<img src="${m.photo}" alt="">` : ''}${m.audio ? `<audio controls src="${m.audio}"></audio>` : ''}</div>`).join('') || '<p class="muted center">Dis bonjour 👋</p>'}</div>
    <div class="composer">
      <label class="icon-btn" style="display:flex;align-items:center;justify-content:center" title="Photo">📷<input type="file" accept="image/*" capture="environment" hidden onchange="sendPhoto(this)"></label>
      <input type="text" id="msg-text" placeholder="Écris ton message…" onkeydown="if(event.key==='Enter')sendText()">
      <button class="icon-btn" id="mic-btn" onclick="toggleRecord()" title="Message vocal">🎤</button>
      <button class="btn" onclick="sendText()">Envoyer</button></div>`;
  window.scrollTo(0, document.body.scrollHeight);
}
async function sendText() { const text = v('msg-text'); if (!text) return; await post('/api/messages/' + chatWith, { text }); openChat(chatWith); }
async function sendPhoto(input) { try { const photo = await readPhoto(input.files[0]); await post('/api/messages/' + chatWith, { photo }); openChat(chatWith); } catch (e) { toast(e.message); } }
async function toggleRecord() {
  const btn = document.getElementById('mic-btn');
  if (recorder && recorder.state === 'recording') { recorder.stop(); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recorder = new MediaRecorder(stream); recordChunks = [];
    recorder.ondataavailable = e => recordChunks.push(e.data);
    recorder.onstop = async () => {
      stream.getTracks().forEach(t => t.stop()); btn.textContent = '🎤';
      const blob = new Blob(recordChunks, { type: recorder.mimeType || 'audio/webm' });
      if (blob.size > 1500000) return toast('Vocal trop long, réessaie plus court.');
      const reader = new FileReader();
      reader.onload = async () => { await post('/api/messages/' + chatWith, { audio: reader.result }); openChat(chatWith); };
      reader.readAsDataURL(blob);
    };
    recorder.start(); btn.textContent = '⏹️'; toast('Enregistrement… touche ⏹️ pour envoyer');
  } catch (e) { toast('Micro refusé. Autorise le micro pour envoyer un vocal.'); }
}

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
    ${scanner.listings.map(l => `<div class="card"><h3>${esc(l.title)}</h3><p class="muted small">${esc(l.city)}${l.date ? ' · ' + esc(l.date) : ''} · ${money(l.price)}</p><p>🎟️ Vendus : <strong>${l.sold}</strong> · Scannés : <strong>${l.scanned}</strong> · Restants : <strong>${l.remaining}</strong></p></div>`).join('')}
    <button class="btn block" onclick="startCamera()">📷 Ouvrir la caméra pour scanner</button>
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
    document.getElementById('scan-result').innerHTML = `<div class="scan-result ${r.result === 'accepted' ? 'ok' : 'ko'}">${r.result === 'accepted' ? '✅' : '⛔'} ${esc(r.message)}</div>`;
  } catch (e) {
    const el = document.getElementById('scan-result');
    if (el) el.innerHTML = `<div class="scan-result ko">⛔ ${esc(e.message)}</div>`; else toast(e.message);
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
    toast('Empreinte activée ✅');
  } catch (e) { toast('Empreinte non activée sur cet appareil, le code PIN reste actif.'); }
}
async function showAdminLock(pinSet) {
  app.innerHTML = `<div class="card center"><div style="font-size:48px">🔒</div><h1>Espace admin verrouillé</h1>
    <p class="muted">${pinSet ? 'Entre ton code PIN ou utilise ton empreinte.' : 'Crée ton code PIN admin (4 à 8 chiffres). Retiens-le bien.'}</p>
    <input id="admin-pin" type="password" inputmode="numeric" autocomplete="off" placeholder="Code PIN" style="text-align:center;font-size:22px;letter-spacing:6px">
    <div class="actions" style="justify-content:center;margin-top:12px"><button onclick="unlockAdmin()">🔓 Déverrouiller</button>
    ${localStorage.getItem('connexia_admin_cred') ? '<button onclick="unlockAdminFingerprint()">👆 Empreinte</button>' : ''}</div></div>`;
}
async function unlockAdminFingerprint() { if (await fingerprintUnlock()) showAdmin(); else toast('Empreinte refusée, entre ton code PIN.'); }
async function unlockAdmin() {
  try {
    const r = await post('/api/admin/unlock', { pin: document.getElementById('admin-pin').value.trim() });
    localStorage.setItem('connexia_admin_token', r.token);
    if (window.PublicKeyCredential && !localStorage.getItem('connexia_admin_cred')) { await enableFingerprint(); }
    showAdmin();
  } catch (e) { toast(e.message); }
}
async function showAdmin() {
  const lock = await api('/api/admin/lock-status');
  if (!lock.unlocked) {
    if (lock.pinSet && localStorage.getItem('connexia_admin_cred') && await fingerprintUnlock()) { /* empreinte ok mais jeton expiré : PIN demandé */ }
    return showAdminLock(lock.pinSet);
  }
  const d = await api('/api/admin/overview');
  app.innerHTML = `<h1>🛡️ Admin</h1>
    <div class="card"><p><strong>${d.totals.users}</strong> utilisateurs · <strong>${d.totals.listings}</strong> annonces · <strong>${d.totals.tickets}</strong> tickets · Commission totale : <strong>${money(d.totals.commission)}</strong></p></div>
    <h2>Annonces en attente (${d.pending.length})</h2>
    ${d.pending.length ? d.pending.map(l => `<div class="card"><h3>${esc(l.title)}</h3><p class="muted small">${TYPE_LABEL[l.type]} · ${esc(l.city)} · ${money(l.price)} · par ${esc(l.ownerName || '')}</p><p>${esc(l.description)}</p>
      <div class="actions"><button onclick="decide('${l.id}',true)">✅ Valider</button><button onclick="decide('${l.id}',false)">⛔ Refuser</button></div></div>`).join('') : '<p class="muted">Rien en attente. 🎉</p>'}
    <h2>Utilisateurs</h2>${d.users.map(u => `<div class="card row">${avatar(u)}<div class="grow"><strong>${esc(u.firstName)} ${esc(u.lastName)}</strong><div class="muted small">${esc(u.phone)} · ${esc(u.city)}</div></div></div>`).join('')}
    <h2>Tickets récents</h2>${d.tickets.length ? d.tickets.map(t => `<div class="card"><strong>${esc(t.listingTitle)}</strong><div class="muted small">${esc(t.code)} · ${money(t.price)} · commission ${money(t.commission)} · organisateur ${money(t.organizerAmount)} · ${t.used ? 'utilisé' : t.status}</div></div>`).join('') : '<p class="muted">Aucun ticket pour le moment.</p>'}`;
}
async function decide(listingId, approve) { await post('/api/admin/listings/decide', { listingId, approve }); toast(approve ? 'Annonce validée ✅' : 'Annonce refusée'); showAdmin(); }

/* Installation PWA */
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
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
