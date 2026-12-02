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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text, View } from '@/components/Themed';
import { fetchTVSeriesDetails, fetchSeasonDetails, TVSeriesDetails, TVSeason, TVEpisode, VideoResult } from '@/services/tmdbService';
import { UserContext, InProgressSerie } from '@/contexts/UserContext';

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
          <Text style={[starStyles.star, star <= (rating ?? 0) && starStyles.starFilled]}>★</Text>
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

function SeasonRow({ season, seriesId }: { season: TVSeason; seriesId: number }) {
  const [expanded, setExpanded] = useState(false);
  const [episodes, setEpisodes] = useState<TVEpisode[]>([]);
  const [loadingEpisodes, setLoadingEpisodes] = useState(false);

  const handleToggle = async () => {
    if (!expanded && episodes.length === 0) {
      setLoadingEpisodes(true);
      const eps = await fetchSeasonDetails(seriesId, season.season_number);
      setEpisodes(eps);
      setLoadingEpisodes(false);
    }
    setExpanded((v) => !v);
  };

  const formatRuntime = (min: number | null) => {
    if (!min) return null;
    const h = Math.floor(min / 60);
    const m = min % 60;
    return h > 0 ? `${h}h${m > 0 ? ` ${m}min` : ''}` : `${m}min`;
  };

  return (
    <View style={seasonStyles.container}>
      <TouchableOpacity style={seasonStyles.header} onPress={handleToggle} activeOpacity={0.7}>
        {season.poster_path ? (
          <Image source={{ uri: `${TMDB_IMAGE_BASE}/w92${season.poster_path}` }} style={seasonStyles.poster} />
        ) : (
          <View style={[seasonStyles.poster, seasonStyles.posterPlaceholder]} />
        )}
        <View style={seasonStyles.info}>
          <Text style={seasonStyles.name}>{season.name}</Text>
          <Text style={seasonStyles.meta}>
            {season.episode_count} épisode{season.episode_count > 1 ? 's' : ''}
            {season.air_date ? ` · ${new Date(season.air_date).getFullYear()}` : ''}
          </Text>
          {season.overview ? (
            <Text style={seasonStyles.overview} numberOfLines={2}>{season.overview}</Text>
          ) : null}
        </View>
        <Text style={seasonStyles.chevron}>{expanded ? '▲' : '▼'}</Text>
      </TouchableOpacity>

      {expanded && (
        <View style={seasonStyles.episodesContainer}>
          {loadingEpisodes ? (
            <ActivityIndicator size="small" color="#2f95dc" style={{ marginVertical: 12 }} />
          ) : (
            episodes.map((ep) => (
              <View key={ep.id} style={seasonStyles.episode}>
                <View style={seasonStyles.episodeLeft}>
                  <Text style={seasonStyles.episodeNum}>{ep.episode_number}</Text>
                </View>
                {ep.still_path ? (
                  <Image
                    source={{ uri: `${TMDB_IMAGE_BASE}/w300${ep.still_path}` }}
                    style={seasonStyles.still}
                  />
                ) : (
                  <View style={[seasonStyles.still, seasonStyles.stillPlaceholder]} />
                )}
                <View style={seasonStyles.episodeInfo}>
                  <Text style={seasonStyles.episodeTitle} numberOfLines={2}>{ep.name}</Text>
                  <View style={seasonStyles.episodeMeta}>
                    {ep.runtime ? (
                      <Text style={seasonStyles.episodeMetaText}>{formatRuntime(ep.runtime)}</Text>
                    ) : null}
                    {ep.vote_average > 0 ? (
                      <Text style={seasonStyles.episodeMetaText}>★ {ep.vote_average.toFixed(1)}</Text>
                    ) : null}
                    {ep.air_date ? (
                      <Text style={seasonStyles.episodeMetaText}>
                        {new Date(ep.air_date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </Text>
                    ) : null}
                  </View>
                  {ep.overview ? (
                    <Text style={seasonStyles.episodeOverview} numberOfLines={3}>{ep.overview}</Text>
                  ) : null}
                </View>
              </View>
            ))
          )}
        </View>
      )}
    </View>
  );
}

const seasonStyles = StyleSheet.create({
  container: { borderBottomWidth: 1, borderBottomColor: '#222' },
  header: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  poster: { width: 52, height: 78, borderRadius: 6, backgroundColor: '#333' },
  posterPlaceholder: { backgroundColor: '#2a2a2a' },
  info: { flex: 1, marginHorizontal: 12 },
  name: { fontSize: 15, fontWeight: '600', color: '#fff', marginBottom: 4 },
  meta: { fontSize: 12, color: '#888', marginBottom: 4 },
  overview: { fontSize: 12, color: '#666', lineHeight: 16 },
  chevron: { color: '#666', fontSize: 12, paddingRight: 4 },
  episodesContainer: { paddingBottom: 8 },
  episode: { flexDirection: 'row', paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#1a1a1a' },
  episodeLeft: { width: 28, alignItems: 'center', paddingTop: 2 },
  episodeNum: { fontSize: 13, color: '#666', fontWeight: '600' },
  still: { width: 100, height: 60, borderRadius: 6, backgroundColor: '#333' },
  stillPlaceholder: { backgroundColor: '#2a2a2a' },
  episodeInfo: { flex: 1, marginLeft: 10 },
  episodeTitle: { fontSize: 13, fontWeight: '600', color: '#fff', marginBottom: 4 },
  episodeMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  episodeMetaText: { fontSize: 11, color: '#888' },
  episodeOverview: { fontSize: 12, color: '#666', lineHeight: 17 },
});

export default function SerieDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addWatched, removeWatched, getWatched, setInProgress, removeInProgress, getInProgress, addHidden, removeHidden, isHidden } = useContext(UserContext);

  const [serie, setSerie] = useState<TVSeriesDetails | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) loadSerie(parseInt(id));
  }, [id]);

  const loadSerie = async (serieId: number) => {
    setLoading(true);
    const data = await fetchTVSeriesDetails(serieId);
    setSerie(data);
    setLoading(false);
  };

  const getYear = (date: string) => (date ? new Date(date).getFullYear() : '');

  const formatRuntime = (runtimes: number[]) => {
    if (!runtimes?.length) return null;
    const avg = runtimes[0];
    const h = Math.floor(avg / 60);
    const m = avg % 60;
    return h > 0 ? `${h}h ${m}min / épisode` : `${m}min / épisode`;
  };

  const cast = serie?.credits?.cast?.slice(0, 15) || [];
  const creators = serie?.created_by || [];

  const PROVIDER_TYPE_LABELS: Record<string, { label: string; color: string }> = {
    flatrate: { label: 'Abo', color: '#2f95dc' },
    free:     { label: 'Gratuit', color: '#4caf50' },
    ads:      { label: 'Pub', color: '#f5a623' },
    rent:     { label: 'Location', color: '#ff9800' },
    buy:      { label: 'Achat', color: '#9e9e9e' },
  };
  const FR = serie?.watch_providers?.FR ?? {};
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
  // Exclure les saisons spéciales (season_number = 0) sauf si c'est la seule
  const seasons = (serie?.seasons ?? []).filter((s) => s.season_number > 0 || (serie?.seasons ?? []).length === 1);

  const serieId = serie?.id ?? 0;
  const watched = getWatched(serieId, 'serie');
  const inProgress = getInProgress(serieId);

  const handleSetInProgress = () => {
    if (inProgress) {
      removeInProgress(serieId);
    } else {
      // Quitter "terminée" si active
      if (watched) removeWatched(serieId, 'serie');
      setInProgress(serieId, 1, 1);
    }
  };

  const handleSetWatched = () => {
    if (watched) {
      removeWatched(serieId, 'serie');
    } else {
      // Quitter "en cours" si active
      if (inProgress) removeInProgress(serieId);
      addWatched(serieId, 'serie');
    }
  };

  const handleRate = (rating: number) => {
    addWatched(serieId, 'serie', watched?.rating === rating ? undefined : rating);
  };

  const handleHide = () => {
    addHidden(serieId, 'serie', serie?.name);
    router.back();
  };

  const handleSeasonChange = (delta: number) => {
    if (!inProgress) return;
    const next = Math.max(1, inProgress.currentSeason + delta);
    setInProgress(serieId, next, inProgress.currentEpisode);
  };

  const handleEpisodeChange = (delta: number) => {
    if (!inProgress) return;
    const next = Math.max(1, inProgress.currentEpisode + delta);
    setInProgress(serieId, inProgress.currentSeason, next);
  };

  const openProvider = (providerId: number, providerName: string) => {
    const providerConfig = PROVIDER_LINKS[providerId];
    const title = serie?.name || '';
    const url = providerConfig
      ? providerConfig.search(title)
      : `https://www.google.com/search?q=${encodeURIComponent(`${title} ${providerName}`)}`;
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

  if (!serie) {
    return (
      <View style={styles.centered}>
        <Text>Série non trouvée</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Backdrop */}
        <View style={styles.backdropContainer}>
          {serie.backdrop_path ? (
            <Image source={{ uri: `${TMDB_IMAGE_BASE}/w780${serie.backdrop_path}` }} style={styles.backdrop} resizeMode="cover" />
          ) : (
            <View style={[styles.backdrop, styles.placeholderBackdrop]} />
          )}
          <View style={styles.backdropOverlay} />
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
          <Image source={{ uri: `${TMDB_IMAGE_BASE}/w342${serie.poster_path}` }} style={styles.poster} resizeMode="cover" />
          <View style={styles.headerInfo}>
            <Text style={styles.title}>{serie.name}</Text>
            <View style={styles.metaRow}>
              <Text style={styles.year}>{getYear(serie.first_air_date)}</Text>
              {serie.number_of_seasons > 0 && (
                <>
                  <Text style={styles.metaSeparator}>•</Text>
                  <Text style={styles.runtime}>{serie.number_of_seasons} saison{serie.number_of_seasons > 1 ? 's' : ''}</Text>
                  <Text style={styles.metaSeparator}>•</Text>
                  <Text style={styles.runtime}>{serie.number_of_episodes} ép.</Text>
                </>
              )}
            </View>
            {formatRuntime(serie.episode_run_time) && (
              <Text style={styles.episodeRuntime}>{formatRuntime(serie.episode_run_time)}</Text>
            )}
            <View style={styles.ratingRow}>
              <Text style={styles.ratingStar}>★</Text>
              <Text style={styles.ratingValue}>{serie.vote_average.toFixed(1)}</Text>
              <Text style={styles.voteCount}>({serie.vote_count} votes)</Text>
            </View>
          </View>
        </View>

        {/* Genres */}
        <View style={styles.section}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {serie.genres.map((genre) => (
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
          const trailers = (serie.videos?.results ?? []).filter(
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
          <View style={styles.statusRow}>
            <TouchableOpacity
              style={[styles.statusButton, inProgress && styles.statusButtonInProgress]}
              onPress={handleSetInProgress}
              activeOpacity={0.7}
            >
              <Text style={[styles.statusButtonText, inProgress && styles.statusButtonTextInProgress]}>
                {inProgress ? '▶ En cours' : '▶ En cours'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.statusButton, watched && styles.statusButtonWatched]}
              onPress={handleSetWatched}
              activeOpacity={0.7}
            >
              <Text style={[styles.statusButtonText, watched && styles.statusButtonTextWatched]}>
                {watched ? `✓ Terminée` : '✓ Terminée'}
              </Text>
            </TouchableOpacity>
          </View>

          {inProgress && (
            <View style={styles.progressPicker}>
              <View style={styles.pickerGroup}>
                <Text style={styles.pickerLabel}>Saison</Text>
                <View style={styles.pickerControls}>
                  <TouchableOpacity onPress={() => handleSeasonChange(-1)} style={styles.pickerBtn} activeOpacity={0.7}>
                    <Text style={styles.pickerBtnText}>−</Text>
                  </TouchableOpacity>
                  <Text style={styles.pickerValue}>{inProgress.currentSeason}</Text>
                  <TouchableOpacity onPress={() => handleSeasonChange(1)} style={styles.pickerBtn} activeOpacity={0.7}>
                    <Text style={styles.pickerBtnText}>+</Text>
                  </TouchableOpacity>
                </View>
              </View>
              <View style={styles.pickerSeparator} />
              <View style={styles.pickerGroup}>
                <Text style={styles.pickerLabel}>Épisode</Text>
                <View style={styles.pickerControls}>
                  <TouchableOpacity onPress={() => handleEpisodeChange(-1)} style={styles.pickerBtn} activeOpacity={0.7}>
                    <Text style={styles.pickerBtnText}>−</Text>
                  </TouchableOpacity>
                  <Text style={styles.pickerValue}>{inProgress.currentEpisode}</Text>
                  <TouchableOpacity onPress={() => handleEpisodeChange(1)} style={styles.pickerBtn} activeOpacity={0.7}>
                    <Text style={styles.pickerBtnText}>+</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}

          {watched && (
            <>
              <Text style={styles.watchedDate}>
                Terminée le {new Date(watched.watchedAt).toLocaleDateString('fr-FR')}
              </Text>
              <StarRating rating={watched.rating} onRate={handleRate} />
            </>
          )}
          {!isHidden(serieId, 'serie') && (
            <TouchableOpacity style={styles.hideButton} onPress={handleHide} activeOpacity={0.7}>
              <Text style={styles.hideButtonText}>🚫 Ne plus afficher</Text>
            </TouchableOpacity>
          )}
          {isHidden(serieId, 'serie') && (
            <TouchableOpacity
              style={styles.unblockButton}
              onPress={() => removeHidden(serieId, 'serie')}
              activeOpacity={0.7}
            >
              <Text style={styles.unblockButtonText}>✓ Retirer des masqués</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Synopsis */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Synopsis</Text>
          <Text style={styles.overview}>{serie.overview || 'Aucun synopsis disponible.'}</Text>
        </View>

        {/* Saisons & épisodes */}
        {seasons.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Saisons ({seasons.length})
            </Text>
            {seasons.map((season) => (
              <SeasonRow key={season.id} season={season} seriesId={serieId} />
            ))}
          </View>
        )}

        {/* Créateurs */}
        {creators.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{creators.length > 1 ? 'Créateurs' : 'Créateur'}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {creators.map((c) => (
                <TouchableOpacity key={c.id} onPress={() => router.push(`/person/${c.id}`)} activeOpacity={0.7}>
                  <Text style={styles.directorName}>{c.name} →</Text>
                </TouchableOpacity>
              ))}
            </View>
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
  container: { flex: 1},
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
  title: { fontSize: 20, fontWeight: 'bold',  marginBottom: 8 },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  year: { fontSize: 14, color: '#aaa' },
  metaSeparator: { marginHorizontal: 6, color: '#666' },
  runtime: { fontSize: 14, color: '#aaa' },
  episodeRuntime: { fontSize: 13, color: '#888', marginBottom: 8 },
  ratingRow: { flexDirection: 'row', alignItems: 'center' },
  ratingStar: { fontSize: 18, color: '#f5c518', marginRight: 4 },
  ratingValue: { fontSize: 16, fontWeight: 'bold',  marginRight: 6 },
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
  statusRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  statusButton: { flex: 1, borderWidth: 1.5, borderColor: '#555', borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  statusButtonInProgress: { borderColor: '#f5a623', backgroundColor: 'rgba(245,166,35,0.12)' },
  statusButtonWatched: { borderColor: '#2f95dc', backgroundColor: 'rgba(47,149,220,0.12)' },
  statusButtonText: { fontSize: 14, color: '#888', fontWeight: '600' },
  statusButtonTextInProgress: { color: '#f5a623' },
  statusButtonTextWatched: { color: '#2f95dc' },
  progressPicker: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a1a1a', borderRadius: 12, padding: 14, marginBottom: 8 },
  pickerGroup: { flex: 1, alignItems: 'center' },
  pickerLabel: { fontSize: 12, color: '#888', marginBottom: 8, fontWeight: '500', textTransform: 'uppercase', letterSpacing: 0.5 },
  pickerControls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pickerBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#333', justifyContent: 'center', alignItems: 'center' },
  pickerBtnText: { color: '#fff', fontSize: 18, lineHeight: 22, fontWeight: '600' },
  pickerValue: { fontSize: 22, fontWeight: 'bold',  minWidth: 32, textAlign: 'center' },
  pickerSeparator: { width: 1, height: 40, backgroundColor: '#333', marginHorizontal: 8 },
  watchedDate: { fontSize: 13, color: '#888', marginBottom: 4 },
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
  castName: { fontSize: 12, fontWeight: '600', color: '#fff', textAlign: 'center' },
  castCharacter: { fontSize: 11, color: '#888', textAlign: 'center' },
  bottomSpacer: { height: 40 },
  trailerItem: { width: 200, marginRight: 12 },
  trailerThumbContainer: { position: 'relative', width: 200, height: 112, borderRadius: 10, overflow: 'hidden', backgroundColor: '#222' },
  trailerThumb: { width: 200, height: 112 },
  trailerPlayOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.3)' },
  trailerPlayIcon: { fontSize: 36, color: '#fff' },
  trailerName: { fontSize: 12, color: '#aaa', marginTop: 6, lineHeight: 16 },
});
