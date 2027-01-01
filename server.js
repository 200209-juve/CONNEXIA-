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
let webpush = null; try { webpush = require('web-push'); } catch (e) {}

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
    posts: [], friendRequests: [], friendships: [], messages: [], tickets: [], notifications: [], statuses: [], groups: {}, pushSubs: {}, vapid: null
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
function notify(userId, text, kind) { if (!userId) return; state.notifications = state.notifications || []; state.notifications.push({ id: id(), userId, text, kind: kind || 'info', read: false, createdAt: Date.now() }); if (state.notifications.length > 5000) state.notifications = state.notifications.slice(-5000); sendPush(userId, text); }
function ensureVapid() { if (!webpush) return null; if (!state.vapid) { state.vapid = webpush.generateVAPIDKeys(); } webpush.setVapidDetails('mailto:contact@connexia229.vercel.app', state.vapid.publicKey, state.vapid.privateKey); return state.vapid; }
function sendPush(userId, text) { try { const v = ensureVapid(); if (!v) return; const subs = (state.pushSubs || {})[userId] || []; subs.forEach(sub => webpush.sendNotification(sub, JSON.stringify({ title: 'CONNEXIA', body: text })).catch(() => {})); } catch (e) {} }
const clean = (v, max) => String(v == null ? '' : v).trim().slice(0, max || 200);
function validDataUrl(v, kinds) {
  if (!v) return '';
  if (typeof v !== 'string' || v.length > 2.5 * 1024 * 1024) return null;
  const m = v.match(/^data:([a-z]+\/[a-z0-9.+-]+);base64,/i);
  if (!m || !kinds.some(k => m[1].startsWith(k))) return null;
  return v;
}
function publicUser(u) { return u ? { id: u.id, firstName: u.firstName, lastName: u.lastName, city: u.city, bio: u.bio || '', photo: u.photo || '', isAdmin: !!u.isAdmin, mustChangePassword: !!u.mustChangePassword } : null; }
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
const ADMIN_PHOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAcFBQYFBAcGBgYIBwcICxILCwoKCxYPEA0SGhYbGhkWGRgcICgiHB4mHhgZIzAkJiorLS4tGyIyNTEsNSgsLSz/2wBDAQcICAsJCxULCxUsHRkdLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCz/wAARCAHgAeADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDz/FOApcUoFfTo7hOaXbTgKUCmMaBilp2KXFMBuKUDmnYoAoATmjmn7aXFMBmDmlxTsUuKYhoFG2ngUYoCw0CnYpcUoFAxuKWnbaXbQMZijFPxRj2ouAyjFPxQR7UXAZijFPxQFpCG4oxzT9tG2gBuKMU7bS7aAGYpcU/bS4pAR4pcU/FG2gBoFLilxS4oAbijFOxShaQDMUmKeRRigZHikNPxTSKYDcUnSn4pMUAJzSYzTsUYoAbim4p5FJimIbimkU+kIosBEaTpUhWmkUgGHNNOTTyKQigCLFIakIppFAEZpCKeRSEUCI8U0ipMUhFICE89aaRUpFMIpEsugU4CgCngUzQaBTsU4ClApiG4pcU7bShaAG7aULTsUuKaAbijFPxRimMaBS4p2KXFFxDQtLtpwFLigY3bS4p2KMUANxS4p2KMUhDcUYp2KMUANxRin4oxSAZilxTsUuKAG4oxTsUuKYDMUuKdigCgBuKMU8Cl20gGbaMVJto20AR49qMVJtoxQAzHFKBTsUAUgGkU0ipCKaRQhkeKQipMU3FUIZijFOxRigBuKTFPxSYoAaRSYp+KTFAxhFNIqQikxQBFikIqQim4oERkU0ipSKaRigCIikIqQimkUwIyOaQin4pCKBERFNxUpFNIqRkZFMIqUimkUiS4BTgKAKcBQWwAOadigCnAUxCAUuKUCnAUDG4pQKdilxTAbtpdtOxRigBu2lxTsUuKAG4pcU7FKFouA3FGKftpdtADMUYp+KXFAhmKNtPxS4pAR7aXbT8UuPagCPbS7afijFADNtG2n4oxQAzFKFp2KXFADcUuKdijFADcUYqKS7tof9ZcRJ9WFRLq+nOxUXsOR/tVDnFbsXMi1jijFJHJHKMxyK49jmpAKq47jMUAU/FKBSAYVphFTEUwjmmMjxSFak20hFMCPaaQipMUYpgRYoxTytGKAIyKTFPIpMUwGYpCKfikxQAwimkVIRTSKAI8U0ipCKaRQBGRSEZp5FJigViMimkVKRTSKBERFNIqQ000ARkU3FSEU3FSMuAU4CgCnAUAAFOApQKcBQMQCloxS4piExTsUoFKBQAmKMU7FLjmkMaBTgKUCnYoAaBS4p2KMUCExS4pQKdikAzFGKkxQBQAzbS7afijFAhm2lAp+KNtIYzaKXbT9tGKBDMUm2pMUbaYEe2lxRI6QxtJIwVFGST2FcVrniiW7Y21iWji6Fh95/8ACsa1aNJXkRKVja1XxNbaexihC3E3s3Cn3rkb7XL68bdJdOq54VOB/wDXqkkErMSUbA64BOaT7K+R+7YnpjBrxquKlUer0MXzMjcsfvEg579TSH5VJ9D+VST2VxEgZ0KKepzzUBXywSv3B+prnTuQ01uOinmgdXilaNx0weRXQ6Z40urUpHep58QGCw++P8a5csykg5/xpgcEgNyemc1rCrKDvFgm1sevafqVpqcAltZQ47r/ABL9RVwCvH7K+uNPnE1vIY3U4OO9ekeH/EttrSeXjyrpR80Z7+pFerQxSqe7LRnRCd9GbDCmEVKRTSK6zUZikIp+KTFMYwrTSKkIpCKoCMikp5FJimIYRSYp5FJigZGRSYqTFJimBGRTSKkIppFAEZFMI5qUimkUARkU0ipCKaRTAYRSU7FJikxWGEUwipcU0igCIim4qQimkUmBcAp4FNAqQUhhilxQBTgKYCAUuKUCnAUAIBSgUoFOxQITFKBSgUuKQCYpQKUCnYoENxS4pwFLikA0ClxTsUuKQDcUuKcBS4oAZil20/FLigBm2lxTwKMUANxRinYpcUgIyKMVIRWJ4p1BrLSTHExWa4PlqR1Hqf8APrUzmoRcn0JbsYGv6pJq97/Z9o3+jo2GYH7x/wAKv6P4ZhtowzgySN3NJ4c0oRj5lB9T7119vbfMABXyOKxMqsmd2HoJe9LcpQaVEo4iUk+oqR9JhfJMCbvXb0rpLaw3KOATT5LHYudvP0rlUWdLkjh7rwzazTiV1yQMbegpJ/DulS2yoYBGV/iTgmuouLf5c9xWNdBlrVSaMXCMuhyeoeFbJVPku27tmuXvdClgYlRlfTrXfXD81nzIHBzWkajRhOjF9DgJIXhyrocUWt5NY3UdzbyFJYzkEf56V0OqW2Of5jNc5cRbJDgAc9BXXCd9Tz5w5Geu6NqkesaVFdoAC3DAdmHUVexXnvw91IQ6jNYOcJONyZ/vD/61eikV79Cp7SCZtCV0R4oxT8UEVuWRkU0ipCOKYRTAbim4p9GKYXI8UmKeRSGmAykIpxFJVAMxTSKkppFAyMimkVIRTCKAGEU0inkU0imAwikp5FNxQA0imkU+kIpARFaaRzUpFMIpEltRThSDpTwKRQoFOAoAp1ABilAoxThQIMUYpwFKBQAgFLilFLikIAKXFKBmlxQAgFKBTqUCkA0ClAp2KXFACAUuKXFKBSAQCjFOxSigY3FLinYpQKQDcUbafilxRcVyMrXI6+jXvii2t1+7AgY/UmuxK1hGFRr95N3wi/pXn5jNxoOxVKHPNRNHSbTyIUQDj+tb9pb5kHFZNncxREBj8x7V0mmIlxhwwIPvXySd3dnrySSsjWsYFEYOOafdQBkJAGAKvRW6xxA5HFNn2eSfyrqTVjjadzlrxFRDkDIrmb5OCc5+ldffW7SqCO5x+NYN7ZFEIwc4B5rGUjohE46f72DUBFaF5ARKeMVRZCDVRkTONjPvYRLFtPY9a5m8sW3vjb8uea7ZYRIwzVPUtHWNGkEZYMBjFdMJWOGrC5xujymy8QWchH3ZV/U4Nez4rxq5iX+1YwvQyqvP1r2YLgAe1e7gHeLOWno2hpFNNSEU0ivRNhhGaaRTyKQj1piI8UYp+KQimMYRTSKeRSUwIiKSpCKaRTAYRTSKfSEUxjDTCKkIppFNDIyKaRUhU00rTAYRTSKeRSUAMIptSYphFADSKYakIppFIksinqKYvIqRRUjHAU4UgpwFIQYpwFKKdQAlOAoApcUCDFKKAKcBSGAFKBS4pQKBBilApQKUCkAmKUClxS4oGIBTgKULTgKQhuKXbTsUoFADQKUCnYpdtIQ3FGKdilxQBFIG2Hb97HGfWsu71HTvtzxpbLCRgzyuWY7sYwBuA6AfnWrOSkTsoywUkCub8gXMNzK6EPKqSn6kEf0rx8yqKKUX1NKVNzldM3dJi0u8cj7SEY8ZMYP8zTNVgOmAtaXtuwA6Bdp+vDH+VcPpunajqfiGLTbZIxLK21XuXMcK+5PeodeuLm0v49Ka3tW1GOdreWKC3eMqQ21TuJIbd14FeVGDY51IxfX8TtbHx3f2cyi5WSaBe8TbyPwOD+Vdvp3iSz1jTRc2lwk6HqVPQ+h9DXjtjbX0d5JBPE6yxcsp68HHHrz6Vr6X4TGqmZ4QYvP3zuwYgEZwMAfSsJwSd2dVOba0/E9Fu9USCFG5Y5ztAya57UvFtoiEuhLDscD8K86W2TS76aESymIg5jMhKsR0yPxNN+0tPOIYoywzjbGuKI0FJXbCWIlFuNrM3bnxhYSSMPJYccEkc1nnX4JvuxPtPfFaYtksLEyz2duGAzh7tN//AHyetYUtzpl4cTWyRsx+UlNp/Aiq9nGLskR7WcldyRuabMlx8ygjHrWpcgSWxRhke1cKYdStNXtYtInlkWYkmNiGwB1OW+tb92viCPeW8uOM5+9jOPwrdQ8zB1G3Zo5CeMya9Ci5LfaFAz/vV69ivLvDsUV/4rto3WUsjGUknKkjn8OcV6mBxXt4KPLFs547tjSKaRUhFIRXoGhERTSKlxTSKYyLFGKfikIpiIyKQinkU0imAw00inkUmKZRGRTTUmKaF3NimgGqhY1KsAA5qdIwq0yWQJxVFjfLX0pjQqajNwc09JgxwaYaEEkJXmoCK0iAwqnNHtamJogxSEU6kNIRGRSEU+mGkIsLUi0xetSCoExwpwFIKeKAFApwFIKcBQIBTgKBTqQABSgUAU4CgAApcUAU4CkAAUoFKBSgUDAClxSgU7FIm4gFLilApcUgEAp2OaUCgCkIMUoFKBSgUAJijFOxS4pBcgn+WFmPYVRtrfYySsD5JTy5CP4R1B+gOR+NXb44s3/L9a0PD8Qf39q+czadqsI+R6GEjeEmUX8P3MeJ7CeHcedsg4P4is+90fV7yWN7mCxiZPuyhyWH0713X9gSuc2sggB5IHA/LpVC6068tmy2qWsX0h3Mf5V56qcqKdLnZyN1pXlWMVpEJJJpW2qdxJb1wD0AyTmtRbKfTdOYRuI2MYiUJ0RQOFH+ea1bWyCSmZ5HuJnG3zHAB2+gA4ApdStn8gjHHrXNUrOT8jqpUFDfc8j1K0mhuG3gskrDDZwA3OM/nU2hW8L3HlX1y9rEOWSNfmf6sOcfSt6/s1lSSKVdyHIrIjzEAl5FJIq/duIV3Ef7yjkH3Ga66Vb3bHHWw/v8yLfjy30bUYrX+wVt7OEIiT20Y3LKVJIbeRvBOeRk5wPSufj0iSWNV06COFFT99HcOXWUk/wjHy47c5rUmg024bJuoHJ/i/1bfiDikSxsYJNySFmA/hJNbe1exzewjuirpavZ3QViQ0YxzzjPbP4V1Opv52npIG5281h2sJ3Zb7zHLfWtW7bbp+w+lJS5mXy8sTi7qzGmWqaoqyMFbaQhKjcecE/TtXoPhy9fUfD9rdOu1pF6Zz0OK4Ga+XUdD1GwZVElszMmBgsM9/X/AANei6NZiy0Sztxx5cSg/XHNepl/M5sxmkrWLVIRT8Uhr2iBmKaRTyKQimBGRSEVIeaaRQMjIpuKkIppFMCMimmpCKaQTTGR1JEmWzT0gLHkVYWMKMUykRsMLWdMcsa03XINZ8qEOeKpDZBQODTiKTbmmItRfMlNnTK1JCu1Kc4yKCzMI5ppFWpYO4qBlIpkkRFMI4qXFNIpCJlFSCmLUgqCRwFPFNWnikIUU8U0U8CgBaUUAc04CgAApwFAFOxSAAKcBxQBzTqQCAU4CgClApCAClxSgUoFAgxTsUYpQKQBilxS4pcUhCAUtLijFABS0UuKQFPUiVsJSBk4/rS6DqotupFT3Kb7aReuVIriFmlhnYAnGa+dzWlepGSPQwlRJOLPRr7xayReXE2CeAVPNMsTEkkc947FZW+eRudua4vw+rXt213ckiNWIjXHX3ru0lgEOGKsrDBVuQfwrxZ32Z6EGnqjVefRba6jZbgyDqR3qt4n1zTJ7RYLNCrZzlu3sK5ZvDFp9oe6tppYRncAjHAPsKwdXs9dbzDbMs8Y6MRjH4U+RvRdSedJ3d3Y3LOGCSVnmcNGF5HU5rF1mFtLhTUUXZE8gTHYmuXGo6xbfuJZtvb5VxTXjvL2RRNK7opzgnvWsaVnqzOVfmVktTt7GWw1S3DSxR78YORUNzp8CufKAA9BXPwyPYgEE47irJ1oEA7qjkd9DT2itruai2AjUSYGB3qhq9wPJCqc8VDPrjSRbM1ntLLKjNHE0zqCwRRkmu2CPNqSuzE0y3l8yW/ud3n3MnlJHjrnv+Ar15VwgHoK4zQdN+03iSKWdAdxVkI2fia7avay+LSlJ9TnnbYYRTcU80Bc16hJEaaRUxib0ppjYdqYEWKQg08ikxmgCMim4zVgQlqlSADrTKRTWEtUy24FWdoHakNO47EW3FIRTnYAc1XknA6UDuPNQyxBqZ9oJNOEwNUO5XNsaeluF5NT7x60xpFA607gGMUh6VC9x6UwXHrVFXJiKjeIN2qRXDUpGaLgUZICvSoGUitMrUMkINMViEU8CminCsjIeKeKYBUgoAUCn0i04CgBRTgKQCngUgFxSgUAU8CkAAUtGKUCkIAKcBxQBTgKBBS4paXFIQgp1KFpQKQCAU4CgClApAJTsUuKUCkA3FKBS4pcUgGMOK5C9tdlzIv91jXZEVz+uQmG5SYD5ZBg/WvMzKm5U1JdDow8kpWfUqwSfZrNvKQsyAlVFP0fxYl5KIUt2E2OYTGxcdjxRYsplXPrXYaK9ra6ql8kKLdEbfMxyCRj8iK+e0e56Mea+jIo9UtgNlzbNFg7WEkbJg/Wq17qljYwAW7PLv52lhtH445r12x1WxkjzqFmihpDIW27k+7gE/lj8qyhong/UNVv7y6sNPNqEjCORtG4lt3HbotXy3SMXVlFu6f5ngV2bWeVpJEGSc/K3So4ZLHp56x9sMMV61q+ieEobNZbHS4Jh9rO4FNuIwW5GRyOmK8s8U+H47qaX7MsVnG8rsiwg5Ck8Ak9AB6URtezLfO1zJfoZt5JEJtiyK2fQ1myptd9p46inQ6TFpqlVkaU93Y9T7e1NkPGM1sklscrk3uRJlpK63wjbb72SYjiNcD6muVj4OK9C8K23laMshHzSsW/DoK7sHDmqJ9jGeiNYimkZqUikC5OK99MxEji3GpxCq1JGm0UyaTb0pXGBUU0oCKrmY05JjnmqGK0ANIIAKnBDCkxTGR7MdqQinscCoJJgvQ0DByB3qvLPjgUySYsagbJqguI8jN3qIinmkNUIjIpDTiKQimURknNISTTiKQ0wIyKaRUlIRTBDFcqanjnzwarkU3kGmUmaAYMODSGqaSspqdZg3WmVchHSnrTQKetYmQ8CngU0CnjrQIcBTxSL0pwFMQoFOAoApwFIYoFOFApQKQgxS4pQKcBSEAFOAoApwFIBAKcBShacBSEJilC04ClxU3AQDFLinBaULQA3FOApcUoFIBuKMU/FG2kAzFU9TsxeWEkXRsZU+hFWrm5gs4DNcSrFGO7GsfRJJfHXjGy0Oz3xWDMZLqTozRLy30B6fjUVHHlalsK9tTDsJCJAp4YHBrpI3kRA684HI9RWJr1oNO1C7ktFzDFM6qF5woY4/StnQ7yG/tYznG7rz0r5CceqPXpzvozrNH8cRpbC2kmXKjG2TAI/A1PN4rt0ifiLAYkFQPSucvfCVvqCFi459a5u++H7xf6ubg8gZNUndamnM4vRF3W/F2+aREkARupz1/Cuan1J7gHk4Pc0kvhqS0f5yDSNaiNcHtTjyrYipOctZFCdiwrOc4ar106oDzjFZzMGOQa3SOGUtSe1QyygCvTtDeCTRbcQSrIEXa205ww6g+9eeaegRM8ZP6Vu3d43h+/8P6/9yx123MV0q/d8yM7RJ9SpUn6GvQwlRQlZ9TnqS2O0Ip0Qy4pEZJolkjdXRhlWU5BFPj+Vq9kksEYXNUZeWrQHzLVOaLDdKEwKxWm4qQjBpAhJ4FWMng+7T3OBmliTYvNRXDYGKRRWmlJOBVY89alIzTCKsCJhTCKlYUwimNEZppFSYpNhPQUwIiKaasi3Yil+y0xlMimkVd+y8002tMZSIpKtNbGoHiZT0poCIimEVIRTSKYyMijpTyKaRTAmAp6ikApwFZEjhT1HNNFPWgkeKcKQU4UAOWngU1RTwKQCgU8CkApwFITClAoFOApAAFPHSkAp4pAAGaeBSAU4CpEAFOApQKcBSATFLig8DJOBWZe+JNI08kTXsZcfwR/O36UmxXNQCnBa4i++ILFimnWRb/bmP8AQVlSa7rWoZMt6Yoz/DENtTzDUWz0O51Czs/+Pi5jjPoTz+VYGo+MokBSwi8xv+ejjC/gO9cptJ6kt7k5Jo8uldmqprqF5c3Woz+ZcytK/bPQfQV6v8ENIc2+v6nHH+9EItYWPqcsQPyX868qCAHI6jivpP4VaV/Zfw8scj5rotcN+JwP0ArlxDtC3czrPlieE6FdPdQ3VrejM0c8sUgbrkORWVLLJ4Z1ZoyWa1fBVh2JrrPiZp//AAi/xWmlij8u01VBcDA4L5w/9D+NRz29vq+nNFJyGXqK+fbUZNS2O6CdSClHdC2fi7MSgPu46k0sniQyHl8+wrg9T8NXVg7Cxkfbk45zWLPLq1udrSltpNUqMZbMTxE4fFE72/1cMSS3Fc9fa4ifKCCfrXNyXd7Ku2SQ81XEZBJdtxPrWsaUY7mE8RKeyL0t40zls4jB4z1IqMXiock5xVN2J4qF8kVZjsaD6je6jPFptgh825cRKF6sScYr1n40aOug/DjwnpqDLW0xTPv5fNV/gF4ElvNWk8WX9uRZ2gMdoXH+slPDMPZRxn1PtWl+0Ze7zoVgO3mTn9FH9a3pLUxbvI818N+MLvw/MIZAZ7Fzkx55X3X/AAr1XTdStNWslurOYSxN6dQfQjsa8LZAyAVa0rV77Q7wXFlKUfoynlWHoR3r0oVOXRl2se+ROOhqRkDV55pHxKt5mVdRtmgY9ZIvmX8R1H613en6lZanCJLO6iuFxzsbJH1HUV0KSexSHG2XNCwKtWCKa3AqrjIXwoqjMdze1TTSEnFQYqkBFjFMIqVhTCKsZERSBCx4FTLGWNWFhCgcU7gVkt/WpREF7VNikIouURYxTSKkIppplEZFNI4qQ0w0wQw0xkB7VIRTSKZRVktwelVXiKmtMio2QMOaq4rGWRTWq3NAV5HSqzDrTESr0p4601aeBWRmOFPUU1RUgpgKKeKaKeopAOFPHWmgU8CkA6nCkFOApEigU4CgCnCkACnAUAUpIVSxIAHJNTcBwFV7rUrKwGbu6ih74ZufyrhPEPi29uLvydOna3gDbQy/ef3zXOyRyTymSZ2kduSzHJNZufYErnoNz4+0mBisImuT/srgfrWZcfEO6kBFpp6J6NIxb9BXLR2gHOKtx2/TildstQFvdS1XVj/pd3IyH/lmvyr+QqGGyUckVfSEY6UuzmixaikVJClugKpuGfmx1x61aiKvGGQhkPQikePIwBzTILWWB2ZDsRuq+/rSK2LKqe44pNwPCjcfapEiQ8vlzjvTjx0GBTGMKOY/vYPYCvrPQ7QWHhnTbTGDDbRofqFGa+XNJtTf63YWa8medI/zYCvrCQrFCcnCqO/YVx4p7I5MQ9UjyP8AaA0w3PhS21ONB5lhMG3bcnY2FPPbnbXl/h3UleBVk/MV79qK2/jPQtT0e6Hkxyo0QOMkA/df37HFeEat4E1zwRIhvlSezZtsd3AcxsfQ55U+x/WvGrwurnTg6ii+Vmrd2Xnxb4SG746GuN1aDDMsseG9xzXYWMpkhUZycVV1O2MoIYA/UZrijPlZ6k4cyPNprYAkgVUeFieldZdad8xwgx7Vny2RQfdxXUp3OKVKxz/2Yk816B8MPhTceN703l75ltotu2JJAMNMf7iH+Z7fWt3wF8JX12KDW9dl+y6M3zJEp/e3I9v7qk9+p7ete5W15Fp0EVta2scFhEoSOKMYCKPSuiMW9WcVWaXuxLItbXTdNhsbOBLe2gURxxIMKqjoK+dvjzMLnx1aQZyILYDH1NfRMrCZ1IOVPIPqK+YvivP9q+JV7g58pVT6dTXbRWpzw3OJERX6VE8fNXQuKR4NwyBXXY6CkF28irdpPLBIs0ErxSL0ZGII/EVVnmhg/wBY3zf3RyTUtmZpX3eSYoj/AHjyfwpJ62J62Oy0r4g6rZFUuwt9F/t/K/5j+tddZeNtI1FQhlNrKf4Jhgfn0ryvZxRsrVSaKsey5VxuUhgehHINNK15Xp+r3+lsDa3DKn9w8qfwrqNP8dQyYS/gMTf34+R+XWtlNAdURxTVQs1Mtru3vYhLbTJKh7qc4q7FGAM1pcEIkYUU4jinkYppoKIzTTxSucDNVJp88CqQ7j5JVWq73IzxULEseaYRVILkpuTTftPNQsOKaRVBcuLOpp2QelZ/Ip6TFTQUmXaQ01HDjNONBQxlBGKzrhNrGtM1n3Ry/FNAwUYp4pop4qDEevSnimrTxQA4CngU0U8UgHAU8U1RTwOaQhwFOApBTwKQgFPApAKeKkAArI8U3htNDdVOHmPlj6d/0rZFcr4zIkltIgw4DMR+VS9gSuzi3tt1xDxjgmrqWox0pzKFvIF/2Wq2ExUJG6RXWDFSonbFSY5pcYplDCMCkVcybfQZp5HtSRY+0AeoIoAkAxnaB+FIy+/FKTzinY5oGIE4HpSFPlp496axNIDp/hhYG++I+loRlYGac/RVJ/nivdde1DzkaygOSf8AWEdvavGfhLFJJ4zkCMUzbFC69QCRnHpnFe9R6ZawxbUjAPr3rzsS7zscNZ++YGl2rKI7lV+dPkkHqOxqXxJpUOueH9Q05kAaaElPZxyD+YFbsNosRJUdeopJYRGQdoYdq5nFNWMVJp3Pm/T4tgXax47GtGSAydRmuzv/AIXbJrifTL9t7uXWCdflGTnG4f4Vy9za3mm3Jtb63eCZex6EeoPce9eRVpyhuj6KjXhV+FmLNYBmOBWj4P8ABkWv+Ic3sRaxtB5ky9A5z8qfj39galY8j5ea6jwPrDWupppssCvb3cnXoyNjj8OKKMlzpSHiVJU247nW3ChnRFQKsYCoiDCoB0AHYUyfCptPJPRRWnfzW1lauyoBnge9UtPtzKDczdW+6K9rc+cuSWW5bTEn3o88e3UV8teMZReeN9XnU5BuCoP0wP6V9Wi03rIxOAUIP0xXyPfYe9nfOd0jNn1ySa6KC3NaWruU9tLt4qUJk0zlXw3Suqx0WIBYwef5wjHmYxn1qYLjjGKlUDtzTbpkhtnlf+EcfWi1hbCBc0uyiDLxKzDBIyRUpFMZEVzUbJzVgrUbDJoCwWt1cWUwltpXicd1OK6nS/H00LLHqcSvH0MqDDD3x3rkiOajmXJRfU/p1oTa2Eex2GqWWqxNJZzrKF4YDgj6irB4FeW+E9QOn+I7fLYjnPlOPXPT9cV6hO21TXRB8yAp3EuTgVVI5qVuWNMIrULkZpjCpDTDTAYeaaRxTzTSKoZGRTSKkIphFA0LHIUNTC5GOarGmmmUiw9zkYFU3YnJNONNNAFgU8U0CngVBmOFPFNAqRRQA4U8CkFPApCFAp4pAOacKkQ4U8U0U4UAPHSnAUgp4FSBFc3EdpayXEpwka7jXm11fvf6g9zIfmc8D0HYV13jSby9DEKthppAMeoHNcXBFjBxWcnqXBdSaTm5tWPfI/Srm4elUbohDbHHSTH58VaJxSNUSBuelITz6VGGpwNMZJx3pgAE0Z9/6UmSTihsoyn0YGkBICCxBqQDH4ioA37w/WpkXd0oAcB3qPuBUxGBgCoWXJJ6UwZ6b8FbbfrN/c44QKgP4Z/rXtrmvKvgfbr/AGLezkctcHn6ACvVX6V5dZ3mzzqrvNiq3NDANwehpitkUFsCsjIEiUkhhkiuR+JekpceHhqKL+9sWBJH9wnB/I4P512Kj5gag1KzTUNMurOQZW4iaM/iMVE480XFmtKbpzUl0PCoVWRQfWuu8H6ODdtqkoxHBkRE93PU/gP51y3hWzm1S7SzXKspIlb+4B94/wCe9ehajcpaWUdpbLsjA2Io7CuLD0Ly5n0PXxmItHkjuyG5um1LUAgJ8mM8D1rdRv3aqOAKy9JsdsYdhyea10jJcACvTPEbK3ie+/snwTq16DhorV9v+8RtH6kV8myDLGvpL4w3v2L4ePADhrydIvwGWP8A6CK+cG69K6qC92500V7tyMLil2AjnmnCnKK6DdDYogmeeDVHU/3tzbWw/ibe30H/ANetPbWXbf6TqVxcfwp+7T8Ov61Muwpdi6qhRSNwaG60hOTxTAUnioi1Oyc0xqAEHJ61CxJuX9I0/U//AFhUo6+wqDdi2395mL/h0H8qTEIsnlTRyA4ZGDD8DXs00oliV1PDAMPxrxInLc16xol39s8P2Uucnygp+o4/pWlF6sC0abT2phrpQhhFMIqUimMKoZGRTTTzTTTQxhph6081GaY0NNIaU000xjT1pppTTT0pjLgFPApAKeBUGQoFSLTBUgqQHCnqKaKetIBwpwpBSikIfTlFIKeopMBwpWYIhZjhVGSaBUN/EZtMuYl4LxsB+VSxHAaxqratqDSn/VIdsa+3rUKDKjFVIlOF9cc1bUgCs0dEVYr6jlbTd/cYN+tWS2TVXUCGspFz1U0ttL5sETZ+8gP6UuodS2DxSjJpgPFOWmMfih+Vb2oFSbQVPfigYwY3nirES4B5qsOXH4VZXOcUAiUjGc1Efv0/POTUbnCSE9gTTBnuvwbtTb+DoXIx55aT/wAeNehuOK5P4aW/2fwLpSnr9nQn8Rn+tdY1eRUd5M8uWrZEuQfanN/OhhxTQc8VJJIrYUUjb2mAXdtznkcAUiZGRUo4wc0mCPO9I0ltCudaZ12SXd/IU9REDlfzJP5CriWn2q6ViDgVp3IW5u5Zm55OKs6fADk4q4pRVkVKTk7slt7fy4OnarFvEN2T2qw8YEVMi4pXJPIfj1qC+ZpGng/dWSdh9SFH8jXibcmvQvjLqBvPiHdRg5W1ijhHt8u4/qxrzw5ya9CmrQSO2CtFCgZ6VKBkUiCpNvFamqKmozG10+WQfexhfqelV9Pg+y2KIeuOfrTdRY3Oo29qOUj/AHr/ANKtOeMCo3dyN2NY1GDzTieaYTzTAc1RucClzUcrcUgIppSts+PvN8q/U8U68CxuIl+7GoX8hUMJ83UYUP3Y8yt+HT9cU2Ry8hY9zUtiGEc16L4Hm83w+Yyc+VKR+B5rzs12PgC7Aubq0J++odfqOD/OrpO0gex2jDimEVIaYa7AGmozUhpjVSGhhphp5phpjGGozUhqM1Q0NNNNONMNBQ09aa3SnU09KoC+op4FIKcKyMhQKkUU0CnikA4CnrTVFPFIBRzTwKaBzUlIQAc1IBTQKetSIcBWZ4i1IabpEjBsSy/In9TWoK878dXzXOtraRn5YVA/E8n+lRJ2QLVmXHJl8A9asEjHuKqwxCJeeTUwO4YqDoRDdHMZHYiodKfdZICfuEr+Rp90Qq4qlpEmDOn92TP5io6kt6m2DzUq1XjOTVgcVoih4p4ORUWfWpE+bmmMEXgH2qZATTRxF15DEVIhpDFI5NR3eVtXP95eKlPX60y5G/yUHO91X82Apiex9R+GrYWugWkQGNkKLj6KK1G+8Kg09dtmgHTFSM2ZfpXjPVnlDzTVUBs07tTM/NQAp4bimXchisJH7hakIziq+pMPsyRd3b9BSAyIoiItxHJ5rV0+ArDk9SagjQYArSgGIhVNgJKPlxUcafOAalkrO1m9Gm6BqF8Tj7PbySD6hTj9aS10Cx8t+Lr7+0/FmqXmcia5kYfTccfpisPHNT3LlpTk5qEDNeta2h6Nug5RUrMFUseMUzHNQXqXFzGLS1QvPN8gGQMDuSTwABk5ovZBsjPsW86ae7I/1rfL/ujgVbZ62x4VhOnWq6ZqlneXbAq9usgXLDtGxwGPbrz2zWLeWV1p91JbXcDwTR4LIw5XPSpSsiFsQk85pM0xmGfvCk3Ds1ADycVBK/anu/FUppgqsT2GahuwNklicx3s/qREv8z/AEqPPNLEfL0WEfxSkyH8aYoz3pdBIfWt4YuvsniSycnCtJ5bfRuKygKfG5jlR1OCjBh+BzTWjKPZ5U2moDV5R50Kv/eUGqskRU13oSITTGp5pjVSGhhphp5phplDDUZqQ00IWNUCI8ZNPEDMKsxwBRk1LjFBSRmvAy9qiPFajAEYIqjcJtbimOxbApwFIOtOFZmKHCniminCkA9RT6aop4pAKvWn01aeKQhwp4pg608CpEOyFUsewzXlF5IZ9SubpuskhOfbNdv4s1r+zbEW8R/fzgjP91fWvP1ZpOO1ZSZcF1JVcu3tVlQFWook24NSSHC0kaooXkgBPeszS5iNVmT+8ufy/wD11ZvX5b2rK0+XGtwns5KfnWUnqYyep2MAGwE1OOaiTAAA7U8t2Fbm44VIOMGmA9KUHFAEy8q3sf6VIuDUMZyHH0NSJnPNICUDn1p1onm6tp0Z/ju4l/8AHxTVOV/CptL+bxFpK+t5F/6EKUtmKb0Pqm1G21Qe1NAzLUkWBbJj0po+9Xjnlkh6Uw9acTxUXJamBMpqreYe5Rf7q5q0q1UYFruVvTigBsafhV9QBGKqgbU571YU/IKGAj81xnxVvfsXw5vwDhrhkgH4sCf0Brsia8q+Ol+I9I0rTweZZnmYeyjA/wDQjWlJXmi6avJHhMx/eE01DSynLGmj2r0juJQe9N0W3uNZ8Uy6fbDczWkqdcfMynb+u0fie2abM4jhLMcADJrD0+VzI9yrMkjsWBU4I9OfpUyeqRMn0PUtfkv7jTnj0/U7GDRxapEbGZlWWGVMZjEeNwk3Dgj161HaWXiO1ju4L2Oa8uZwk7iO6RGkBVk8uUSD5kGOg6duuRzMPi/U49Okt2KPPwEvGUGeNfQP16cA9QCcda5+afkkkkk8kmm2hHrLi9812ufDepXgkcMzuIpHjGWZVXaeVQsuPUEjjiqssFlPpt0P+EeurKaYHZLJp29CW4VgdpxkAdO+eea8s+2zREMkzqR3DEU7/hIdSRdq6hdADjAmbHr61N0SdvfWnh6O9DXtlJa28Lr5i/YpY2dhvD/RSxVgM8KoHavMtSIjlktkkWQBzGHU8MM4yK6CPxz4hWQMmtXe9Rj5pN2R7561y9zK1xqzSOcszF2OOpPNZza6Et6GjI+5kjH3UUKKcq7agtzuk9TVlsg80yxccZpoOKUGk6g0DR7jp7btOtz6xL/IVK6AjpWf4en+0aBZSZzmFf5VotXagiVJLfniq7wMO1aJqMirTLsZpib0pphY9q0SB6UwgVVx2KQtietSrEFqY0wmncaQ00w04mmMR3plCE4FUbpstUs04XgVSZix5qhNmoKctNp4FZmI4U4daQU4UgHinimCnCkIeop4popwpMGOWn5ABJ6DmmiszxHfCx0OZwcPIPLT6moYjhNbvW1TVppyfkztQf7IqsiBQMU0Yx1qVOBk9KxN0rDwdqgmq00rEHHSnOxc1DKQkRoYNmXfShImJ6mseCUpewvnBEgP61a1ObcQorPQF5kXuWA/Wueb1OaT1PQI2wOetSA5OarpVha6TqHg8U4HJpvanDANMCWIjefcVMDzioI2/eL75FPL4agCwOBVjQxu8YaMv/T5H/OqYYnnPSrnhxs+NdFz/wA/Sn+dTN+6yZ/Cz6oiOYlHtQ3BqO1O6IGpZOBXkHmgW+WmgUnUUo9KYD0JpiJy59TUq4ApFGAfekAzAx60/dlQBSFePeo2cLxQA6vCPjfeifxfBbK2Ra2ygj0LEsf0Ir3QMWNfMfxBvjqXjfV585X7Q0an2X5R/wCg11YZe9c3oL3rnJyctQg5pD1pd21M12nUZutznyFgU/NMwQfTvUMMAt12hifwqtcT/addUZ+SHj8epq5Iw5wwrJO7bM93cYze7/gR/hULhS2SHP8AwL/61O3jGBzTcsT9xsf7poAidEYZZD/30agaKPtGPxJ/xq0xYjGxvyqFiR/Dj6kVLERqVjO5I0VvXHNZ28vcu3cnFXpWO0k4AxWbbHMoJ9ayk9UiHujodNhEURc9cdabM26QmpIZAtqarltxNb9DQeDSn71IvFD9RSGj1bwTMG8MWwJ5Tcv6muhJzXHeB5D/AMI+OekjCumE5Wu2GyGiyaaahFyO9Hnqe9XYocaaaaZV9aY0ygdaooUmmGo3uVqtJck9KYXLLuqjrVGa5J4FMeRm6moW61QXEJycmm96U03vTQjYA5p4pB1pwrIgUU8U0U4UCHCnCminikIeKeKYtPFSwY4CuI8a3/najHaKflgXLf7x/wDrV2k0y29vJM5wsalia8rublru7muZPvSsWqJMcVqMXgZpDIScCmEsxwKmjhwKyNRyKcc1R1KYIpFaMjCKMk1zOpXG5mOaUnZEzdkZlzIXlJpLPm9gH/TRf51E54Jp1k3+mwf9dF/nXG3qcrep3a9anj5FV4hkDNWkGK7kdqHNnGRSKSG9qUmkB6mmBIrAMD71LJgv6Yqs3K9amkbkEdxmgCQHIzV7w6f+Kz0c+lyD/OqAPyVb0BtvjDSuek2f0qJ/CyJ/Cz6ssjm2U1JL0qlpku+1X6VcfnivKe55w0NxilX1pAMU9eBQA4daTdSbsZPtVV5m+lAFgyYI5qCSQeZyaheVlOc9KpySs0xNUkBeurxLPT7m6c/LBE0p/wCAgn+lfJ17M00rSOcs5LMfcnJr6E8eag1j4D1Ns4MsYgH/AAIgfyzXztOcmuzDxsmzqoLRsrY5+tVr+cW1q8h6IKsk45rn9euS/l2qn7x3N9K2k7I1k7Ir6UrbmlblnOSa0ZGYdCRUFmgSIVK56mojorELREJlf+8ajaQnqT+dPLVG2KQDMk980xqfxnimN0pAQ3BxA59qoWilpgB61avGxAw9aj0xcz59KxfxpGb+JGrIxVFQdqagofBapI0wuetbmgDg0r9KD1pGGVoGdz8P5i2nXUB/gkDfmP8A61dYa4X4ezYvryI/xRqw/A//AF67pjXZSd4oaGk1Gxp7VGxrUpDGY560xiaU01qoBhpDSmmGmUIajank8VGTzTAa3SmZp5BNPSAnrVIZqrTxTB1p4rEzHDpThTRThxQIcKeKaKetIQ4U8U1aeOKliZzvjPUVttLW0Vv3lweR/sjrXBgbzV/xBfHUtcmkByiHYn0FVIkIHSsJO7NIrQkSMCpGYIuTTSwjXLcVn3d7nIBpN2LbsNv7wlSAa566cseavyv5hyazLlv3hHpWMmYSdyvIflpbU4u4P+ui/wA6R+Vq94e0mfWtahtLfAYZkJPQBRk/yrkd3JJHO9zsIjjIJqyj8c5xVFHzk1OjY49a9JHemTFuKUHFRh96KfUU4HHFAyQkYp7cxI2faoiOM09WH2fH91qBEit8oFT6Q5/4SjTiOokzVEyYXHpVvw7mbxlpqj/nqM/Som/dZE3ofVOjD/QkJ9BWietU9NwtlGParvavLe554zPzUoYc0xutCjigCQkeW1Vzg9qlx+7amID6UAV7hQkOcd6rQW7Sybj0q/cR7oR/vCpo0WNAO9VcR5b8abwWvh/T7BeDczmRh7IMfzavD5OtenfGu++0eMbezB+W0tlyP9piWP6ba8zcV6FJWgjvpq0EU5nCg1yZc3mpSTdVzhfpW1rl35Foyqfmf5RWTp8eFFTN3diZu7saMfypTXY088LgVC9MCPdimuw9KGOBUeTnkcZqQHU1zgUbjmopH7UAUr58qF96l04YyaqXLbpcelXLEfJWEdajMt5F6Mbm56VbI2rxUVuuTVmQYFdKNSs1HUUrcimjpSGdB4Gl2eI9v/PSJh/I/wBK9DY15n4PfZ4tss9HZk/NTXqkkGOldVF+6NblQnio2NWTCSaBb+tdBRTNMY1fMCiongB6VQ7FImmE1O8DA0iwE9aYyvgnoKcsBPWrSxKtOxigqxCsKrTulOJqMnFUUW1p4pi08VkYDhThTRTqQmPFPWmU9akRIKr6pci00m5mJxtQ4+tTiuO8ZeIbVV/s1JlDA5lOf0qZOyEcwFOckYzUhkESZ6moIrmGTpKrfQ1ORGRk9Kwv2NjOuZpZScZqiYJWboa3WMIHao5ri2hQsxFS13JaMYQMDzWNO2ZGPvWtfa1GUZIU5PGawmctXNUklojnnJLRAWyK9h+FXhKXTrObV76IpPdJshRhyqHqfx/lXkdjA9zqFvAgJeSRVAHua+ooV2Ii/wB0AUYePNLmfQiOup4rIvl3Dr/dYj9acG6U/UV8rVbtD1WVx+pqurfN6V1naieJvlwexNTpzVaIgk85OTVhaBjzyabnarc0bsVCzbgfpQDGNLmtfwOd3jmxJ5wx/ka54vtYjvW/4CVpPGNmyjPzc1nUfusxm9D6q0582sf0rRXkVnacm21X6VoLXnM4hrD5qeBxRS9qQCIMqc0wA9qljw2RThGFHrSAjKEj8c0ybJjyvWp3OEqrLOltbzTSfchRpD9AM/0poD5s+IWof2h491ecHKrMYh9EAX+lclcSbEzmrl1O11dyzvktK5cn1JOawtbuxbWzEH5j8q/WvW+GJ6Pwo57Upzd6gQDlE4H9at2ibQKo20eTk1pxDArCOupgtXce/SoWqRj7VExGaplETUwkZFPZhUeQWqRCNioZMVK5A71VmbGaQFCQ7pWPvWnYD5RWX1f8a1rIcCsKWrbM4bmpEu0UyVyTgUF8DGaag3Nk11GwgBI5oFSuPlqDoaGBoeH38rxNp7f9N1/nXsrV4lp7+VrNlJ6TIf8Ax4V7YTkcVvR2Gtxp6VC8gUVI5wtZs8hLGupFkzXIpBKrd6pk00OVOaody+cGmGmxvuXNKTigoD0phNNklCjrVOS4JPFMLliSZVHWqklwT0qNmJ6mmGqFc3x1pwpg608VkZDx0p3emilpAx4qRajFSLUkj1614x4g0Vv+Er1CS4JZPOLADqQea9nXrXlGuzNca7en5S3mkYJ6Y4rGtFSSuFk9znpYbdflisWz/eL4ojj1KL5oyAno7cfma0AL6IZRofpsxUM0pkYHUbLzVHRlJ4rmcUOxC17Iv/HxEU/2lO5ar3I+0LlZdwqaWCwZv9EklgY/wjkflVG4tZ7Y+YR8v95Bx+IqW31JbZXeHBA/Go9gzinTTliCSCSO1Qlyc+9YylFGUmj1P4beBZoLhNb1SIxlRm2ibrz/ABn+leqrWF4RvTf+EtNuGOWaBQT7jj+lbqV3U4qMVYpLQ8d8Q/J4jvwOP3zfzrOU5PNaHiUgeJL7v++as1Dz7UnudC2LUK7QfrVhGwKrxg44qQ9KZYOTio1POM049KaF5qSSrN8spFdz8JYI5PFBaT+EcVwt2Csze/Nd38JeddJ7gZrKo9DGezPpmyKLAB7VOXXPXFU7Uh4F+lSMh9a4WjkLHmL/AHhQZBjgg1WHoaft4pATwuNxGeamLAdTVFBtfipGUtzRYCV3GTgiuY8daj9h8DazNnB+zmNT7t8v9a6BjtXhfxrzv4tah5fgj7OeDd3KJ+C5Y/yFaU43kkXBXkjwyQhIi5ridWuzd35APyJwK6TX70WtmUX778CuRhQlsmu2q+h1VH0LduuAKuKMCoYVGKsdBSRKInNQtmpnqI9aGMhxz1pu0qT9KkPBqMnlqQiN8nnNVLhsL1q05zxVKYFpNo6niom7IUtEV15YVs2YworMuLWSxv5rWYASQuUYD1BxWraD5RWVFEUy4Iy7YqZYwopqHbTjIPxrrRsMlziqzdasscrk9aruKTAVG2zRP/dcH9a9qgl3DmvEh94fUGvY4ZCoU+wroodRrcuy8qay5RhjWlu3LVSeLcciupFspmmGpWibPSlWEkgmmCJIBhKSeTapxTx8oqpcSbjimWQOxJ5qM9aUmkoJENNNLSGmBvDGaeKjFPBrMzJBThTAacKQDwKetRg09etSSSjrXkfiO1RPFt8QxXMmeD6gV64teYeK4zH4rus/xbWH5CsqmqAowbwAvDD3qyXijH7yJaihU4BBwfWpntPNHL1n0NkVLmW3EEhtgkcxHysRXNXc2phSJWLoe45FdLNo5fpJiqFxZpYxuZLsZAyFrOcW/Izmmzlicnmt3wdotlr/AIhjsL24eBHUldg5Yjnb7cZqlJcpIDuiRvcitnwFYi/8a2QjPl+STMSPRe1ckafvq+pzctme46Zp9vpenQ2VqmyCFdqgnNX0PNQqakU16ZqeM+IGJ8RX2Rz5zfzqrEK0PFS+X4sv1xjMmfzAqjCOM1l1NkTJ161ISKYmAM04/WgoY54p8VN6mpY0/KhAUdTG10b1FegfCGH/AE+WXHoK4PU03Kp7A16j8I7TFuzEYJIIrCsc9U9zsCfLXPTFXgARVGzU+Uo9quj5a4mcohUVGxIqU9KjY5oARG+fFP8ANwKhGfNGKlK8nNADXlBU8dq8e+NF6nmaTa7gFjSSdvxIA/ka9gaMMua+a/jvqpHjF7KNv9VBHG3tkbsf+PVvR0lc1paSueXajdm+vXkJO0cKPaoY0wc0qx4UE1KgFbbu7Nd9SWPgVIxwKRFpzDg1YyBjUZNSNUZpAM6mmHHJ96eWxUTHj86QDGPFVYh5moRL6yKP1qwx4JPQVWtD/wATG3P/AE1X+dZzInsWvEWf+Es1QN1+1Sf+hGprM8CtH4iaY2m+O7w4xHdEXCH/AHuv65rMsz+7BpQVpNMUDQwSAKeIyOabHKuMd/ep1dSOtdCNiIqQKgbrVx9uKqSdeAaGBDyDXr0Z/cof9kfyryIsB1FeuRMGt42XoUBH5VvQ6jRYjmxxUnmKRVInFN8xhXUUmXDio2YAVWMzetRNKx70yrks0/UCqhJJ5pSaYTTADTTS0hpgJSUGkzzQBuinA4NMFOHWszIlBp4qMU4UhjwaetRing1LESg1wXjyEJrMEw/5aRYP4Gu7U1yPj+HMFlP/AHWZD+PNRNaAcpErsMA1KHuIevNRQOU5wSKuxTRyDGRn0NYo1RWfUCBhxtNY99ZRXk7yeadzdOa6B7eJzyAarGxtlfcRzUyTe4pRb3OVm06YLhCrDpVzwlqMug+K7O5Zfk3+XJ/utwagvS4upFTIXOBVMs63CEk/eBP51zyST5jmklufSynIqUHFVrY5gjPqo/lU4ruKPK/GsW3xddHH3grf+OisxcKlb3jcB/FbjA/1SZrBfk1n1No7Dl+tOY01cYzQ+QKRQitlumMVbjOEz61VjXcwHTNZ9/8AaonFzI00UJZkixwDjHOO45FS5cuom7GneKGt2r2T4cW4gsEx1AFeFQXrzxFHHzibaR7V7v8AD2dZNPjYd8Vz1ZXsc9V3R6zanES1ZDZqvaYaFas7a5WcwZpjninE4qNmNAAg/eqamX529qgU/OMirDHAwKAI5ThgBXx98T52vPiNrLyNk/a5FH0U7R+iivsBhl1r4+8ezpbfFDWp/IjnC3s2I5RlT8x6j9a2pdTWmcvvXOM1LGB1pC0kjliVTJztQYAp6DA5OSa6EbEq4ApHbIpR0prVQyFhUZqQ81G1IQw80zHAp560zPFICGY/uz9Kq2x231ufSRT+tWJ/9WaqxnbcRMezg/rWVQzmeh/GR1Oq6VgDPkMSe/3q46w+4Aa7L4vwM8+j3YH7to2jz7gg/wBa4q0fAGCK0l/EkOO5rlUEQNQvKuflBp0MqyLterSRIRwK0tc1KJlb0pvmE1oPbgjjFVHtsDilZhqQTcx5xXqOlS+dotlJ/ehX+VeWSFlRl716P4akL+GbEnqEx+RNb0H7zBGoxqMmlY0wmuwqwGozSk00mhFIaTTSaCaaaoYE000tNNAAaTPNITTc80gN9etPBqMdaeDUGRIKeKjU1Ip5pAPpwplOBqWA8Gue8cpv8Pq2PuSqf510ArN8TwCfw1dr1KrvH4GplqmI85tnB+UmrQjXg45qhBy3XkVcVmUetc6NkSup2ZzVVywPrVnzAy1XkGTx0pgzHvoh5zHbjPNZd2gXaR6Vv3iZRWxntWHejAPtWM0YSR9B6RL5uj2cmc74UP8A46KvqawvCk5n8Kaa/rAo/SteaYQW8kp6IpY/hXUtUI838VzrN4mu3ByFITP0FYatk80+edp5nkc/NIxY/iaYnJ61mzdEifMvFK5wPakjHHrTWzk0hlmAAnJ7d6XUry7Gk/Y44UniBYgZ2suTn8RnP5/TDo12QjPWmNIN1DV1YGrmfoGnSvqUaSjLkNMwHbAwK9t8B272+loemDXmngy3+16xqE2MhYwgP4//AK69w8M6cI7VI9vauGfxHHUdtDs9Nl3W61pA5FYtirWx2N07VroQV4rJmIjioyCKmNRueKQDQfn/AAqwvI5qqAd4NT/MAMelAC4BYfWvjXxwd/j3WWY5P2yb/wBDNfZPIxn1r4w8UNu8VapI5yxupSf++zW9Fbm1PqZZ9hSjio1JY5qUCuhGo8HimuaceBTCSaYyInmmGpGqM0hDT2qPHyinE4NRg5QZpAQTj5DVJ+Bn0q/MMo30qi3SsqhEz1b4jXcM3gHTGZQzzPGyH0+Qk15lbj51PvXV+K7o3Xw/8NODkKpQ/UDH9K5a1AOM+tazd5iTNNQhOefwq1Esichjj3qKIZXA4qbzQowOTVo2FnufLX3rMmv5AeM1e+V2+YZoaGJl5VaTuxbmQLlmky4616d4YIPhu12nIw3/AKEa87uLaJeRn8q7rwZJu8PhD/yzkYfyP9a1oaSBbm+ajY09jxUZ612mg00hpTTG6U0MaetJSmmk1QxDTSaXNNY0gGk03PNKxpmeaYjoAaeDUYNSLUGZItPFRing1IEgNOFMBp4pAOBqO9i+0adcQ/342X9KeKkU0hHjgDRvu5yOCKv29wj4B4q34hsl0/X54sYST94n0P8A9fNZ/wBl53LXLZpmiZdaNG7VXeFgflNLFI68EZxTpJ9q5Ipl6FOeM+U6n0zWFcxBtwPGRW3JdhyR61ghLieVwBna2DWcrGMj2T4fszeCNP39VVgPoGOK1tfl8rw9etu2/uyM/Xiub+GuqC88PNZtgSWLlD7qeQf51Y+IN9JbeH1giPzTyYI9QOcVtF2iQjg2POKFOD1qhBfBzzyR1B6irgZWwwNZ3ub3LcJyvpT0XMo9BUcXGPpUu7YhJ79KoYXEu3gVVkk/dMc1FLNl6WACe5hiPRm+b6VEpW1IbPQfhhphaOUsOWKbv1Ne8aPYiNAcduK8m+GsW+C8mxgCYAflXsWnzful+lcDd9Tim7suSQDbSRMRwTU28MKixg5qSSRuajIJNKGpwIpAJxUozgY9KjC804ttCigBQ5LAGvjLxhGYvGGrRf3buUf+Pmvshmwa+QfH8Xk/EDXEIxi9l4+rE10UuptT6nOKMU8Hmkpe9bmo/qKafanimsKYyJuaYakbgVExxSAY3WocYAz6VIW+aoyeR9KkQx+QfpVJu9Xic5qk1RMmR1qQi/8AhHvHLafdk/gf/wBquftVAANaul3Eg+G2twrnaLmEk/Xr/IVj2pOBVJ3t6ExNiHHrVnaMdMmq0HKjjkVYBORitkbIY0IYZ6VEQI+M5qd8461Ufr3zSYBJMqLwoJrr/Bj79GlYgA+cf5CuKfBNdp4K/wCQHIfWZv5CtKPxgtzoGPFMJp7GozXaWIaa1LmmnpTQ0NNNNKaaaoYh6UwmlY00mkA0mmE05jUZNBJ0KmpFNQA1KpqSSYU8GogaeDUiJAaeDUYpwpASinCoxTwaQjkfiHYtJp9vfxcSQPsJ9j/9euPtNTwNkwKn1r1bU7JdR0u4tW/5aIQPY9v1rykW2GZHGGU4Ix3rnqJp3RSLyypLyGU+4NDw+YuN3FU/sC8YJUn0px05l6zED61N32L1Ibu1WDbISxXuV5xWbNqtraxzJbo7PJ1ZuMVtxacvUyOR9ain01dxzhl9xmokpPYhp9Cz8Kb118T3MBb5Z4CSM9SCP8TXUeP5Fe5tLduR5bMR9T/9auDDjTb+1mt3W2kWVf3gGNozyfpW/wCKdTF74tuFVgyRIqKQeCMZ/rRD3Y8rM4qzszn7mzEZ8xgSP+ei/wBajDvGePnU9x1rTQnpTHtYicoTEx64GVP4U7GvL2H2dyJioHJHGf8AGpLyYL8o7UyCJLOF5mC+ZJxle/vWfNOHcknrQ3ZDvZagz5Oat6VzfBv7q/zrOJzWp4fhe41OONQSXOKxqP3TKT0Pffhxpnk6AXI/1kgY/lXoVvHsGO1ZHhTTTZ+H4IyOeproVj4Fc19DkerHq+BQWzTMY4oBqQFzinK+e9MJpAOaBE240+QgAGq4f5ualkwYxQMrNIxPA718q/ExCPiTrgIwftTH88GvqwqFfHc18ufFlQnxQ1wDp5wP/ji1vS3ZrT3OMPyimAkmhnzSLya2NiYUjEmgcCkamMYTUbDINOY0w9DSERBHYkIuTSG2cZMk0Uf41Iqbs5zj/f20hSFOFWNfcDcf1pAQtHEQdszyt/sLxVF1IJBG368mr8koxj5mx6nAqhI55xx9Kzku5EjX0O7SHQNftpCcTQRlR/tCRef1qpbAVnxStGHVTxINrfmD/StOz7UUndEwNSHgCrI2kVBGtTHgYrpRuhsrADiqryZOAKmfmoWA64pNgVZWOD2rtfBP/IBb/rs38hXEykCu48Grt8Pg/wB6VjV0PiBbm+ajJpzGoya7iwprUtMJpoaEJprGgmmE0xgTUbNSk1GTQICc00mgmmk0COgFSrUK1KtSSyUU8VEDUgpASA08VGDTwakQ8U4GmA04UgJAa8y8VwnS/EkpPEVx+9X+v616YDXI/EDTftFjbXgGRCxRvof/AK4rKotBHKpcCYjDgCrCRxbgfvN6saxo7YK3BIrQth8w9uc1imaJmkcIoOcn+VVLyQrAGPfirC9OaZcL50RTHBqymc5c27TK7N6VT06ZxfAOxJ4GTV/UbhlJijHPQ1lxhob2Mt3rmlo0znejudUBSNJjjpTUfMQYelRvISrFug/nWxvcr39wS20E4FZbSZkAYsF7kdfwqy+XfPNMVxbyxymFJQGBZH6MM9KxldmMtSFWmVd//LLdt+brXsfw38Dyz3VjfyKdmwSH6nnFebaRYN4s8U29na2gt4WYM0auXIAAHU8819d+GtKtdF0mCByvmIo6VhKXRmM3ZGvZ2witEjHGBUvlEGnLLGAMU5pVYdKxMiBlFQsMHipXbngU0KTyaYEY5pd1BOOAKVEJPNACHOORmlUsq5OcCrMajGaW4QG1bGBjBouBnCVjKWI718y/GWMx/E/VCf4xG/5xrX1AI8oMDnrXzb8dkx8TpSAF3WsJP/fOP6VtT3Nae55iFdifkb8qlRSuMgj6ipSXYZaQ9MccUwKM5yfxNbm1h+aYx5pSaaaYxjGo2PFPY1GaQhO2KjbjmpDTCBzmkBXcZOaqv3q4RjORVN6zmRLYiX74rWsx0rKX74rYsx/KoodRQNWIcVI4+amwnHFPfG6uw3K8g5qFiQDVl6rSHg0mSVpcY6V2/g//AJF1P+ujfzrh3yVJrufCYx4chPqzH9a0ofENGyTTSaDTc12lgTTCacTUZNUMRjUZNOJqMmgTEY0wmlppNACE00mlJqMmkB0gqRetRLUi0hEop46VGKeKBDwaeDUYp47VIiQU4UwU4GkA8Gor21jv7Ca1lGUlUqfb3qQU4dalgeRTwtZ3s1rL/rIXKN7+9TRHCjFXPGVi8HimSUjak6iRSO/GD+orNjJB65FcuzsVFmpGQRzT2AA4qskgKgZ6VZBzHmrNDD1C12Xe/GQ/NYuoDDggYxXW30YltwQPmWuavVLRscYFYzRjNGjZTF7JST2onb90FB5PJrN026IhEJ6k4FXrg/McUk7ocXdFdjtFUp5ieM9KszuAhJNZU8mfxrOcuVXIm7Fiw1m/0i9F1p909vMvR0617V4C+PsIdLTxfCc9FvYVyP8AgaD+Y/KvBqfGAD83FcfM27nM3c+6dH8R6PrluJtK1G3vIjz+6kDY+o6itRJUJ++K+C7e4mtLhZrWeSCVejxOVYfiK7DR/i34z0VkCau15Ev/ACzu1EgI+v3v1qhWPssJu5GDTWVjwBgetfP+jftIgIi6vokiAjmS1kDD/vlsfzrvbD44eD71RuvZrY/9NoGH6jIosFj0IW5608IV61zVl8Q/DWoYFtrdk5PbzgD+RrUTV7e5GYZ0k91YH+VFmFi3JOsf19qqNeSyy4A/djr9KUXEbOM4x9asF4BZSgY3Mh/lQAxZSVGBxXzx8eITH8QIpiOJrKMg/QsP6V75HN8gGa8T+P8AHnV9HuOMNbyJn6Nn/wBmran8RcNzx8vk4oJFNIozW5uOzTXOaKTvQMY3WmMeKe3FMJoEMOc0w5HepG5qLac9aQDTjBqm/erhXOaqPxmonsTIgX7wrcsv9WDWH/FW9ZDESg+1Z0OpFM04lyAaJPvGljI4FEgCtk12nQV5Gw2M1A/Iqw6oTnNVpmUHAqGSV52whArvPDHHhq1z6N/6Ea8+kb0r0Pw+Nnh6zH/TPP6mtaHxDjuaLGm5oJpua7iwY1GTSsaYxpgITTCaCaaTQICaYTQTTSaQwJphNBNNzzQB/9k=';
function ensureAdmin() {
  const phone = clean(process.env.ADMIN_PHONE, 30), pw = process.env.ADMIN_PASSWORD || '';
  if (!phone || !pw) return;
  let admin = state.users.find(u => u.phone === phone);
  if (!admin) {
    admin = { id: id(), firstName: clean(process.env.ADMIN_FIRST_NAME, 50) || 'Loïc', lastName: clean(process.env.ADMIN_LAST_NAME, 50) || 'Juvenal', phone, password: hashPassword(pw), city: 'Abomey-Calavi', bio: 'Fondateur de CONNEXIA — Là où ta ville se rencontre', photo: ADMIN_PHOTO, isAdmin: true, createdAt: Date.now() };
    state.users.push(admin); save(); console.log('Compte admin créé pour', phone);
  } else { let changed=false; if (!admin.isAdmin) { admin.isAdmin = true; changed=true; } if (!admin.photo) { admin.photo = ADMIN_PHOTO; changed=true; } if (!admin.bio) { admin.bio = 'Fondateur de CONNEXIA — Là où ta ville se rencontre'; changed=true; } if (changed) save(); }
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
  if (p === '/api/profile/password' && req.method === 'POST') {
    if (need()) return;
    const current = String(body.current || ''), next = String(body.next || '');
    if (!checkPassword(current, me.password)) return json(res, 403, { error: 'Mot de passe actuel incorrect.' });
    if (next.length < 6) return json(res, 400, { error: 'Nouveau mot de passe : 6 caractères minimum.' });
    me.password = hashPassword(next); me.mustChangePassword = false; save();
    return json(res, 200, { ok: true });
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
    const listing = { id: id(), type, title, price, city: CITIES.includes(body.city) ? body.city : me.city, date: type === 'evenement' ? clean(body.date, 60) : '', extra: clean(body.extra, 80), description: clean(body.description, 600), photo: photo || '', ownerId: me.id, ownerName: me.firstName + ' ' + me.lastName, status: me.isAdmin ? 'approved' : 'pending', createdAt: Date.now() };
    state.listings.push(listing); if (listing.status === 'pending') state.users.filter(u => u.isAdmin).forEach(u => notify(u.id, 'Nouvelle annonce à valider : ' + listing.title, 'listing')); save();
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


  /* Statuts 24 h, comme WhatsApp */
  if (p === '/api/statuses' && req.method === 'GET') {
    const since = Date.now() - 24 * 60 * 60 * 1000;
    const list = (state.statuses || []).filter(x => x.createdAt > since).sort((a, b) => b.createdAt - a.createdAt)
      .map(x => ({ ...x, author: publicUser(state.users.find(u => u.id === x.authorId)), viewers: x.authorId === (me && me.id) ? x.viewers.map(vid => { const vu = state.users.find(u => u.id === vid); return vu ? vu.firstName + ' ' + vu.lastName : ''; }).filter(Boolean) : undefined, views: x.viewers.length }));
    return json(res, 200, { statuses: list });
  }
  if (p === '/api/statuses' && req.method === 'POST') {
    if (need()) return;
    const text = clean(body.text, 300), photo = validDataUrl(body.photo, ['image/']);
    if (photo === null) return json(res, 400, { error: 'Photo invalide ou trop lourde.' });
    if (!text && !photo) return json(res, 400, { error: 'Écris un statut ou ajoute une photo.' });
    state.statuses = state.statuses || [];
    const st = { id: id(), authorId: me.id, text, photo: photo || '', viewers: [], createdAt: Date.now() };
    state.statuses.push(st); save();
    return json(res, 201, { status: st });
  }
  const statusView = p.match(/^\/api\/statuses\/([a-z0-9-]+)\/view$/);
  if (statusView && req.method === 'POST') {
    if (need()) return;
    const st = (state.statuses || []).find(x => x.id === statusView[1]);
    if (st && st.authorId !== me.id && !st.viewers.includes(me.id)) { st.viewers.push(me.id); save(); }
    return json(res, 200, { ok: true, views: st ? st.viewers.length : 0 });
  }

  /* Groupes de discussion par événement */
  const groupMatch = p.match(/^\/api\/groups\/([a-z0-9-]+)$/);
  if (groupMatch && req.method === 'GET') {
    if (need()) return;
    const listing = state.listings.find(l => l.id === groupMatch[1] && l.type === 'evenement');
    if (!listing) return json(res, 404, { error: 'Événement introuvable.' });
    state.groups = state.groups || {};
    const g = state.groups[listing.id] || { members: [], messages: [] };
    return json(res, 200, { title: listing.title, members: g.members.length, joined: g.members.includes(me.id), messages: g.messages.slice(-200).map(m => ({ ...m, author: publicUser(state.users.find(u => u.id === m.fromId)) })) });
  }
  if (groupMatch && req.method === 'POST') {
    if (need()) return;
    const listing = state.listings.find(l => l.id === groupMatch[1] && l.type === 'evenement');
    if (!listing) return json(res, 404, { error: 'Événement introuvable.' });
    state.groups = state.groups || {};
    const g = state.groups[listing.id] = state.groups[listing.id] || { members: [], messages: [] };
    if (!g.members.includes(me.id)) g.members.push(me.id);
    const text = clean(body.text, 1000), photo = validDataUrl(body.photo, ['image/']), audio = validDataUrl(body.audio, ['audio/']);
    if (photo === null || audio === null) return json(res, 400, { error: 'Fichier invalide ou trop lourd.' });
    if (text || photo || audio) {
      g.messages.push({ id: id(), fromId: me.id, text, photo: photo || '', audio: audio || '', createdAt: Date.now() });
      g.members.filter(mid => mid !== me.id).forEach(mid => notify(mid, me.firstName + ' a écrit dans le groupe ' + listing.title + '.', 'group'));
    }
    save();
    return json(res, 201, { ok: true, members: g.members.length });
  }

  /* Notifications push, même application fermée */
  if (p === '/api/push/key') { const v = ensureVapid(); return json(res, 200, { key: v ? v.publicKey : null }); }
  if (p === '/api/push/subscribe' && req.method === 'POST') {
    if (need()) return;
    if (!body.subscription || !body.subscription.endpoint) return json(res, 400, { error: 'Abonnement invalide.' });
    state.pushSubs = state.pushSubs || {};
    const list = state.pushSubs[me.id] = state.pushSubs[me.id] || [];
    if (!list.some(x => x.endpoint === body.subscription.endpoint)) list.push(body.subscription);
    save();
    return json(res, 201, { ok: true });
  }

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
    state.friendRequests.push({ id: id(), fromId: me.id, toId, status: 'pending', createdAt: Date.now() }); notify(toId, me.firstName + ' ' + me.lastName + ' veut être ton ami sur CONNEXIA.', 'friend'); save();
    return json(res, 201, { ok: true });
  }
  if (p === '/api/friends/respond' && req.method === 'POST') {
    if (need()) return;
    const r = state.friendRequests.find(x => x.id === clean(body.requestId, 40) && x.toId === me.id && x.status === 'pending');
    if (!r) return json(res, 404, { error: 'Invitation introuvable.' });
    r.status = body.accept ? 'accepted' : 'refused';
    if (body.accept) { state.friendships.push([me.id, r.fromId]); notify(r.fromId, me.firstName + ' ' + me.lastName + ' a accepté ta demande d\'ami.', 'friend'); }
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
    const file = validDataUrl(body.file, ['application/pdf', 'application/msword', 'application/vnd', 'text/plain']);
    const fileName = clean(body.fileName, 80);
    if (photo === null || audio === null || file === null) return json(res, 400, { error: 'Fichier invalide ou trop lourd (2 Mo maximum).' });
    if (!text && !photo && !audio && !file) return json(res, 400, { error: 'Message vide.' });
    const msg = { id: id(), fromId: me.id, toId: other, text, photo: photo || '', audio: audio || '', file: file || '', fileName: file ? fileName : '', createdAt: Date.now() };
    state.messages.push(msg); notify(other, me.firstName + ' ' + me.lastName + ' t\'a envoyé un message.', 'message'); save();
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
    if (listing.ownerId !== me.id) notify(listing.ownerId, qty + ' ticket(s) vendu(s) pour ' + listing.title + '.', 'ticket');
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

  if (p === '/api/notifications') {
    if (need()) return;
    const mine = (state.notifications || []).filter(n => n.userId === me.id).sort((a, b) => b.createdAt - a.createdAt).slice(0, 50);
    return json(res, 200, { notifications: mine, unread: mine.filter(n => !n.read).length });
  }
  if (p === '/api/notifications/read' && req.method === 'POST') {
    if (need()) return;
    (state.notifications || []).forEach(n => { if (n.userId === me.id) n.read = true; }); save();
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
        totals: (() => { const paid = state.tickets.filter(t => ['paid', 'test_paid'].includes(t.status)); return { users: state.users.length, listings: state.listings.length, tickets: state.tickets.length, sales: paid.reduce((s, t) => s + t.price, 0), commission: paid.reduce((s, t) => s + t.commission, 0), organizerDue: paid.reduce((s, t) => s + t.organizerAmount, 0), paidTickets: paid.length }; })()
      });
    }
    if (p === '/api/admin/users/reset-password' && req.method === 'POST') {
      const u = state.users.find(x => x.id === clean(body.userId, 40));
      const pw = String(body.password || '');
      if (!u) return json(res, 404, { error: 'Utilisateur introuvable.' });
      if (pw.length < 6) return json(res, 400, { error: 'Mot de passe : 6 caractères minimum.' });
      u.password = hashPassword(pw); u.mustChangePassword = true; save();
      return json(res, 200, { ok: true });
    }
    if (p === '/api/admin/listings/decide' && req.method === 'POST') {
      const l = state.listings.find(x => x.id === clean(body.listingId, 60));
      if (!l) return json(res, 404, { error: 'Annonce introuvable.' });
      l.status = body.approve ? 'approved' : 'refused'; notify(l.ownerId, body.approve ? 'Ton annonce « ' + l.title + ' » est validée et visible par tout le monde.' : 'Ton annonce « ' + l.title + ' » a été refusée. Modifie-la et republie.', 'listing'); save();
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
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream', 'Cache-Control': 'no-cache, no-store, must-revalidate' });
    res.end(fs.readFileSync(full));
  } catch (e) { console.error(e); json(res, 500, { error: 'Erreur du serveur, réessaie.' }); }
});
const ready = loadState().then(() => ensureAdmin());
if (!process.env.VERCEL) ready.then(() => server.listen(PORT, () => console.log('CONNEXIA en ligne sur le port', PORT)));
module.exports = async (req, res) => { await ready; server.emit('request', req, res); };
