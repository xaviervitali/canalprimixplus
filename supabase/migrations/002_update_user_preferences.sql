-- Ajout des colonnes manquantes à user_preferences
ALTER TABLE user_preferences
  ADD COLUMN IF NOT EXISTS "monetizationTypes" TEXT[] DEFAULT '{"flatrate"}',
  ADD COLUMN IF NOT EXISTS "hideWatched" BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS certification TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS sort TEXT DEFAULT 'popularity.desc';
