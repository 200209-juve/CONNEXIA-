# CONNEXIA — version production (phase 1)

**Là où ta ville se rencontre.** Plateforme béninoise : événements, lieux à louer, acheter et vendre, prestataires, communauté, amis, messages et tickets avec QR code.

Cette version est la **vraie maison** : tous les comptes, annonces, amis, messages et tickets sont enregistrés au même endroit, sur un serveur. Quand quelqu'un crée son compte, tout le monde peut le trouver.

## Ce qui marche vraiment

- Inscription / connexion : prénom, nom, téléphone unique, mot de passe protégé (hashé et salé), ville, bio, photo de profil
- Profil public, modification du profil
- Publier une annonce (événement, lieu, produit, prestataire) : titre, photo, prix, ville, date, description — **validation par l'admin** avant apparition
- Chercher avec filtres ville / rubrique / mot-clé, fiches détail
- Communauté : publier texte/photo, aimer, commenter
- Amis : recherche par nom, invitation, accepter/refuser, liste et compteur
- Messages privés : texte, photo (galerie ou appareil photo), vocal
- Tickets : achat en **mode test clairement indiqué** tant que FedaPay n'est pas validé, QR code unique à usage unique
- Scanner caméra à l'entrée, **réservé au vendeur de la publication** : l'entrée Scanner n'apparaît dans Compte que si la personne possède une publication événement validée qui vend des tickets (prix > 0). Chaque ticket/QR est lié à sa publication et à son vendeur (QR signé côté serveur) ; un vendeur ne peut scanner que les QR de **sa** publication, jamais ceux d'un autre — le serveur refuse avec « Ce ticket n'appartient pas à ta publication » et le ticket n'est pas consommé. Même l'admin n'a pas de passe-droit : Loïc scanne uniquement ses propres publications (DÈGUÈ PARTY et Content Creator Day lui appartiennent). Vert = entrée autorisée, rouge = refusée ; saisie du code en secours. Le vendeur voit pour chaque publication : tickets vendus / scannés / restants.
- Espace admin réservé à Loïc : valider/refuser les annonces, voir utilisateurs et tickets, commission totale
- Application installable sur l'écran d'accueil (PWA)
- Commission 10 % / organisateur 90 % calculée et enregistrée sur chaque ticket

Au départ, seuls les 2 vrais événements sont affichés : DÈGUÈ PARTY (août 2027, Cotonou, 2 000 FCFA) et Content Creator Day (avril 2027, Porto-Novo, 5 000 FCFA). Aucun faux compte, aucun badge « Exemple ». Les rubriques vides disent « Bientôt ici, sois le premier à publier ».

## Tester sur ton ordinateur (ou ici)

Il faut Node.js 18 ou plus.

```bash
cd connexia-production
npm install
ADMIN_PHONE=+2290151589091 ADMIN_PASSWORD=ton-mot-de-passe npm start
```

Puis ouvre http://localhost:3000 — connecte-toi avec le numéro admin et le mot de passe choisi : tu es l'admin.

Tests automatiques (inscription, publication, validation, ticket QR usage unique, ami, message…) :

```bash
npm test
```

## Mettre en ligne sur Render (gratuit) — pas à pas

1. Mets ce dossier sur GitHub (dépôt privé ou public). Ne mets **jamais** de mot de passe ni de clé dans le code : le fichier `.gitignore` protège `data.json` et `.env`.
2. Crée d'abord la **base de données gratuite** (voir ci-dessous) et copie son adresse `DATABASE_URL`.
3. Sur render.com, connecte-toi, clique **New + → Web Service**, choisis le dépôt GitHub.
4. Réglages : Runtime **Node**, Build Command `npm install`, Start Command `npm start`, Instance Type **Free**. (Le fichier `render.yaml` fait aussi ce réglage tout seul si tu passes par **New + → Blueprint**.)
5. Dans **Environment**, ajoute les variables :
   - `DATABASE_URL` = l'adresse de la base PostgreSQL
   - `ADMIN_PHONE` = ton numéro, ex. `+2290151589091`
   - `ADMIN_PASSWORD` = un mot de passe fort, à toi seul
   - `ADMIN_FIRST_NAME` = `Loïc`, `ADMIN_LAST_NAME` = `Juvenal`
6. Clique **Deploy**. Après quelques minutes, Render donne une adresse du type `https://connexia.onrender.com`.
7. Ouvre l'adresse, connecte-toi avec ton numéro admin : ton compte admin est créé automatiquement au premier démarrage.
8. Plus tard, branche ton domaine (ex. connexia229.com) dans Render → Settings → Custom Domains.

## La base de données (important)

- **Sans `DATABASE_URL`** : les données vont dans un fichier local `data.json`. Bien pour tester, **pas pour la production** : sur Render gratuit, le disque est effacé à chaque redéploiement, tout serait perdu.
- **Avec `DATABASE_URL`** : PostgreSQL partagé, les données restent. C'est la voie production.
- Base gratuite recommandée : **Neon** (neon.tech, PostgreSQL gratuit qui ne s'efface pas) ou la base PostgreSQL gratuite de Render (attention : l'offre gratuite Render expire après un délai, vérifier les conditions du moment). Neon est le choix le plus tranquille pour démarrer gratuitement.
- Les photos et vocaux sont compressés sur le téléphone puis stockés dans la base, avec une limite de taille. Quand il y aura beaucoup d'utilisateurs, on passera les fichiers sur un stockage spécialisé (ex. Cloudinary gratuit).

## Limites honnêtes du gratuit Render

- Le service **s'endort** après environ 15 minutes sans visite : la première personne attend ~30 à 60 secondes le réveil. Normal en gratuit ; le plan payant (~7 $/mois) supprime le sommeil.
- Disque éphémère : d'où la base PostgreSQL externe obligatoire en production.
- Pas de sauvegarde automatique en gratuit : penser à exporter la base de temps en temps.

## Brancher FedaPay plus tard (quand le compte est validé)

1. Dans FedaPay, récupère la **clé secrète** (menu Api) — ne la partage jamais, ne l'écris jamais dans le code.
2. Dans Render → Environment, ajoute `FEDAPAY_SECRET_KEY` avec cette clé, puis redéploie.
3. Dans FedaPay, déclare l'adresse de notification (webhook) : `https://ton-adresse.onrender.com/api/fedapay/webhook`
4. Dès que la clé est là, le bouton ticket envoie l'acheteur payer par Mobile Money sur FedaPay ; le ticket passe « Payé » seulement après confirmation revérifiée auprès de FedaPay. Sans clé, tout reste en mode test honnêtement indiqué.
5. **Fais d'abord un test réel avec un petit montant** (ex. ticket à 100 FCFA) avant d'ouvrir au public. Vérifie les frais, les limites de ton compte Individual et le reversement aux organisateurs (Payout) avec FedaPay : la commission 10 % est calculée et enregistrée, le reversement automatique de 90 % reste à activer selon ce que FedaPay autorise.

## Sécurité de base déjà en place

Mots de passe hashés salés (scrypt), cookie de session httpOnly, validation des entrées, limites de taille sur les photos/vocaux, échappement HTML contre les injections, aucun secret dans le code, admin créé uniquement via variables d'environnement.

## Ce qui reste après cette phase 1

Déploiement Render avec Loïc, base Neon, validation FedaPay + test petit montant, domaine propre, puis phase 2 : mot de passe oublié par SMS, notifications, reversements automatiques, Play Store.
