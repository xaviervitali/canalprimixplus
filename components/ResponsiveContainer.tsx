import { View, StyleSheet, useWindowDimensions, Platform } from 'react-native';
import React from 'react';

export default function ResponsiveContainer({ children }: any) {
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width > 768;

  return (
    <View style={styles.outer}>
      <View
        style={[
          styles.inner,
          isDesktop && styles.desktop, // max-width + padding pour desktop
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    alignItems: 'center',
  },
  inner: {
    flex: 1,
    width: '100%',
  },
  desktop: {
    maxWidth: 996,
    paddingHorizontal: 24,
  },
  providersContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  providerCard: {
    margin: 6,
    alignItems: 'center',
  },
  providerCardSelected: {
    borderWidth: 2,
    borderColor: '#2f95dc',
    borderRadius: 8,
  },
  providerLogoWrapper: {
    width: 50,
    height: 50,
    borderRadius: 8,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#222',
  },
  providerLogoWrapperSelected: {
    borderWidth: 2,
    borderColor: '#2f95dc',
  },
  providerLogo: {
    width: 40,
    height: 40,
    resizeMode: 'contain',
  },
  providerName: {
    marginTop: 4,
    fontSize: 12,
    color: '#fff',
    textAlign: 'center',
    maxWidth: 60,
  },
  checkmark: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#2f95dc',
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkmarkText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
});
