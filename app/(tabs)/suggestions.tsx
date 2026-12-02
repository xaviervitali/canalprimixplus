import { useContext, useEffect, useState, useCallback } from 'react';
import {
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Image,
  TouchableOpacity,
  useColorScheme,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Text, View } from '@/components/Themed';
import { fetchMoviesByProviders, fetchTVSeriesByProviders } from '@/services/tmdbService';
import { UserContext } from '@/contexts/UserContext';

export default function SuggestionsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const colorScheme = useColorScheme();
  const isDark = colorScheme !== 'light';
  const { preferences, watchedItems, hiddenItems, removeHidden } = useContext(UserContext);

  const [moviePool, setMoviePool] = useState<any[]>([]);
  const [seriePool, setSeriePool] = useState<any[]>([]);
  const [movieIndex, setMovieIndex] = useState(0);
  const [serieIndex, setSerieIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  const posterWidth = Math.min(width - 32, 360);
  const posterHeight = posterWidth * 1.5;

  const filterPool = useCallback(
    (items: any[], type: 'movie' | 'serie') => {
      const hiddenIds = new Set(hiddenItems.filter((h) => h.type === type).map((h) => h.id));
      return items.filter((item) => {
        if (preferences?.hideIgnored && hiddenIds.has(item.id)) return false;
        if (preferences?.hideWatched && watchedItems.some((w) => w.id === item.id && w.type === type)) return false;
        return true;
      });
    },
    [hiddenItems, watchedItems, preferences]
  );

  const loadPools = useCallback(async () => {
    if (!preferences) return;
    setLoading(true);
    try {
      // Fetch 3 pages for variety, pick random start index
      const [mp1, mp2, mp3, sp1, sp2, sp3] = await Promise.all([
        fetchMoviesByProviders(preferences.providers, preferences.genres, 1, {
          monetizationTypes: preferences.monetizationTypes,
          sort: preferences.sort ?? 'popularity.desc',
        }),
        fetchMoviesByProviders(preferences.providers, preferences.genres, 2, {
          monetizationTypes: preferences.monetizationTypes,
          sort: preferences.sort ?? 'popularity.desc',
        }),
        fetchMoviesByProviders(preferences.providers, preferences.genres, 3, {
          monetizationTypes: preferences.monetizationTypes,
          sort: preferences.sort ?? 'popularity.desc',
        }),
        fetchTVSeriesByProviders(preferences.providers, preferences.genres, 1, {
          monetizationTypes: preferences.monetizationTypes,
          sort: preferences.sort ?? 'popularity.desc',
        }),
        fetchTVSeriesByProviders(preferences.providers, preferences.genres, 2, {
          monetizationTypes: preferences.monetizationTypes,
          sort: preferences.sort ?? 'popularity.desc',
        }),
        fetchTVSeriesByProviders(preferences.providers, preferences.genres, 3, {
          monetizationTypes: preferences.monetizationTypes,
          sort: preferences.sort ?? 'popularity.desc',
        }),
      ]);

      const movies = filterPool(
        [...mp1.results, ...mp2.results, ...mp3.results],
        'movie'
      );
      const series = filterPool(
        [...sp1.results, ...sp2.results, ...sp3.results],
        'serie'
      );

      setMoviePool(movies);
      setSeriePool(series);
      // Start at a random position
      setMovieIndex(movies.length > 0 ? Math.floor(Math.random() * movies.length) : 0);
      setSerieIndex(series.length > 0 ? Math.floor(Math.random() * series.length) : 0);
    } catch (e) {
      console.error('Erreur chargement suggestions:', e);
    } finally {
      setLoading(false);
    }
  }, [preferences, filterPool]);

  useEffect(() => {
    loadPools();
  }, [preferences]);

  const nextMovie = () => {
    setMovieIndex((i) => (moviePool.length > 0 ? (i + 1) % moviePool.length : 0));
  };

  const nextSerie = () => {
    setSerieIndex((i) => (seriePool.length > 0 ? (i + 1) % seriePool.length : 0));
  };

  const currentMovie = moviePool[movieIndex];
  const currentSerie = seriePool[serieIndex];

  const cardBg = isDark ? '#1a1a1a' : '#f5f5f5';
  const subColor = isDark ? '#aaa' : '#555';

  const hasPrefs = preferences && (preferences.genres?.length || preferences.providers?.length);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Suggestions */}
      {!hasPrefs ? (
        <View style={styles.inlineEmpty}>
          <Text style={styles.emptyTitle}>Aucune préférence</Text>
          <Text style={[styles.emptyText, { color: subColor }]}>
            Configure tes genres et plateformes dans les Préférences.
          </Text>
        </View>
      ) : loading ? (
        <View style={styles.inlineEmpty}>
          <ActivityIndicator size="large" color="#2f95dc" />
          <Text style={[styles.loadingText, { color: subColor }]}>Recherche en cours…</Text>
        </View>
      ) : (
        <>
          {/* Film */}
          <Text style={styles.sectionTitle}>Un film pour toi</Text>
          {currentMovie ? (
            <SuggestionCard
              item={currentMovie}
              type="movie"
              posterWidth={posterWidth}
              posterHeight={posterHeight}
              cardBg={cardBg}
              subColor={subColor}
              onPress={() => router.push(`/movie/${currentMovie.id}`)}
              onNext={nextMovie}
              isDark={isDark}
            />
          ) : (
            <Text style={[styles.emptyText, { color: subColor }]}>Aucun film disponible.</Text>
          )}

          {/* Série */}
          <Text style={[styles.sectionTitle, { marginTop: 28 }]}>Une série pour toi</Text>
          {currentSerie ? (
            <SuggestionCard
              item={currentSerie}
              type="serie"
              posterWidth={posterWidth}
              posterHeight={posterHeight}
              cardBg={cardBg}
              subColor={subColor}
              onPress={() => router.push(`/serie/${currentSerie.id}`)}
              onNext={nextSerie}
              isDark={isDark}
            />
          ) : (
            <Text style={[styles.emptyText, { color: subColor }]}>Aucune série disponible.</Text>
          )}
        </>
      )}

      {/* Masqués */}
      {hiddenItems.length > 0 && (
        <>
          <Text style={[styles.sectionTitle, { marginTop: 36 }]}>Masqués</Text>
          {hiddenItems.map((item) => (
            <View key={`${item.type}-${item.id}`} style={[styles.hiddenRow, { borderColor: isDark ? '#333' : '#ddd' }]}>
              <View style={styles.hiddenInfo}>
                <Text style={[styles.hiddenType, { color: subColor }]}>
                  {item.type === 'movie' ? 'Film' : 'Série'}
                </Text>
                <Text style={styles.hiddenTitle} numberOfLines={1}>
                  {item.title ?? `#${item.id}`}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.unblockButton}
                onPress={() => removeHidden(item.id, item.type)}
                activeOpacity={0.7}
              >
                <Text style={styles.unblockButtonText}>Débloquer</Text>
              </TouchableOpacity>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

interface SuggestionCardProps {
  item: any;
  type: 'movie' | 'serie';
  posterWidth: number;
  posterHeight: number;
  cardBg: string;
  subColor: string;
  isDark: boolean;
  onPress: () => void;
  onNext: () => void;
}

function SuggestionCard({
  item,
  posterWidth,
  posterHeight,
  cardBg,
  subColor,
  isDark,
  onPress,
  onNext,
}: SuggestionCardProps) {
  const title = item.title ?? item.name ?? '';
  const year = item.release_date ?? item.first_air_date
    ? new Date(item.release_date ?? item.first_air_date).getFullYear()
    : null;

  return (
    <View style={[styles.card, { backgroundColor: cardBg }]}>
      <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
        {item.poster_path ? (
          <Image
            source={{ uri: `https://image.tmdb.org/t/p/w500${item.poster_path}` }}
            style={[styles.poster, { width: posterWidth, height: posterHeight }]}
          />
        ) : (
          <View style={[styles.posterPlaceholder, { width: posterWidth, height: posterHeight, backgroundColor: isDark ? '#333' : '#ddd' }]}>
            <Text style={{ fontSize: 48 }}>🎬</Text>
          </View>
        )}
      </TouchableOpacity>

      <View style={[styles.cardInfo, { backgroundColor: cardBg }]}>
        <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
          <Text style={styles.cardTitle} numberOfLines={2}>{title}</Text>
          <View style={styles.cardMeta}>
            {item.vote_average > 0 && (
              <Text style={styles.cardRating}>★ {item.vote_average.toFixed(1)}</Text>
            )}
            {year && <Text style={[styles.cardYear, { color: subColor }]}>{year}</Text>}
          </View>
          {item.overview ? (
            <Text style={[styles.cardOverview, { color: subColor }]} numberOfLines={3}>
              {item.overview}
            </Text>
          ) : null}
        </TouchableOpacity>

        <TouchableOpacity style={styles.nextButton} onPress={onNext} activeOpacity={0.7}>
          <Text style={styles.nextButtonText}>Nouvelle suggestion →</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  inlineEmpty: { alignItems: 'center', paddingVertical: 40 },
  loadingText: { marginTop: 12, fontSize: 15 },
  sectionTitle: { fontSize: 20, fontWeight: '700', marginBottom: 12 },
  emptyTitle: { fontSize: 20, fontWeight: '700', marginBottom: 8 },
  emptyText: { fontSize: 15, textAlign: 'center' },
  card: { borderRadius: 14, overflow: 'hidden' },
  poster: { borderRadius: 0 },
  posterPlaceholder: { justifyContent: 'center', alignItems: 'center' },
  cardInfo: { padding: 14 },
  cardTitle: { fontSize: 18, fontWeight: '700', marginBottom: 4 },
  cardMeta: { flexDirection: 'row', gap: 10, marginBottom: 6 },
  cardRating: { fontSize: 14, color: '#f5c518', fontWeight: '600' },
  cardYear: { fontSize: 14 },
  cardOverview: { fontSize: 13, lineHeight: 19, marginBottom: 14 },
  nextButton: {
    backgroundColor: '#2f95dc',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 4,
  },
  nextButtonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  hiddenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
  },
  hiddenInfo: { flex: 1, marginRight: 12 },
  hiddenType: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase', marginBottom: 2 },
  hiddenTitle: { fontSize: 15, fontWeight: '500' },
  unblockButton: {
    borderWidth: 1.5,
    borderColor: '#2f95dc',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  unblockButtonText: { color: '#2f95dc', fontWeight: '600', fontSize: 13 },
});
