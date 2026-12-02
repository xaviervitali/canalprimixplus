import { useState, useEffect, useRef, useCallback } from 'react';
import {
  StyleSheet,
  TextInput,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  useWindowDimensions,
  useColorScheme,
  ScrollView,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Text, View } from '@/components/Themed';
import { searchMovies, searchTVShows, fetchGenres, fetchTVGenres, Genre } from '@/services/tmdbService';

const CARD_MARGIN = 8;
const CARD_GAP = 12;
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

type MediaType = 'both' | 'movie' | 'serie';

interface SearchFilters {
  type: MediaType;
  genreIds: number[];
  yearFrom?: number;
  yearTo?: number;
  minRating?: number;
}

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: 40 }, (_, i) => CURRENT_YEAR - i);
const RATING_OPTIONS = [6, 7, 8, 9];

export default function SearchScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<SearchFilters>({ type: 'both', genreIds: [] });
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [showFilters, setShowFilters] = useState(false);

  const pageRef = useRef(1);
  const isFetchingRef = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const colorScheme = useColorScheme();
  const isDark = colorScheme !== 'light';
  const chipStyle = { backgroundColor: isDark ? '#1a1a1a' : '#f0f0f0', borderColor: isDark ? '#333' : '#ccc' };
  const chipTextStyle = { color: isDark ? '#aaa' : '#555' };

  const containerWidth = Math.min(width, 900);
  const NUM_COLUMNS = width > 900 ? 4 : width > 600 ? 3 : 2;
  const totalGaps = (NUM_COLUMNS - 1) * CARD_GAP + CARD_MARGIN * 2;
  const CARD_WIDTH = (containerWidth - totalGaps) / NUM_COLUMNS;

  // Charger les genres (fusion film + série, dédupliqués)
  useEffect(() => {
    Promise.all([fetchGenres(), fetchTVGenres()]).then(([movieG, tvG]) => {
      const merged = [...movieG];
      tvG.forEach((g) => { if (!merged.find((m) => m.id === g.id)) merged.push(g); });
      merged.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
      setGenres(merged);
    });
  }, []);

  const doSearch = useCallback(async (q: string, f: SearchFilters, page: number, reset: boolean) => {
    if (!q.trim() || isFetchingRef.current) return;
    isFetchingRef.current = true;

    if (reset) setLoading(true);
    else setLoadingMore(true);

    const apiFilters = {
      genreIds: f.genreIds.length ? f.genreIds : undefined,
      yearFrom: f.yearFrom,
      yearTo: f.yearTo,
      minRating: f.minRating,
    };

    let combined: any[] = [];
    let maxPages = 1;

    if (f.type === 'movie' || f.type === 'both') {
      const { results: movies, total_pages: tp } = await searchMovies(q, page, apiFilters);
      combined.push(...movies.map((m: any) => ({ ...m, _type: 'movie' })));
      maxPages = Math.max(maxPages, tp);
    }
    if (f.type === 'serie' || f.type === 'both') {
      const { results: shows, total_pages: tp } = await searchTVShows(q, page, apiFilters);
      combined.push(...shows.map((s: any) => ({ ...s, _type: 'serie' })));
      maxPages = Math.max(maxPages, tp);
    }

    // Trier par popularité
    combined.sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));

    if (reset) setResults(combined);
    else setResults((prev) => [...prev, ...combined]);

    setHasMore(page < maxPages);
    if (reset) setLoading(false);
    else setLoadingMore(false);
    isFetchingRef.current = false;
  }, []);

  // Debounce sur la saisie
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setResults([]);
      setHasMore(false);
      return;
    }
    debounceRef.current = setTimeout(() => {
      pageRef.current = 1;
      doSearch(query, filters, 1, true);
    }, 500);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query, filters]);

  const handleEndReached = () => {
    if (!hasMore || isFetchingRef.current || !query.trim()) return;
    const next = pageRef.current + 1;
    pageRef.current = next;
    doSearch(query, filters, next, false);
  };

  const toggleGenre = (id: number) => {
    setFilters((f) => ({
      ...f,
      genreIds: f.genreIds.includes(id) ? f.genreIds.filter((g) => g !== id) : [...f.genreIds, id],
    }));
  };

  const activeFiltersCount = [
    filters.type !== 'both',
    filters.genreIds.length > 0,
    !!filters.yearFrom,
    !!filters.yearTo,
    !!filters.minRating,
  ].filter(Boolean).length;

  return (
    <View style={styles.container}>
      {/* Barre de recherche */}
      <View style={styles.searchBar}>
        <TextInput
          style={[styles.input, { color: isDark ? '#fff' : '#111', backgroundColor: isDark ? '#1a1a1a' : '#f5f5f5', borderColor: isDark ? '#333' : '#ccc' }]}
          placeholder="Titre, acteur, réalisateur..."
          placeholderTextColor={isDark ? '#666' : '#999'}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        <TouchableOpacity
          style={[styles.filterButton, activeFiltersCount > 0 && styles.filterButtonActive, { borderColor: isDark ? '#333' : '#ccc' }]}
          onPress={() => setShowFilters((v) => !v)}
          activeOpacity={0.7}
        >
          <Text style={[styles.filterButtonText, activeFiltersCount > 0 && styles.filterButtonTextActive]}>
            Filtres{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Panneau de filtres */}
      {showFilters && (
        <ScrollView style={[styles.filtersPanel, { borderBottomColor: isDark ? '#222' : '#ddd' }]} showsVerticalScrollIndicator={false}>
          {/* Type */}
          <Text style={styles.filterLabel}>Type</Text>
          <View style={styles.chipRow}>
            {(['both', 'movie', 'serie'] as MediaType[]).map((t) => (
              <TouchableOpacity
                key={t}
                style={[styles.chip, chipStyle, filters.type === t && styles.chipActive]}
                onPress={() => setFilters((f) => ({ ...f, type: t }))}
                activeOpacity={0.7}
              >
                <Text style={[styles.chipText, chipTextStyle, filters.type === t && styles.chipTextActive]}>
                  {t === 'both' ? 'Films & Séries' : t === 'movie' ? 'Films' : 'Séries'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Note minimale */}
          <Text style={styles.filterLabel}>Note minimum</Text>
          <View style={styles.chipRow}>
            {RATING_OPTIONS.map((r) => (
              <TouchableOpacity
                key={r}
                style={[styles.chip, chipStyle, filters.minRating === r && styles.chipActive]}
                onPress={() => setFilters((f) => ({ ...f, minRating: f.minRating === r ? undefined : r }))}
                activeOpacity={0.7}
              >
                <Text style={[styles.chipText, chipTextStyle, filters.minRating === r && styles.chipTextActive]}>
                  ★ {r}+
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Année de sortie */}
          <Text style={styles.filterLabel}>Année (de)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chipRow}>
              {YEAR_OPTIONS.map((y) => (
                <TouchableOpacity
                  key={y}
                  style={[styles.chip, chipStyle, filters.yearFrom === y && styles.chipActive]}
                  onPress={() => setFilters((f) => ({ ...f, yearFrom: f.yearFrom === y ? undefined : y }))}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.chipText, chipTextStyle, filters.yearFrom === y && styles.chipTextActive]}>{y}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          <Text style={styles.filterLabel}>Année (jusqu'à)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chipRow}>
              {YEAR_OPTIONS.map((y) => (
                <TouchableOpacity
                  key={y}
                  style={[styles.chip, chipStyle, filters.yearTo === y && styles.chipActive]}
                  onPress={() => setFilters((f) => ({ ...f, yearTo: f.yearTo === y ? undefined : y }))}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.chipText, chipTextStyle, filters.yearTo === y && styles.chipTextActive]}>{y}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          {/* Genres */}
          <Text style={styles.filterLabel}>Genres</Text>
          <View style={styles.chipRow}>
            {genres.map((g) => (
              <TouchableOpacity
                key={g.id}
                style={[styles.chip, chipStyle, filters.genreIds.includes(g.id) && styles.chipActive]}
                onPress={() => toggleGenre(g.id)}
                activeOpacity={0.7}
              >
                <Text style={[styles.chipText, chipTextStyle, filters.genreIds.includes(g.id) && styles.chipTextActive]}>
                  {g.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Reset */}
          {activeFiltersCount > 0 && (
            <TouchableOpacity
              style={styles.resetButton}
              onPress={() => setFilters({ type: 'both', genreIds: [] })}
              activeOpacity={0.7}
            >
              <Text style={styles.resetText}>Réinitialiser les filtres</Text>
            </TouchableOpacity>
          )}
          <View style={{ height: 16 }} />
        </ScrollView>
      )}

      {/* Résultats */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#2f95dc" />
        </View>
      ) : !query.trim() ? (
        <View style={styles.centered}>
          <Text style={styles.hint}>Recherchez un film, une série ou un acteur</Text>
        </View>
      ) : results.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.hint}>Aucun résultat pour « {query} »</Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => `${item._type}-${item.id}`}
          numColumns={NUM_COLUMNS}
          key={NUM_COLUMNS}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.5}
          contentContainerStyle={[styles.listContent, { maxWidth: containerWidth, alignSelf: 'center' }]}
          columnWrapperStyle={NUM_COLUMNS > 1 ? { justifyContent: 'space-between' } : undefined}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={loadingMore ? <ActivityIndicator style={{ marginVertical: 12 }} color="#2f95dc" /> : null}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.card, { width: CARD_WIDTH, marginBottom: CARD_GAP }]}
              onPress={() => router.push(item._type === 'movie' ? `/movie/${item.id}` : `/serie/${item.id}`)}
              activeOpacity={0.7}
            >
              {item.poster_path ? (
                <Image
                  source={{ uri: `${TMDB_IMAGE_BASE}/w342${item.poster_path}` }}
                  style={[styles.poster, { width: CARD_WIDTH, height: CARD_WIDTH * 1.5 }]}
                />
              ) : (
                <View style={[styles.posterPlaceholder, { width: CARD_WIDTH, height: CARD_WIDTH * 1.5 }]}>
                  <Text style={styles.posterPlaceholderText}>
                    {(item.title ?? item.name ?? '?').charAt(0)}
                  </Text>
                </View>
              )}
              {/* Badge type */}
              <View style={[styles.badge, item._type === 'movie' ? styles.badgeMovie : styles.badgeSerie]}>
                <Text style={styles.badgeText}>{item._type === 'movie' ? 'Film' : 'Série'}</Text>
              </View>
              <View style={styles.cardInfo}>
                <Text style={[styles.cardTitle, { color: isDark ? '#fff' : '#111' }]} numberOfLines={2}>{item.title ?? item.name}</Text>
                <View style={styles.cardMeta}>
                  {item.vote_average > 0 && (
                    <Text style={styles.cardRating}>★ {item.vote_average.toFixed(1)}</Text>
                  )}
                  {(item.release_date || item.first_air_date) && (
                    <Text style={styles.cardYear}>
                      {new Date(item.release_date ?? item.first_air_date).getFullYear()}
                    </Text>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchBar: { flexDirection: 'row', padding: 12, gap: 8 },
  input: {
    flex: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    borderWidth: 1,
  },
  filterButton: {
    // backgroundColor: '#1a1a1a',
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  filterButtonActive: { borderColor: '#2f95dc', backgroundColor: 'rgba(47,149,220,0.12)' },
  filterButtonText: { color: '#888', fontSize: 14, fontWeight: '600' },
  filterButtonTextActive: { color: '#2f95dc' },
  filtersPanel: {
    maxHeight: 320,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
    paddingHorizontal: 12,
  },
  filterLabel: { fontSize: 13, fontWeight: '600', color: '#888', marginTop: 12, marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#1a1a1a', borderWidth: 1, borderColor: '#333' },
  chipActive: { backgroundColor: 'rgba(47,149,220,0.15)', borderColor: '#2f95dc' },
  chipText: { fontSize: 13, color: '#aaa' },
  chipTextActive: { color: '#2f95dc', fontWeight: '600' },
  resetButton: { marginTop: 12, alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: '#e74c3c' },
  resetText: { color: '#e74c3c', fontSize: 13, fontWeight: '600' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  hint: { fontSize: 15, color: '#666', textAlign: 'center' },
  listContent: { paddingHorizontal: CARD_MARGIN, paddingBottom: 20, width: '100%' },
  card: { position: 'relative' },
  poster: { borderRadius: 10, backgroundColor: '#222' },
  posterPlaceholder: { borderRadius: 10, backgroundColor: '#222', justifyContent: 'center', alignItems: 'center' },
  posterPlaceholderText: { fontSize: 36, color: '#555', fontWeight: 'bold' },
  badge: { position: 'absolute', top: 6, left: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeMovie: { backgroundColor: 'rgba(47,149,220,0.85)' },
  badgeSerie: { backgroundColor: 'rgba(155,89,182,0.85)' },
  badgeText: { fontSize: 10, fontWeight: '700', color: '#fff' },
  cardInfo: { paddingTop: 6 },
  cardTitle: { fontSize: 12, fontWeight: '600', color: '#fff' },
  cardMeta: { flexDirection: 'row', gap: 8, marginTop: 2 },
  cardRating: { fontSize: 11, color: '#f5c518' },
  cardYear: { fontSize: 11, color: '#888' },
});
