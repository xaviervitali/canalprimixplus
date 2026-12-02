import { supabase } from '@/lib/supabase';

const TMDB_API_KEY = process.env.EXPO_PUBLIC_TMDB_API_KEY;
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';


// En dev, utiliser l'API directement. En prod, utiliser l'Edge Function.
const USE_EDGE_FUNCTION = !TMDB_API_KEY;

export interface Genre {
  id: number;
  name: string;
}

export interface StreamingProvider {
  provider_id: number;
  provider_name: string;
  logo_path: string;
}


export interface Certification {
  certification: string;
  meaning: string;
  order: number;
}

// Fonction helper pour appeler TMDB (directement ou via Edge Function)
const callTmdb = async (endpoint: string, params: Record<string, string> = {}) => {
  if (USE_EDGE_FUNCTION) {
    // Mode production : passer par l'Edge Function
    const { data, error } = await supabase.functions.invoke('tmdb-proxy', {
      body: { endpoint, params },
    });

    if (error) {
      console.error('Erreur Edge Function:', error);
      throw error;
    }

    return data;
  } else {
    // Mode développement : appel direct à TMDB
    const searchParams = new URLSearchParams(params);
    searchParams.append('api_key', TMDB_API_KEY!);

    const url = `${TMDB_BASE_URL}${endpoint}?${searchParams.toString()}`;
    const response = await fetch(url);
    return response.json();
  }
};

export const fetchMovies = async (genreId?: number) => {
  try {
    const params: Record<string, string> = {};
    if (genreId) params.with_genres = genreId.toString();

    const data = await callTmdb('/discover/movie', params);
    return data.results || [];
  } catch (error) {
    console.error('Erreur fetchMovies:', error);
    return [];
  }
};

// Récupère la liste des genres de films
export const fetchGenres = async (): Promise<Genre[]> => {
  try {
    const data = await callTmdb('/genre/movie/list', { language: 'fr-FR' });
    return data.genres || [];
  } catch (error) {
    console.error('Erreur fetchGenres:', error);
    return [];
  }
};

// Récupère la liste des services de streaming disponibles en France
export const fetchStreamingProviders = async (): Promise<StreamingProvider[]> => {
  try {
    const data = await callTmdb('/watch/providers/movie', { watch_region: 'FR' });
    return data.results || [];
  } catch (error) {
    console.error('Erreur fetchStreamingProviders:', error);
    return [];
  }
};

// Types de monétisation supportés par TMDB
export type MonetizationType = 'flatrate' | 'free' | 'ads' | 'rent' | 'buy';
export type SortType =
'original_title.asc' |
'original_title.desc' |
'popularity.asc' |
'popularity.desc' |
'revenue.asc' |
'revenue.desc' |
'primary_release_date.asc' |
'title.asc' |
'title.desc' |
'primary_release_date.desc' |
'vote_average.asc' |
'vote_average.desc' |
'vote_count.asc' |
'vote_count.desc'

// Options de filtrage pour fetchMoviesByProviders
export interface MovieFilterOptions {
  providerIds?: number[];
  genreIds?: number[];
  monetizationTypes?: MonetizationType[];
  certification: string;
  sort: string;
  page?: number;
}

// Récupère les films disponibles sur des plateformes spécifiques avec des genres spécifiques
export const fetchMoviesByProviders = async (
  providerIds?: number[],
  genreIds?: number[],
  pageIndex: number = 1,
  options?: { monetizationTypes?: MonetizationType[], certification: string, sort: string }
) => {
  try {
    const page = pageIndex.toString();

    // Types de monétisation (par défaut: flatrate)
    const monetizationTypes = options?.monetizationTypes?.length
      ? options.monetizationTypes.join('|')
      : 'flatrate';

    const params: Record<string, string> = {
      watch_region: 'FR',
      with_watch_monetization_types: monetizationTypes,
      language: 'fr-FR',
      sort_by: options?.sort ?? 'popularity.desc',
      page,
    };

    if (options?.certification) {
      params.certification_country = 'FR';
      params.certification = options.certification;
    }

    if (providerIds && providerIds.length > 0) {
      params.with_watch_providers = providerIds.join('|');
    }

    if (genreIds && genreIds.length > 0) {
      params.with_genres = genreIds.join('|');
    }


    const data = await callTmdb('/discover/movie', params);
    return { results: data.results || [], total_pages: data.total_pages ?? 1 };
  } catch (error) {
    console.error('Erreur fetchMoviesByProviders:', error);
    return { results: [], total_pages: 1 };
  }
};

