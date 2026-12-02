import { createContext, useEffect, useState, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import { User } from '@supabase/supabase-js';
import { getPreferences, savePreferences } from '@/services/userPreferencesService';
import {
  fetchWatchedItemsFromDB,
  upsertWatchedItemToDB,
  deleteWatchedItemFromDB,
  bulkUpsertWatchedItems,
  fetchInProgressSeriesFromDB,
  upsertInProgressSerieToDB,
  deleteInProgressSerieFromDB,
  bulkUpsertInProgressSeries,
} from '@/services/userDataService';

const PREFERENCES_KEY = '@user_preferences';
const WATCHED_ITEMS_KEY = '@watched_items';
const IN_PROGRESS_KEY = '@in_progress_series';
const HIDDEN_ITEMS_KEY = '@hidden_items';

export type MonetizationType = 'flatrate' | 'free' | 'ads' | 'rent' | 'buy';

export interface UserPreferences {
  genres: number[];
  providers: number[];
  maxAge?: number;
  monetizationTypes: MonetizationType[];
  hideWatched: boolean;
  hideIgnored: boolean;
  certification?: string;
  sort?: string;
}

export interface WatchedItem {
  id: number;
  type: 'movie' | 'serie';
  rating?: number; // 1-5
  watchedAt: string; // ISO date
}

export interface HiddenItem {
  id: number;
  type: 'movie' | 'serie';
  title?: string;
  hiddenAt: string;
}

export interface InProgressSerie {
  id: number;
  currentSeason: number;
  currentEpisode: number;
  updatedAt: string; // ISO date
}

interface UserContextType {
  user: User | null;
  preferences: UserPreferences | null;
  setPreferences: (prefs: UserPreferences) => Promise<void>;
  isLoadingPreferences: boolean;
  watchedItems: WatchedItem[];
  addWatched: (id: number, type: 'movie' | 'serie', rating?: number) => Promise<void>;
  removeWatched: (id: number, type: 'movie' | 'serie') => Promise<void>;
  getWatched: (id: number, type: 'movie' | 'serie') => WatchedItem | undefined;
  inProgressSeries: InProgressSerie[];
  setInProgress: (id: number, season: number, episode: number) => Promise<void>;
  removeInProgress: (id: number) => Promise<void>;
  getInProgress: (id: number) => InProgressSerie | undefined;
  hiddenItems: HiddenItem[];
  addHidden: (id: number, type: 'movie' | 'serie', title?: string) => Promise<void>;
  removeHidden: (id: number, type: 'movie' | 'serie') => Promise<void>;
  isHidden: (id: number, type: 'movie' | 'serie') => boolean;
  login: (email: string, password: string) => Promise<string | null>;
  signup: (email: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
  // compat
  watchedMovies: number[];
  isMovieWatched: (movieId: number) => boolean;
}

export const UserContext = createContext<UserContextType>({
  user: null,
  preferences: null,
  setPreferences: async () => {},
  isLoadingPreferences: true,
  watchedItems: [],
  addWatched: async () => {},
  removeWatched: async () => {},
  getWatched: () => undefined,
  inProgressSeries: [],
  setInProgress: async () => {},
  removeInProgress: async () => {},
  getInProgress: () => undefined,
  hiddenItems: [],
  addHidden: async () => {},
  removeHidden: async () => {},
  isHidden: () => false,
  login: async () => null,
  signup: async () => null,
  logout: async () => {},
  watchedMovies: [],
  isMovieWatched: () => false,
});

export const UserProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [preferences, setPreferencesState] = useState<UserPreferences | null>(null);
  const [isLoadingPreferences, setIsLoadingPreferences] = useState(true);
  const [watchedItems, setWatchedItems] = useState<WatchedItem[]>([]);
  const [inProgressSeries, setInProgressSeries] = useState<InProgressSerie[]>([]);
  const [hiddenItems, setHiddenItems] = useState<HiddenItem[]>([]);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => authListener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    loadPreferences();
    loadWatchedItems();
    loadInProgressSeries();
    loadHiddenItems();
  }, [user]);

  // ── Auth ─────────────────────────────────────────────────────────────────

  const login = async (email: string, password: string): Promise<string | null> => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? error.message : null;
  };

  const signup = async (email: string, password: string): Promise<string | null> => {
    const { error } = await supabase.auth.signUp({ email, password });
    return error ? error.message : null;
  };

  const logout = async () => {
    await supabase.auth.signOut();
  };

  // ── Preferences ──────────────────────────────────────────────────────────

  const loadPreferences = async () => {
    setIsLoadingPreferences(true);
    try {
      if (user) {
        const dbPrefs = await getPreferences(user.id);
        if (dbPrefs) {
          // hideIgnored is local-only (not in DB), read from AsyncStorage
          const stored = await AsyncStorage.getItem(PREFERENCES_KEY);
          const local = stored ? JSON.parse(stored) : {};
          const prefs: UserPreferences = {
            genres: dbPrefs.genres,
            providers: dbPrefs.providers,
            monetizationTypes: (dbPrefs.monetizationTypes ?? []) as MonetizationType[],
            sort: dbPrefs.sort,
            certification: dbPrefs.certification,
            hideWatched: dbPrefs.hideWatched ?? false,
            hideIgnored: local.hideIgnored ?? true,
          };
          setPreferencesState(prefs);
          await AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify(prefs));
          setIsLoadingPreferences(false);
          return;
        }
      }
      const stored = await AsyncStorage.getItem(PREFERENCES_KEY);
      if (stored) setPreferencesState(JSON.parse(stored));
    } catch (error) {
      console.error('Erreur chargement préférences:', error);
    } finally {
      setIsLoadingPreferences(false);
    }
  };

  const setPreferences = async (prefs: UserPreferences) => {
    try {
      await AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify(prefs));
      setPreferencesState(prefs);
      if (user) {
        await savePreferences(user.id, prefs.genres, prefs.providers, prefs.monetizationTypes, prefs.hideWatched, prefs.certification, prefs.sort);
      }
    } catch (error) {
      console.error('Erreur sauvegarde préférences:', error);
    }
  };

  // ── Watched items ────────────────────────────────────────────────────────

  const loadWatchedItems = async () => {
    try {
      const stored = await AsyncStorage.getItem(WATCHED_ITEMS_KEY);
      const local: WatchedItem[] = stored ? JSON.parse(stored) : [];

      if (user) {
        const remote = await fetchWatchedItemsFromDB(user.id);
        // Merge: remote wins on conflict, upload local-only items
        const remoteKeys = new Set(remote.map((w) => `${w.type}-${w.id}`));
        const localOnly = local.filter((w) => !remoteKeys.has(`${w.type}-${w.id}`));
        const merged = [...remote, ...localOnly];
        if (localOnly.length > 0) await bulkUpsertWatchedItems(user.id, localOnly);
        await AsyncStorage.setItem(WATCHED_ITEMS_KEY, JSON.stringify(merged));
        setWatchedItems(merged);
      } else {
        setWatchedItems(local);
      }
    } catch (error) {
      console.error('Erreur chargement items vus:', error);
    }
  };

  const saveWatchedItemsLocal = async (items: WatchedItem[]) => {
    await AsyncStorage.setItem(WATCHED_ITEMS_KEY, JSON.stringify(items));
    setWatchedItems(items);
  };

  const addWatched = async (id: number, type: 'movie' | 'serie', rating?: number) => {
    try {
      const item: WatchedItem = { id, type, rating, watchedAt: new Date().toISOString() };
      const filtered = watchedItems.filter((w) => !(w.id === id && w.type === type));
      const updated = [...filtered, item];
      await saveWatchedItemsLocal(updated);
      if (user) await upsertWatchedItemToDB(user.id, item);
    } catch (error) {
      console.error('Erreur addWatched:', error);
    }
  };

  const removeWatched = async (id: number, type: 'movie' | 'serie') => {
    try {
      const updated = watchedItems.filter((w) => !(w.id === id && w.type === type));
      await saveWatchedItemsLocal(updated);
      if (user) await deleteWatchedItemFromDB(user.id, id, type);
    } catch (error) {
      console.error('Erreur removeWatched:', error);
    }
  };

  const getWatched = (id: number, type: 'movie' | 'serie') =>
    watchedItems.find((w) => w.id === id && w.type === type);

  // ── In-progress series ───────────────────────────────────────────────────

  const loadInProgressSeries = async () => {
    try {
      const stored = await AsyncStorage.getItem(IN_PROGRESS_KEY);
      const local: InProgressSerie[] = stored ? JSON.parse(stored) : [];

      if (user) {
        const remote = await fetchInProgressSeriesFromDB(user.id);
        const remoteIds = new Set(remote.map((s) => s.id));
        const localOnly = local.filter((s) => !remoteIds.has(s.id));
        const merged = [...remote, ...localOnly];
        if (localOnly.length > 0) await bulkUpsertInProgressSeries(user.id, localOnly);
        await AsyncStorage.setItem(IN_PROGRESS_KEY, JSON.stringify(merged));
        setInProgressSeries(merged);
      } else {
        setInProgressSeries(local);
      }
    } catch (error) {
      console.error('Erreur chargement séries en cours:', error);
    }
  };

  const saveInProgressLocal = async (items: InProgressSerie[]) => {
    await AsyncStorage.setItem(IN_PROGRESS_KEY, JSON.stringify(items));
    setInProgressSeries(items);
  };

  const setInProgress = async (id: number, season: number, episode: number) => {
    try {
      const item: InProgressSerie = { id, currentSeason: season, currentEpisode: episode, updatedAt: new Date().toISOString() };
      const filtered = inProgressSeries.filter((s) => s.id !== id);
      const updated = [...filtered, item];
      await saveInProgressLocal(updated);
      if (user) await upsertInProgressSerieToDB(user.id, item);
    } catch (error) {
      console.error('Erreur setInProgress:', error);
    }
  };

  const removeInProgress = async (id: number) => {
    try {
      const updated = inProgressSeries.filter((s) => s.id !== id);
      await saveInProgressLocal(updated);
      if (user) await deleteInProgressSerieFromDB(user.id, id);
    } catch (error) {
      console.error('Erreur removeInProgress:', error);
    }
  };

  const getInProgress = (id: number) => inProgressSeries.find((s) => s.id === id);

  // ── Hidden items ─────────────────────────────────────────────────────────

  const loadHiddenItems = async () => {
    try {
      const stored = await AsyncStorage.getItem(HIDDEN_ITEMS_KEY);
      if (stored) setHiddenItems(JSON.parse(stored));
    } catch (error) {
      console.error('Erreur chargement items masqués:', error);
    }
  };

  const addHidden = async (id: number, type: 'movie' | 'serie', title?: string) => {
    try {
      const item: HiddenItem = { id, type, title, hiddenAt: new Date().toISOString() };
      const updated = [...hiddenItems.filter((h) => !(h.id === id && h.type === type)), item];
      await AsyncStorage.setItem(HIDDEN_ITEMS_KEY, JSON.stringify(updated));
      setHiddenItems(updated);
    } catch (error) {
      console.error('Erreur addHidden:', error);
    }
  };

  const removeHidden = async (id: number, type: 'movie' | 'serie') => {
    try {
      const updated = hiddenItems.filter((h) => !(h.id === id && h.type === type));
      await AsyncStorage.setItem(HIDDEN_ITEMS_KEY, JSON.stringify(updated));
      setHiddenItems(updated);
    } catch (error) {
      console.error('Erreur removeHidden:', error);
    }
  };

  const isHidden = (id: number, type: 'movie' | 'serie') =>
    hiddenItems.some((h) => h.id === id && h.type === type);

  // Compat
  const watchedMovies = watchedItems.filter((w) => w.type === 'movie').map((w) => w.id);
  const isMovieWatched = (movieId: number) => watchedMovies.includes(movieId);

  return (
    <UserContext.Provider value={{
      user, preferences, setPreferences, isLoadingPreferences,
      watchedItems, addWatched, removeWatched, getWatched,
      inProgressSeries, setInProgress, removeInProgress, getInProgress,
      hiddenItems, addHidden, removeHidden, isHidden,
      login, signup, logout,
      watchedMovies, isMovieWatched,
    }}>
      {children}
    </UserContext.Provider>
  );
};
