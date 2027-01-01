'use strict';
/* CONNEXIA production phase 1 — serveur Node, peu de dépendances.
   Base : PostgreSQL si DATABASE_URL est présent (Render/Neon), sinon fichier local data.json (tests).
   Les photos/vocaux sont stockés en base (data URL) pour survivre au disque éphémère de Render gratuit,
   avec une limite de taille stricte. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const QRCode = require('qrcode');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data.json');
const MAX_BODY = 4 * 1024 * 1024; // 4 Mo max par requête (photos compressées côté téléphone)
const CITIES = ['Cotonou', 'Abomey-Calavi', 'Porto-Novo', 'Ouidah', 'Bohicon', 'Parakou'];
const TYPES = ['evenement', 'lieu', 'produit', 'prestataire'];

/* ---------- État partagé ---------- */
function seed() {
  return {
    users: [], sessions: {}, listings: [
      { id: 'evt-degue-party', type: 'evenement', title: 'DÈGUÈ PARTY — la Récré des Grands', price: 2000, city: 'Cotonou', date: 'Août 2027', description: 'La grande fête des grands. Date exacte et lieu précis bientôt annoncés.', photo: '', ownerId: 'system', status: 'approved', createdAt: Date.now() },
      { id: 'evt-content-creator-day', type: 'evenement', title: 'Content Creator Day', price: 5000, city: 'Porto-Novo', date: 'Avril 2027', description: 'La journée des créateurs de contenu. Date exacte et lieu précis bientôt annoncés.', photo: '', ownerId: 'system', status: 'approved', createdAt: Date.now() }
    ],
    posts: [], friendRequests: [], friendships: [], messages: [], tickets: []
  };
}
let state = seed();
let pgPool = null;
async function loadState() {
  if (process.env.DATABASE_URL) {
    const { Pool } = require('pg');
    pgPool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL.includes('localhost') ? false : { rejectUnauthorized: false } });
    await pgPool.query('CREATE TABLE IF NOT EXISTS connexia_state (id INT PRIMARY KEY, data JSONB NOT NULL)');
    const r = await pgPool.query('SELECT data FROM connexia_state WHERE id=1');
    if (r.rows.length) state = r.rows[0].data; else await saveState();
    console.log('Base PostgreSQL connectée.');
  } else if (fs.existsSync(DATA_FILE)) {
    try { state = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch (e) { console.error('data.json illisible, repart de zéro'); }
    console.log('Base locale fichier :', DATA_FILE);
  }
}
let pendingSave = null;
async function saveState() {
  if (pgPool) { await pgPool.query('INSERT INTO connexia_state(id,data) VALUES(1,$1) ON CONFLICT(id) DO UPDATE SET data=$1', [JSON.stringify(state)]); }
  else fs.writeFileSync(DATA_FILE, JSON.stringify(state));
}
function save() { pendingSave = saveState().catch(e => console.error('Sauvegarde:', e.message)); return pendingSave; }
/* Vercel (serverless) : relire l'état en base à chaque requête API pour ne jamais écraser les données des autres. */
async function reloadState() {
  if (!pgPool) return;
  const r = await pgPool.query('SELECT data FROM connexia_state WHERE id=1');
  if (r.rows.length) state = r.rows[0].data;
}

