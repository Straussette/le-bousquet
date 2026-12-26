# Le Bousquet

L'app de la maison de famille du Bousquet (Corrèze) : qui vient quand, qui a payé quoi, qui doit combien à qui.

- **Calendrier** des venues, partagé, avec le nombre de personnes.
- **Dépenses** réparties avec une clé (« les trois propriétaires », « les deux sœurs », « selon la présence »), à parts égales entre des personnes choisies, ou à la carte.
- **Charges récurrentes** (EDF, internet…) : l'app rappelle les factures à saisir, il ne reste qu'à taper le montant.
- **Justificatifs** : tickets et factures joints aux dépenses.
- **Locations** : les locataires dans le calendrier, les loyers partagés entre copropriétaires, leur électricité à la charge des propriétaires.
- **Comptes** : le solde de chacun et les virements qui remettent tout le monde à zéro.
- **Papiers** : l'espace des gestionnaires pour la taxe foncière, l'assurance, les factures et les contrats, avec partage possible papier par papier.
- **Livret d'accueil** pour les invités sans compte : plan, itinéraire, infos pratiques, bonnes adresses, sur un lien secret.
- **La maison** : infos pratiques et bons plans du coin pour la famille, avec les infos « famille seulement » (codes, Wi-Fi) jamais montrées aux invités.
- **Balades** : la carte des boucles à pied depuis la maison, avec sa propre position, pour la famille et les invités du livret.
- **Souvenirs** : l'album photo de la famille, classé par venue.
- Deux rôles : **gestionnaires** (les copropriétaires) et **utilisateurs** (la génération suivante), chacun avec son lien d'invitation.

Spec : [`docs/spec.md`](docs/spec.md). Mise en service : [`docs/mise-en-service.md`](docs/mise-en-service.md).

## Organisation

| Dossier | Contenu |
|---|---|
| `app/` | L'app web (Vite, React, TypeScript), installable sur le téléphone |
| `app/src/domain/` | Répartition, soldes, virements : fonctions pures, testées |
| `app/src/data/` | Accès aux données : Supabase, ou mode démo dans le navigateur |
| `supabase/migrations/` | Schéma de la base et règles d'accès |
| `supabase/tests/` | Tests du schéma et des règles d'accès sur un Postgres local |

## Développer

```sh
cd app
npm install
npm run dev        # mode démo si VITE_SUPABASE_URL n'est pas défini
```

Pour brancher une base Supabase, créer `app/.env.local` :

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=...
```

## Tests

```sh
cd app && npm test && npm run build   # logique et compilation
supabase/tests/run.sh                  # schéma et règles d'accès (binaires Postgres 15+ requis)
cd app && npm run e2e                  # le site dans un navigateur (Playwright, mode démo)
```

Les tests de bout en bout (`app/e2e/`) construisent l'app en mode démo et la parcourent sur un écran de téléphone : venues, dépenses, comptes, papiers, locations, livret, Souvenirs, La maison. Ils échouent sur toute erreur JavaScript ou tout défilement horizontal. Le premier lancement demande `npx playwright install chromium`.

La CI lance les trois à chaque PR. Elle vérifie aussi la vraie build (`E2E_PROD=1`) : la page de connexion s'affiche et la base répond. Un push sur `main` publie le site sur GitHub Pages.
