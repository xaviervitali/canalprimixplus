import { useEffect, useState, useContext } from 'react';
import {
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Dimensions,
  Switch,
  TextInput,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, View } from '@/components/Themed';
import {
  fetchGenres,
  fetchStreamingProviders,
  Genre,
  StreamingProvider,
  MonetizationType,
  fetchMovieCertifications,
  SortType
} from '@/services/tmdbService';
import { UserContext } from '@/contexts/UserContext';
import { useColorScheme } from '@/components/useColorScheme';

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w92';
const { width } = Dimensions.get('window');
const PROVIDER_SIZE = 80;


// Types de monétisation disponibles
const MONETIZATION_OPTIONS: { label: string; value: MonetizationType }[] = [
  { label: 'Abonnement', value: 'flatrate' },
  { label: 'Gratuit', value: 'free' },
  { label: 'Avec pub', value: 'ads' },
  { label: 'Location', value: 'rent' },
  { label: 'Achat', value: 'buy' },
];

const SORT_OPTIONS: { label: string; value: SortType }[] = [
  { label: "Titre originel (A → Z)", value: "original_title.asc" },
  { label: "Titre originel (Z → A)", value: "original_title.desc" },
  { label: "Popularité (croissante)", value: "popularity.asc" },
  { label: "Popularité (décroissante)", value: "popularity.desc" },
  { label: "Revenus (croissants)", value: "revenue.asc" },
  { label: "Revenus (décroissants)", value: "revenue.desc" },
  { label: "Date de sortie (plus ancienne)", value: "primary_release_date.asc" },
  { label: "Titre (A → Z)", value: "title.asc" },
  { label: "Titre (Z → A)", value: "title.desc" },
  { label: "Date de sortie (plus récente)", value: "primary_release_date.desc" },
  { label: "Note moyenne (croissante)", value: "vote_average.asc" },
  { label: "Note moyenne (décroissante)", value: "vote_average.desc" },
  { label: "Nombre de votes (croissant)", value: "vote_count.asc" },
  { label: "Nombre de votes (décroissant)", value: "vote_count.desc" },
];

