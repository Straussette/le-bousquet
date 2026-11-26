# Le Bousquet : spec de la version 1

App de la maison de famille du Bousquet (Corrèze) : qui vient quand, qui a payé quoi, qui doit combien à qui.

## Public et principes

- Utilisée surtout par la génération des copropriétaires : gros caractères, peu d'écrans, vocabulaire de tous les jours.
- App web installable (« Ajouter à l'écran d'accueil ») : iPhone, Android et ordinateur, sans App Store.
- Connexion par lien envoyé par e-mail, sans mot de passe.

## Membres et rôles

Un **membre** est une personne de la famille. Il peut exister sans compte (le frère qui ne se connecte jamais) : un gestionnaire saisit alors ses séjours et ses dépenses à sa place.

| Rôle | Qui | Peut |
|---|---|---|
| Gestionnaire | les 3 copropriétaires | tout : membres, clés de répartition, séjours et dépenses de tout le monde |
| Utilisateur | la génération suivante | ses séjours, ses dépenses, voir tout le reste |

Un gestionnaire invite un membre en saisissant son e-mail. À sa première connexion avec cet e-mail, le compte est rattaché au membre. Un e-mail inconnu ne voit rien.

## Calendrier des séjours

- Un séjour : un membre, une date d'arrivée, une date de départ, un nombre de personnes (le membre et ceux qui l'accompagnent), une note libre (« avec les enfants », « on ouvre la maison »).
- Nuits du séjour = départ − arrivée.
- Vue mois partagée, une couleur par membre, et la liste des prochains séjours.
- Un utilisateur crée et modifie ses propres séjours ; un gestionnaire, ceux de tout le monde.

## Dépenses

Une dépense : un libellé, un montant, une date, une catégorie, **qui a payé**, et **comment on répartit**.

### Les trois façons de répartir

1. **Avec une clé de répartition** créée par les gestionnaires (voir plus bas).
2. **À parts égales** entre des membres cochés (« seulement machin et machin »).
3. **À la carte** : des parts choisies à la main pour chaque membre (2 parts pour l'une, 1 pour l'autre…).

### Clés de répartition

Les parts des copropriétaires changent selon les dépenses (1/3 chacun, ou 50/50 entre les deux sœurs). Plutôt qu'une quote-part fixe, les gestionnaires créent des clés nommées et en choisissent une à chaque dépense.

Deux sortes de clés :

- **Parts fixes** : une part par membre. Exemples : « Les trois propriétaires » (1, 1, 1), « Les deux sœurs » (1, 1).
- **Selon la présence** : au prorata des nuits passées sur place pendant une période donnée, utilisateurs compris. Une option compte les personnes (personnes × nuits) plutôt que les nuits du séjour. Exemple : « Électricité et eau ». Une dépense répartie ainsi précise sa période (par défaut, le mois de la dépense). Si personne n'est venu pendant la période, la dépense ne peut pas être répartie : l'app le signale.

Internet, assurance et le reste : ce sont les gestionnaires qui choisissent la clé, et ils peuvent la changer quand ils veulent.

Modifier les parts d'une clé change aussi les dépenses passées qui l'utilisent. Pour changer seulement à l'avenir, on crée une nouvelle clé et on archive l'ancienne : elle n'est plus proposée, mais les dépenses passées la gardent.

### Arrondis

Les montants sont gérés en centimes. Les centimes qui restent après la division vont aux parts les plus grandes (méthode du plus fort reste), pour que la somme des parts fasse toujours le montant exact.

## Soldes et remboursements

- Solde d'un membre = ce qu'il a payé − ce qu'il doit + remboursements versés − remboursements reçus. Positif : on lui doit de l'argent.
- L'app propose les virements qui remettent tout le monde à zéro, avec le moins de virements possible.
- Un remboursement (« Anne a viré 120 € à Claire ») s'enregistre en un geste depuis cette proposition.

## Droits sur les dépenses

- Tout le monde voit toutes les dépenses et tous les soldes.
- Chacun ajoute une dépense qu'il a payée ; un gestionnaire peut l'ajouter pour n'importe qui.
- Modifier ou supprimer : l'auteur de la dépense, ou un gestionnaire.
- Créer ou modifier une clé, ajouter un membre : gestionnaires seulement.

## Papiers (espace des gestionnaires)

Un espace pour la paperasse de la maison : taxe foncière, assurance, factures importantes, contrats et devis, actes de notaire, diagnostics.

- Un papier : un fichier (PDF ou photo, 20 Mo au plus), un nom, une catégorie, une date, une note facultative (n° de contrat, échéance).
- **Réservé aux gestionnaires** par défaut : eux seuls le voient, l'ajoutent, le modifient ou le suppriment.
- Un gestionnaire peut le **partager avec toute la famille** (l'attestation d'assurance, par exemple). Les utilisateurs ne voient que les papiers partagés, et l'onglet Papiers n'apparaît pour eux que s'il y en a.
- Un papier peut être **lié à une dépense** : la facture se retrouve depuis l'écran de la dépense.
- Rangement par catégorie, du plus récent au plus ancien, avec une recherche dès qu'il y en a plusieurs.
- Les fichiers sont dans un espace de stockage privé ; on les ouvre par un lien valable dix minutes.

## Hors version 1 (étapes suivantes)

- Charges récurrentes préréglées (EDF, eau, internet, assurance).
- Infos et tutos : « Ouvrir la maison », « Fermer la maison » en listes à cocher, infos pratiques.
- Souvenirs : album photo partagé.
- Notifications (« Claire arrive vendredi »).

## Technique

- Base, comptes, droits : Supabase (Postgres avec règles d'accès par ligne).
- App : Vite, React, TypeScript. Hébergement statique (GitHub Pages).
- Mode démo sans Supabase, avec des données d'exemple gardées dans le navigateur : pour essayer l'app avant de la brancher.
- Logique de répartition et de soldes en fonctions pures, testées (Vitest). Schéma et règles d'accès testés sur un Postgres local.
