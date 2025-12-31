import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <Text style={styles.welcome}>FitTrack</Text>
        <Text style={styles.subtitle}>Prêt pour ta prochaine séance ?</Text>
      </View>

      {/* STATS */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Ionicons name="barbell-outline" size={28} color="#38b2ac" />
          <Text style={styles.statValue}>12</Text>
          <Text style={styles.statLabel}>Trainings</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="time-outline" size={28} color="#4299e1" />
          <Text style={styles.statValue}>5h 20</Text>
          <Text style={styles.statLabel}>Temps total</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="trending-up-outline" size={28} color="#48bb78" />
          <Text style={styles.statValue}>+18%</Text>
          <Text style={styles.statLabel}>Progression</Text>
        </View>
      </View>

      {/* GRAPH MOCK */}
      <View style={styles.graphCard}>
        <Text style={styles.graphTitle}>Activité récente</Text>
        <View style={styles.graph}>
          <View style={[styles.bar, { height: 40 }]} />
          <View style={[styles.bar, { height: 70 }]} />
          <View style={[styles.bar, { height: 55 }]} />
          <View style={[styles.bar, { height: 90 }]} />
          <View style={[styles.bar, { height: 65 }]} />
        </View>
        <Text style={styles.graphHint}>Derniers trainings</Text>
      </View>

      {/* ACTIONS */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.actionButton, styles.primaryButton]}
          onPress={() => router.push('/training')}
        >
          <Ionicons name="play-circle-outline" size={24} color="#fff" />
          <Text style={styles.actionText}>Démarrer un training</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.actionButton, styles.thirdButton]}
          onPress={() => router.push('/stats')}
        >
          <Ionicons name="stats-chart-outline" size={24} color="#fff" />
          <Text style={styles.actionText}>Voir mes stats</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    padding: 20,
  },

  header: {
    marginBottom: 30,
  },
  welcome: {
    fontSize: 34,
    fontWeight: '800',
    color: '#fff',
  },
  subtitle: {
    fontSize: 16,
    color: '#94a3b8',
    marginTop: 6,
  },

  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 30,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#1e293b',
    marginHorizontal: 5,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '700',
    color: '#fff',
    marginTop: 6,
  },
  statLabel: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },

  graphCard: {
    backgroundColor: '#1e293b',
    borderRadius: 18,
    padding: 20,
    marginBottom: 30,
  },
  graphTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 15,
  },
  graph: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 100,
  },
  bar: {
    width: 14,
    borderRadius: 6,
    backgroundColor: '#38b2ac',
  },
  graphHint: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 10,
    textAlign: 'center',
  },

  actions: {
    marginTop: 'auto',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    marginBottom: 14,
  },
  primaryButton: {
    backgroundColor: '#38b2ac',
  },
  secondaryButton: {
    backgroundColor: '#2563eb',
  },
  thirdButton: {
    backgroundColor: '#8b25ebff',
  },
  actionText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 10,
  },
});