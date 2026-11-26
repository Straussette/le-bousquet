# Mise en service

Sans base de données, le site tourne en **mode démo** : des données d'exemple gardées dans le navigateur, et un menu « Je suis : » pour essayer l'app avec chaque rôle. Les étapes ci-dessous branchent la vraie base.

## 1. Supabase

1. Créer un projet sur supabase.com (l'offre gratuite suffit), région Europe.
2. **SQL Editor** : coller et exécuter, dans l'ordre, les fichiers de `supabase/migrations/`. Le second crée aussi l'espace de stockage privé des papiers.
3. Toujours dans le SQL Editor : copier `supabase/seed.example.sql`, remplacer les prénoms et les e-mails des copropriétaires, exécuter.
4. **Authentication → URL Configuration** : mettre l'adresse du site (par exemple `https://straussette.github.io/le-bousquet/`) dans *Site URL* et dans *Redirect URLs*.
5. Facultatif : **Authentication → Emails** pour traduire en français l'e-mail du lien de connexion.
6. **Project Settings → API** : noter l'URL du projet et la clé `anon` (publique, faite pour être dans le site).

## 2. GitHub

1. **Settings → Pages** : *Source* = GitHub Actions. Pages exige un dépôt public, ou un compte payant pour un dépôt privé.
2. **Settings → Secrets and variables → Actions → Variables** : créer `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
3. Relancer la CI sur `main` : le site est publié, branché sur la base.

## 3. Inviter la famille

Un gestionnaire se connecte avec son e-mail, puis ajoute chacun dans **Réglages → Membres** avec son adresse. La personne ouvre le site, saisit cette adresse, reçoit un lien et arrive directement dans l'app.

Sur iPhone : Safari → Partager → « Sur l'écran d'accueil ». Sur Android : Chrome → menu → « Installer l'application ».