export default function PreferencesScreen() {
  const { preferences, setPreferences, user, login, signup, logout } = useContext(UserContext);
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  // Auth state
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleAuth = async () => {
    if (!authEmail || !authPassword) {
      setAuthError('Email et mot de passe requis');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    const error = authMode === 'login'
      ? await login(authEmail, authPassword)
      : await signup(authEmail, authPassword);
    setAuthLoading(false);
    if (error) {
      setAuthError(error);
    } else if (authMode === 'signup') {
      Alert.alert('Compte créé', 'Vérifie ton email pour confirmer ton compte.');
    }
  };

  const handleLogout = async () => {
    Alert.alert('Déconnexion', 'Es-tu sûr de vouloir te déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Déconnecter', style: 'destructive', onPress: logout },
    ]);
  };

  const [genres, setGenres] = useState<Genre[]>([]);
  const [providers, setProviders] = useState<StreamingProvider[]>([]);
  const [loading, setLoading] = useState(true);

  const [sortBy, setSortBy] = useState<string>('popularity.desc'); // valeur par défaut
  const [certifications, setCertifications] = useState<{ certification: string, meaning: string }[]>([]);
  const [selectedCertification, setSelectedCertification] = useState<string>(''); // ex: 'PG-13'

  // Sélections locales
  const [selectedGenres, setSelectedGenres] = useState<number[]>([]);
  const [selectedProviders, setSelectedProviders] = useState<number[]>([]);
  const [maxAge, setMaxAge] = useState<number>(0);
  const [monetizationTypes, setMonetizationTypes] = useState<MonetizationType[]>(['flatrate']);
  const [sortType, setSortType] = useState<string>('popularity.desc');
  const [hideWatched, setHideWatched] = useState(false);
  const [hideIgnored, setHideIgnored] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  // Charger les préférences existantes quand elles arrivent
  useEffect(() => {
    if (preferences) {
      setSelectedGenres(preferences.genres || []);
      setSelectedProviders(preferences.providers || []);
      setMonetizationTypes(preferences.monetizationTypes || ['flatrate']);
      setSelectedCertification(preferences.certification || "");
      setSortType(preferences.sort || 'popularity.desc');
      setHideWatched(preferences.hideWatched || false);
      setHideIgnored(preferences.hideIgnored ?? true);
    }
  }, [preferences]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [genresData, providersData, certificationData] = await Promise.all([
        fetchGenres(),
        fetchStreamingProviders(),
        fetchMovieCertifications(),
      ]);

      setGenres(genresData);
      setProviders(providersData);

      if (certificationData) {
        setCertifications(certificationData);
      }

    } catch (err) {
      console.error('Erreur lors du chargement des préférences :', err);
    } finally {
      setLoading(false);
    }
  };

  const toggleGenre = (genreId: number) => {
    setSelectedGenres((prev) =>
      prev.includes(genreId)
        ? prev.filter((id) => id !== genreId)
        : [...prev, genreId]
    );
  };

  const toggleProvider = (providerId: number) => {
    setSelectedProviders((prev) =>
      prev.includes(providerId)
        ? prev.filter((id) => id !== providerId)
        : [...prev, providerId]
    );
  };

  const toggleMonetization = (type: MonetizationType) => {
    setMonetizationTypes((prev) =>
      prev.includes(type)
        ? prev.filter((t) => t !== type)
        : [...prev, type]
    );
  };



  const savePreferences = async () => {

    setIsSaving(true);
    const newPreferences = {
      genres: selectedGenres,
      providers: selectedProviders,
      monetizationTypes,
      hideWatched,
      hideIgnored,
      certification: selectedCertification,
      sort: sortType
    };
    await setPreferences(newPreferences);
    setIsSaving(false);
  };

  const hasChanges =
    JSON.stringify(selectedGenres) !== JSON.stringify(preferences?.genres || []) ||
    JSON.stringify(selectedProviders) !== JSON.stringify(preferences?.providers || []) ||
    JSON.stringify(monetizationTypes) !== JSON.stringify(preferences?.monetizationTypes || ['flatrate']) ||
    selectedCertification !== (preferences?.certification || "")
    || sortType !== (preferences?.sort)
    || hideWatched !== preferences.hideWatched
    || hideIgnored !== (preferences.hideIgnored ?? true);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2f95dc" />
        <Text style={styles.loadingText}>Chargement...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Section Compte */}
        <Text style={styles.sectionTitle}>Compte</Text>
        {user ? (
          <View style={styles.accountBox}>
            <View style={styles.accountInfo}>
              <View style={styles.syncDot} />
              <View>
                <Text style={styles.accountEmail}>{user.email}</Text>
                <Text style={styles.accountSync}>Données synchronisées ✓</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.7}>
              <Text style={styles.logoutText}>Déconnexion</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.authBox}>
            <View style={styles.authTabs}>
              <TouchableOpacity
                style={[styles.authTab, authMode === 'login' && styles.authTabActive]}
                onPress={() => { setAuthMode('login'); setAuthError(null); }}
              >
                <Text style={[styles.authTabText, authMode === 'login' && styles.authTabTextActive]}>Se connecter</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.authTab, authMode === 'signup' && styles.authTabActive]}
                onPress={() => { setAuthMode('signup'); setAuthError(null); }}
              >
                <Text style={[styles.authTabText, authMode === 'signup' && styles.authTabTextActive]}>S'inscrire</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={[styles.authInput, { color: isDark ? '#fff' : '#000', borderColor: isDark ? '#444' : '#ddd' }]}
              placeholder="Email"
              placeholderTextColor="#888"
              value={authEmail}
              onChangeText={setAuthEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <TextInput
              style={[styles.authInput, { color: isDark ? '#fff' : '#000', borderColor: isDark ? '#444' : '#ddd' }]}
              placeholder="Mot de passe"
              placeholderTextColor="#888"
              value={authPassword}
              onChangeText={setAuthPassword}
              secureTextEntry
            />
            {authError ? <Text style={styles.authError}>{authError}</Text> : null}
            <TouchableOpacity style={styles.authSubmit} onPress={handleAuth} disabled={authLoading} activeOpacity={0.8}>
              {authLoading
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.authSubmitText}>{authMode === 'login' ? 'Se connecter' : 'Créer un compte'}</Text>
              }
            </TouchableOpacity>
            <Text style={styles.authNote}>Connecte-toi pour synchroniser tes données entre appareils.</Text>
          </View>
        )}

        {/* Section Genres */}
        <Text style={styles.sectionTitle}>Genres préférés</Text>
        <Text style={styles.sectionSubtitle}>
          Sélectionne les genres de films que tu aimes
        </Text>
        <View style={styles.chipContainer}>
          {genres.map((genre) => (
            <TouchableOpacity
              key={genre.id}
              style={[
                styles.chip,
                selectedGenres.includes(genre.id) && styles.chipSelected,
              ]}
              onPress={() => toggleGenre(genre.id)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.chipText,
                  selectedGenres.includes(genre.id) && styles.chipTextSelected,
                ]}
              >
                {genre.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>


        {/* Section Types de monétisation */}
        <Text style={styles.sectionTitle}>Types d'accès</Text>
        <Text style={styles.sectionSubtitle}>
          Comment veux-tu accéder aux films ?
        </Text>
        <View style={styles.chipContainer}>
          {MONETIZATION_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.chip,
                monetizationTypes.includes(option.value) && styles.chipSelected,
              ]}
              onPress={() => toggleMonetization(option.value)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.chipText,
                  monetizationTypes.includes(option.value) && styles.chipTextSelected,
                ]}
              >
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

                {/* Section Types de monétisation */}
        <Text style={styles.sectionTitle}>Tri par défaut</Text>
        <Text style={styles.sectionSubtitle}>
          Comment veux-tu classer les films ?
        </Text>
        <View style={styles.chipContainer}>
          {SORT_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.chip,
                sortType == option.value && styles.chipSelected,
              ]}
                     onPress={() =>
                setSortType(option.value) // toggle nullable
              }
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.chipText,
                  sortType === (option.value) && styles.chipTextSelected,
                ]}
              >
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Section Certification */}
        <Text style={styles.sectionTitle}>Age max</Text>
        <Text style={styles.sectionSubtitle}>
          Pour quel âge max ?
        </Text>
        <View style={styles.chipContainer}>
          {certifications.map((cert, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.chip,
                selectedCertification === cert.certification && styles.chipSelected, // chip sélectionnée
              ]}
              onPress={() =>
                setSelectedCertification(prev => prev === cert.certification ? '' : cert.certification) // toggle nullable
              }
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.chipText,
                  selectedCertification === cert.certification && styles.chipTextSelected,
                ]}
              >
                {cert.certification}
              </Text>
            </TouchableOpacity>
          ))}
        </View>


        {/* Section Streaming */}
        <Text style={styles.sectionTitle}>Services de streaming</Text>
        <Text style={styles.sectionSubtitle}>
          Sélectionne tes abonnements
        </Text>
        <View style={styles.providersContainer}>
          {providers.map((provider) => {
            const isSelected = selectedProviders.includes(provider.provider_id);
            return (
              <TouchableOpacity
                key={provider.provider_id}
                style={[
                  styles.providerCard,
                  { width: PROVIDER_SIZE },
                  isSelected && styles.providerCardSelected,
                ]}
                onPress={() => toggleProvider(provider.provider_id)}
                activeOpacity={0.7}
              >
                <View style={[styles.providerLogoWrapper, isSelected && styles.providerLogoWrapperSelected]}>
                  <Image
                    source={{ uri: `${TMDB_IMAGE_BASE}${provider.logo_path}` }}
                    style={styles.providerLogo}
                  />
                  {isSelected && (
                    <View style={styles.checkmark}>
                      <Text style={styles.checkmarkText}>✓</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.providerName} numberOfLines={1}>
                  {provider.provider_name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Section Films vus */}
        <Text style={styles.sectionTitle}>Filtres d'affichage</Text>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Masquer les éléments vus</Text>
          <Switch
            value={hideWatched}
            onValueChange={setHideWatched}
            trackColor={{ false: '#444', true: '#2f95dc' }}
            thumbColor="#fff"
          />
        </View>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Masquer les éléments ignorés</Text>
          <Switch
            value={hideIgnored}
            onValueChange={setHideIgnored}
            trackColor={{ false: '#444', true: '#2f95dc' }}
            thumbColor="#fff"
          />
        </View>
      </ScrollView>

      {/* Footer fixe avec bouton */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryText}>
            {selectedGenres.length} genre(s) • {selectedProviders.length} service(s)
          </Text>
        </View>
        <TouchableOpacity
          style={[
            styles.saveButton,
            (!hasChanges || isSaving) && styles.saveButtonDisabled,
          ]}
          onPress={savePreferences}
          disabled={!hasChanges || isSaving}
          activeOpacity={0.8}
        >
          {isSaving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveButtonText}>
              {hasChanges ? 'Sauvegarder' : 'Sauvegardé'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    opacity: 0.7,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    opacity: 0.6,
    marginBottom: 12,
  },
  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#2a2a2a',
    margin: 4,
  },
  chipSelected: {
    backgroundColor: '#2f95dc',
  },
  chipText: {
    color: '#fff',
    fontSize: 14,
  },
  chipTextSelected: {
    fontWeight: '600',
  },
  providersContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
  },
  providerCard: {
    alignItems: 'center',
    padding: 8,
  },
  providerCardSelected: {},
  providerLogoWrapper: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  providerLogoWrapperSelected: {
    borderColor: '#2f95dc',
  },
  providerLogo: {
    width: 52,
    height: 52,
    borderRadius: 12,
  },
  providerName: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 6,
    color: '#999',
  },
  checkmark: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    backgroundColor: '#2f95dc',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkmarkText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#222',
  },
  summaryRow: {
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryText: {
    fontSize: 14,
    color: '#888',
  },
  saveButton: {
    backgroundColor: '#2f95dc',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    backgroundColor: '#333',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  accountBox: { borderWidth: 1, borderColor: '#2f95dc', borderRadius: 12, padding: 14, marginBottom: 8, gap: 12 },
  accountInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  syncDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#4caf50' },
  accountEmail: { fontSize: 15, fontWeight: '600', color: '#fff' },
  accountSync: { fontSize: 12, color: '#4caf50', marginTop: 2 },
  logoutBtn: { borderWidth: 1, borderColor: '#e53935', borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  logoutText: { color: '#e53935', fontWeight: '600', fontSize: 14 },
  authBox: { borderWidth: 1, borderColor: '#333', borderRadius: 12, padding: 14, marginBottom: 8, gap: 10 },
  authTabs: { flexDirection: 'row', backgroundColor: '#1a1a1a', borderRadius: 8, padding: 3 },
  authTab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 6 },
  authTabActive: { backgroundColor: '#2f95dc' },
  authTabText: { fontSize: 14, color: '#888', fontWeight: '500' },
  authTabTextActive: { color: '#fff', fontWeight: '600' },
  authInput: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, backgroundColor: 'transparent' },
  authError: { color: '#e53935', fontSize: 13 },
  authSubmit: { backgroundColor: '#2f95dc', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  authSubmitText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  authNote: { fontSize: 12, color: '#666', textAlign: 'center' },
  filterNote: { fontSize: 12, color: '#666', fontStyle: 'italic', marginTop: 8, marginBottom: 4, lineHeight: 17 },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  switchLabel: {
    fontSize: 16,
  },
});
