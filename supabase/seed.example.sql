-- Run once in the Supabase SQL editor, after the migrations.
-- Creates the two invitation links. Send the 'gestionnaire' one to the co-owners;
-- once in, they create the split keys and charges in Réglages, and share the links from there.

insert into invites (role) values ('gestionnaire'), ('utilisateur')
returning role, 'https://lebousquet.pstrauss.org/#/rejoindre/' || token as link;