export interface VideoResult {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official: boolean;
}

// Interface pour les détails d'un film
export interface MovieDetails {
  id: number;
  title: string;
  overview: string;
  poster_path: string;
  backdrop_path: string;
  release_date: string;
  runtime: number;
  vote_average: number;
  vote_count: number;
  genres: Genre[];
  credits: {
    cast: {
      id: number;
      name: string;
      character: string;
      profile_path: string | null;
    }[];
    crew: {
      id: number;
      name: string;
      job: string;
      profile_path: string | null;
    }[];
  };
  watch_providers?: {
    FR?: {
      flatrate?: { provider_id: number; provider_name: string; logo_path: string }[];
      free?: { provider_id: number; provider_name: string; logo_path: string }[];
      ads?: { provider_id: number; provider_name: string; logo_path: string }[];
      rent?: { provider_id: number; provider_name: string; logo_path: string }[];
      buy?: { provider_id: number; provider_name: string; logo_path: string }[];
    };
  };
  videos?: { results: VideoResult[] };
}

// Récupère les détails d'un film avec les crédits et les providers
export const fetchMovieDetails = async (movieId: number): Promise<MovieDetails | null> => {
  try {
    const data = await callTmdb(`/movie/${movieId}`, {
      language: 'fr-FR',
      append_to_response: 'credits,watch/providers,videos',
    });

    return {
      ...data,
      credits: data.credits,
      watch_providers: data['watch/providers']?.results,
      videos: data.videos,
    };
  } catch (error) {
    console.error('Erreur fetchMovieDetails:', error);
    return null;
  }
};



export async function fetchMovieCertifications(): Promise<Certification[]> {
  try {
    const data = await callTmdb(`/certification/movie/list`);

    const certs = Object.values(data.certifications.FR) as Certification[];
    return certs;
  } catch (err) {
    console.error('Erreur fetchMovieCertifications:', err);
    return [];
  }
}

// Récupère la liste des genres de séries TV
export const fetchTVGenres = async (): Promise<Genre[]> => {
  try {
    const data = await callTmdb('/genre/tv/list', { language: 'fr-FR' });
    return data.genres || [];
  } catch (error) {
    console.error('Erreur fetchTVGenres:', error);
    return [];
  }
};

// Récupère les séries TV disponibles sur des plateformes spécifiques
export const fetchTVSeriesByProviders = async (
  providerIds?: number[],
  genreIds?: number[],
  pageIndex: number = 1,
  options?: { monetizationTypes?: MonetizationType[]; sort?: string }
) => {
  try {
    const page = pageIndex.toString();

    const monetizationTypes = options?.monetizationTypes?.length
      ? options.monetizationTypes.join('|')
      : 'flatrate';

    // Mapper les options de tri film → TV (TMDB TV ne supporte pas revenue ni primary_release_date)
    const sortRaw = options?.sort ?? 'popularity.desc';
    const tvSortMap: Record<string, string> = {
      'primary_release_date.asc': 'first_air_date.asc',
      'primary_release_date.desc': 'first_air_date.desc',
      'revenue.asc': 'popularity.asc',
      'revenue.desc': 'popularity.desc',
      'original_title.asc': 'original_name.asc',
      'original_title.desc': 'original_name.desc',
      'title.asc': 'name.asc',
      'title.desc': 'name.desc',
    };
    const sort_by = tvSortMap[sortRaw] ?? sortRaw;

    const params: Record<string, string> = {
      watch_region: 'FR',
      with_watch_monetization_types: monetizationTypes,
      language: 'fr-FR',
      sort_by,
      page,
    };

    if (providerIds && providerIds.length > 0) {
      params.with_watch_providers = providerIds.join('|');
    }

    if (genreIds && genreIds.length > 0) {
      params.with_genres = genreIds.join('|');
    }

    const data = await callTmdb('/discover/tv', params);
    return { results: data.results || [], total_pages: data.total_pages ?? 1 };
  } catch (error) {
    console.error('Erreur fetchTVSeriesByProviders:', error);
    return { results: [], total_pages: 1 };
  }
};

