import { useEffect, useState, useContext } from 'react';
import {
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Dimensions,
  FlatList,
  TouchableOpacity,
  Linking,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text, View } from '@/components/Themed';
import { fetchMovieDetails, MovieDetails, VideoResult } from '@/services/tmdbService';
import { UserContext } from '@/contexts/UserContext';

const PROVIDER_LINKS: Record<number, { web: string; search: (title: string) => string }> = {
  8:    { web: 'https://www.netflix.com',       search: (t) => `https://www.netflix.com/search?q=${encodeURIComponent(t)}` },
  119:  { web: 'https://www.primevideo.com',    search: (t) => `https://www.primevideo.com/search?phrase=${encodeURIComponent(t)}` },
  337:  { web: 'https://www.disneyplus.com',    search: (t) => `https://www.disneyplus.com/search?q=${encodeURIComponent(t)}` },
  350:  { web: 'https://tv.apple.com',          search: (t) => `https://tv.apple.com/search?term=${encodeURIComponent(t)}` },
  381:  { web: 'https://www.canalplus.com',     search: (t) => `https://www.canalplus.com/recherche/?q=${encodeURIComponent(t)}` },
  56:   { web: 'https://www.ocs.fr',            search: (t) => `https://www.ocs.fr/recherche?query=${encodeURIComponent(t)}` },
  531:  { web: 'https://www.paramountplus.com', search: (t) => `https://www.paramountplus.com/search/?q=${encodeURIComponent(t)}` },
  283:  { web: 'https://www.crunchyroll.com',   search: (t) => `https://www.crunchyroll.com/search?q=${encodeURIComponent(t)}` },
  415:  { web: 'https://animedigitalnetwork.fr',search: (t) => `https://animedigitalnetwork.fr/recherche?q=${encodeURIComponent(t)}` },
  1899: { web: 'https://www.mycanal.fr',        search: (t) => `https://www.mycanal.fr/recherche?q=${encodeURIComponent(t)}` },
};

const { width } = Dimensions.get('window');
const BACKDROP_HEIGHT = 220;
const POSTER_WIDTH = 120;
const POSTER_HEIGHT = POSTER_WIDTH * 1.5;
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

