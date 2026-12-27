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

### Inscription par lien

- Il existe **un lien d'invitation par rôle** : un lien gestionnaire et un lien utilisateur. On envoie le bon lien à chacun (« je fais le tri »).
- En ouvrant le lien, la personne donne son e-mail, reçoit un **code à 6 chiffres** (et un lien) par e-mail, puis tape son prénom : elle arrive dans l'app avec le rôle du lien.
- Le code sert surtout à l'app installée sur l'écran d'accueil : sur iPhone, un lien reçu par e-mail s'ouvre dans Safari, pas dans l'app installée.
- Un gestionnaire peut **régénérer** un lien : l'ancien ne marche plus, les personnes déjà inscrites gardent leur accès. Seuls les gestionnaires voient les liens.
- Ouvrir un second lien ne change pas le rôle de quelqu'un de déjà inscrit. Un gestionnaire change les rôles dans Réglages → Membres.
- Un gestionnaire peut aussi ajouter un membre à la main, avec ou sans e-mail (le frère qui ne se connecte jamais). S'il se connecte un jour avec cet e-mail, il retrouve sa fiche et son rôle.
- Une adresse qui n'a ni lien ni fiche ne voit rien.

## Calendrier des séjours

- Un séjour : un membre, une date d'arrivée, une date de départ, un nombre de personnes (le membre et ceux qui l'accompagnent), une note libre (« avec les enfants », « on ouvre la maison »).
- Nuits du séjour = départ − arrivée.
- Vue mois partagée, une couleur par membre, et la liste des prochains séjours.
- Un utilisateur crée et modifie ses propres séjours ; un gestionnaire, ceux de tout le monde.

## Locations

La maison est parfois louée.

- Une **location** est une venue d'un type à part, saisie par un gestionnaire : nom des locataires, dates, nombre de personnes, gestionnaire qui s'en occupe, et **pour le compte de** qui (une clé à parts fixes, par exemple « Les trois propriétaires »).
- Elle apparaît dans le calendrier avec sa propre couleur et le symbole ⌂, et l'app prévient si elle chevauche une venue de la famille.
- **Électricité et eau** : avec une clé « selon la présence », les nuits des locataires comptent, et sont à la charge des propriétaires selon la clé de la location. La famille présente en même temps ne paie pas la consommation des locataires.
- **Loyer** : une **recette**, saisie par un gestionnaire (« Enregistrer le loyer reçu » depuis la location). Elle se répartit comme une dépense, mais à l'envers : chacun reçoit sa part, et celui qui a encaissé la doit aux autres. Les soldes en tiennent compte.
- Les utilisateurs voient les locations mais ne les modifient pas, et ne saisissent pas de recettes.
- Le livret d'accueil sert aussi aux locataires.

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
- **Selon la présence** : au prorata des nuits passées sur place pendant une période donnée, utilisateurs compris. Une option compte les personnes (personnes × nuits) plutôt que les nuits du séjour. Exemple : « Électricité et eau ». Une dépense répartie ainsi précise sa période (par défaut, le mois de la dépense). Si personne n'est venu pendant la période, la dépense est répartie selon une **clé de secours** à parts fixes choisie sur la clé (par exemple « Les trois propriétaires » : les abonnements se paient même maison vide). Sans clé de secours, l'app signale que la dépense ne peut pas être répartie.

Internet, assurance et le reste : ce sont les gestionnaires qui choisissent la clé, et ils peuvent la changer quand ils veulent.

Modifier les parts d'une clé change aussi les dépenses passées qui l'utilisent. Pour changer seulement à l'avenir, on crée une nouvelle clé et on archive l'ancienne : elle n'est plus proposée, mais les dépenses passées la gardent.

### Arrondis

Les montants sont gérés en centimes. Les centimes qui restent après la division vont aux parts les plus grandes (méthode du plus fort reste), pour que la somme des parts fasse toujours le montant exact.

