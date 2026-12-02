# CanalPrimiXPlus

Que regarder ce soir, sur les plateformes auxquelles on est abonné ? CanalPrimiXPlus affiche les films et séries disponibles en France sur **vos** services de streaming, propose une suggestion au hasard et garde la trace de ce que vous avez vu.

Application [Expo](https://expo.dev/) / React Native qui tourne sur iOS, Android et le web. Les données de films et séries viennent de [TMDB](https://www.themoviedb.org/) ; les comptes et les données utilisateur sont stockés dans [Supabase](https://supabase.com/).

Version web : https://canalprimixplus.xaver-vitali.ovh

## Fonctionnalités

- **Accueil (films) et Séries** : catalogue filtré selon vos plateformes, vos genres, le type d'offre (abonnement, gratuit…), la classification et le tri choisis. Option pour masquer ce qui a déjà été vu.
- **Suggestion** : un film et une série tirés au hasard parmi ceux qui correspondent à vos préférences.
- **Fiches détaillées** : film, série (saisons et épisodes) et personne, avec casting, bandes-annonces YouTube, plateformes de diffusion en France et recommandations. Un bouton ouvre le titre dans l'app de la plateforme (Netflix, Prime Video, Disney+, myCANAL…) ou, à défaut, sur son site.
- **Suivi** : films et séries vus avec une note de 1 à 5, séries en cours (saison et épisode).
- **Statistiques** : temps de visionnage estimé à partir des durées TMDB, plateformes et genres les plus regardés.
- **Recherche** de films et de séries.
- **Préférences** enregistrées par compte (inscription et connexion par e-mail et mot de passe).
- Thème clair et sombre.

## Stack

| Domaine | Outils |
|---|---|
| App | Expo SDK 54, React Native 0.81, React 19, TypeScript |
| Navigation | Expo Router (routes typées) |
| Données | API TMDB, Supabase (Auth, Postgres, Edge Functions) |
| Stockage local | AsyncStorage |
| Build | EAS Build |

## Architecture

```
app/                    Écrans (Expo Router)
  (tabs)/               Accueil, Séries, Suggestion, Préférences, Statistiques
  movie/[id].tsx        Fiche film
  serie/[id].tsx        Fiche série
  person/[id].tsx       Fiche personne
  search.tsx            Recherche
components/             Composants partagés (CardFilm, thème…)
contexts/UserContext    Session, préférences et données utilisateur
services/
  tmdbService.ts        Appels TMDB
  authService.ts        Inscription / connexion Supabase
  userPreferencesService.ts
  userDataService.ts    Titres vus, séries en cours
lib/supabase.ts         Client Supabase
supabase/
  migrations/           Tables et règles RLS
  functions/tmdb-proxy/ Edge Function qui relaie les appels TMDB
```

**Clé TMDB côté serveur.** En production, l'app n'embarque pas de clé TMDB : les requêtes passent par l'Edge Function `tmdb-proxy`, qui ajoute la clé stockée dans les secrets Supabase. En développement, si `EXPO_PUBLIC_TMDB_API_KEY` est défini, l'app appelle TMDB directement.

**Données isolées par utilisateur.** Les tables `user_preferences`, `user_watched_items` et `user_in_progress_series` sont protégées par Row Level Security : chaque utilisateur ne lit et n'écrit que ses propres lignes.

## Installation

Prérequis : Node.js, un compte [Supabase](https://supabase.com/) et une clé API [TMDB](https://www.themoviedb.org/settings/api).

```bash
git clone <url-du-depot>
cd CanalPrimiXPlus
npm install
```

Créez un fichier `.env` à la racine :

```env
EXPO_PUBLIC_SUPABASE_URL=https://<votre-projet>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<cle-publique-supabase>
# Optionnel, développement seulement : appel direct à TMDB
EXPO_PUBLIC_TMDB_API_KEY=<cle-tmdb>
```

Préparez Supabase (avec la [CLI Supabase](https://supabase.com/docs/guides/cli)) :

```bash
supabase link --project-ref <votre-projet>
supabase db push
supabase secrets set TMDB_API_KEY=<cle-tmdb>
supabase functions deploy tmdb-proxy
```

Lancez l'app :

```bash
npm start        # Expo (QR code pour Expo Go)
npm run ios
npm run android
npm run web
```

## Crédits

Ce produit utilise l'API TMDB mais n'est ni approuvé ni certifié par TMDB.
