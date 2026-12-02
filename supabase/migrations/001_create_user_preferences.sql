-- Table pour stocker les préférences utilisateur
CREATE TABLE IF NOT EXISTS user_preferences (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  genres INTEGER[] DEFAULT '{}',
  providers INTEGER[] DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id)
);

-- Index pour les recherches par user_id
CREATE INDEX IF NOT EXISTS idx_user_preferences_user_id ON user_preferences(user_id);

-- RLS (Row Level Security) pour que les utilisateurs ne voient que leurs propres préférences
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

-- Politique: les utilisateurs peuvent voir leurs propres préférences
DO $$ BEGIN
  CREATE POLICY "Users can view own preferences" ON user_preferences
    FOR SELECT USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Politique: les utilisateurs peuvent insérer leurs propres préférences
DO $$ BEGIN
  CREATE POLICY "Users can insert own preferences" ON user_preferences
    FOR INSERT WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Politique: les utilisateurs peuvent mettre à jour leurs propres préférences
DO $$ BEGIN
  CREATE POLICY "Users can update own preferences" ON user_preferences
    FOR UPDATE USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Politique: les utilisateurs peuvent supprimer leurs propres préférences
DO $$ BEGIN
  CREATE POLICY "Users can delete own preferences" ON user_preferences
    FOR DELETE USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