### Justificatifs

On peut joindre un ou plusieurs fichiers à une dépense (ticket, facture, contrat d'abonnement), en PDF ou en photo, 20 Mo au plus chacun. Tout le monde les voit ; les ajoute ou les retire celui qui peut modifier la dépense (son auteur ou un gestionnaire).

### Charges récurrentes

- Les gestionnaires déclarent les charges qui reviennent : EDF, eau, internet, assurance… avec leur rythme (tous les mois, deux mois, trois mois, six mois, ans), le mois de départ, la clé de répartition, qui la paie d'habitude, et un montant habituel facultatif.
- **Le montant varie** : l'app ne crée rien toute seule. Elle affiche en haut des Dépenses les **factures à saisir** (périodes commencées depuis moins d'un an et pas encore saisies). Un geste ouvre la dépense préremplie : nom, catégorie, payeur, clé, période couverte par la facture ; il ne reste qu'à taper le montant.
- Avec une clé « selon la présence », la facture est répartie selon les venues de la période qu'elle couvre (septembre-octobre pour une facture bimestrielle), pas selon le mois où elle est payée.
- Une période ne peut avoir qu'une facture. Une charge arrêtée ne demande plus rien.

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
- Un gestionnaire peut le **partager avec toute la famille** (l'attestation d'assurance, par exemple). Les utilisateurs ne voient que les papiers partagés. On y accède depuis l'accueil : carte « Gestion » pour les gestionnaires, carte « Papiers de la maison » pour les autres s'il y a des papiers partagés (la barre du bas garde six onglets au plus, lisibles sur un téléphone).
- Un papier peut être **lié à une dépense** : la facture se retrouve depuis l'écran de la dépense.
- Rangement par catégorie, du plus récent au plus ancien, avec une recherche dès qu'il y en a plusieurs.
- Les fichiers sont dans un espace de stockage privé ; on les ouvre par un lien valable dix minutes.

## Livret d'accueil (invités sans compte)

Une page pour les amis invités, qui n'ont pas de compte : le plan, les infos pratiques, les recommandations.

