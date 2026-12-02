import { supabase } from '@/lib/supabase';
import { WatchedItem, InProgressSerie } from '@/contexts/UserContext';

// ── Watched items ────────────────────────────────────────────────────────────

export const fetchWatchedItemsFromDB = async (userId: string): Promise<WatchedItem[]> => {
  const { data, error } = await supabase
    .from('user_watched_items')
    .select('*')
    .eq('user_id', userId);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.item_id,
    type: row.item_type as 'movie' | 'serie',
    rating: row.rating ?? undefined,
    watchedAt: row.watched_at,
  }));
};

export const upsertWatchedItemToDB = async (userId: string, item: WatchedItem): Promise<void> => {
  const { error } = await supabase
    .from('user_watched_items')
    .upsert(
      { user_id: userId, item_id: item.id, item_type: item.type, rating: item.rating ?? null, watched_at: item.watchedAt },
      { onConflict: 'user_id,item_id,item_type' }
    );
  if (error) throw error;
};

export const deleteWatchedItemFromDB = async (userId: string, id: number, type: 'movie' | 'serie'): Promise<void> => {
  const { error } = await supabase
    .from('user_watched_items')
    .delete()
    .eq('user_id', userId)
    .eq('item_id', id)
    .eq('item_type', type);
  if (error) throw error;
};

export const bulkUpsertWatchedItems = async (userId: string, items: WatchedItem[]): Promise<void> => {
  if (!items.length) return;
  const rows = items.map((item) => ({
    user_id: userId,
    item_id: item.id,
    item_type: item.type,
    rating: item.rating ?? null,
    watched_at: item.watchedAt,
  }));
  const { error } = await supabase
    .from('user_watched_items')
    .upsert(rows, { onConflict: 'user_id,item_id,item_type' });
  if (error) throw error;
};

// ── In-progress series ───────────────────────────────────────────────────────

export const fetchInProgressSeriesFromDB = async (userId: string): Promise<InProgressSerie[]> => {
  const { data, error } = await supabase
    .from('user_in_progress_series')
    .select('*')
    .eq('user_id', userId);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.serie_id,
    currentSeason: row.current_season,
    currentEpisode: row.current_episode,
    updatedAt: row.updated_at,
  }));
};

export const upsertInProgressSerieToDB = async (userId: string, item: InProgressSerie): Promise<void> => {
  const { error } = await supabase
    .from('user_in_progress_series')
    .upsert(
      { user_id: userId, serie_id: item.id, current_season: item.currentSeason, current_episode: item.currentEpisode, updated_at: item.updatedAt },
      { onConflict: 'user_id,serie_id' }
    );
  if (error) throw error;
};

export const deleteInProgressSerieFromDB = async (userId: string, serieId: number): Promise<void> => {
  const { error } = await supabase
    .from('user_in_progress_series')
    .delete()
    .eq('user_id', userId)
    .eq('serie_id', serieId);
  if (error) throw error;
};

export const bulkUpsertInProgressSeries = async (userId: string, items: InProgressSerie[]): Promise<void> => {
  if (!items.length) return;
  const rows = items.map((item) => ({
    user_id: userId,
    serie_id: item.id,
    current_season: item.currentSeason,
    current_episode: item.currentEpisode,
    updated_at: item.updatedAt,
  }));
  const { error } = await supabase
    .from('user_in_progress_series')
    .upsert(rows, { onConflict: 'user_id,serie_id' });
  if (error) throw error;
};
