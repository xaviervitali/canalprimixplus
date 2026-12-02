import { StyleSheet, ActivityIndicator, FlatList, useWindowDimensions } from 'react-native';
import { useContext, useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'expo-router';

import { Text, View } from '@/components/Themed';
import { fetchMoviesByProviders, fetchGenres } from '@/services/tmdbService';
import CardFilm from '@/components/CardFilm';
import { UserContext } from '@/contexts/UserContext';

const genreMap: Record<number, string> = {};
const CARD_MARGIN = 8;
const CARD_GAP = 12;

export default function TabOneScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const context = useContext(UserContext);
  const { preferences, isLoadingPreferences, watchedItems, hiddenItems } = context;

  const [movies, setMovies] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [genresLoaded, setGenresLoaded] = useState(false);
  const pageRef = useRef(1);
  const isFetchingRef = useRef(false);

  // Calcul responsive des colonnes et largeur des cartes
  const containerWidth = Math.min(width, 900);
  const NUM_COLUMNS = width > 900 ? 4 : width > 600 ? 3 : 2;
  const totalGaps = (NUM_COLUMNS - 1) * CARD_GAP + CARD_MARGIN * 2;
  const CARD_WIDTH = (containerWidth - totalGaps) / NUM_COLUMNS;

  useEffect(() => {
    const loadGenres = async () => {
      const genres = await fetchGenres();
      genres.forEach((g) => { genreMap[g.id] = g.name; });
      setGenresLoaded(true);
    };
    loadGenres();
  }, []);

  const loadMovies = useCallback(async (pageIndex: number, reset: boolean) => {
    if (!preferences || isFetchingRef.current) return;
    isFetchingRef.current = true;

    if (reset) setLoading(true);
    else setLoadingMore(true);

    const { results, total_pages } = await fetchMoviesByProviders(
      preferences.providers,
      preferences.genres,
      pageIndex,
      {
        monetizationTypes: preferences.monetizationTypes,
        certification: preferences.certification ?? '',
        sort: preferences.sort ?? 'popularity.desc',
      }
    );

    const watchedMovieIds = new Set(
      watchedItems.filter((w) => w.type === 'movie').map((w) => w.id)
    );
    const hiddenMovieIds = new Set(
      hiddenItems.filter((h) => h.type === 'movie').map((h) => h.id)
    );
    const filtered = results.filter((m: any) => {
      if (preferences.hideIgnored && hiddenMovieIds.has(m.id)) return false;
      if (preferences.hideWatched && watchedMovieIds.has(m.id)) return false;
      return true;
    });

    if (reset) {
      setMovies(filtered);
    } else {
      setMovies((prev) => [...prev, ...filtered]);
    }

    setHasMore(pageIndex < total_pages);
    if (reset) setLoading(false);
    else setLoadingMore(false);
    isFetchingRef.current = false;
  }, [preferences, watchedItems]);

  // Reset et rechargement quand les préférences changent
  useEffect(() => {
    if (isLoadingPreferences || !genresLoaded || !preferences) return;
    pageRef.current = 1;
    setHasMore(true);
    loadMovies(1, true);
  }, [preferences, isLoadingPreferences, genresLoaded]);

  const handleEndReached = () => {
    if (!hasMore || isFetchingRef.current) return;
    const nextPage = pageRef.current + 1;
    pageRef.current = nextPage;
    loadMovies(nextPage, false);
  };

  const getGenreNames = (genreIds: number[]): string[] => {
    return genreIds
      .map((id) => genreMap[id])
      .filter((name) => name !== undefined);
  };

  const handleMoviePress = (movieId: number) => {
    router.push(`/movie/${movieId}`);
  };

  if (loading || isLoadingPreferences || !genresLoaded) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2f95dc" />
        <Text style={styles.loadingText}>Chargement des films...</Text>
      </View>
    );
  }

  if (!preferences || (!preferences.genres?.length && !preferences.providers?.length)) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyTitle}>Bienvenue !</Text>
        <Text style={styles.emptyText}>
          Va dans l'onglet "Préférences" pour sélectionner tes genres et services de streaming préférés.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={movies}
        keyExtractor={(item) => item.id.toString()}
        numColumns={NUM_COLUMNS}
        key={NUM_COLUMNS}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.5}
        contentContainerStyle={[
          styles.listContent,
          { maxWidth: containerWidth, alignSelf: 'center' },
        ]}
        columnWrapperStyle={NUM_COLUMNS > 1 ? styles.row : undefined}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            <Text style={styles.sectionTitle}>Films pour toi</Text>
            <Text style={styles.disclaimer}>⚠ Disponibilités issues de TMDB, peuvent ne pas être à jour.</Text>
          </View>
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footer}>
              <ActivityIndicator size="small" color="#2f95dc" />
            </View>
          ) : null
        }
        renderItem={({ item }) => {
          const watched = watchedItems.find((w) => w.id === item.id && w.type === 'movie');
          return (
            <CardFilm
              title={item.title}
              poster={`https://image.tmdb.org/t/p/w500${item.poster_path}`}
              rating={item.vote_average}
              genres={getGenreNames(item.genre_ids || [])}
              width={CARD_WIDTH}
              onPress={() => handleMoviePress(item.id)}
              style={{ marginBottom: CARD_GAP }}
              badge={watched ? '✓ Vu' : undefined}
              badgeColor="#2f95dc"
              userRating={watched?.rating}
            />
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    width: '100%',
    paddingHorizontal: CARD_MARGIN,
    paddingBottom: 20,
  },
  row: {
    justifyContent: 'space-between',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    opacity: 0.7,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    paddingTop: 16,
    paddingBottom: 4,
  },
  disclaimer: {
    fontSize: 11,
    color: '#666',
    paddingBottom: 12,
    fontStyle: 'italic',
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 16,
    textAlign: 'center',
    opacity: 0.7,
    paddingHorizontal: 20,
  },
  footer: {
    paddingVertical: 16,
    alignItems: 'center',
  },
});