- **Accès par un lien secret** (`#/livret/<jeton>`), sans connexion. La page ne montre que le livret : ni calendrier, ni comptes, ni papiers. Un gestionnaire peut créer le lien, le remplacer (l'ancien ne marche plus) ou le couper.
- **Venir** : l'adresse, une carte (OpenStreetMap) centrée sur la maison, des boutons d'itinéraire Google Maps, Plans (iPhone) et Waze, les coordonnées GPS, et un texte « Comment arriver ». La position se donne en collant les coordonnées de Google Maps (appui long sur la maison) ou le lien long d'une carte ; les liens courts `maps.app.goo.gl` ne contiennent pas la position et sont refusés avec une explication.
- **Infos pratiques**, rangées pièce par pièce comme le livret papier de la maison : arrivée et clés, pièce de vie et cuisine, chambres, salles de douche, ordures et tri, cave-fournil-jardin, piscine, avant de partir, contacts utiles, urgences. « Avant de partir » s'affiche en **liste à cocher** (cochée seulement sur l'écran de l'invité, rien n'est enregistré). Une entrée peut être marquée **importante** (mise en évidence). Les **numéros de téléphone** deviennent cliquables. Et les **recommandations** par rubriques (où manger, marchés, balades et points de vue, baignade, à visiter, avec les enfants, et aussi), chacune avec un titre, un texte et un lien facultatif.
- **Tous les membres** rédigent le livret ; seuls les gestionnaires gèrent le lien.
- Une entrée peut être **« Famille seulement »** (code du Wi-Fi, de la boîte à clés, astuces internes) : la base ne la donne jamais par le lien des invités (`public_guide` l'écarte), ni le nom de qui l'a ajoutée.
- Les recommandations, et les entrées « Contacts utiles » et « Urgences », peuvent porter un **téléphone** (bouton « Appeler ») et une **adresse** (bouton « Itinéraire »).
- Le livret se présente en **rubriques repliables**, fermées à l'ouverture, avec le nombre d'entrées : Venir et arriver (plan, accès, arrivée et clés), Dans la maison (pièce par pièce), Avant de partir (ordures et tri, liste à cocher), Contacts et urgences, puis une rubrique par sorte de recommandation. À l'impression, tout s'ouvre.
- Aperçu « comme un invité » dans l'app, sans les entrées « Famille seulement », et version imprimable.

## La maison (pour la famille)

- Une grande carte « La maison » en haut de l'accueil ouvre les infos pratiques et les **bons plans** (les recommandations du livret), pour tous les membres, y compris les entrées « Famille seulement », signalées par une pastille « Famille ».
- Mêmes rubriques repliables que le livret ; les quatre rubriques d'infos pratiques s'affichent même vides, pour pouvoir les remplir.
- C'est le **seul endroit où l'on rédige** le contenu du livret. Chaque entrée indique qui l'a ajoutée et propose « Modifier ». Chaque rubrique a son bouton « Ajouter … ici » (rubrique déjà choisie) ; « Ajouter un bon plan » et « Ajouter une info pratique » sont aussi en bas de la page. Après un ajout ou une modification, la page revient où l'on était, la rubrique ouverte.
- En bas de la page, une carte « Pour les invités » mène au « Livret d'accueil » : mot d'accueil, adresse et accès, lien des invités, aperçu. Il n'y a plus de carte séparée sur l'accueil.

## Souvenirs (album photo partagé)

- Un onglet « Souvenirs » pour tous les membres. Les invités du livret ne le voient pas.
- « Ajouter des photos » : une ou plusieurs photos du téléphone ou de l'ordinateur. Une légende peut être ajoutée ensuite, en ouvrant la photo.
- Chaque photo est réduite dans le navigateur avant l'envoi (1600 pixels au plus sur le grand côté, plus une vignette de 480 pixels, soit 1 Mo environ pour une photo d'iPhone), pour un envoi rapide et pour tenir dans l'espace gratuit (1 Go, de l'ordre de 1 000 photos). Les photos HEIC de l'iPhone sont converties en JPEG dans le navigateur quand il ne sait pas les ouvrir seul (le convertisseur, environ 3 Mo, n'est téléchargé qu'à ce moment-là). Pas de vidéos.
- Si la connexion saute pendant l'envoi, l'app réessaie seule (trois essais en tout) ; une photo qui échoue encore est signalée, les autres sont gardées.
- Date de la photo : celle de la prise de vue quand le fichier la donne, sinon celle du fichier ; modifiable.
- Album trié de la plus récente à la plus ancienne. Les photos prises pendant une venue de la famille (de l'arrivée au jour du départ inclus) sont regroupées sous cette venue (« Du 12 au 20 juillet 2027 · Anne, Léa ») ; les autres, par mois. Les locations ne servent pas de regroupement.
- Un appui ouvre la photo en grand, avec sa légende, sa date, qui l'a ajoutée, et des flèches vers la précédente et la suivante.
- Chacun modifie ou retire ses propres photos ; les gestionnaires peuvent tout modifier ou retirer.
- Commentaires : sous chaque photo, la famille écrit des commentaires (nom, date et heure, du plus ancien au plus récent). Leur nombre s'affiche sur la vignette (« 💬 2 »). Pas de modification : on retire son commentaire et on le réécrit. Chacun retire les siens ; les gestionnaires peuvent tout retirer. Les commentaires partent avec la photo. Les invités du livret ne les voient pas.
- Fichiers : bucket privé `photos`, chemins `<id de la photo>/photo.jpg` et `<id de la photo>/thumb.jpg` ; le premier dossier sert aux règles d'accès. Commentaires : table `photo_comments`.

## Balades

- Une page « Balades » : les boucles à pied au départ de la maison, sur le fond de carte de l'IGN. Les membres l'ouvrent par l'onglet « Balades », les invités depuis le livret (`#/livret/<jeton>/balades`) avec le même lien secret : le couper ferme aussi les balades.
- Un appui sur une balade (dans la liste ou sur la carte) la montre seule, avec la distance, la durée à pied, le temps estimé en trail (5 minutes par kilomètre, 100 m de montée comptant pour un kilomètre de plus, arrondi à 5 minutes, sans les pauses ; un temps donné par quelqu'un qui l'a courue, `hikes.trail_min`, passe avant), la montée, la part de chemins (hors routes goudronnées), une description et « Télécharger le tracé » (GPX).
- Une balade peut porter un **avertissement** (descente dangereuse…) : un signe ⚠️ dans la liste, le texte en évidence sur sa fiche, et dans le fichier téléchargé.
- **« Où suis-je ? »** montre la position du téléphone sur la carte et la suit. Si une balade est choisie, la page dit si l'on est sur son chemin, ou à quelle distance. La position n'est ni envoyée ni enregistrée ; un refus ou une position introuvable s'explique en une phrase.
- **Profil** : sous la carte d'une balade, le dessin des altitudes, coloré selon la pente (plat sous 5 %, raide dès 15 %, très raide dès 30 %, mesurée sur 60 m, sans les passages de moins de 50 m). Un doigt glissé dessus donne la distance, l'altitude et la pente (arrondie à 5 %), et montre l'endroit sur la carte. Le dessin couvre au moins 150 m d'altitude, pour ne pas exagérer une balade douce. Les altitudes viennent de l'IGN, corrigées (au script de chargement, hors dépôt) là où au moins trois passages mesurés à la montre s'accordent sur une autre pente ; les 60 m sont le lissage le plus proche de ces mesures.
- **Carte simple / Dénivelé**, quand une balade est ouverte : le second choix colore le tracé avec les mêmes couleurs (chaud en montée, froid en descente), avec des flèches pour le sens de la balade. Aucun changement de cadrage.
- **Balade libre** : la carte avec toutes les balades et tous les chemins connus. Elle suit la personne jusqu'à ce qu'elle déplace la carte elle-même, et dit à quelle distance sont le chemin connu le plus proche et Le Bousquet (à vol d'oiseau). Rien n'est enregistré.
- **Photos** : sur la fiche d'une balade, un membre voit ses photos et en ajoute. Ce sont des photos des Souvenirs rattachées à la balade (`photos.hike_id`), avec les mêmes droits ; on peut aussi choisir la balade en modifiant une photo de l'album. Les invités ne voient pas ces photos et ne peuvent pas en ajouter.
- « Montrer tous les chemins connus » ajoute ceux que la famille a pris plusieurs fois, même absents des cartes.
- Les tracés sont des données personnelles : ils sont dans la base (`hikes`, `hike_paths`), chargés par un script hors dépôt après accord de la famille. Personne ne les modifie depuis l'app. Un invité les reçoit par `public_hikes(token)`. La démo montre des boucles inventées, ailleurs.
- Il faut du réseau pour voir le fond de carte.

## Hors version 1 (étapes suivantes)

- Infos et tutos : « Ouvrir la maison », « Fermer la maison » en listes à cocher, infos pratiques.
- Notifications (« Claire arrive vendredi »).
- Balades : ajouter ou modifier une balade depuis l'app ; garder la carte sur le téléphone pour marcher sans réseau.

## Technique

- Base, comptes, droits : Supabase (Postgres avec règles d'accès par ligne).
- App : Vite, React, TypeScript. Hébergement statique (GitHub Pages).
- Mode démo sans Supabase, avec des données d'exemple gardées dans le navigateur : pour essayer l'app avant de la brancher.
- Logique de répartition et de soldes en fonctions pures, testées (Vitest). Schéma et règles d'accès testés sur un Postgres local.
