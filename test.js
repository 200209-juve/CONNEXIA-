'use strict';
/* Test automatique : démarre le serveur sur un port libre avec une base temporaire,
   puis vérifie inscription, connexion, publication + validation admin, ticket QR à usage unique,
   ami + message, publication communauté. Lance : npm test */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const PORT = 3999;
const BASE = 'http://127.0.0.1:' + PORT;
const dataFile = path.join(os.tmpdir(), 'connexia-test-' + Date.now() + '.json');
let passed = 0, failed = 0;
function check(name, cond) { if (cond) { passed++; console.log('✅', name); } else { failed++; console.log('❌', name); } }
function client() {
  let cookie = '', unlock = '';
  const fn = async (method, p, body) => {
    const r = await fetch(BASE + p, { method, headers: { 'Content-Type': 'application/json', Cookie: cookie, 'x-admin-unlock': unlock }, body: body ? JSON.stringify(body) : undefined });
    const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    return { status: r.status, data: await r.json().catch(() => ({})) };
  };
  fn.setUnlock = t => { unlock = t; };
  return fn;
}
(async () => {
  const server = spawn('node', ['server.js'], { cwd: __dirname, env: { ...process.env, PORT, DATA_FILE: dataFile, ADMIN_PHONE: '+22900000001', ADMIN_PASSWORD: 'admin-test-123' }, stdio: 'pipe' });
  try {
    await new Promise((resolve, reject) => {
      server.stdout.on('data', d => { if (String(d).includes('en ligne')) resolve(); });
      server.stderr.on('data', d => process.stderr.write(d));
      setTimeout(() => reject(new Error('serveur muet')), 10000);
    });
    const a = client(), b = client(), admin = client();
    let r = await a('GET', '/api/listings?type=evenement');
    check('2 événements réels au départ', r.data.listings.length === 2);
    r = await a('POST', '/api/register', { firstName: 'Aïcha', lastName: 'Test', phone: '+22900000002', password: 'secret1', city: 'Cotonou', bio: 'Je vends des tissus' });
    check('Inscription Aïcha', r.status === 201 && r.data.user.firstName === 'Aïcha');
    const aichaId = r.data.user.id;
    r = await a('POST', '/api/register', { firstName: 'X', lastName: 'Y', phone: '+22900000002', password: 'secret1' });
    check('Téléphone unique refusé en double', r.status === 409);
    r = await b('POST', '/api/register', { firstName: 'Kossi', lastName: 'Test', phone: '+22900000003', password: 'secret2', city: 'Parakou' });
    check('Inscription Kossi', r.status === 201);
    const kossiId = r.data.user.id;
    r = await b('POST', '/api/login', { phone: '+22900000003', password: 'mauvais' });
    check('Mauvais mot de passe refusé', r.status === 401);
    r = await a('POST', '/api/listings', { type: 'produit', title: 'Tissu wax 6 yards', price: 8000, city: 'Cotonou', description: 'Beau tissu' });
    check('Publication annonce en attente', r.status === 201 && r.data.listing.status === 'pending');
    const listingId = r.data.listing.id;
    r = await b('GET', '/api/listings?type=produit');
    check('Annonce non validée invisible au public', r.data.listings.length === 0);
    r = await admin('POST', '/api/login', { phone: '+22900000001', password: 'admin-test-123' });
    check('Connexion admin (variables env)', r.status === 200 && r.data.user.isAdmin === true);
    const adminId = r.data.user.id;
    r = await admin('GET', '/api/admin/overview');
    check('Admin verrouillé sans PIN', r.status === 423);
    r = await admin('POST', '/api/admin/unlock', { pin: '1234' });
    check('Création PIN admin + déverrouillage', r.status === 200 && !!r.data.token);
    admin.setUnlock(r.data.token);
    r = await admin('GET', '/api/admin/overview');
    check('Admin voit l\'annonce en attente', r.data.pending.length === 1);
    r = await admin('POST', '/api/admin/listings/decide', { listingId, approve: true });
    check('Validation admin', r.data.status === 'approved');
    r = await b('GET', '/api/listings?type=produit');
    check('Annonce validée visible', r.data.listings.length === 1);
    /* Scanner : réservé au vendeur de la publication */
    const c = client();
    r = await c('POST', '/api/register', { firstName: 'Mawuli', lastName: 'Test', phone: '+22900000004', password: 'secret3', city: 'Bohicon' });
    check('Inscription acheteur sans publication', r.status === 201);
    r = await c('GET', '/api/my/scanner');
    check('Scanner invisible sans publication tickets', r.data.enabled === false && r.data.listings.length === 0);
    r = await a('POST', '/api/listings', { type: 'evenement', title: 'Soirée Aïcha', price: 3000, city: 'Cotonou', date: 'Samedi test', description: 'Événement de Aïcha' });
    const eventA = r.data.listing.id;
    r = await a('GET', '/api/my/scanner');
    check('Scanner encore invisible tant que non validé', r.data.enabled === false);
    r = await b('POST', '/api/listings', { type: 'evenement', title: 'Concert Kossi', price: 4000, city: 'Parakou', date: 'Dimanche test', description: 'Événement de Kossi' });
    const eventB = r.data.listing.id;
    await admin('POST', '/api/admin/listings/decide', { listingId: eventA, approve: true });
    await admin('POST', '/api/admin/listings/decide', { listingId: eventB, approve: true });
    r = await a('GET', '/api/my/scanner');
    check('Scanner visible pour la vendeuse A', r.data.enabled === true && r.data.listings.length === 1 && r.data.listings[0].id === eventA);
    r = await b('GET', '/api/my/scanner');
    check('Scanner visible pour le vendeur B (sa publication)', r.data.enabled === true && r.data.listings[0].id === eventB);
    r = await c('POST', '/api/tickets', { listingId: eventA, quantity: 1 });
    const ticketA = r.data.tickets[0];
    check('Ticket lié au vendeur et à la publication', ticketA.sellerId === aichaId && ticketA.listingId === eventA);
    check('QR lié vendeur/publication et signé', ticketA.qrPayload.includes('listing:' + eventA) && ticketA.qrPayload.includes('seller:' + aichaId) && ticketA.qrPayload.includes('|sig:'));
    r = await b('POST', '/api/tickets/scan', { code: ticketA.qrPayload });
    check('Vendeur B refusé sur le QR de A', r.status === 403 && r.data.message === "Ce ticket n'appartient pas à ta publication");
    r = await c('POST', '/api/tickets/scan', { code: ticketA.qrPayload });
    check('Utilisateur sans publication refusé', r.status === 403 && r.data.message === "Ce ticket n'appartient pas à ta publication");
    r = await admin('POST', '/api/tickets/scan', { code: ticketA.qrPayload });
    check('Admin sans passe-droit sur la publication de A', r.status === 403 && r.data.message === "Ce ticket n'appartient pas à ta publication");
    r = await a('GET', '/api/my/scanner');
    check('Ticket non consommé après refus (vendus 1, scannés 0, restants 1)', r.data.listings[0].sold === 1 && r.data.listings[0].scanned === 0 && r.data.listings[0].remaining === 1);
    r = await a('POST', '/api/tickets/scan', { code: ticketA.qrPayload });
    check('Vendeuse A scanne son QR : accepté', r.data.result === 'accepted');
    r = await a('POST', '/api/tickets/scan', { code: ticketA.qrPayload });
    check('Vendeuse A, 2e scan : refusé usage unique', r.data.result === 'refused');
    r = await a('GET', '/api/my/scanner');
    check('Stats vendeuse après scan (scannés 1, restants 0)', r.data.listings[0].scanned === 1 && r.data.listings[0].remaining === 0);
    r = await admin('GET', '/api/my/scanner');
    check('Admin voit le scanner pour ses propres événements de départ', r.data.enabled === true && r.data.listings.length === 2);
    r = await a('POST', '/api/tickets', { listingId: 'evt-degue-party', quantity: 1 });
    check('Ticket mode test créé', r.status === 201 && r.data.tickets[0].status === 'test_paid');
    const code = r.data.tickets[0].code;
    check('Commission 10% / organisateur 90%', r.data.tickets[0].commission === 200 && r.data.tickets[0].organizerAmount === 1800);
    r = await a('GET', '/api/my/tickets');
    check('QR code généré', r.data.tickets[0].qr.startsWith('data:image/png'));
    r = await b('POST', '/api/tickets/scan', { code });
    check('Scan refusé pour un non-organisateur', r.status === 403);
    r = await admin('POST', '/api/tickets/scan', { code });
    check('Premier scan accepté par Loïc, vendeur de sa publication (vert)', r.data.result === 'accepted');
    r = await admin('POST', '/api/tickets/scan', { code });
    check('Deuxième scan refusé : usage unique (rouge)', r.data.result === 'refused');
    r = await a('POST', '/api/friends/request', { toId: kossiId });
    check('Invitation d\'ami envoyée', r.status === 201);
    r = await b('GET', '/api/friends');
    check('Invitation reçue par Kossi', r.data.incoming.length === 1);
    r = await b('POST', '/api/friends/respond', { requestId: r.data.incoming[0].id, accept: true });
    check('Invitation acceptée', r.data.ok === true);
    r = await a('GET', '/api/friends');
    check('Compteur d\'amis = 1', r.data.count === 1);
    r = await a('POST', '/api/messages/' + kossiId, { text: 'Salut Kossi !' });
    check('Message privé envoyé', r.status === 201);
    r = await b('GET', '/api/messages/' + aichaId);
    check('Message reçu par Kossi', r.data.messages.length === 1 && r.data.messages[0].text === 'Salut Kossi !');
    r = await a('POST', '/api/posts', { text: 'Première publication CONNEXIA 🎉' });
    check('Publication communauté', r.status === 201);
    const postId = r.data.post.id;
    r = await b('POST', `/api/posts/${postId}/like`);
    check('Like', r.data.likes === 1);
    r = await b('POST', `/api/posts/${postId}/comments`, { text: 'Bravo !' });
    check('Commentaire', r.data.comments.length === 1);
    r = await b('GET', '/api/admin/overview');
    check('Admin interdit aux non-admins', r.status === 403);
    const home = await fetch(BASE + '/');
    check('Page d\'accueil servie', home.status === 200 && (await home.text()).includes('CONNEXIA'));
  } finally {
    server.kill();
    try { fs.unlinkSync(dataFile); } catch (e) {}
  }
  console.log(`\nRésultat : ${passed} réussis, ${failed} échoués`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
