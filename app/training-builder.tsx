import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ScrollView,
  SafeAreaView,
  Dimensions,
  FlatList,
} from 'react-native';
import DraggableFlatList, { RenderItemParams } from 'react-native-draggable-flatlist';
import { router, useLocalSearchParams } from 'expo-router';
import { saveTraining, getTrainings, type Training, type ExerciseItem, type ExerciseSet, type RestItem, type SequenceItem } from './storage';
import { Ionicons, Feather, MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import {
  categories,
  predefinedExercises,
  getExercisesByCategory,
  getCategoryById,
  type PredefinedExercise,
  type ExerciseCategory,
} from './predefinedExercises';

const { width, height } = Dimensions.get('window');

export default function TrainingBuilder() {
  const params = useLocalSearchParams();
  const [trainingId, setTrainingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [sequence, setSequence] = useState<SequenceItem[]>([]);
  // États pour les modals
  const [modalSelectCategoryVisible, setModalSelectCategoryVisible] = useState(false);
  const [modalSelectExerciseVisible, setModalSelectExerciseVisible] = useState(false);
  const [modalExerciseDetailsVisible, setModalExerciseDetailsVisible] = useState(false);
  const [modalRestVisible, setModalRestVisible] = useState(false);
  
  // États pour la sélection
  const [selectedCategory, setSelectedCategory] = useState<ExerciseCategory | null>(null);
  const [selectedExercise, setSelectedExercise] = useState<PredefinedExercise | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  
  // États pour le FAB
  const [fabMenuVisible, setFabMenuVisible] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // Form state for exercise details
  const [exSets, setExSets] = useState<ExerciseSet[]>([{ reps: 10, weight: undefined }]);
  const [exRepInterval, setExRepInterval] = useState('1.0');
  const [exRest, setExRest] = useState('60.0');
  
  // Form state for rest
  const [restDuration, setRestDuration] = useState('60.0');

  // Initialisation si existingTraining est fourni
  React.useEffect(() => {
    if (params?.existingTraining) {
      try {
        const parsed = JSON.parse(params.existingTraining as string);
        if (parsed && typeof parsed === 'object') {
          setName(parsed.name || '');
          
          // Migration des anciens exercices vers le nouveau format
          const migratedSequence = parsed.sequence ? parsed.sequence.map((item: any) => {
            if (item.type === 'exercise' && Array.isArray(item.sets)) {
              return item;
            }
            if (item.type === 'exercise' && !Array.isArray(item.sets)) {
              // Convertir l'ancien format vers le nouveau
              const sets: ExerciseSet[] = [];
              for (let i = 0; i < (item.sets || 1); i++) {
                sets.push({
                  reps: item.reps || 10,
                  weight: undefined
                });
              }
              return {
                ...item,
                sets
              };
            }
            return item;
          }) : [];
          
          setSequence(migratedSequence);
          setTrainingId(parsed.id || null);
        }
      } catch (e) {
        console.error('Error parsing existing training:', e);
      }
    }
  }, [params?.existingTraining]);

  // Fonctions pour ouvrir les différents modals
  function openExerciseModal() {
    setModalSelectCategoryVisible(true);
    setFabMenuVisible(false);
  }

  function openRestModal(itemToEdit?: RestItem) {
    setEditingItemId(itemToEdit?.id || null);
    setCurrentType('rest');
    
    if (itemToEdit) {
      setRestDuration(itemToEdit.duration?.toString() ?? '60.0');
    } else {
      setRestDuration('60.0');
    }
    
    setModalRestVisible(true);
    setFabMenuVisible(false);
  }

  function openEditExerciseModal(item: ExerciseItem) {
    setEditingItemId(item.id);
    setCurrentType('exercise');
    
    // Trouver l'exercice correspondant dans les prédéfinis
    const predefinedEx = predefinedExercises.find(ex => ex.name === item.name);
    if (predefinedEx) {
      setSelectedExercise(predefinedEx);
      const category = getCategoryById(predefinedEx.categoryId);
      if (category) {
        setSelectedCategory(category);
      }
    }
    
    // Remplir les détails
    setExSets(item.sets || [{ reps: 10, weight: undefined }]);
    setExRepInterval(item.repInterval?.toString() ?? '1.0');
    setExRest(item.rest?.toString() ?? '60.0');
    
    setModalExerciseDetailsVisible(true);
  }

  const [currentType, setCurrentType] = useState<'exercise' | 'rest'>('exercise');

  function handleInputChange(setter: React.Dispatch<React.SetStateAction<string>>, value: string) {
    setter(value);
    setHasChanges(true);
  }

  function calculateExerciseCalories(ex: {
    sets: ExerciseSet[];
    repInterval: number;
    rest: number;
  }) {
    const MET_BASE = 6.5;
    const BODY_WEIGHT = 75;
    const LOAD_KG = 40;
    const LOAD_FACTOR = 1 + (LOAD_KG / BODY_WEIGHT) * 0.3;

    const totalReps = ex.sets.reduce((sum, set) => sum + set.reps, 0);
    const totalSeconds = totalReps * ex.repInterval + (ex.sets.length - 1) * ex.rest;

    const durationHours = totalSeconds / 3600;

    const calories = MET_BASE * LOAD_FACTOR * BODY_WEIGHT * durationHours;

    return Math.round(calories);
  }

  function calculateTotalCalories() {
    return sequence.reduce((total, item) => {
      if (item.type === 'exercise') {
        return total + item.calories;
      }
      return total;
    }, 0);
  }

  function calculateTotalTime() {
    let total = 0;
    sequence.forEach(item => {
      if (item.type === 'exercise') {
        const totalReps = item.sets.reduce((sum, set) => sum + set.reps, 0);
        const exerciseTime = totalReps * item.repInterval + (item.sets.length - 1) * item.rest;
        total += exerciseTime;
      } else {
        total += item.duration;
      }
    });
    
    return Math.round(total);
  }

  function addOrUpdateExercise() {
    if (!selectedExercise) return;

    const calories = calculateExerciseCalories({
      sets: exSets,
      repInterval: parseFloat(exRepInterval) || 1.0,
      rest: parseFloat(exRest) || 60.0,
    });

    const newItem: ExerciseItem = {
      id: editingItemId || Date.now().toString() + Math.random().toString(36),
      type: 'exercise',
      name: selectedExercise.name,
      sets: exSets,
      repInterval: parseFloat(exRepInterval) || 1.0,
      rest: parseFloat(exRest) || 60.0,
      calories,
      categoryId: selectedExercise.categoryId,
    };

    if (editingItemId) {
      const updatedSequence = sequence.map(item => 
        item.id === editingItemId ? newItem : item
      );
      setSequence(updatedSequence);
    } else {
      setSequence([...sequence, newItem]);
    }
    
    resetExerciseModal();
  }

  function addOrUpdateRest() {
    const newItem: RestItem = {
      id: editingItemId || Date.now().toString() + Math.random().toString(36).substr(2, 9),
      type: 'rest',
      duration: parseFloat(restDuration) || 60.0,
    };
    
    if (editingItemId) {
      const updatedSequence = sequence.map(item => 
        item.id === editingItemId ? newItem : item
      );
      setSequence(updatedSequence);
    } else {
      setSequence([...sequence, newItem]);
    }
    
    setModalRestVisible(false);
    setEditingItemId(null);
    setHasChanges(false);
  }

  function resetExerciseModal() {
    setSelectedCategory(null);
    setSelectedExercise(null);
    setExSets([{ reps: 10, weight: undefined }]);
    setExRepInterval('1.0');
    setExRest('60.0');
    setEditingItemId(null);
    setHasChanges(false);
    setModalSelectCategoryVisible(false);
    setModalSelectExerciseVisible(false);
    setModalExerciseDetailsVisible(false);
  }

  function removeItem(id: string) {
    Alert.alert(
      'Supprimer',
      'Voulez-vous vraiment supprimer cet élément ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            const newSeq = sequence.filter(item => item.id !== id);
            setSequence(newSeq);
          },
        },
      ]
    );
  }

  async function save() {
    if (!name.trim()) {
      Alert.alert('Erreur', 'Veuillez donner un nom à votre training.');
      return;
    }
    
    if (sequence.length === 0) {
      Alert.alert('Erreur', 'Ajoutez au moins un exercice ou un repos.');
      return;
    }

    const trainings = await getTrainings();
    const nameExists = trainings.some(
      (t: Training) => t.name.toLowerCase() === name.trim().toLowerCase() && t.id !== trainingId
    );
    if (nameExists) {
      Alert.alert('Erreur', 'Un training avec ce nom existe déjà.');
      return;
    }
    
    const totalTime = calculateTotalTime();
    const totalCalories = calculateTotalCalories();
    
    const idToSave = trainingId ? trainingId : Date.now().toString();
    await saveTraining({ 
      id: idToSave, 
      name: name.trim(), 
      sequence,
      totalTime,
      totalCalories
    });
    router.replace('/training');
  }

  const formatTime = (seconds: number) => {
    if (seconds % 1 === 0) {
      return seconds.toString();
    }
    return seconds.toFixed(1);
  };

  const formatTotalTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    if (mins > 0) {
      return `${mins}m ${secs}s`;
    }
    return `${secs}s`;
  };

  const handleCancelModal = () => {
    if (hasChanges) {
      Alert.alert(
        'Modifications non enregistrées',
        'Vous avez des modifications non enregistrées. Voulez-vous vraiment annuler ?',
        [
          { text: 'Continuer', style: 'cancel' },
          {
            text: 'Annuler',
            style: 'destructive',
            onPress: () => {
              resetExerciseModal();
              setModalRestVisible(false);
            },
          },
        ]
      );
    } else {
      resetExerciseModal();
      setModalRestVisible(false);
    }
  };

  const updateSetReps = (index: number, value: string) => {
    const newSets = [...exSets];
    newSets[index] = {
      ...newSets[index],
      reps: parseInt(value) || 0
    };
    setExSets(newSets);
    setHasChanges(true);
  };

  const updateSetWeight = (index: number, value: string) => {
    const newSets = [...exSets];
    newSets[index] = {
      ...newSets[index],
      weight: value === '' ? undefined : parseFloat(value)
    };
    setExSets(newSets);
    setHasChanges(true);
  };

  const addSet = () => {
    const lastSet = exSets[exSets.length - 1];
    setExSets([...exSets, { reps: lastSet?.reps || 10, weight: undefined }]);
    setHasChanges(true);
  };

  const removeSet = (index: number) => {
    if (exSets.length > 1) {
      const newSets = exSets.filter((_, i) => i !== index);
      setExSets(newSets);
      setHasChanges(true);
    }
  };

  const renderItem = ({ item, drag, isActive }: RenderItemParams<SequenceItem>) => {
    if (item.type === 'exercise') {
      const exercise = item as ExerciseItem;
      const category = exercise.categoryId ? getCategoryById(exercise.categoryId) : null;
      
      return (
        <TouchableOpacity
          style={[
            styles.item,
            styles.exerciseItem,
            { 
              backgroundColor: isActive ? 'rgba(74, 111, 165, 0.1)' : '#FFFFFF',
              transform: [{ scale: isActive ? 1.02 : 1 }],
              shadowOpacity: isActive ? 0.25 : 0.15,
            },
          ]}
          onLongPress={drag}
          activeOpacity={0.9}
        >
          <View style={styles.itemLeft}>
            <View style={styles.dragHandle}>
              <Feather name="menu" size={20} color="#94A3B8" />
            </View>
            
            <View style={styles.itemIconContainer}>
              <View style={[
                styles.exerciseIcon,
                { backgroundColor: category ? `${category.color}15` : 'rgba(74, 111, 165, 0.1)' }
              ]}>
                {category ? (
                  <FontAwesome5 name={category.icon} size={16} color={category.color} />
                ) : (
                  <FontAwesome5 name="dumbbell" size={16} color="#4A6FA5" />
                )}
              </View>
            </View>
            
            <View style={styles.itemContent}>
              <View style={styles.itemHeader}>
                <Text style={styles.itemTitle} numberOfLines={1}>
                  {exercise.name}
                </Text>
                {category && (
                  <View style={[styles.categoryBadge, { backgroundColor: `${category.color}15` }]}>
                    <Text style={[styles.categoryText, { color: category.color }]}>
                      {category.name}
                    </Text>
                  </View>
                )}
              </View>
              
              <View style={styles.setsInfoContainer}>
                <Text style={styles.setsHeader}>
                  {exercise.sets.length} série{exercise.sets.length > 1 ? 's' : ''}
                </Text>
                <View style={styles.setsGrid}>
                  {exercise.sets.map((set, index) => (
                    <View key={index} style={styles.setBadge}>
                      <Text style={styles.setNumber}>S{index + 1}</Text>
                      <Text style={styles.setDetails}>
                        {set.reps} rep{set.reps > 1 ? 's' : ''}
                        {set.weight ? ` • ${set.weight}kg` : ''}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
              
              <View style={styles.statsContainer}>
                <View style={styles.statBadge}>
                  <Feather name="clock" size={12} color="#4A6FA5" />
                  <Text style={styles.statText}>{formatTime(exercise.repInterval)}s/rép</Text>
                </View>
                <View style={styles.statBadge}>
                  <MaterialIcons name="restore" size={12} color="#4A6FA5" />
                  <Text style={styles.statText}>{formatTime(exercise.rest)}s repos</Text>
                </View>
                <View style={styles.statBadge}>
                  <Ionicons name="flame-outline" size={12} color="#FF5900" />
                  <Text style={styles.statText}>{exercise.calories} kcal</Text>
                </View>
              </View>
            </View>
          </View>
          
          <View style={styles.itemActions}>
            <TouchableOpacity 
              onPress={() => openEditExerciseModal(item as ExerciseItem)} 
              style={styles.actionButton}
            >
              <Feather name="edit-2" size={18} color="#64748B" />
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={() => removeItem(item.id)} 
              style={[styles.actionButton, styles.deleteButton]}
            >
              <Feather name="trash-2" size={18} color="#EF4444" />
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      );
    } else {
      return (
        <TouchableOpacity
          style={[
            styles.item,
            styles.restItem,
            { 
              backgroundColor: isActive ? 'rgba(220, 38, 38, 0.1)' : '#FFFFFF',
              transform: [{ scale: isActive ? 1.02 : 1 }],
              shadowOpacity: isActive ? 0.25 : 0.15,
            },
          ]}
          onLongPress={drag}
          activeOpacity={0.9}
        >
          <View style={styles.itemLeft}>
            <View style={styles.dragHandle}>
              <Feather name="menu" size={20} color="#94A3B8" />
            </View>
            
            <View style={styles.itemIconContainer}>
              <View style={styles.restIcon}>
                <Feather name="coffee" size={16} color="#DC2626" />
              </View>
            </View>
            
            <View style={styles.itemContent}>
              <Text style={[styles.itemTitle, styles.restTitle]}>
                Repos
              </Text>
              <View style={styles.statsContainer}>
                <View style={[styles.statBadge, styles.restBadge]}>
                  <Feather name="clock" size={12} color="#DC2626" />
                  <Text style={[styles.statText, styles.restStatText]}>
                    {formatTime((item as RestItem).duration)} secondes
                  </Text>
                </View>
              </View>
            </View>
          </View>
          
          <View style={styles.itemActions}>
            <TouchableOpacity 
              onPress={() => openRestModal(item as RestItem)} 
              style={styles.actionButton}
            >
              <Feather name="edit-2" size={18} color="#64748B" />
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={() => removeItem(item.id)} 
              style={[styles.actionButton, styles.deleteButton]}
            >
              <Feather name="trash-2" size={18} color="#EF4444" />
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      );
    }
  };

  const renderCategoryItem = ({ item }: { item: ExerciseCategory }) => (
    <TouchableOpacity
      style={[styles.categoryItem, { borderLeftColor: item.color }]}
      onPress={() => {
        setSelectedCategory(item);
        setModalSelectCategoryVisible(false);
        setModalSelectExerciseVisible(true);
      }}
    >
      <View style={styles.categoryIconContainer}>
        <View style={[styles.categoryIcon, { backgroundColor: `${item.color}15` }]}>
          <FontAwesome5 name={item.icon} size={22} color={item.color} />
        </View>
      </View>
      
      <View style={styles.categoryContent}>
        <Text style={styles.categoryName}>{item.name}</Text>
        <Text style={styles.categoryCount}>
          {getExercisesByCategory(item.id).length} exercices
        </Text>
      </View>
      
      <Feather name="chevron-right" size={20} color="#94A3B8" />
    </TouchableOpacity>
  );

  const renderExerciseItem = ({ item }: { item: PredefinedExercise }) => (
    <TouchableOpacity
      style={styles.exerciseListItem}
      onPress={() => {
        setSelectedExercise(item);
        setModalSelectExerciseVisible(false);
        setModalExerciseDetailsVisible(true);
      }}
    >
      <View style={styles.exerciseListContent}>
        <Text style={styles.exerciseListName}>{item.name}</Text>
        <Text style={styles.exerciseListDescription} numberOfLines={2}>
          {item.description}
        </Text>
        <View style={styles.exerciseListTags}>
          <View style={[styles.difficultyBadge, getDifficultyColor(item.difficulty)]}>
            <Text style={styles.difficultyText}>{item.difficulty}</Text>
          </View>
          <View style={styles.muscleBadge}>
            <FontAwesome5 name="dumbbell" size={10} color="#64748B" />
            <Text style={styles.muscleText}>{item.muscleGroups[0]}</Text>
          </View>
        </View>
      </View>
      <Feather name="chevron-right" size={20} color="#94A3B8" />
    </TouchableOpacity>
  );

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'Débutant': return { backgroundColor: '#38A16915', borderColor: '#38A169' };
      case 'Intermédiaire': return { backgroundColor: '#D69E2E15', borderColor: '#D69E2E' };
      case 'Avancé': return { backgroundColor: '#E53E3E15', borderColor: '#E53E3E' };
      default: return { backgroundColor: '#CBD5E015', borderColor: '#CBD5E0' };
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {/* Header élégant */}
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
            >
              <View style={styles.backButtonInner}>
                <Ionicons name="chevron-back" size={24} color="#4A6FA5" />
              </View>
            </TouchableOpacity>
            
            <View style={styles.titleContainer}>
              <Text style={styles.headerTitle}>
                {trainingId ? 'Modifier' : 'Créer'} un Training
              </Text>
              {sequence.length > 0 && (
                <>
                  <Text style={styles.durationBadge}>
                    ⏱️ {formatTotalTime(calculateTotalTime())}
                  </Text>
                  <Text style={styles.durationBadge}>
                    🔥 {calculateTotalCalories()} kcal
                  </Text>
                </>
              )}
            </View>
            
            <TouchableOpacity style={styles.saveButtonSmall} onPress={save} disabled={sequence.length === 0}>
              <Text style={[styles.saveButtonSmallText, { opacity: sequence.length === 0 ? 0.5 : 1 }]}>
                {trainingId ? 'Modifier' : 'Sauvegarder'}
              </Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.nameInputContainer}>
            <Ionicons name="fitness-outline" size={24} color="#94A3B8" style={styles.nameIcon} />
            <TextInput
              style={styles.nameInput}
              value={name}
              onChangeText={setName}
              placeholder="Nom de votre training..."
              placeholderTextColor="#94A3B8"
            />
          </View>
        </View>

        {/* Séquence vide - Design moderne */}
        {sequence.length === 0 && (
          <View style={styles.emptyState}>
            <View style={styles.emptyStateIllustration}>
              <View style={styles.emptyCircle}>
                <Ionicons name="add-circle-outline" size={60} color="#E2E8F0" />
              </View>
            </View>
            <Text style={styles.emptyStateTitle}>Votre séquence est vide</Text>
            <Text style={styles.emptyStateSubtitle}>
              Commencez par ajouter votre premier exercice ou repos
            </Text>
            
            <View style={styles.addButtons}>
              <TouchableOpacity
                style={[styles.addButton, styles.exerciseButton]}
                onPress={openExerciseModal}
              >
                <Ionicons name="add-circle-outline" size={22} color="#fff" />
                <Text style={styles.addButtonText}>Exercice</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.addButton, styles.restButton]}
                onPress={() => openRestModal()}
              >
                <Ionicons name="time-outline" size={22} color="#fff" />
                <Text style={styles.addButtonText}>Repos</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Liste des items */}
        {sequence.length > 0 && (
          <View style={styles.sequenceContainer}>
            <View style={styles.sequenceHeader}>
              <View>
                <Text style={styles.sequenceTitle}>Votre séquence</Text>
                <Text style={styles.sequenceSubtitle}>
                  {sequence.length} élément{sequence.length > 1 ? 's' : ''} • Glissez pour réorganiser
                </Text>
              </View>
              <View style={styles.counterBadge}>
                <Text style={styles.counterText}>{sequence.length}</Text>
              </View>
            </View>
            
            <DraggableFlatList
              data={sequence}
              keyExtractor={item => item.id}
              renderItem={renderItem}
              onDragEnd={({ data }) => setSequence(data)}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              dragItemOverflow={false}
            />
          </View>
        )}

        {/* Menu FAB pour ajouter exercice ou repos */}
        {sequence.length > 0 && (
          <>
            {/* Menu des options FAB */}
            {fabMenuVisible && (
              <View style={styles.fabMenu}>
                <TouchableOpacity
                  style={[styles.fabMenuItem, { bottom: 140 }]}
                  onPress={openExerciseModal}
                >
                  <View style={[styles.fabMenuIcon, { backgroundColor: '#4A6FA5' }]}>
                    <FontAwesome5 name="dumbbell" size={20} color="#fff" />
                  </View>
                  <View style={styles.fabMenuLabel}>
                    <Text style={styles.fabMenuLabelText}>Exercice</Text>
                  </View>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[styles.fabMenuItem, { bottom: 80 }]}
                  onPress={() => openRestModal()}
                >
                  <View style={[styles.fabMenuIcon, { backgroundColor: '#DC2626' }]}>
                    <Feather name="coffee" size={20} color="#fff" />
                  </View>
                  <View style={styles.fabMenuLabel}>
                    <Text style={styles.fabMenuLabelText}>Repos</Text>
                  </View>
                </TouchableOpacity>
              </View>
            )}

            {/* Overlay pour fermer le menu */}
            {fabMenuVisible && (
              <TouchableOpacity
                style={styles.fabOverlay}
                activeOpacity={1}
                onPress={() => setFabMenuVisible(false)}
              />
            )}

            {/* Bouton FAB principal */}
            <TouchableOpacity
              style={[styles.fab, { backgroundColor: fabMenuVisible ? '#1E293B' : '#4A6FA5' }]}
              onPress={() => setFabMenuVisible(!fabMenuVisible)}
            >
              <View style={styles.fabInner}>
                {fabMenuVisible ? (
                  <Feather name="x" size={24} color="#fff" />
                ) : (
                  <Feather name="plus" size={24} color="#fff" />
                )}
              </View>
            </TouchableOpacity>
          </>
        )}

        {/* Modal 1 : Sélection de la catégorie */}
        <Modal
          visible={modalSelectCategoryVisible}
          animationType="slide"
          transparent
          statusBarTranslucent
          onRequestClose={() => setModalSelectCategoryVisible(false)}
        >
          <View style={styles.modalContainer}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View style={styles.modalIconContainer}>
                  <View style={styles.modalExerciseIcon}>
                    <FontAwesome5 name="dumbbell" size={24} color="#4A6FA5" />
                  </View>
                </View>
                <Text style={styles.modalTitle}>
                  Choisir une catégorie
                </Text>
                <Text style={styles.modalSubtitle}>
                  Sélectionnez le groupe musculaire ciblé
                </Text>
              </View>
              
              <FlatList
                data={categories}
                keyExtractor={(item) => item.id}
                renderItem={renderCategoryItem}
                contentContainerStyle={styles.modalScrollContent}
                showsVerticalScrollIndicator={false}
              />
              
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.modalActionButton, styles.cancelAction]}
                  onPress={() => setModalSelectCategoryVisible(false)}
                >
                  <Text style={styles.cancelActionText}>Annuler</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Modal 2 : Sélection de l'exercice */}
        <Modal
          visible={modalSelectExerciseVisible}
          animationType="slide"
          transparent
          statusBarTranslucent
          onRequestClose={() => {
            setModalSelectExerciseVisible(false);
            setModalSelectCategoryVisible(true);
          }}
        >
          <View style={styles.modalContainer}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <TouchableOpacity
                  style={styles.modalBackButton}
                  onPress={() => {
                    setModalSelectExerciseVisible(false);
                    setModalSelectCategoryVisible(true);
                  }}
                >
                  <Ionicons name="arrow-back" size={24} color="#4A6FA5" />
                </TouchableOpacity>
                
                <View style={styles.modalIconContainer}>
                  {selectedCategory && (
                    <View style={[styles.modalExerciseIcon, { backgroundColor: `${selectedCategory.color}15` }]}>
                      <FontAwesome5 name={selectedCategory.icon} size={24} color={selectedCategory.color} />
                    </View>
                  )}
                </View>
                <Text style={styles.modalTitle}>
                  {selectedCategory?.name}
                </Text>
                <Text style={styles.modalSubtitle}>
                  Choisissez un exercice
                </Text>
              </View>
              
              <FlatList
                data={selectedCategory ? getExercisesByCategory(selectedCategory.id) : []}
                keyExtractor={(item) => item.id}
                renderItem={renderExerciseItem}
                contentContainerStyle={styles.modalScrollContent}
                showsVerticalScrollIndicator={false}
              />
              
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.modalActionButton, styles.cancelAction]}
                  onPress={() => {
                    setModalSelectExerciseVisible(false);
                    setModalSelectCategoryVisible(true);
                  }}
                >
                  <Text style={styles.cancelActionText}>Retour</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Modal 3 : Détails de l'exercice */}
        <Modal
          visible={modalExerciseDetailsVisible}
          animationType="slide"
          transparent
          statusBarTranslucent
          onRequestClose={handleCancelModal}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalContainer}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 50 : 0}
          >
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <TouchableOpacity
                  style={styles.modalBackButton}
                  onPress={() => {
                    setModalExerciseDetailsVisible(false);
                    setModalSelectExerciseVisible(true);
                  }}
                >
                  <Ionicons name="arrow-back" size={24} color="#4A6FA5" />
                </TouchableOpacity>
                
                <View style={styles.modalIconContainer}>
                  {selectedCategory && (
                    <View style={[styles.modalExerciseIcon, { backgroundColor: `${selectedCategory.color}15` }]}>
                      <FontAwesome5 name={selectedCategory.icon} size={24} color={selectedCategory.color} />
                    </View>
                  )}
                </View>
                
                <View style={styles.exerciseTitleContainer}>
                  <Text style={styles.modalTitle} numberOfLines={1}>
                    {selectedExercise?.name}
                  </Text>
                  {selectedCategory && (
                    <View style={[styles.categoryBadgeSmall, { backgroundColor: `${selectedCategory.color}15` }]}>
                      <Text style={[styles.categoryTextSmall, { color: selectedCategory.color }]}>
                        {selectedCategory.name}
                      </Text>
                    </View>
                  )}
                </View>
                
                <Text style={styles.modalSubtitle}>
                  {selectedExercise?.description}
                </Text>
                
                <View style={styles.exerciseTags}>
                  <View style={[styles.difficultyBadge, getDifficultyColor(selectedExercise?.difficulty || 'Débutant')]}>
                    <Text style={styles.difficultyText}>{selectedExercise?.difficulty}</Text>
                  </View>
                  <View style={styles.muscleBadge}>
                    <FontAwesome5 name="dumbbell" size={10} color="#64748B" />
                    <Text style={styles.muscleText}>
                      {selectedExercise?.muscleGroups.join(', ')}
                    </Text>
                  </View>
                </View>
              </View>
              
              <ScrollView 
                style={styles.modalScroll}
                contentContainerStyle={styles.modalScrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {/* Configuration des séries */}
                <View style={styles.setsConfiguration}>
                  <View style={styles.setsHeaderRow}>
                    <Text style={styles.setsTitle}>Configuration des séries</Text>
                    <TouchableOpacity style={styles.addSetButton} onPress={addSet}>
                      <Ionicons name="add-circle" size={24} color="#4A6FA5" />
                    </TouchableOpacity>
                  </View>
                  
                  {exSets.map((set, index) => (
                    <View key={index} style={styles.setRow}>
                      <View style={styles.setNumberContainer}>
                        <Text style={styles.setNumberText}>Série {index + 1}</Text>
                      </View>
                      
                      <View style={styles.setInputs}>
                        <View style={styles.setInputGroup}>
                          <Text style={styles.setInputLabel}>Reps</Text>
                          <View style={styles.counterInputSmall}>
                            <TouchableOpacity
                              style={styles.counterButtonSmall}
                              onPress={() => {
                                const current = set.reps || 1;
                                if (current > 1) {
                                  updateSetReps(index, (current - 1).toString());
                                }
                              }}
                            >
                              <Text style={styles.counterButtonTextSmall}>−</Text>
                            </TouchableOpacity>
                            <TextInput
                              style={styles.counterValueSmall}
                              value={set.reps.toString()}
                              onChangeText={(text) => updateSetReps(index, text)}
                              keyboardType="number-pad"
                              textAlign="center"
                            />
                            <TouchableOpacity
                              style={styles.counterButtonSmall}
                              onPress={() => {
                                const current = set.reps || 1;
                                updateSetReps(index, (current + 1).toString());
                              }}
                            >
                              <Text style={styles.counterButtonTextSmall}>+</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                        
                        <View style={styles.setInputGroup}>
                          <Text style={styles.setInputLabel}>Poids (kg)</Text>
                          <View style={styles.numberInputContainerSmall}>
                            <TextInput
                              style={styles.numberInputSmall}
                              placeholder="Optionnel"
                              keyboardType="decimal-pad"
                              value={set.weight?.toString() || ''}
                              onChangeText={(text) => updateSetWeight(index, text)}
                              textAlign="center"
                            />
                          </View>
                        </View>
                        
                        <TouchableOpacity
                          style={styles.removeSetButton}
                          onPress={() => removeSet(index)}
                          disabled={exSets.length <= 1}
                        >
                          <Feather name="trash-2" size={18} color={exSets.length <= 1 ? "#CBD5E0" : "#EF4444"} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
                
                <View style={styles.grid}>
                  <View style={styles.gridColumn}>
                    <Text style={styles.inputLabel}>Temps par rép (s)</Text>
                    <View style={styles.numberInputContainer}>
                      <Feather name="clock" size={18} color="#94A3B8" style={styles.inputIcon} />
                      <TextInput
                        style={styles.numberInput}
                        placeholder="1.5"
                        keyboardType="decimal-pad"
                        value={exRepInterval}
                        onChangeText={(text) => handleInputChange(setExRepInterval, text)}
                        textAlign="right"
                      />
                    </View>
                  </View>
                  
                  <View style={styles.gridColumn}>
                    <Text style={styles.inputLabel}>Repos entre séries (s)</Text>
                    <View style={styles.numberInputContainer}>
                      <Feather name="pause-circle" size={18} color="#94A3B8" style={styles.inputIcon} />
                      <TextInput
                        style={styles.numberInput}
                        placeholder="60.0"
                        keyboardType="decimal-pad"
                        value={exRest}
                        onChangeText={(text) => handleInputChange(setExRest, text)}
                        textAlign="right"
                      />
                    </View>
                  </View>
                </View>
                
                <View style={styles.caloriesPreview}>
                  <Ionicons name="flame-outline" size={20} color="#FF5900" />
                  <Text style={styles.caloriesText}>
                    Calories estimées : {calculateExerciseCalories({
                      sets: exSets,
                      repInterval: parseFloat(exRepInterval) || 1.0,
                      rest: parseFloat(exRest) || 60.0,
                    })} kcal
                  </Text>
                </View>
              </ScrollView>
              
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.modalActionButton, styles.cancelAction]}
                  onPress={handleCancelModal}
                >
                  <Text style={styles.cancelActionText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalActionButton, styles.confirmAction]}
                  onPress={addOrUpdateExercise}
                >
                  <Text style={styles.confirmActionText}>
                    {editingItemId ? 'Mettre à jour' : 'Ajouter'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* Modal 4 : Repos */}
        <Modal
          visible={modalRestVisible}
          animationType="slide"
          transparent
          statusBarTranslucent
          onRequestClose={handleCancelModal}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalContainer}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 50 : 0}
          >
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View style={styles.modalIconContainer}>
                  <View style={styles.modalRestIcon}>
                    <Feather name="coffee" size={24} color="#DC2626" />
                  </View>
                </View>
                <Text style={styles.modalTitle}>
                  {editingItemId ? 'Modifier le repos' : 'Nouveau repos'}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {editingItemId ? 'Mettez à jour la durée' : 'Définissez la durée du repos'}
                </Text>
              </View>
              
              <ScrollView 
                style={styles.modalScroll}
                contentContainerStyle={styles.modalScrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                <View style={styles.fullWidthInput}>
                  <Text style={styles.inputLabel}>Durée du repos (secondes)</Text>
                  <View style={styles.numberInputContainer}>
                    <Feather name="coffee" size={20} color="#94A3B8" style={styles.inputIcon} />
                    <TextInput
                      style={styles.modalInput}
                      placeholder="ex: 30.5"
                      keyboardType="decimal-pad"
                      value={restDuration}
                      onChangeText={(text) => handleInputChange(setRestDuration, text)}
                    />
                  </View>
                </View>
              </ScrollView>
              
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.modalActionButton, styles.cancelAction]}
                  onPress={handleCancelModal}
                >
                  <Text style={styles.cancelActionText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalActionButton, styles.confirmAction]}
                  onPress={addOrUpdateRest}
                >
                  <Text style={styles.confirmActionText}>
                    {editingItemId ? 'Mettre à jour' : 'Ajouter'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFF',
  },
  container: {
    flex: 1,
    backgroundColor: '#F8FAFF',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 24,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    shadowColor: '#4A6FA5',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 8,
    marginBottom: 8,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  backButton: {
    marginRight: 12,
  },
  backButtonInner: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1E293B',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  durationBadge: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 2,
  },
  saveButtonSmall: {
    backgroundColor: '#4A6FA5',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  saveButtonSmallText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  nameInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  nameIcon: {
    marginRight: 12,
  },
  nameInput: {
    flex: 1,
    fontSize: 24,
    fontWeight: '700',
    color: '#1E293B',
    paddingVertical: 4,
    letterSpacing: -0.5,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    paddingBottom: 80,
  },
  emptyStateIllustration: {
    marginBottom: 32,
  },
  emptyCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#F8FAFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
  },
  emptyStateTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyStateSubtitle: {
    fontSize: 16,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 40,
  },
  addButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  addButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  exerciseButton: {
    backgroundColor: '#4A6FA5',
  },
  restButton: {
    backgroundColor: '#DC2626',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  sequenceContainer: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  sequenceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  sequenceTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E293B',
    letterSpacing: -0.5,
  },
  sequenceSubtitle: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 4,
  },
  counterBadge: {
    backgroundColor: '#4A6FA5',
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  listContent: {
    paddingBottom: 120,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    marginBottom: 12,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.5)',
  },
  exerciseItem: {
    borderLeftWidth: 6,
    borderLeftColor: '#4A6FA5',
  },
  restItem: {
    borderLeftWidth: 6,
    borderLeftColor: '#DC2626',
  },
  itemLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  dragHandle: {
    marginRight: 12,
    opacity: 0.5,
  },
  itemIconContainer: {
    marginRight: 16,
  },
  exerciseIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(220, 38, 38, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemContent: {
    flex: 1,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  itemTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E293B',
    flex: 1,
    marginRight: 8,
  },
  restTitle: {
    color: '#DC2626',
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  categoryText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  setsInfoContainer: {
    marginBottom: 12,
  },
  setsHeader: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4A6FA5',
    marginBottom: 8,
  },
  setsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  setBadge: {
    backgroundColor: 'rgba(74, 111, 165, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    minWidth: 70,
  },
  setNumber: {
    fontSize: 10,
    fontWeight: '700',
    color: '#4A6FA5',
    marginBottom: 2,
  },
  setDetails: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4A6FA5',
  },
  statsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(74, 111, 165, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    gap: 6,
  },
  restBadge: {
    backgroundColor: 'rgba(220, 38, 38, 0.08)',
  },
  statText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4A6FA5',
  },
  restStatText: {
    color: '#DC2626',
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F8FAFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  deleteButton: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    zIndex: 100,
  },
  fabInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#4A6FA5',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  fabOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    zIndex: 99,
  },
  fabMenu: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    zIndex: 101,
  },
  fabMenuItem: {
    position: 'absolute',
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  fabMenuIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
    marginLeft: 8,
  },
  fabMenuLabel: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  fabMenuLabelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingBottom: Platform.OS === 'ios' ? 48 : 24,
    maxHeight: height * 0.85,
    marginTop: 'auto',
  },
  modalHeader: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalBackButton: {
    position: 'absolute',
    left: 24,
    top: 32,
    zIndex: 1,
  },
  modalIconContainer: {
    marginBottom: 16,
  },
  modalExerciseIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: 'rgba(74, 111, 165, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalRestIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: 'rgba(220, 38, 38, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 15,
    color: '#64748B',
    textAlign: 'center',
  },
  modalScroll: {
    maxHeight: height * 0.5,
  },
  modalScrollContent: {
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  inputGroup: {
    marginBottom: 24,
  },
  fullWidthInput: {
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 12,
  },
  inputWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    paddingHorizontal: 16,
  },
  modalInput: {
    flex: 1,
    fontSize: 17,
    fontWeight: '500',
    color: '#1E293B',
    paddingVertical: 16,
    paddingHorizontal: 12,
  },
  inputIcon: {
    marginRight: 12,
  },
  grid: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  gridColumn: {
    flex: 1,
  },
  counterInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
  },
  counterButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterButtonText: {
    fontSize: 24,
    fontWeight: '600',
    color: '#4A6FA5',
    lineHeight: 26,
  },
  counterValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1E293B',
    minWidth: 40,
    textAlign: 'center',
  },
  numberInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    paddingHorizontal: 16,
  },
  numberInput: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: '#1E293B',
    paddingVertical: 16,
    paddingLeft: 12,
  },
  modalActions: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    paddingTop: 24,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  modalActionButton: {
    flex: 1,
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
  },
  cancelAction: {
    backgroundColor: '#F8FAFF',
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  confirmAction: {
    backgroundColor: '#4A6FA5',
  },
  cancelActionText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#64748B',
  },
  confirmActionText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  // Styles pour les catégories
  categoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#4A6FA5',
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  categoryIconContainer: {
    marginRight: 16,
  },
  categoryIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryContent: {
    flex: 1,
  },
  categoryName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 4,
  },
  categoryCount: {
    fontSize: 14,
    color: '#64748B',
  },
  // Styles pour les exercices
  exerciseListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  exerciseListContent: {
    flex: 1,
  },
  exerciseListName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 6,
  },
  exerciseListDescription: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 8,
    lineHeight: 20,
  },
  exerciseListTags: {
    flexDirection: 'row',
    gap: 8,
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  difficultyText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  muscleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  muscleText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  // Styles pour le titre de l'exercice
  exerciseTitleContainer: {
    alignItems: 'center',
    width: '100%',
    marginBottom: 8,
  },
  categoryBadgeSmall: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 8,
  },
  categoryTextSmall: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  exerciseTags: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  caloriesPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 89, 0, 0.08)',
    padding: 16,
    borderRadius: 16,
    marginTop: 8,
    gap: 8,
  },
  caloriesText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FF5900',
  },
  // Styles pour la configuration des séries
  setsConfiguration: {
    marginBottom: 24,
  },
  setsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  setsTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
  },
  addSetButton: {
    padding: 4,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: '#F8FAFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  setNumberContainer: {
    width: 80,
  },
  setNumberText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4A6FA5',
  },
  setInputs: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  setInputGroup: {
    flex: 1,
  },
  setInputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 4,
  },
  counterInputSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
  },
  counterButtonSmall: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterButtonTextSmall: {
    fontSize: 18,
    fontWeight: '600',
    color: '#4A6FA5',
    lineHeight: 20,
  },
  counterValueSmall: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    minWidth: 30,
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  numberInputContainerSmall: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
  },
  numberInputSmall: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    paddingVertical: 8,
    textAlign: 'center',
  },
  removeSetButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
});