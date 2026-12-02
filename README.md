# Music Tracker — synchro d'une playlist Spotify vers son miroir

Recopie une playlist Spotify (la **source**, celle que tu modifies) dans une autre playlist Spotify
(le **miroir**, que tu n'as pas à gérer). C'est un **miroir exact** : ajouts, suppressions et ordre.

Toutes les 10 minutes, un service de cron appelle le site. Le site compare la version actuelle des deux
playlists (leur `snapshot_id`) à celle de la dernière copie :
- si rien n'a bougé, il ne fait rien ;
- si la source a changé, ou si quelqu'un a modifié le miroir à la main, il réécrit le miroir.

> Spotify ne prévient pas quand une playlist change. La synchro « automatique » vient donc d'une
> vérification régulière (délai max ≈ 10 min).

## Limites
- **Les deux playlists doivent appartenir au compte Spotify connecté** (ou être collaboratives avec lui).
  Depuis février 2026, Spotify ne donne plus accès au contenu des autres playlists.
- **Le contenu du miroir est remplacé** à chaque synchro : n'y ajoute rien à la main.
- **Les fichiers locaux** de la source (`spotify:local:…`) ne peuvent pas être copiés via l'API ;
  ils sont listés dans le tableau de bord.
- Une source vide n'efface pas le miroir, sauf avec le bouton « Forcer la réécriture ».

## Mise en place

### 1. Upstash Redis
1. https://console.upstash.com → **Create database** (gratuit, région `eu-central-1`).
2. Note `UPSTASH_REDIS_REST_URL` et `UPSTASH_REDIS_REST_TOKEN` (onglet REST API).
   Utilise le jeton normal, **pas** le jeton en lecture seule.

### 2. Vercel
1. **Add New Project** → importe le dépôt GitHub.
2. **Settings → Functions → Function Region** → `fra1` (Frankfurt), près de Redis.
3. Note l'URL du site, par ex. `https://ton-projet.vercel.app`.

### 3. App Spotify
1. https://developer.spotify.com/dashboard → **Create app** (cocher *Web API*).
2. Redirect URI : `https://ton-projet.vercel.app/api/auth/callback`.
3. Note le **Client ID** et le **Client Secret**.
4. ⚠️ Une app en mode développement ne fonctionne que si son propriétaire a **Spotify Premium**.

### 4. Variables d'environnement (Vercel → Settings → Environment Variables)
Voir `.env.example`. Mets en type **Secret** les variables marquées 🔒.

| Variable | Valeur |
|---|---|
| `SOURCE_PLAYLIST_ID` | lien ou ID de la playlist que tu modifies |
| `SPOTIFY_PLAYLIST_ID` | lien ou ID de la playlist miroir |
| `SPOTIFY_CLIENT_ID` | étape 3 |
| `SPOTIFY_CLIENT_SECRET` 🔒 | étape 3 |
| `SPOTIFY_REDIRECT_URI` | `https://ton-projet.vercel.app/api/auth/callback` |
| `UPSTASH_REDIS_REST_URL` | étape 1 |
| `UPSTASH_REDIS_REST_TOKEN` 🔒 | étape 1 |
| `CRON_SECRET` 🔒 | longue chaîne aléatoire |
| `DASHBOARD_PASSWORD` 🔒 | mot de passe du tableau de bord |

Les liens `https://open.spotify.com/playlist/…?si=…` sont acceptés tels quels.
Après chaque changement : **Redeploy**.

### 5. Connecter Spotify
Ouvre le site, entre le mot de passe, clique sur **Connecter Spotify** avec le compte propriétaire des
deux playlists, puis sur **Synchroniser maintenant**.

### 6. Synchro automatique : cron-job.org
Les tâches planifiées GitHub Actions se sont révélées peu fiables pour ce projet. On utilise cron-job.org :
1. Crée un compte sur https://cron-job.org → **Create cronjob**.
2. URL : `https://ton-projet.vercel.app/api/sync`, toutes les 10 minutes.
3. **Advanced** :
   - Request method : `POST` ;
   - header `Authorization` = `Bearer <ton CRON_SECRET>`.
4. **Test run** : la réponse doit être un code `200`.

Le workflow `.github/workflows/sync.yml` reste disponible pour lancer une synchro à la main
(onglet Actions → *Run workflow*), avec les secrets GitHub `SITE_URL` et `CRON_SECRET`.

## Développement local (optionnel)
Nécessite Node.js 20+.
```bash
npm install
cp .env.example .env.local   # puis remplir, avec SPOTIFY_REDIRECT_URI=http://127.0.0.1:3000/api/auth/callback
npm run dev                  # http://127.0.0.1:3000
npm test
```
Ajoute aussi `http://127.0.0.1:3000/api/auth/callback` comme Redirect URI dans l'app Spotify.
