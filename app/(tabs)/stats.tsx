import { useContext, useEffect, useState } from 'react';
import { StyleSheet, ScrollView, ActivityIndicator, Platform, View as RNView } from 'react-native';
import { Text, View } from '@/components/Themed';
import { UserContext } from '@/contexts/UserContext';
import { fetchMovieMeta, fetchTVMeta } from '@/services/tmdbService';
import { useColorScheme } from '@/components/useColorScheme';

// Cache session (persiste tant que l'app est ouverte)
type ItemMeta = { genres: string[]; runtime: number; providers: string[] };
const sessionCache = new Map<string, ItemMeta>();

const CHART_COLORS = [
  '#2f95dc', '#f5a623', '#4caf50', '#e91e63',
  '#9c27b0', '#00bcd4', '#ff5722', '#8bc34a',
  '#ff9800', '#3f51b5', '#009688', '#e53935',
];

// ── Helpers WebView/iframe ────────────────────────────────────────────────────

function renderEmbedded(html: string, height: number, bgColor: string) {
  if (Platform.OS === 'web') {
    const Iframe = 'iframe' as any;
    return (
      <RNView style={{ height, overflow: 'hidden' }}>
        <Iframe
          srcDoc={html}
          style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
          scrolling="no"
        />
      </RNView>
    );
  }
  const WebView = require('react-native-webview').default;
  return (
    <WebView
      source={{ html }}
      style={{ height, backgroundColor: bgColor }}
      scrollEnabled={false}
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      originWhitelist={['*']}
    />
  );
}

// ── Word Cloud via wordcloud2.js ──────────────────────────────────────────────

function WordCloudView({
  data, height = 240, bgColor,
}: { data: { label: string; value: number }[]; height?: number; bgColor: string }) {
  if (!data.length) return null;
  const list = JSON.stringify(data.map((d) => [d.label, d.value]));
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const colors = JSON.stringify(CHART_COLORS);

  const html = `<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>*{margin:0;padding:0;box-sizing:border-box}html,body{width:100%;height:100%;background:${bgColor};overflow:hidden}canvas{display:block}</style>
</head><body>
<canvas id="c"></canvas>
<script src="https://cdnjs.cloudflare.com/ajax/libs/wordcloud2.js/1.2.2/wordcloud2.min.js"></script>
<script>
var C=${colors};
function pick(w){var h=0;for(var i=0;i<w.length;i++)h=(h*31+w.charCodeAt(i))>>>0;return C[h%C.length];}
var cv=document.getElementById('c');
cv.width=window.innerWidth;cv.height=window.innerHeight;
WordCloud(cv,{list:${list},gridSize:Math.round(6*window.innerWidth/320),weightFactor:function(s){return 12+(s/${maxVal})*30;},fontFamily:'Arial,Helvetica,sans-serif',fontWeight:'bold',color:function(w){return pick(w);},backgroundColor:'${bgColor}',rotateRatio:0,minSize:10,drawOutOfBound:false,shrinkToFit:true});
</script></body></html>`;

  return renderEmbedded(html, height, bgColor);
}

// ── Camembert via Chart.js ────────────────────────────────────────────────────

function PieChartView({
  data, height = 260, bgColor,
}: { data: { label: string; value: number }[]; height?: number; bgColor: string }) {
  if (!data.length) return null;
  const top = [...data].sort((a, b) => b.value - a.value).slice(0, 10);
  const labels = JSON.stringify(top.map((d) => d.label));
  const values = JSON.stringify(top.map((d) => d.value));
  const colors = JSON.stringify(top.map((_, i) => CHART_COLORS[i % CHART_COLORS.length]));
  const legendColor = bgColor === '#000' ? '#ccc' : '#333';

  const html = `<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>*{margin:0;padding:0;box-sizing:border-box}html,body{width:100%;height:100%;background:${bgColor};overflow:hidden}canvas{display:block}</style>
</head><body>
<canvas id="c"></canvas>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4/dist/chart.umd.min.js"></script>
<script>
var c=document.getElementById('c');
c.width=window.innerWidth;
c.height=window.innerHeight;
new Chart(c,{
  type:'doughnut',
  data:{labels:${labels},datasets:[{data:${values},backgroundColor:${colors},borderWidth:2,borderColor:'${bgColor}'}]},
  options:{
    responsive:false,
    plugins:{legend:{position:'right',labels:{color:'${legendColor}',font:{size:12},boxWidth:14,padding:12}}}
  }
});
</script></body></html>`;

  return renderEmbedded(html, height, bgColor);
}

// ── Stat Card ─────────────────────────────────────────────────────────────────

function StatCard({ value, label, color, bgColor, textColor, subColor }: {
  value: string | number; label: string;
  color?: string; bgColor: string; textColor: string; subColor: string;
}) {
  return (
    <View style={[cardStyles.card, { backgroundColor: bgColor }]}>
      <Text style={[cardStyles.value, { color: color ?? textColor }]}>{value}</Text>
      <Text style={[cardStyles.label, { color: subColor }]}>{label}</Text>
    </View>
  );
}

