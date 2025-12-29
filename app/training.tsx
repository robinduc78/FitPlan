import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Alert,
  Dimensions,
  SafeAreaView,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { getTrainings, deleteTraining } from './storage';
import { MaterialIcons, Ionicons, Feather } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

type Training = {
  id: string;
  name: string;
  sequence: {
    type: 'exercise' | 'rest';
  }[];
};

export default function Trainings() {
  const [trainings, setTrainings] = useState<Training[]>([]);
  const router = useRouter();

  const fetchTrainings = async () => {
    const data = await getTrainings();
    setTrainings(data);
  };

  useFocusEffect(
    useCallback(() => {
      fetchTrainings();
    }, [])
  );

  const countItems = (sequence: Training['sequence']) => {
    let exercises = 0;
    let rests = 0;
    sequence.forEach(item => {
      if (item.type === 'exercise') exercises++;
      else if (item.type === 'rest') rests++;
    });
    return { exercises, rests };
  };

  const handleDeleteTraining = (id: string) => {
    Alert.alert(
      'Supprimer le training',
      'Êtes-vous sûr de vouloir supprimer ce training ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            await deleteTraining(id);
            fetchTrainings();
          },
        },
      ]
    );
  };

  const renderItem = ({ item }: { item: Training }) => {
    const { exercises, rests } = countItems(item.sequence);
    return (
      <View style={styles.card}>
        <View style={styles.cardContent}>
          <View style={styles.cardHeader}>
            <View style={styles.trainingIcon}>
              <Ionicons name="barbell-outline" size={24} color="#4A6FA5" />
            </View>
            <Text style={styles.cardTitle} numberOfLines={2} ellipsizeMode="tail">
              {item.name}
            </Text>
          </View>
          
          <View style={styles.cardStats}>
            <View style={styles.statItem}>
              <Feather name="activity" size={16} color="#34b233" />
              <Text style={styles.statText}>{exercises} exercice{exercises !== 1 ? 's' : ''}</Text>
            </View>
            <View style={styles.statItem}>
              <Ionicons name="time-outline" size={16} color="#e14a4a" />
              <Text style={styles.statText}>{rests} repos</Text>
            </View>
          </View>

          <View style={styles.cardActions}>
            <TouchableOpacity
              style={[styles.actionButton, styles.startButton]}
              onPress={() =>
                router.push({
                  pathname: '/start-training',
                  params: { trainingId: item.id },
                })
              }
            >
              <Ionicons name="play-circle-outline" size={20} color="#fff" />
              <Text style={styles.startButtonText}>Démarrer</Text>
            </TouchableOpacity>
            
            <View style={styles.secondaryActions}>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() =>
                  router.push({
                    pathname: '/training-builder',
                    params: { existingTraining: JSON.stringify(item) },
                  })
                }
                accessibilityLabel="Modifier"
              >
                <Feather name="edit-3" size={20} color="#4A6FA5" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => handleDeleteTraining(item.id)}
                accessibilityLabel="Supprimer"
              >
                <Feather name="trash-2" size={20} color="#ff4d4d" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.push('/')}
            accessibilityLabel="Home"
          >
            <Ionicons name="home-outline" size={28} color="#4A6FA5" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Mes Trainings</Text>
          <View style={styles.headerPlaceholder} />
        </View>

        {/* Liste des trainings */}
        <FlatList
          data={trainings}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="barbell-outline" size={80} color="#D1D5DB" />
              <Text style={styles.emptyTitle}>Aucun training</Text>
              <Text style={styles.emptySubtitle}>
                Créez votre premier training pour commencer
              </Text>
            </View>
          }
        />

        {/* Bouton d'ajout flottant */}
        <TouchableOpacity
          style={styles.floatingButton}
          onPress={() => router.push('/training-builder')}
        >
          <Ionicons name="add" size={30} color="#fff" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 15,
    paddingBottom: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerButton: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
    letterSpacing: -0.5,
  },
  headerPlaceholder: {
    width: 44,
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  cardContent: {
    padding: 20,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  trainingIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    lineHeight: 24,
  },
  cardStats: {
    flexDirection: 'row',
    marginBottom: 20,
    gap: 16,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  statText: {
    marginLeft: 6,
    fontSize: 14,
    color: '#4B5563',
    fontWeight: '500',
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  startButton: {
    backgroundColor: '#4A6FA5',
    flex: 1,
    marginRight: 12,
  },
  startButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F9FAFB',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#6B7280',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#9CA3AF',
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 22,
  },
  floatingButton: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#4A6FA5',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    zIndex: 100,
  },
});