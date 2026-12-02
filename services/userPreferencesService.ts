import { supabase } from '@/lib/supabase';

export interface UserPreferencesDB {
  id?: string;
  user_id: string;
  genres: number[];
  providers: number[];
  sort?: string;
  certification?: string;
  monetizationTypes: string[];
  hideWatched?: boolean;
  created_at?: string;
  updated_at?: string;
}

export const getPreferences = async (userId: string): Promise<UserPreferencesDB | null> => {
  const { data, error } = await supabase
    .from('user_preferences')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error && error.code !== 'PGRST116') {
    // PGRST116 = no rows found, ce n'est pas une erreur
    console.error('Erreur getPreferences:', error);
  }

  return data;
};

export const savePreferences = async (
  userId: string,
  genres: number[],
  providers: number[],
  monetizationTypes:string[],
  hideWatched:boolean,
  certification?: string,
  sort?: string
): Promise<UserPreferencesDB | null> => {
  //  prefs.genres, prefs.providers, prefs.monetizationTypes, prefs.hideWatched, prefs.certification, prefs.sort);
  const { data, error } = await supabase
    .from('user_preferences')
    .upsert(
      {
        user_id: userId,
        genres,
        providers,
        monetizationTypes,
        hideWatched,
        certification,
        sort,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'user_id',
      }
    )
    .select()
    .single();

  if (error) {
    console.error('Erreur savePreferences:', error);
    return null;
  }

  return data;
};
