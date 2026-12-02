import { useEffect, useState } from 'react';
import {
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  TouchableOpacity,
  FlatList,
} from 'react-native';
import { useLocalSearchParams, Stack, useRouter } from 'expo-router';
import { Text, View } from '@/components/Themed';
import { fetchPersonDetails, PersonDetails } from '@/services/tmdbService';

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [person, setPerson] = useState<PersonDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [showFullBio, setShowFullBio] = useState(false);

  useEffect(() => {
    if (id) loadPerson(parseInt(id));
  }, [id]);

  const loadPerson = async (personId: number) => {
    setLoading(true);
    const data = await fetchPersonDetails(personId);
    setPerson(data);
    setLoading(false);
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2f95dc" />
      </View>
    );
  }

  if (!person) {
    return (
      <View style={styles.centered}>
        <Text>Personne non trouvée</Text>
      </View>
    );
  }

  const movies = [...(person.movie_credits?.cast || [])]
    .filter((m) => m.poster_path)
    .sort((a, b) => (b.release_date || '').localeCompare(a.release_date || ''));

  const tvShows = [...(person.tv_credits?.cast || [])]
    .filter((s) => s.poster_path)
    .sort((a, b) => (b.first_air_date || '').localeCompare(a.first_air_date || ''));

  const bioPreview = person.biography?.slice(0, 300);
  const hasBioMore = (person.biography?.length ?? 0) > 300;

  return (
    <>
      <Stack.Screen options={{ title: person.name}} />
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          {person.profile_path ? (
            <Image
              source={{ uri: `${TMDB_IMAGE_BASE}/w185${person.profile_path}` }}
              style={styles.photo}
            />
          ) : (
            <View style={[styles.photo, styles.photoPlaceholder]}>
              <Text style={styles.photoInitial}>{person.name.charAt(0)}</Text>
            </View>
          )}
          <View style={styles.headerInfo}>
            <Text style={styles.name}>{person.name}</Text>
            {person.birthday && (
              <Text style={styles.meta}>
                Né(e) le {new Date(person.birthday).toLocaleDateString('fr-FR')}
              </Text>
            )}
            {person.place_of_birth && (
              <Text style={styles.meta}>{person.place_of_birth}</Text>
            )}
          </View>
        </View>

        {/* Biographie */}
        {person.biography ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Biographie</Text>
            <Text style={styles.bio}>
              {showFullBio ? person.biography : bioPreview}
              {hasBioMore && !showFullBio ? '...' : ''}
            </Text>
            {hasBioMore && (
              <TouchableOpacity onPress={() => setShowFullBio((v) => !v)}>
                <Text style={styles.readMore}>
                  {showFullBio ? 'Voir moins' : 'Lire la suite'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : null}

        {/* Films */}
        {movies.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Films ({movies.length})</Text>
            <FlatList
              horizontal
              data={movies}
              keyExtractor={(item) => `movie-${item.id}`}
              showsHorizontalScrollIndicator={false}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.card}
                  onPress={() => router.push(`/movie/${item.id}`)}
                  activeOpacity={0.7}
                >
                  <Image
                    source={{ uri: `${TMDB_IMAGE_BASE}/w185${item.poster_path}` }}
                    style={styles.poster}
                  />
                  <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
                  {item.release_date ? (
                    <Text style={styles.cardYear}>
                      {new Date(item.release_date).getFullYear()}
                    </Text>
                  ) : null}
                </TouchableOpacity>
              )}
            />
          </View>
        )}

        {/* Séries */}
        {tvShows.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Séries ({tvShows.length})</Text>
            <FlatList
              horizontal
              data={tvShows}
              keyExtractor={(item) => `tv-${item.id}`}
              showsHorizontalScrollIndicator={false}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.card}
                  onPress={() => router.push(`/serie/${item.id}`)}
                  activeOpacity={0.7}
                >
                  <Image
                    source={{ uri: `${TMDB_IMAGE_BASE}/w185${item.poster_path}` }}
                    style={styles.poster}
                  />
                  <Text style={styles.cardTitle} numberOfLines={2}>{item.name}</Text>
                  {item.first_air_date ? (
                    <Text style={styles.cardYear}>
                      {new Date(item.first_air_date).getFullYear()}
                    </Text>
                  ) : null}
                </TouchableOpacity>
              )}
            />
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', padding: 16, paddingTop: 24 },
  photo: { width: 100, height: 150, borderRadius: 12, backgroundColor: '#333' },
  photoPlaceholder: { justifyContent: 'center', alignItems: 'center' },
  photoInitial: { fontSize: 40, color: '#666', fontWeight: 'bold' },
  headerInfo: { flex: 1, marginLeft: 16, justifyContent: 'center' },
  name: { fontSize: 22, fontWeight: 'bold',  marginBottom: 8 },
  meta: { fontSize: 13, color: '#aaa', marginBottom: 4 },
  section: { paddingHorizontal: 16, marginBottom: 24 },
  sectionTitle: { fontSize: 18, fontWeight: '600',  marginBottom: 12 },
  bio: { fontSize: 14, lineHeight: 22, color: '#ccc' },
  readMore: { color: '#2f95dc', marginTop: 6, fontSize: 14, fontWeight: '600' },
  card: { width: 110, marginRight: 12 },
  poster: { width: 110, height: 165, borderRadius: 10, backgroundColor: '#333', marginBottom: 6 },
  cardTitle: { fontSize: 12, fontWeight: '600' },
  cardYear: { fontSize: 11, color: '#888', marginTop: 2 },
});