/* ---------- Sécurité ---------- */
function hashPassword(pw) { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + crypto.scryptSync(pw, salt, 64).toString('hex'); }
function checkPassword(pw, stored) { const [salt, hash] = String(stored || '').split(':'); if (!salt || !hash) return false; return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), crypto.scryptSync(pw, salt, 64)); }
const id = () => crypto.randomBytes(9).toString('hex');
const clean = (v, max) => String(v == null ? '' : v).trim().slice(0, max || 200);
function validDataUrl(v, kinds) {
  if (!v) return '';
  if (typeof v !== 'string' || v.length > 2.5 * 1024 * 1024) return null;
  const m = v.match(/^data:([a-z]+\/[a-z0-9.+-]+);base64,/i);
  if (!m || !kinds.some(k => m[1].startsWith(k))) return null;
  return v;
}
function publicUser(u) { return u ? { id: u.id, firstName: u.firstName, lastName: u.lastName, city: u.city, bio: u.bio || '', photo: u.photo || '', isAdmin: !!u.isAdmin } : null; }
function sessionUser(req) {
  const cookie = req.headers.cookie || '';
  const m = cookie.match(/connexia_session=([a-f0-9]+)/);
  if (!m) return null;
  const uid = state.sessions[m[1]];
  return state.users.find(u => u.id === uid) || null;
}
function setSession(res, userId) {
  const token = crypto.randomBytes(24).toString('hex');
  state.sessions[token] = userId; save();
  res.setHeader('Set-Cookie', `connexia_session=${token}; HttpOnly; Path=/; Max-Age=${60 * 60 * 24 * 30}; SameSite=Lax`);
}
function json(res, code, obj) { const b = JSON.stringify(obj); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(b); }
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > MAX_BODY) { reject(new Error('too_big')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}); } catch (e) { reject(new Error('bad_json')); } });
    req.on('error', reject);
  });
}
const friendsOf = uid => state.friendships.filter(f => f.includes(uid)).map(f => f[0] === uid ? f[1] : f[0]);

/* ---------- Scanner : réservé au vendeur de la publication ---------- */
/* Règle Loïc : le scanner n'existe que pour quelqu'un qui a une publication événement
   validée vendant des tickets (prix > 0), et chaque vendeur ne scanne que les QR
   de SA publication. Aucun passe-droit, même pour l'admin : l'admin ne scanne que
   ses propres publications (les 2 événements de départ lui appartiennent, voir ensureAdmin). */
const isTicketListing = l => l && l.type === 'evenement' && l.status === 'approved' && l.price > 0;
const myTicketListings = uid => state.listings.filter(l => l.ownerId === uid && isTicketListing(l));
function scannerInfo(uid) {
  const listings = myTicketListings(uid).map(l => {
    const ts = state.tickets.filter(t => t.listingId === l.id && ['paid', 'test_paid'].includes(t.status));
    const scanned = ts.filter(t => t.used).length;
    return { id: l.id, title: l.title, city: l.city, date: l.date, price: l.price, sold: ts.length, scanned, remaining: ts.length - scanned };
  });
  return { enabled: listings.length > 0, listings };
}
/* QR lié au vendeur et à la publication, signé côté serveur (secret gardé en base, jamais dans le code). */
function qrSecret() { if (!state.qrSecret) { state.qrSecret = crypto.randomBytes(32).toString('hex'); save(); } return state.qrSecret; }
function ticketQrPayload(t) {
  const base = `CONNEXIA|v1|listing:${t.listingId}|seller:${t.sellerId || t.organizerId}|ticket:${t.code}`;
  const sig = crypto.createHmac('sha256', qrSecret()).update(base).digest('hex').slice(0, 24);
  return base + '|sig:' + sig;
}
function parseQrPayload(raw) {
  const m = String(raw || '').trim().match(/^CONNEXIA\|v1\|listing:([^|]+)\|seller:([^|]+)\|ticket:(CNX-[A-Z0-9]+)\|sig:([a-f0-9]{24})$/i);
  if (!m) return null;
  const base = `CONNEXIA|v1|listing:${m[1]}|seller:${m[2]}|ticket:${m[3].toUpperCase()}`;
  const expected = crypto.createHmac('sha256', qrSecret()).update(base).digest('hex').slice(0, 24);
  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(m[4].toLowerCase()))) return null;
  return { listingId: m[1], sellerId: m[2], code: m[3].toUpperCase() };
}

