# E-mails de Le Bousquet

Modèle des e-mails envoyés par Supabase Auth, à coller dans Authentication → Emails → Templates
pour **Magic Link** et **Confirm signup** (le même fichier sert aux deux), objet
« Votre code pour Le Bousquet ». Styles en ligne et couleurs fixes : les messageries ne lisent
ni les feuilles de style ni les variables CSS. Le code (`{{ .Token }}`) est indispensable pour
l'app installée sur l'écran d'accueil de l'iPhone.

Envoi par Resend (Authentication → Emails → SMTP Settings) : hôte `smtp.resend.com`, port 465,
utilisateur `resend`, mot de passe = clé API Resend (jamais dans ce dépôt), expéditeur
`lebousquet@envoi.pstrauss.org`, nom « Le Bousquet ». Domaine `envoi.pstrauss.org` vérifié dans
Resend, partagé avec d'autres apps.