export interface TVSeason {
  id: number;
  name: string;
  season_number: number;
  episode_count: number;
  air_date: string | null;
  poster_path: string | null;
  overview: string;
}

export interface TVEpisode {
  id: number;
  episode_number: number;
  name: string;
  overview: string;
  air_date: string | null;
  runtime: number | null;
  still_path: string | null;
  vote_average: number;
}

// Interface pour les détails d'une série TV
export interface TVSeriesDetails {
  id: number;
  name: string;
  overview: string;
  poster_path: string;
  backdrop_path: string;
  first_air_date: string;
  episode_run_time: number[];
  vote_average: number;
  vote_count: number;
  number_of_seasons: number;
  number_of_episodes: number;
  genres: Genre[];
  seasons: TVSeason[];
  created_by: {
    id: number;
    name: string;
    profile_path: string | null;
  }[];
  credits: {
    cast: {
      id: number;
      name: string;
      character: string;
      profile_path: string | null;
    }[];
  };
  watch_providers?: {
    FR?: {
      flatrate?: { provider_id: number; provider_name: string; logo_path: string }[];
      free?: { provider_id: number; provider_name: string; logo_path: string }[];
      ads?: { provider_id: number; provider_name: string; logo_path: string }[];
      rent?: { provider_id: number; provider_name: string; logo_path: string }[];
      buy?: { provider_id: number; provider_name: string; logo_path: string }[];
    };
  };
  videos?: { results: VideoResult[] };
}

// Récupère les détails d'une série TV avec crédits et providers
export const fetchTVSeriesDetails = async (seriesId: number): Promise<TVSeriesDetails | null> => {
  try {
    const data = await callTmdb(`/tv/${seriesId}`, {
      language: 'fr-FR',
      append_to_response: 'credits,watch/providers,videos',
    });

    return {
      ...data,
      credits: data.credits,
      watch_providers: data['watch/providers']?.results,
      videos: data.videos,
    };
  } catch (error) {
    console.error('Erreur fetchTVSeriesDetails:', error);
    return null;
  }
};

// Interface pour les détails d'une personne (acteur/réalisateur)
export interface PersonDetails {
  id: number;
  name: string;
  biography: string;
  profile_path: string | null;
  birthday: string | null;
  place_of_birth: string | null;
  movie_credits: {
    cast: {
      id: number;
      title: string;
      poster_path: string | null;
      release_date: string;
      vote_average: number;
      character: string;
    }[];
  };
  tv_credits: {
    cast: {
      id: number;
      name: string;
      poster_path: string | null;
      first_air_date: string;
      vote_average: number;
      character: string;
    }[];
  };
}

// Récupère les détails d'une personne avec sa filmographie
export const fetchPersonDetails = async (personId: number): Promise<PersonDetails | null> => {
  try {
    const data = await callTmdb(`/person/${personId}`, {
      language: 'fr-FR',
      append_to_response: 'movie_credits,tv_credits',
    });
    return data;
  } catch (error) {
    console.error('Erreur fetchPersonDetails:', error);
    return null;
  }
};

// Récupère les épisodes d'une saison
export const fetchSeasonDetails = async (seriesId: number, seasonNumber: number): Promise<TVEpisode[]> => {
  try {
    const data = await callTmdb(`/tv/${seriesId}/season/${seasonNumber}`, { language: 'fr-FR' });
    return data.episodes || [];
  } catch (error) {
    console.error('Erreur fetchSeasonDetails:', error);
    return [];
  }
};

