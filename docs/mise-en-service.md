# Mise en service

Adresse prévue : **https://lebousquet.pstrauss.org**.

Sans base de données, le site tourne en **mode démo** : des données d'exemple gardées dans le navigateur, et un menu « Je suis : » pour essayer l'app avec chaque rôle. Les étapes ci-dessous branchent la vraie base.

## 1. Supabase

1. Créer un projet sur supabase.com (l'offre gratuite suffit, mais elle est limitée à deux projets actifs par compte), région Europe.
2. **SQL Editor** : coller et exécuter, dans l'ordre, les fichiers de `supabase/migrations/`. Ils créent aussi les espaces de stockage privés (papiers et justificatifs).
3. Toujours dans le SQL Editor : exécuter `supabase/seed.example.sql`. Il affiche les deux liens d'invitation (gestionnaire et utilisateur).
4. **Authentication → URL Configuration** : *Site URL* = `https://lebousquet.pstrauss.org`, et dans *Redirect URLs* : `https://lebousquet.pstrauss.org/**`.
5. Brancher d'abord un service d'envoi (**Authentication → SMTP Settings**, par exemple Brevo ou Resend) : sur l'offre gratuite, Supabase refuse de modifier les e-mails tant que son envoi intégré est utilisé, et cet envoi est limité à quelques e-mails par heure, aux seuls membres de l'équipe Supabase.
6. **Authentication → Emails → Magic Link** : mettre le code dans l'e-mail, en français. Par exemple, sujet « Votre code pour Le Bousquet », corps :
   ```html
   <h2>Le Bousquet</h2>
   <p>Votre code : <strong style="font-size:24px">{{ .Token }}</strong></p>
   <p>Ou touchez ce lien : <a href="{{ .ConfirmationURL }}">entrer dans l'app</a></p>
   ```
   Faire de même pour **Confirm signup** (première connexion). Le code est indispensable pour l'app installée sur l'écran d'accueil de l'iPhone.
7. **Project Settings → API Keys** (onglet *Legacy*) : noter l'URL du projet et la clé `anon` (publique, faite pour être dans le site).

## 2. GitHub Pages et l'adresse lebousquet.pstrauss.org

1. **Settings → Pages** : *Source* = GitHub Actions. Pages exige un dépôt public, ou un compte payant pour un dépôt privé.
2. Chez l'hébergeur DNS de pstrauss.org : ajouter un enregistrement `CNAME` `lebousquet` → `straussette.github.io`.
3. **Settings → Pages → Custom domain** : `lebousquet.pstrauss.org`, puis cocher *Enforce HTTPS* une fois le certificat prêt.
4. **Settings → Secrets and variables → Actions → Variables** : créer `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
5. Relancer la CI sur `main` : le site est publié, branché sur la base.

## 3. Inviter la famille

1. Ouvrir le lien gestionnaire affiché à l'étape 1.3, s'inscrire, puis dans **Réglages** : créer les clés de répartition (« Les trois propriétaires », « Les deux sœurs », « Électricité et eau, selon la présence » avec sa clé de secours) et les charges récurrentes.
2. **Réglages → Inviter la famille** : envoyer le lien gestionnaire aux copropriétaires, le lien utilisateur aux autres.
3. **Accueil → Livret d'accueil** : la position de la maison (appui long dans Google Maps, copier les coordonnées), l'accès, les infos et les bonnes adresses ; puis « Créer le lien » pour les invités.
4. Pour un copropriétaire qui ne se connectera pas : **Réglages → Membres → Ajouter un membre**, sans e-mail.

Un projet Supabase gratuit s'endort après une semaine sans visite. La tâche `.github/workflows/keep-alive.yml` l'appelle tous les trois jours ; GitHub suspend lui-même ces tâches après 60 jours sans activité sur le dépôt, il suffit alors de la relancer dans l'onglet *Actions*.

Sur iPhone : Safari → Partager → « Sur l'écran d'accueil ». Sur Android : Chrome → menu → « Installer l'application ».