/* ---------- Admin depuis l'environnement ---------- */
function ensureAdmin() {
  const phone = clean(process.env.ADMIN_PHONE, 30), pw = process.env.ADMIN_PASSWORD || '';
  if (!phone || !pw) return;
  let admin = state.users.find(u => u.phone === phone);
  if (!admin) {
    admin = { id: id(), firstName: clean(process.env.ADMIN_FIRST_NAME, 50) || 'Loïc', lastName: clean(process.env.ADMIN_LAST_NAME, 50) || 'Juvenal', phone, password: hashPassword(pw), city: 'Abomey-Calavi', bio: 'Fondateur de CONNEXIA', photo: '', isAdmin: true, createdAt: Date.now() };
    state.users.push(admin); save(); console.log('Compte admin créé pour', phone);
  } else if (!admin.isAdmin) { admin.isAdmin = true; save(); }
  /* Les 2 événements de départ sont ceux de Loïc : ils appartiennent à son compte,
     donc il voit le scanner comme vendeur de SES publications, pas comme passe-droit admin. */
  let claimed = false;
  state.listings.forEach(l => { if (l.ownerId === 'system') { l.ownerId = admin.id; l.ownerName = admin.firstName + ' ' + admin.lastName; claimed = true; } });
  state.tickets.forEach(t => { if (t.organizerId === 'system') { t.organizerId = admin.id; t.sellerId = admin.id; claimed = true; } });
  if (claimed) save();
}

/* ---------- FedaPay (préparé, désactivé sans clés) ---------- */
const fedapayReady = () => !!(process.env.FEDAPAY_SECRET_KEY);
async function fedapayCreatePayment(ticket, buyer, baseUrl) {
  const api = process.env.FEDAPAY_API_URL || 'https://api.fedapay.com/v1';
  const headers = { 'Authorization': 'Bearer ' + process.env.FEDAPAY_SECRET_KEY, 'Content-Type': 'application/json' };
  const r = await fetch(api + '/transactions', { method: 'POST', headers, body: JSON.stringify({ description: 'Ticket CONNEXIA ' + ticket.code, amount: ticket.price, currency: { iso: 'XOF' }, callback_url: baseUrl + '/?paiement=retour', custom_metadata: { ticket_id: ticket.id } }) });
  const data = await r.json();
  const tx = data['v1/transaction'] || data.transaction || data;
  if (!r.ok || !tx.id) throw new Error('FedaPay transaction refusée');
  const r2 = await fetch(`${api}/transactions/${tx.id}/token`, { method: 'POST', headers });
  const d2 = await r2.json();
  const url = d2.url || (d2.token && d2.token.url);
  if (!url) throw new Error('FedaPay token introuvable');
  ticket.fedapayTxId = String(tx.id);
  return url;
}

