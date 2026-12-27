# Le Bousquet

App web de la maison de famille du Bousquet : calendrier des venues, dépenses partagées, soldes. Voir `README.md` et `docs/spec.md`.

- Ne jamais committer de données personnelles de la famille ou de tiers (noms, téléphones, adresses précises, codes) : elles vont dans la base, par l'app ou par un script exécuté hors dépôt. Les données de démo restent génériques.
- Langue des échanges et des docs : français. Code, identifiants et commits : anglais.
- Les utilisateurs principaux ne sont pas technophiles : gros caractères, phrases simples, aucun jargon dans l'interface.
- Lire `docs/spec.md` avant de modifier le comportement ; le mettre à jour dans la même PR.
- Montants en centimes entiers ; dates en `YYYY-MM-DD` ; une venue compte les nuits de `arrival` (inclus) à `departure` (exclu).
- La logique de répartition vit dans `app/src/domain/` en fonctions pures, avec tests Vitest. Les droits sont appliqués par la base (RLS) ; l'interface ne fait que les refléter.
- Fichiers (papiers) : bucket Storage privé `documents`, chemin `<id du papier>/<nom du fichier>`, règles d'accès calquées sur la table `documents`.
- Justificatifs : bucket privé `receipts`, chemin `<id de la dépense>/<id du fichier>/<nom>` ; le premier dossier sert aux règles d'accès.
- Photos (Souvenirs) : bucket privé `photos`, chemins `<id de la photo>/photo.jpg` et `thumb.jpg`, réduites dans le navigateur avant l'envoi.
- Connexion : code à 6 chiffres ou lien (PKCE) ; invitation par `#/rejoindre/<jeton>`, gardé dans le navigateur jusqu'à l'inscription (`app/src/invite.ts`).
- Livret d'accueil : seule porte pour un visiteur sans compte, les fonctions `public_guide(token)` et `public_hikes(token)` ; aucune table n'est lisible par `anon` (les tests le vérifient, avec les droits par défaut de Supabase).
- Balades : tables `hikes` et `hike_paths`, en lecture seule dans l'app ; vrais tracés chargés par un script hors dépôt, jamais committés.
- Un changement de schéma = une nouvelle migration dans `supabase/migrations/`, plus des tests dans `supabase/tests/rls_test.sql`.
- Tests : `cd app && npm test && npm run build && npm run e2e`, puis `supabase/tests/run.sh`. Une fonctionnalité visible ajoute ou complète son parcours dans `app/e2e/`.