function StarRating({ rating, onRate }: { rating?: number; onRate: (r: number) => void }) {
  return (
    <View style={starStyles.row}>
      {[1, 2, 3, 4, 5].map((star) => (
        <TouchableOpacity key={star} onPress={() => onRate(star)} activeOpacity={0.7}>
          <Text style={[starStyles.star, star <= (rating ?? 0) && starStyles.starFilled]}>
            ★
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const starStyles = StyleSheet.create({
  row: { flexDirection: 'row', marginTop: 8 },
  star: { fontSize: 28, color: '#444', marginRight: 4 },
  starFilled: { color: '#f5c518' },
});

export default function MovieDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addWatched, removeWatched, getWatched, addHidden, removeHidden, isHidden } = useContext(UserContext);

  const [movie, setMovie] = useState<MovieDetails | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) loadMovie(parseInt(id));
  }, [id]);

  const loadMovie = async (movieId: number) => {
    setLoading(true);
    const data = await fetchMovieDetails(movieId);
    setMovie(data);
    setLoading(false);
  };

  const formatRuntime = (minutes: number) => {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${h}h ${m}min`;
  };

  const getYear = (date: string) => (date ? new Date(date).getFullYear() : '');

  const director = movie?.credits?.crew?.find((c) => c.job === 'Director');
  const cast = movie?.credits?.cast?.slice(0, 15) || [];

  // Merge tous les types de dispo (flatrate, free, ads, rent, buy) sans doublons
  const PROVIDER_TYPE_LABELS: Record<string, { label: string; color: string }> = {
    flatrate: { label: 'Abo', color: '#2f95dc' },
    free:     { label: 'Gratuit', color: '#4caf50' },
    ads:      { label: 'Pub', color: '#f5a623' },
    rent:     { label: 'Location', color: '#ff9800' },
    buy:      { label: 'Achat', color: '#9e9e9e' },
  };
  const FR = movie?.watch_providers?.FR ?? {};
  const providerTypeOrder = ['flatrate', 'free', 'ads', 'rent', 'buy'] as const;
  const seenIds = new Set<number>();
  const providers: Array<{ provider_id: number; provider_name: string; logo_path: string; accessType: string }> = [];
  for (const type of providerTypeOrder) {
    for (const p of (FR[type] ?? [])) {
      if (!seenIds.has(p.provider_id)) {
        seenIds.add(p.provider_id);
        providers.push({ ...p, accessType: type });
      }
    }
  }

  const movieId = movie?.id ?? 0;
  const watched = getWatched(movieId, 'movie');

  const handleToggleWatched = () => {
    if (watched) {
      removeWatched(movieId, 'movie');
    } else {
      addWatched(movieId, 'movie');
    }
  };

  const handleHide = () => {
    addHidden(movieId, 'movie', movie?.title);
    router.back();
  };

  const handleRate = (rating: number) => {
    if (watched?.rating === rating) {
      addWatched(movieId, 'movie', undefined);
    } else {
      addWatched(movieId, 'movie', rating);
    }
  };

  const openProvider = (providerId: number, providerName: string) => {
    const providerConfig = PROVIDER_LINKS[providerId];
    const movieTitle = movie?.title || '';
    const url = providerConfig
      ? providerConfig.search(movieTitle)
      : `https://www.google.com/search?q=${encodeURIComponent(`${movieTitle} ${providerName}`)}`;
    Linking.openURL(url).catch(() => {
      if (providerConfig) Linking.openURL(providerConfig.web);
    });
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2f95dc" />
        <Text style={styles.loadingText}>Chargement...</Text>
      </View>
    );
  }

  if (!movie) {
    return (
      <View style={styles.centered}>
        <Text>Film non trouvé</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Backdrop */}
        <View style={styles.backdropContainer}>
          {movie.backdrop_path ? (
            <Image source={{ uri: `${TMDB_IMAGE_BASE}/w780${movie.backdrop_path}` }} style={styles.backdrop} resizeMode="cover" />
          ) : (
            <View style={[styles.backdrop, styles.placeholderBackdrop]} />
          )}
          <View style={styles.backdropOverlay} />
          {/* Bouton retour custom */}
          <TouchableOpacity
            style={[styles.backButton, { top: insets.top + 8 }]}
            onPress={() => router.back()}
            activeOpacity={0.7}
          >
            <Text style={styles.backButtonText}>‹</Text>
          </TouchableOpacity>
        </View>

        {/* Header */}
        <View style={styles.headerContainer}>
          <Image source={{ uri: `${TMDB_IMAGE_BASE}/w342${movie.poster_path}` }} style={styles.poster} resizeMode="cover" />
          <View style={styles.headerInfo}>
            <Text style={styles.title}>{movie.title}</Text>
            <View style={styles.metaRow}>
              <Text style={styles.year}>{getYear(movie.release_date)}</Text>
              {movie.runtime > 0 && (
                <>
                  <Text style={styles.metaSeparator}>•</Text>
                  <Text style={styles.runtime}>{formatRuntime(movie.runtime)}</Text>
                </>
              )}
            </View>
            <View style={styles.ratingRow}>
              <Text style={styles.ratingStar}>★</Text>
              <Text style={styles.ratingValue}>{movie.vote_average.toFixed(1)}</Text>
              <Text style={styles.voteCount}>({movie.vote_count} votes)</Text>
            </View>
          </View>
        </View>

        {/* Genres */}
        <View style={styles.section}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {movie.genres.map((genre) => (
              <View key={genre.id} style={styles.genreTag}>
                <Text style={styles.genreText}>{genre.name}</Text>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* Providers */}
        {providers.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Regarder sur</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {providers.map((provider) => {
                const typeInfo = PROVIDER_TYPE_LABELS[provider.accessType];
                return (
                  <TouchableOpacity key={provider.provider_id} style={styles.providerItem} onPress={() => openProvider(provider.provider_id, provider.provider_name)} activeOpacity={0.7}>
                    <Image source={{ uri: `${TMDB_IMAGE_BASE}/w92${provider.logo_path}` }} style={styles.providerLogo} />
                    <View style={[styles.typeBadge, { backgroundColor: typeInfo.color }]}>
                      <Text style={styles.typeBadgeText}>{typeInfo.label}</Text>
                    </View>
                    <Text style={styles.providerName} numberOfLines={1}>{provider.provider_name}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Bandes annonces */}
        {(() => {
          const trailers = (movie.videos?.results ?? []).filter(
            (v: VideoResult) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser')
          );
          if (!trailers.length) return null;
          return (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Bandes annonces</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {trailers.map((v: VideoResult) => (
                  <TouchableOpacity
                    key={v.id}
                    style={styles.trailerItem}
                    onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${v.key}`)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.trailerThumbContainer}>
                      <Image
                        source={{ uri: `https://img.youtube.com/vi/${v.key}/hqdefault.jpg` }}
                        style={styles.trailerThumb}
                        resizeMode="cover"
                      />
                      <View style={styles.trailerPlayOverlay}>
                        <Text style={styles.trailerPlayIcon}>▶</Text>
                      </View>
                    </View>
                    <Text style={styles.trailerName} numberOfLines={2}>{v.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          );
        })()}

        {/* Mon avis */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Mon avis</Text>
          <TouchableOpacity
            style={[styles.watchedButton, watched && styles.watchedButtonActive]}
            onPress={handleToggleWatched}
            activeOpacity={0.7}
          >
            <Text style={[styles.watchedButtonText, watched && styles.watchedButtonTextActive]}>
              {watched
                ? `✓ Vu le ${new Date(watched.watchedAt).toLocaleDateString('fr-FR')}`
                : '+ Marquer comme vu'}
            </Text>
          </TouchableOpacity>
          {watched && (
            <StarRating rating={watched.rating} onRate={handleRate} />
          )}
          {!isHidden(movieId, 'movie') && (
            <TouchableOpacity style={styles.hideButton} onPress={handleHide} activeOpacity={0.7}>
              <Text style={styles.hideButtonText}>🚫 Ne plus afficher</Text>
            </TouchableOpacity>
          )}
          {isHidden(movieId, 'movie') && (
            <TouchableOpacity
              style={styles.unblockButton}
              onPress={() => removeHidden(movieId, 'movie')}
              activeOpacity={0.7}
            >
              <Text style={styles.unblockButtonText}>✓ Retirer des masqués</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Synopsis */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Synopsis</Text>
          <Text style={styles.overview}>{movie.overview || 'Aucun synopsis disponible.'}</Text>
        </View>

        {/* Réalisateur */}
        {director && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Réalisateur</Text>
            <TouchableOpacity onPress={() => router.push(`/person/${director.id}`)} activeOpacity={0.7}>
              <Text style={styles.directorName}>{director.name} →</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Casting */}
        {cast.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Casting</Text>
            <FlatList
              horizontal
              data={cast}
              keyExtractor={(item) => item.id.toString()}
              showsHorizontalScrollIndicator={false}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.castItem} onPress={() => router.push(`/person/${item.id}`)} activeOpacity={0.7}>
                  {item.profile_path ? (
                    <Image source={{ uri: `${TMDB_IMAGE_BASE}/w185${item.profile_path}` }} style={styles.castPhoto} />
                  ) : (
                    <View style={[styles.castPhoto, styles.castPhotoPlaceholder]}>
                      <Text style={styles.castPhotoPlaceholderText}>{item.name.charAt(0)}</Text>
                    </View>
                  )}
                  <Text style={styles.castName} numberOfLines={2}>{item.name}</Text>
                  <Text style={styles.castCharacter} numberOfLines={1}>{item.character}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        )}

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backButton: { position: 'absolute', left: 12, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  backButtonText: { color: '#fff', fontSize: 28, lineHeight: 32, marginLeft: -2 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 16, opacity: 0.7 },
  backdropContainer: { position: 'relative' },
  backdrop: { width, height: BACKDROP_HEIGHT },
  placeholderBackdrop: { backgroundColor: '#333' },
  backdropOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  headerContainer: { flexDirection: 'row', marginTop: -60, paddingHorizontal: 16, marginBottom: 16 },
  poster: { width: POSTER_WIDTH, height: POSTER_HEIGHT, borderRadius: 12, backgroundColor: '#333' },
  headerInfo: { flex: 1, marginLeft: 16, marginTop: 70 },
  title: { fontSize: 20, fontWeight: 'bold', color: '#fff', marginBottom: 8 },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  year: { fontSize: 14, color: '#aaa' },
  metaSeparator: { marginHorizontal: 8, color: '#666' },
  runtime: { fontSize: 14, color: '#aaa' },
  ratingRow: { flexDirection: 'row', alignItems: 'center' },
  ratingStar: { fontSize: 18, color: '#f5c518', marginRight: 4 },
  ratingValue: { fontSize: 16, fontWeight: 'bold', color: '#fff', marginRight: 6 },
  voteCount: { fontSize: 12, color: '#888' },
  section: { paddingHorizontal: 16, marginBottom: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '600', marginBottom: 12 },
  genreTag: { backgroundColor: '#2f95dc', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, marginRight: 8 },
  genreText: { fontSize: 13, color: '#fff', fontWeight: '500' },
  providerItem: { alignItems: 'center', marginRight: 16, width: 70, position: 'relative' },
  providerLogo: { width: 56, height: 56, borderRadius: 12, marginBottom: 6 },
  providerName: { fontSize: 11, color: '#aaa', textAlign: 'center' },
  typeBadge: { borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2, marginTop: 4, alignSelf: 'center' },
  typeBadgeText: { color: '#fff', fontSize: 9, fontWeight: '700' },
  watchedButton: { borderWidth: 1.5, borderColor: '#555', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 16, alignSelf: 'flex-start' },
  watchedButtonActive: { borderColor: '#2f95dc', backgroundColor: 'rgba(47,149,220,0.12)' },
  watchedButtonText: { fontSize: 14, color: '#888', fontWeight: '600' },
  watchedButtonTextActive: { color: '#2f95dc' },
  hideButton: { marginTop: 12, borderWidth: 1.5, borderColor: '#e53935', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 16, alignSelf: 'flex-start' },
  hideButtonText: { fontSize: 13, color: '#e53935', fontWeight: '600' },
  unblockButton: { marginTop: 12, borderWidth: 1.5, borderColor: '#2f95dc', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 16, alignSelf: 'flex-start' },
  unblockButtonText: { fontSize: 13, color: '#2f95dc', fontWeight: '600' },
  overview: { fontSize: 15, lineHeight: 24, color: '#ccc' },
  directorName: { fontSize: 16, color: '#2f95dc', fontWeight: '500' },
  castItem: { width: 90, marginRight: 12, alignItems: 'center' },
  castPhoto: { width: 70, height: 70, borderRadius: 35, marginBottom: 8, backgroundColor: '#333' },
  castPhotoPlaceholder: { justifyContent: 'center', alignItems: 'center' },
  castPhotoPlaceholderText: { fontSize: 24, color: '#666', fontWeight: 'bold' },
  castName: { fontSize: 12, fontWeight: '600',  textAlign: 'center' },
  castCharacter: { fontSize: 11, color: '#888', textAlign: 'center' },
  bottomSpacer: { height: 40 },
  trailerItem: { width: 200, marginRight: 12 },
  trailerThumbContainer: { position: 'relative', width: 200, height: 112, borderRadius: 10, overflow: 'hidden', backgroundColor: '#222' },
  trailerThumb: { width: 200, height: 112 },
  trailerPlayOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.3)' },
  trailerPlayIcon: { fontSize: 36, color: '#fff' },
  trailerName: { fontSize: 12, color: '#aaa', marginTop: 6, lineHeight: 16 },
});