/* ---------- API ---------- */
async function api(req, res, url) {
  const me = sessionUser(req);
  const need = () => { if (!me) { json(res, 401, { error: 'Connecte-toi d\'abord.' }); return true; } return false; };
  const body = req.method === 'POST' ? await readBody(req).catch(e => { json(res, 400, { error: e.message === 'too_big' ? 'Fichier trop lourd (max ~2 Mo).' : 'Requête invalide.' }); return null; }) : {};
  if (body === null) return;
  const p = url.pathname;

  if (p === '/api/me') return json(res, 200, { user: publicUser(me), fedapay: fedapayReady(), cities: CITIES, scanner: me ? scannerInfo(me.id) : { enabled: false, listings: [] } });
  if (p === '/api/register' && req.method === 'POST') {
    const firstName = clean(body.firstName, 50), lastName = clean(body.lastName, 50), phone = clean(body.phone, 30).replace(/[\s-]/g, '');
    const city = CITIES.includes(body.city) ? body.city : 'Cotonou';
    const photo = validDataUrl(body.photo, ['image/']);
    if (!firstName || !lastName || phone.length < 8) return json(res, 400, { error: 'Prénom, nom et téléphone valides sont obligatoires.' });
    if (!body.password || String(body.password).length < 6) return json(res, 400, { error: 'Mot de passe : 6 caractères minimum.' });
    if (photo === null) return json(res, 400, { error: 'Photo invalide ou trop lourde.' });
    if (state.users.some(u => u.phone === phone)) return json(res, 409, { error: 'Ce numéro a déjà un compte. Connecte-toi.' });
    const user = { id: id(), firstName, lastName, phone, password: hashPassword(String(body.password)), city, bio: clean(body.bio, 160), photo: photo || '', isAdmin: false, createdAt: Date.now() };
    state.users.push(user); setSession(res, user.id); save();
    return json(res, 201, { user: publicUser(user) });
  }
  if (p === '/api/login' && req.method === 'POST') {
    const phone = clean(body.phone, 30).replace(/[\s-]/g, '');
    const user = state.users.find(u => u.phone === phone);
    if (!user || !checkPassword(String(body.password || ''), user.password)) return json(res, 401, { error: 'Numéro ou mot de passe incorrect.' });
    setSession(res, user.id);
    return json(res, 200, { user: publicUser(user) });
  }
  if (p === '/api/logout' && req.method === 'POST') {
    const m = (req.headers.cookie || '').match(/connexia_session=([a-f0-9]+)/);
    if (m) delete state.sessions[m[1]];
    save(); res.setHeader('Set-Cookie', 'connexia_session=; HttpOnly; Path=/; Max-Age=0');
    return json(res, 200, { ok: true });
  }
  if (p === '/api/profile' && req.method === 'POST') {
    if (need()) return;
    const photo = validDataUrl(body.photo, ['image/']);
    if (photo === null) return json(res, 400, { error: 'Photo invalide ou trop lourde.' });
    me.firstName = clean(body.firstName, 50) || me.firstName;
    me.lastName = clean(body.lastName, 50) || me.lastName;
    me.bio = clean(body.bio, 160);
    if (CITIES.includes(body.city)) me.city = body.city;
    if (body.photo !== undefined) me.photo = photo || '';
    save(); return json(res, 200, { user: publicUser(me) });
  }
  if (p === '/api/users') {
    const q = clean(url.searchParams.get('q'), 60).toLowerCase();
    const list = state.users.filter(u => !q || (u.firstName + ' ' + u.lastName).toLowerCase().includes(q)).slice(0, 50).map(publicUser);
    return json(res, 200, { users: list });
  }
  const userMatch = p.match(/^\/api\/users\/([a-z0-9-]+)$/);
  if (userMatch) {
    const u = state.users.find(x => x.id === userMatch[1]);
    if (!u) return json(res, 404, { error: 'Personne introuvable.' });
    return json(res, 200, { user: publicUser(u), friendCount: friendsOf(u.id).length, listings: state.listings.filter(l => l.ownerId === u.id && l.status === 'approved') });
  }

  /* Annonces */
  if (p === '/api/listings' && req.method === 'GET') {
    const type = url.searchParams.get('type'), city = url.searchParams.get('city'), q = clean(url.searchParams.get('q'), 80).toLowerCase();
    let list = state.listings.filter(l => l.status === 'approved');
    if (type) list = list.filter(l => l.type === type);
    if (city) list = list.filter(l => l.city === city);
    if (q) list = list.filter(l => (l.title + ' ' + l.description).toLowerCase().includes(q));
    return json(res, 200, { listings: list.sort((a, b) => b.createdAt - a.createdAt) });
  }
  if (p === '/api/listings' && req.method === 'POST') {
    if (need()) return;
    const type = TYPES.includes(body.type) ? body.type : null;
    const title = clean(body.title, 90), price = Math.max(0, Math.min(100000000, parseInt(body.price, 10) || 0));
    const photo = validDataUrl(body.photo, ['image/']);
    if (!type || !title) return json(res, 400, { error: 'Choisis la rubrique et mets un titre.' });
    if (photo === null) return json(res, 400, { error: 'Photo invalide ou trop lourde.' });
    const listing = { id: id(), type, title, price, city: CITIES.includes(body.city) ? body.city : me.city, date: type === 'evenement' ? clean(body.date, 60) : '', description: clean(body.description, 600), photo: photo || '', ownerId: me.id, ownerName: me.firstName + ' ' + me.lastName, status: me.isAdmin ? 'approved' : 'pending', createdAt: Date.now() };
    state.listings.push(listing); save();
    return json(res, 201, { listing, message: listing.status === 'approved' ? 'Annonce publiée.' : 'Annonce envoyée. Elle apparaîtra après validation.' });
  }
  const listingMatch = p.match(/^\/api\/listings\/([a-z0-9-]+)$/);
  if (listingMatch) {
    const l = state.listings.find(x => x.id === listingMatch[1]);
    if (!l || (l.status !== 'approved' && (!me || (me.id !== l.ownerId && !me.isAdmin)))) return json(res, 404, { error: 'Annonce introuvable.' });
    return json(res, 200, { listing: l });
  }
  if (p === '/api/my/listings') {
    if (need()) return;
    const stats = Object.fromEntries(scannerInfo(me.id).listings.map(x => [x.id, x]));
    return json(res, 200, { listings: state.listings.filter(l => l.ownerId === me.id).map(l => ({ ...l, ticketStats: stats[l.id] || null })) });
  }
  if (p === '/api/my/scanner') { if (need()) return; return json(res, 200, scannerInfo(me.id)); }

  /* Communauté */
  if (p === '/api/posts' && req.method === 'GET') {
    const posts = state.posts.slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 100).map(post => ({ ...post, author: publicUser(state.users.find(u => u.id === post.authorId)), likedByMe: me ? post.likes.includes(me.id) : false }));
    return json(res, 200, { posts });
  }
  if (p === '/api/posts' && req.method === 'POST') {
    if (need()) return;
    const text = clean(body.text, 1000), photo = validDataUrl(body.photo, ['image/']);
    if (!text && !photo) return json(res, 400, { error: 'Écris quelque chose ou ajoute une photo.' });
    if (photo === null) return json(res, 400, { error: 'Photo invalide ou trop lourde.' });
    const post = { id: id(), authorId: me.id, text, photo: photo || '', likes: [], comments: [], createdAt: Date.now() };
    state.posts.push(post); save();
    return json(res, 201, { post });
  }
  const likeMatch = p.match(/^\/api\/posts\/([a-z0-9-]+)\/like$/);
  if (likeMatch && req.method === 'POST') {
    if (need()) return;
    const post = state.posts.find(x => x.id === likeMatch[1]);
    if (!post) return json(res, 404, { error: 'Publication introuvable.' });
    post.likes = post.likes.includes(me.id) ? post.likes.filter(x => x !== me.id) : [...post.likes, me.id];
    save(); return json(res, 200, { likes: post.likes.length });
  }
  const commentMatch = p.match(/^\/api\/posts\/([a-z0-9-]+)\/comments$/);
  if (commentMatch && req.method === 'POST') {
    if (need()) return;
    const post = state.posts.find(x => x.id === commentMatch[1]);
    const text = clean(body.text, 500);
    if (!post || !text) return json(res, 400, { error: 'Commentaire vide.' });
    post.comments.push({ id: id(), authorId: me.id, authorName: me.firstName + ' ' + me.lastName, text, createdAt: Date.now() });
    save(); return json(res, 201, { comments: post.comments });
  }

  /* Amis */
  if (p === '/api/friends') {
    if (need()) return;
    const incoming = state.friendRequests.filter(r => r.toId === me.id && r.status === 'pending').map(r => ({ ...r, from: publicUser(state.users.find(u => u.id === r.fromId)) }));
    const outgoing = state.friendRequests.filter(r => r.fromId === me.id && r.status === 'pending').map(r => r.toId);
    const friends = friendsOf(me.id).map(fid => publicUser(state.users.find(u => u.id === fid))).filter(Boolean);
    return json(res, 200, { friends, incoming, outgoing, count: friends.length });
  }
  if (p === '/api/friends/request' && req.method === 'POST') {
    if (need()) return;
    const toId = clean(body.toId, 40);
    if (toId === me.id || !state.users.some(u => u.id === toId)) return json(res, 400, { error: 'Personne introuvable.' });
    if (friendsOf(me.id).includes(toId)) return json(res, 409, { error: 'Vous êtes déjà amis.' });
    if (state.friendRequests.some(r => r.status === 'pending' && ((r.fromId === me.id && r.toId === toId) || (r.fromId === toId && r.toId === me.id)))) return json(res, 409, { error: 'Invitation déjà en attente.' });
    state.friendRequests.push({ id: id(), fromId: me.id, toId, status: 'pending', createdAt: Date.now() }); save();
    return json(res, 201, { ok: true });
  }
  if (p === '/api/friends/respond' && req.method === 'POST') {
    if (need()) return;
    const r = state.friendRequests.find(x => x.id === clean(body.requestId, 40) && x.toId === me.id && x.status === 'pending');
    if (!r) return json(res, 404, { error: 'Invitation introuvable.' });
    r.status = body.accept ? 'accepted' : 'refused';
    if (body.accept) state.friendships.push([me.id, r.fromId]);
    save(); return json(res, 200, { ok: true });
  }

  /* Messages privés */
  if (p === '/api/messages/conversations') {
    if (need()) return;
    const partners = [...new Set(state.messages.filter(m => m.fromId === me.id || m.toId === me.id).map(m => m.fromId === me.id ? m.toId : m.fromId))];
    const convs = partners.map(pid => {
      const msgs = state.messages.filter(m => (m.fromId === me.id && m.toId === pid) || (m.fromId === pid && m.toId === me.id));
      const last = msgs[msgs.length - 1];
      return { user: publicUser(state.users.find(u => u.id === pid)), lastAt: last ? last.createdAt : 0, preview: last ? (last.text || (last.photo ? '📷 Photo' : '🎤 Vocal')) : '' };
    }).filter(c => c.user).sort((a, b) => b.lastAt - a.lastAt);
    return json(res, 200, { conversations: convs });
  }
  const msgMatch = p.match(/^\/api\/messages\/([a-z0-9-]+)$/);
  if (msgMatch && req.method === 'GET') {
    if (need()) return;
    const other = msgMatch[1];
    const msgs = state.messages.filter(m => (m.fromId === me.id && m.toId === other) || (m.fromId === other && m.toId === me.id)).slice(-200);
    return json(res, 200, { messages: msgs, user: publicUser(state.users.find(u => u.id === other)) });
  }
  if (msgMatch && req.method === 'POST') {
    if (need()) return;
    const other = msgMatch[1];
    if (!state.users.some(u => u.id === other)) return json(res, 404, { error: 'Personne introuvable.' });
    const text = clean(body.text, 1000);
    const photo = validDataUrl(body.photo, ['image/']);
    const audio = validDataUrl(body.audio, ['audio/']);
    if (photo === null || audio === null) return json(res, 400, { error: 'Fichier invalide ou trop lourd.' });
    if (!text && !photo && !audio) return json(res, 400, { error: 'Message vide.' });
    const msg = { id: id(), fromId: me.id, toId: other, text, photo: photo || '', audio: audio || '', createdAt: Date.now() };
    state.messages.push(msg); save();
    return json(res, 201, { message: msg });
  }

  /* Tickets */
  if (p === '/api/tickets' && req.method === 'POST') {
    if (need()) return;
    const listing = state.listings.find(l => l.id === clean(body.listingId, 60) && l.type === 'evenement' && l.status === 'approved');
    if (!listing) return json(res, 404, { error: 'Événement introuvable.' });
    const qty = Math.max(1, Math.min(10, parseInt(body.quantity, 10) || 1));
    const created = [];
    for (let i = 0; i < qty; i++) {
      const price = listing.price;
      const ticket = { id: id(), code: 'CNX-' + crypto.randomBytes(6).toString('hex').toUpperCase(), listingId: listing.id, listingTitle: listing.title, buyerId: me.id, organizerId: listing.ownerId, sellerId: listing.ownerId, price, commission: Math.round(price * 0.10), organizerAmount: price - Math.round(price * 0.10), status: fedapayReady() ? 'pending_payment' : 'test_paid', used: false, createdAt: Date.now() };
      state.tickets.push(ticket); created.push(ticket);
    }
    save();
    let paymentUrl = null, note = 'Mode test : paiement simulé, aucun argent prélevé. Le vrai paiement Mobile Money arrive avec FedaPay.';
    if (fedapayReady()) {
      try { paymentUrl = await fedapayCreatePayment(created[0], me, (req.headers['x-forwarded-proto'] || 'http') + '://' + req.headers.host); created.forEach(t => t.fedapayTxId = created[0].fedapayTxId); save(); note = 'Redirection vers FedaPay pour payer.'; }
      catch (e) { created.forEach(t => t.status = 'payment_error'); save(); return json(res, 502, { error: 'Le paiement FedaPay n\'a pas démarré. Réessaie plus tard.' }); }
    }
    return json(res, 201, { tickets: created.map(t => ({ ...t, qrPayload: ticketQrPayload(t) })), paymentUrl, note });
  }
  if (p === '/api/my/tickets') {
    if (need()) return;
    const mine = state.tickets.filter(t => t.buyerId === me.id);
    for (const t of mine) { t.qrPayload = ticketQrPayload(t); t.qr = await QRCode.toDataURL(t.qrPayload, { width: 320, margin: 1 }); }
    return json(res, 200, { tickets: mine.sort((a, b) => b.createdAt - a.createdAt) });
  }
  if (p === '/api/tickets/scan' && req.method === 'POST') {
    if (need()) return;
    const raw = clean(body.code, 300);
    const parsed = parseQrPayload(raw);
    /* QR complet signé, ou code tapé à la main en secours (CNX-…). */
    const code = parsed ? parsed.code : raw.toUpperCase();
    const ticket = state.tickets.find(t => t.code === code);
    if (!ticket) return json(res, 200, { result: 'refused', message: 'Ticket inconnu.' });
    if (parsed && (parsed.listingId !== ticket.listingId || parsed.sellerId !== (ticket.sellerId || ticket.organizerId))) {
      return json(res, 200, { result: 'refused', message: 'QR code invalide pour ce ticket.' });
    }
    const listing = state.listings.find(l => l.id === ticket.listingId);
    /* Règle stricte : seul le vendeur propriétaire de la publication du ticket peut le scanner.
       Même l'admin n'a pas de passe-droit sur la publication d'un autre. Ticket non consommé si refus. */
    const sellerId = ticket.sellerId || ticket.organizerId;
    if (sellerId !== me.id || !listing || listing.ownerId !== me.id) {
      return json(res, 403, { result: 'refused', error: 'Ce ticket n\'appartient pas à ta publication', message: 'Ce ticket n\'appartient pas à ta publication' });
    }
    if (!['test_paid', 'paid'].includes(ticket.status)) return json(res, 200, { result: 'refused', message: 'Ticket non payé.' });
    if (ticket.used) return json(res, 200, { result: 'refused', message: 'Ticket déjà utilisé.' });
    ticket.used = true; ticket.usedAt = Date.now(); ticket.scannedBy = me.id; save();
    return json(res, 200, { result: 'accepted', message: 'Entrée autorisée : ' + ticket.listingTitle, scanner: scannerInfo(me.id) });
  }
  if (p === '/api/fedapay/webhook' && req.method === 'POST') {
    /* Confirmation FedaPay : on revérifie la transaction auprès de FedaPay avant de valider. */
    if (!fedapayReady()) return json(res, 200, { ok: true, note: 'FedaPay non configuré' });
    const txId = clean((body.entity && body.entity.id) || body.id || '', 40);
    if (!txId) return json(res, 200, { ok: true });
    try {
      const apiUrl = process.env.FEDAPAY_API_URL || 'https://api.fedapay.com/v1';
      const r = await fetch(`${apiUrl}/transactions/${txId}`, { headers: { 'Authorization': 'Bearer ' + process.env.FEDAPAY_SECRET_KEY } });
      const data = await r.json();
      const tx = data['v1/transaction'] || data.transaction || data;
      if (tx.status === 'approved') {
        state.tickets.filter(t => t.fedapayTxId === String(txId)).forEach(t => t.status = 'paid');
        save();
      }
    } catch (e) { console.error('Webhook FedaPay:', e.message); }
    return json(res, 200, { ok: true });
  }

  /* Admin : verrou PIN (empreinte côté téléphone en raccourci) */
  if (p.startsWith('/api/admin/')) {
    if (!me || !me.isAdmin) return json(res, 403, { error: 'Réservé à l\'admin.' });
    state.adminUnlocks = state.adminUnlocks || {};
    const unlockToken = req.headers['x-admin-unlock'] || '';
    const unlocked = unlockToken && state.adminUnlocks[unlockToken] > Date.now();
    if (p === '/api/admin/lock-status') return json(res, 200, { pinSet: !!state.adminPinHash, unlocked: !!unlocked });
    if (p === '/api/admin/unlock' && req.method === 'POST') {
      const pin = clean(body.pin, 12);
      if (!/^\d{4,8}$/.test(pin)) return json(res, 400, { error: 'Code PIN : 4 à 8 chiffres.' });
      if (!state.adminPinHash) { state.adminPinHash = hashPassword(pin); }
      else if (!checkPassword(pin, state.adminPinHash)) return json(res, 403, { error: 'Code PIN incorrect.' });
      const token = crypto.randomBytes(24).toString('hex');
      state.adminUnlocks[token] = Date.now() + 12 * 60 * 60 * 1000; save();
      return json(res, 200, { ok: true, token });
    }
    if (!unlocked) return json(res, 423, { error: 'Espace admin verrouillé.' });
    if (p === '/api/admin/overview') {
      return json(res, 200, {
        pending: state.listings.filter(l => l.status === 'pending'),
        listings: state.listings.slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 100),
        users: state.users.map(u => ({ ...publicUser(u), phone: u.phone, createdAt: u.createdAt })),
        tickets: state.tickets.slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 100),
        totals: { users: state.users.length, listings: state.listings.length, tickets: state.tickets.length, commission: state.tickets.filter(t => ['paid', 'test_paid'].includes(t.status)).reduce((s, t) => s + t.commission, 0) }
      });
    }
    if (p === '/api/admin/listings/decide' && req.method === 'POST') {
      const l = state.listings.find(x => x.id === clean(body.listingId, 60));
      if (!l) return json(res, 404, { error: 'Annonce introuvable.' });
      l.status = body.approve ? 'approved' : 'refused'; save();
      return json(res, 200, { ok: true, status: l.status });
    }
  }
  return json(res, 404, { error: 'Introuvable.' });
}

/* ---------- Fichiers statiques ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) { await reloadState(); ensureAdmin(); await api(req, res, url); if (pendingSave) await pendingSave; return; }
    let file = url.pathname === '/' ? '/index.html' : url.pathname;
    const full = path.normalize(path.join(PUBLIC, file));
    if (!full.startsWith(PUBLIC) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      return res.end(fs.readFileSync(path.join(PUBLIC, 'index.html')));
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream', 'Cache-Control': file === '/sw.js' ? 'no-cache' : 'public, max-age=3600' });
    res.end(fs.readFileSync(full));
  } catch (e) { console.error(e); json(res, 500, { error: 'Erreur du serveur, réessaie.' }); }
});
const ready = loadState().then(() => ensureAdmin());
if (!process.env.VERCEL) ready.then(() => server.listen(PORT, () => console.log('CONNEXIA en ligne sur le port', PORT)));
module.exports = async (req, res) => { await ready; server.emit('request', req, res); };
