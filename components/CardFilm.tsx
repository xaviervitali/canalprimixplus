import React from 'react';
import { View, Text, Image, StyleSheet, TouchableOpacity, ScrollView, useColorScheme } from 'react-native';

interface CardFilmProps {
  title: string;
  poster: string;
  rating: number;
  genres?: string[];
  width?: number;
  onPress?: () => void;
  style?: object;
  badge?: string;
  badgeColor?: string;
  userRating?: number;
}

const CardFilm: React.FC<CardFilmProps> = ({ title, poster, rating, genres, width = 140, onPress, style, badge, badgeColor, userRating }) => {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const cardWidth = width;
  const posterHeight = cardWidth * 1.5;

  const dynamicStyles = {
    card: {
      backgroundColor: isDark ? '#1a1a1a' : '#f5f5f5',
    },
    title: {
      color: isDark ? '#fff' : '#000',
    },
    rating: {
      color: isDark ? '#999' : '#666',
    },
    genreTag: {
      backgroundColor: isDark ? '#333' : '#e0e0e0',
    },
    genreText: {
      color: isDark ? '#aaa' : '#555',
    },
  };

  return (
    <TouchableOpacity
      style={[styles.card, dynamicStyles.card, { width: cardWidth }, style]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={{ position: 'relative' }}>
        <Image
          source={{ uri: poster }}
          style={[styles.poster, { width: cardWidth, height: posterHeight }]}
          resizeMode="cover"
        />
        {badge ? (
          <View style={[styles.badge, badgeColor ? { backgroundColor: badgeColor } : {}]}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.infoContainer}>
        <Text style={[styles.title, dynamicStyles.title]} numberOfLines={2}>
          {title}
        </Text>
        <View style={styles.ratingContainer}>
          <Text style={styles.ratingStar}>★</Text>
          <Text style={[styles.rating, dynamicStyles.rating]}>{rating.toFixed(1)}</Text>
        </View>
        {userRating ? (
          <View style={styles.userRatingContainer}>
            <Text style={styles.userRatingText}>
              {'★'.repeat(userRating)}{'☆'.repeat(5 - userRating)}
            </Text>
          </View>
        ) : null}
        {genres && genres.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.genresContainer}
          >
            {genres.slice(0, 2).map((genre, index) => (
              <View key={index} style={[styles.genreTag, dynamicStyles.genreTag]}>
                <Text style={[styles.genreText, dynamicStyles.genreText]}>{genre}</Text>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  poster: {
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  infoContainer: {
    padding: 8,
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingStar: {
    fontSize: 14,
    color: '#f5c518',
    marginRight: 4,
  },
  rating: {
    fontSize: 12,
    fontWeight: '500',
  },
  genresContainer: {
    marginTop: 6,
    flexDirection: 'row',
  },
  genreTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginRight: 4,
  },
  genreText: {
    fontSize: 10,
  },
  userRatingContainer: {
    marginTop: 3,
  },
  userRatingText: {
    fontSize: 11,
    color: '#f5c518',
    letterSpacing: 1,
  },
  badge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: '#f5a623',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  badgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});

export default CardFilm;