// Recherche de films par texte + filtres optionnels
export const searchMovies = async (
  query: string,
  page: number = 1,
  filters?: { genreIds?: number[]; yearFrom?: number; yearTo?: number; minRating?: number }
): Promise<{ results: any[]; total_pages: number }> => {
  try {
    const params: Record<string, string> = { query, language: 'fr-FR', page: page.toString() };
    if (filters?.yearFrom) params.primary_release_date_gte = `${filters.yearFrom}-01-01`;
    if (filters?.yearTo) params.primary_release_date_lte = `${filters.yearTo}-12-31`;
    if (filters?.minRating) params['vote_average.gte'] = filters.minRating.toString();
    const data = await callTmdb('/search/movie', params);
    let results = data.results || [];
    if (filters?.genreIds?.length) {
      results = results.filter((m: any) =>
        filters.genreIds!.some((g) => m.genre_ids?.includes(g))
      );
    }
    return { results, total_pages: data.total_pages ?? 1 };
  } catch (error) {
    console.error('Erreur searchMovies:', error);
    return { results: [], total_pages: 1 };
  }
};

// Recherche de séries par texte + filtres optionnels
export const searchTVShows = async (
  query: string,
  page: number = 1,
  filters?: { genreIds?: number[]; yearFrom?: number; yearTo?: number; minRating?: number }
): Promise<{ results: any[]; total_pages: number }> => {
  try {
    const params: Record<string, string> = { query, language: 'fr-FR', page: page.toString() };
    if (filters?.yearFrom) params.first_air_date_year = filters.yearFrom.toString();
    if (filters?.minRating) params['vote_average.gte'] = filters.minRating.toString();
    const data = await callTmdb('/search/tv', params);
    let results = data.results || [];
    if (filters?.genreIds?.length) {
      results = results.filter((s: any) =>
        filters.genreIds!.some((g) => s.genre_ids?.includes(g))
      );
    }
    return { results, total_pages: data.total_pages ?? 1 };
  } catch (error) {
    console.error('Erreur searchTVShows:', error);
    return { results: [], total_pages: 1 };
  }
};

type ProviderEntry = { provider_id: number; provider_name: string; logo_path: string };
type WatchProvidersFR = {
  FR?: { flatrate?: ProviderEntry[]; free?: ProviderEntry[]; ads?: ProviderEntry[] };
};

export interface MovieMeta {
  id: number;
  title: string;
  genres: Genre[];
  runtime: number;
  watch_providers?: WatchProvidersFR;
}

export interface TVMeta {
  id: number;
  name: string;
  genres: Genre[];
  episode_run_time: number[];
  number_of_episodes: number;
  watch_providers?: WatchProvidersFR;
}

// Appel avec genres, durée et providers FR — utilisé pour les stats
export const fetchMovieMeta = async (movieId: number): Promise<MovieMeta | null> => {
  try {
    const data = await callTmdb(`/movie/${movieId}`, {
      language: 'fr-FR',
      append_to_response: 'watch/providers',
    });
    return { ...data, watch_providers: data['watch/providers']?.results };
  } catch {
    return null;
  }
};

export const fetchTVMeta = async (seriesId: number): Promise<TVMeta | null> => {
  try {
    const data = await callTmdb(`/tv/${seriesId}`, {
      language: 'fr-FR',
      append_to_response: 'watch/providers',
    });
    return { ...data, watch_providers: data['watch/providers']?.results };
  } catch {
    return null;
  }
};

// Récupère les recommandations pour un film
export const fetchMovieRecommendations = async (movieId: number): Promise<any[]> => {
  try {
    const data = await callTmdb(`/movie/${movieId}/recommendations`, { language: 'fr-FR' });
    return data.results || [];
  } catch (error) {
    console.error('Erreur fetchMovieRecommendations:', error);
    return [];
  }
};

// Récupère les recommandations pour une série
export const fetchTVRecommendations = async (serieId: number): Promise<any[]> => {
  try {
    const data = await callTmdb(`/tv/${serieId}/recommendations`, { language: 'fr-FR' });
    return data.results || [];
  } catch (error) {
    console.error('Erreur fetchTVRecommendations:', error);
    return [];
  }
};