const cardStyles = StyleSheet.create({
  card: { flex: 1, borderRadius: 14, padding: 16, alignItems: 'center', margin: 5 },
  value: { fontSize: 24, fontWeight: 'bold', marginBottom: 4 },
  label: { fontSize: 11, textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.5 },
});

// ── Écran principal ───────────────────────────────────────────────────────────

export default function StatsScreen() {
  const { watchedItems, inProgressSeries } = useContext(UserContext);
  const colorScheme = useColorScheme();
  const bgColor = colorScheme === 'dark' ? '#000' : '#ffffff';

  const textColor = colorScheme === 'dark' ? '#fff' : '#000';
  const subColor  = colorScheme === 'dark' ? '#888' : '#555';
  const noteColor = colorScheme === 'dark' ? '#444' : '#999';
  const cardBg    = colorScheme === 'dark' ? '#141414' : '#f0f0f0';

  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [metaMap, setMetaMap] = useState<Map<string, ItemMeta>>(new Map(sessionCache));

  const movies = watchedItems.filter((w) => w.type === 'movie');
  const series = watchedItems.filter((w) => w.type === 'serie');
  const ratedItems = watchedItems.filter((w) => w.rating !== undefined);
  const avgRating =
    ratedItems.length > 0
      ? (ratedItems.reduce((s, w) => s + (w.rating ?? 0), 0) / ratedItems.length).toFixed(1)
      : null;

  // Chargement des métadonnées (genres + durées + providers)
  useEffect(() => {
    if (!watchedItems.length) return;

    const toFetch = watchedItems.filter((w) => !sessionCache.has(`${w.type}-${w.id}`));
    if (!toFetch.length) {
      setMetaMap(new Map(sessionCache));
      return;
    }

    setLoading(true);
    setProgress({ done: 0, total: toFetch.length });
    let done = 0;
    const BATCH = 6;

    const run = async () => {
      for (let i = 0; i < toFetch.length; i += BATCH) {
        const batch = toFetch.slice(i, i + BATCH);
        await Promise.all(
          batch.map(async (w) => {
            const key = `${w.type}-${w.id}`;
            try {
              if (w.type === 'movie') {
                const d = await fetchMovieMeta(w.id);
                const FR = d?.watch_providers?.FR ?? {};
                const providerSet = new Set([
                  ...(FR.flatrate ?? []).map((p) => p.provider_name),
                  ...(FR.free ?? []).map((p) => p.provider_name),
                  ...(FR.ads ?? []).map((p) => p.provider_name),
                ]);
                sessionCache.set(key, {
                  genres: d?.genres?.map((g) => g.name) ?? [],
                  runtime: d?.runtime ?? 0,
                  providers: [...providerSet],
                });
              } else {
                const d = await fetchTVMeta(w.id);
                const FR = d?.watch_providers?.FR ?? {};
                const providerSet = new Set([
                  ...(FR.flatrate ?? []).map((p) => p.provider_name),
                  ...(FR.free ?? []).map((p) => p.provider_name),
                  ...(FR.ads ?? []).map((p) => p.provider_name),
                ]);
                const avgEp = d?.episode_run_time?.[0] ?? 40;
                sessionCache.set(key, {
                  genres: d?.genres?.map((g) => g.name) ?? [],
                  runtime: avgEp * (d?.number_of_episodes ?? 0),
                  providers: [...providerSet],
                });
              }
            } catch {
              sessionCache.set(key, { genres: [], runtime: 0, providers: [] });
            }
            done++;
            setProgress({ done, total: toFetch.length });
          })
        );
      }
      setMetaMap(new Map(sessionCache));
      setLoading(false);
    };

    run();
  }, [watchedItems]);

  // Stats calculées depuis metaMap
  const movieGenres: Record<string, number> = {};
  const serieGenres: Record<string, number> = {};
  const providerCounts: Record<string, number> = {};
  let movieMinutes = 0;
  let serieMinutes = 0;

  for (const w of movies) {
    const m = metaMap.get(`movie-${w.id}`);
    if (m) {
      movieMinutes += m.runtime;
      for (const g of m.genres) movieGenres[g] = (movieGenres[g] ?? 0) + 1;
      for (const p of m.providers) providerCounts[p] = (providerCounts[p] ?? 0) + 1;
    }
  }
  for (const w of series) {
    const m = metaMap.get(`serie-${w.id}`);
    if (m) {
      serieMinutes += m.runtime;
      for (const g of m.genres) serieGenres[g] = (serieGenres[g] ?? 0) + 1;
      for (const p of m.providers) providerCounts[p] = (providerCounts[p] ?? 0) + 1;
    }
  }

  const totalMinutes = movieMinutes + serieMinutes;

  const fmt = (min: number) => {
    const h = Math.floor(min / 60);
    const m = min % 60;
    if (h >= 24) return `${Math.floor(h / 24)}j ${h % 24}h`;
    return h > 0 ? `${h}h${m > 0 ? ` ${m}min` : ''}` : `${m}min`;
  };

  const movieGenreData = Object.entries(movieGenres)
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({ label, value }));

  const serieGenreData = Object.entries(serieGenres)
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({ label, value }));

  const providerData = Object.entries(providerCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({ label, value }));

  const hasMetaData = metaMap.size > 0 && !loading;

  if (!watchedItems.length && !inProgressSeries.length) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyTitle}>Pas encore de statistiques</Text>
        <Text style={styles.emptyText}>
          Marque des films ou séries comme vus pour voir tes stats ici.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.pageTitle, { color: textColor }]}>Statistiques</Text>

      {/* Chiffres clés */}
      <View style={styles.cardRow}>
        <StatCard value={movies.length} label="Films vus" color="#2f95dc" bgColor={cardBg} textColor={textColor} subColor={subColor} />
        <StatCard value={series.length} label="Séries vues" color="#4caf50" bgColor={cardBg} textColor={textColor} subColor={subColor} />
      </View>
      <View style={styles.cardRow}>
        <StatCard value={inProgressSeries.length} label="En cours" color="#f5a623" bgColor={cardBg} textColor={textColor} subColor={subColor} />
        {avgRating !== null ? (
          <StatCard value={`★ ${avgRating}`} label="Note moyenne" color="#f5c518" bgColor={cardBg} textColor={textColor} subColor={subColor} />
        ) : (
          <View style={{ flex: 1, margin: 5 }} />
        )}
      </View>

      {/* Durée totale */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: textColor }]}>Temps de visionnage</Text>
        {loading && totalMinutes === 0 ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color="#2f95dc" style={{ marginRight: 10 }} />
            <Text style={[styles.loadingText, { color: subColor }]}>Calcul en cours... {progress.done}/{progress.total}</Text>
          </View>
        ) : totalMinutes > 0 ? (
          <>
            <Text style={[styles.durationBig, { color: textColor }]}>{fmt(totalMinutes)}</Text>
            <View style={styles.durationSubs}>
              {movieMinutes > 0 && <Text style={[styles.durationSub, { color: subColor }]}>Films : {fmt(movieMinutes)}</Text>}
              {serieMinutes > 0 && <Text style={[styles.durationSub, { color: subColor }]}>Séries : {fmt(serieMinutes)}</Text>}
            </View>
            <Text style={[styles.durationNote, { color: noteColor }]}>Estimation basée sur les durées TMDB</Text>
          </>
        ) : (
          <Text style={styles.emptyText}>
            {watchedItems.length > 0 ? 'Calcul en attente...' : 'Aucune donnée'}
          </Text>
        )}
      </View>

      {/* Camembert plateformes */}
      {watchedItems.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: textColor }]}>Tes plateformes</Text>
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color="#2f95dc" style={{ marginRight: 10 }} />
              <Text style={[styles.loadingText, { color: subColor }]}>Chargement... {progress.done}/{progress.total}</Text>
            </View>
          ) : providerData.length > 0 ? (
            <PieChartView data={providerData} bgColor={bgColor} />
          ) : (
            <Text style={[styles.loadingText, { color: subColor }]}>
              Aucune donnée de plateforme disponible pour tes films et séries vus.
            </Text>
          )}
        </View>
      )}

      {/* Nuage genres films */}
      {(loading || movieGenreData.length > 0) && movies.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: textColor }]}>Tes genres — Films</Text>
          {loading && movieGenreData.length === 0 ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color="#2f95dc" style={{ marginRight: 10 }} />
              <Text style={[styles.loadingText, { color: subColor }]}>Chargement... {progress.done}/{progress.total}</Text>
            </View>
          ) : (
            <WordCloudView data={movieGenreData} bgColor={bgColor} />
          )}
        </View>
      )}

      {/* Nuage genres séries */}
      {(loading || serieGenreData.length > 0) && series.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: textColor }]}>Tes genres — Séries</Text>
          {loading && serieGenreData.length === 0 ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color="#4caf50" style={{ marginRight: 10 }} />
              <Text style={[styles.loadingText, { color: subColor }]}>Chargement... {progress.done}/{progress.total}</Text>
            </View>
          ) : (
            <WordCloudView data={serieGenreData} bgColor={bgColor} />
          )}
        </View>
      )}

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 16 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  pageTitle: { fontSize: 26, fontWeight: 'bold', paddingTop: 16, paddingBottom: 8 },
  cardRow: { flexDirection: 'row' },
  section: { marginTop: 28 },
  sectionTitle: { fontSize: 16, fontWeight: '600', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  loadingRow: { flexDirection: 'row', alignItems: 'center' },
  loadingText: { fontSize: 14 },
  durationBig: { fontSize: 38, fontWeight: 'bold', marginBottom: 8 },
  durationSubs: { flexDirection: 'row', gap: 20, marginBottom: 6 },
  durationSub: { fontSize: 14 },
  durationNote: { fontSize: 11, fontStyle: 'italic', marginTop: 4 },
  emptyTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 12, textAlign: 'center' },
  emptyText: { fontSize: 15, textAlign: 'center', color: '#666', lineHeight: 22 },
});
