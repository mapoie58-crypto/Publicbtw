# Téléphone Corse RP — mise en ligne
1. Supabase : crée un projet, colle `supabase.sql` dans SQL Editor. Récupère l'URL et la clé service_role (SECRÈTE).
2. Discord Developer Portal : nouvelle application, OAuth2, redirect `https://ton-site.vercel.app/api/auth/callback`.
3. GitHub : dépôt privé avec ces fichiers (jamais de fichier .env).
4. Vercel : importe le dépôt, ajoute les variables de `.env.example` (SITE_URL sans / final), déploie.

5. Supabase : exécute aussi `supabase-2.sql`.
6. Appels vocaux : crée un compte chez un fournisseur TURN (ex. Metered), ajoute TURN_URL (commence par turn: ou turns:), TURN_USERNAME et TURN_PASSWORD dans Vercel. Sans ça, le vocal reste désactivé.

Vérif en jeu : `lib/presence.js`.
Préviens les joueurs : le staff lit les messages d'un appel signalé. Le vocal n'est pas enregistré.
