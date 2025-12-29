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
} from 'react-native';
import DraggableFlatList, { RenderItemParams } from 'react-native-draggable-flatlist';
import { router, useLocalSearchParams } from 'expo-router';
import { saveTraining, getTrainings } from './storage';
import { Ionicons, Feather, MaterialIcons, FontAwesome5 } from '@expo/vector-icons';

const { width, height } = Dimensions.get('window');

type ExerciseItem = {
  id: string;
  type: 'exercise';
  name: string;
  sets: number;
  reps: number;
  repInterval: number;
  rest: number;
};

type RestItem = {
  id: string;
  type: 'rest';
  duration: number;
};

type SequenceItem = ExerciseItem | RestItem;

export default function TrainingBuilder() {
  const params = useLocalSearchParams();
  const [trainingId, setTrainingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [sequence, setSequence] = useState<SequenceItem[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [currentType, setCurrentType] = useState<'exercise' | 'rest'>('exercise');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [fabMenuVisible, setFabMenuVisible] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // Form state for exercise
  const [exName, setExName] = useState('');
  const [exSets, setExSets] = useState('3');
  const [exReps, setExReps] = useState('10');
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
          setSequence(parsed.sequence || []);
          setTrainingId(parsed.id || null);
        }
      } catch (e) {
        console.error('Error parsing existing training:', e);
      }
    }
  }, [params?.existingTraining]);

  function openModal(type: 'exercise' | 'rest', itemToEdit?: SequenceItem) {
    setCurrentType(type);
    setEditingItemId(itemToEdit?.id || null);
    setHasChanges(false);

    if (itemToEdit) {
      if (itemToEdit.type === 'exercise') {
        setExName(itemToEdit.name ?? '');
        setExSets(itemToEdit.sets?.toString() ?? '3');
        setExReps(itemToEdit.reps?.toString() ?? '10');
        setExRepInterval(itemToEdit.repInterval?.toString() ?? '1.0');
        setExRest(itemToEdit.rest?.toString() ?? '60.0');
      } else {
        setRestDuration(itemToEdit.duration?.toString() ?? '60.0');
      }
    } else {
      if (type === 'exercise') {
        setExName('');
        setExSets('3');
        setExReps('10');
        setExRepInterval('1.0');
        setExRest('60.0');
      } else {
        setRestDuration('60.0');
      }
    }

    setTimeout(() => setModalVisible(true), 10);
    setFabMenuVisible(false);
  }

  const handleInputChange = (setter: React.Dispatch<React.SetStateAction<string>>, value: string) => {
    setter(value);
    setHasChanges(true);
  };

  function addOrUpdateItem() {
    if (currentType === 'exercise') {
      const newItem: ExerciseItem = {
        id: editingItemId || Date.now().toString() + Math.random().toString(36).substr(2, 9),
        type: 'exercise',
        name: exName || 'Exercice',
        sets: parseInt(exSets) || 3,
        reps: parseInt(exReps) || 10,
        repInterval: parseFloat(exRepInterval) || 1.0,
        rest: parseFloat(exRest) || 60.0,
      };
      
      if (editingItemId) {
        const updatedSequence = sequence.map(item => 
          item.id === editingItemId ? newItem : item
        );
        setSequence(updatedSequence);
      } else {
        setSequence([...sequence, newItem]);
      }
    } else {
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
    }
    
    setModalVisible(false);
    setEditingItemId(null);
    setHasChanges(false);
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
      (t: any) => t.name.toLowerCase() === name.trim().toLowerCase() && t.id !== trainingId
    );
    if (nameExists) {
      Alert.alert('Erreur', 'Un training avec ce nom existe déjà.');
      return;
    }
    
    const idToSave = trainingId ? trainingId : Date.now().toString();
    await saveTraining({ id: idToSave, name: name.trim(), sequence });
    router.replace('/training');
  }

  const formatTime = (seconds: number) => {
    if (seconds % 1 === 0) {
      return seconds.toString();
    }
    return seconds.toFixed(1);
  };

  const calculateTotalTime = () => {
    let total = 0;
    sequence.forEach(item => {
      if (item.type === 'exercise') {
        total += (item.sets * item.reps * item.repInterval) + (item.sets * item.rest);
      } else {
        total += item.duration;
      }
    });
    const minutes = Math.floor(total / 60);
    const seconds = Math.round(total % 60);
    return minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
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
              setModalVisible(false);
              setEditingItemId(null);
              setHasChanges(false);
            },
          },
        ]
      );
    } else {
      setModalVisible(false);
      setEditingItemId(null);
    }
  };

  const renderItem = ({ item, drag, isActive }: RenderItemParams<SequenceItem>) => {
    if (item.type === 'exercise') {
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
              <View style={styles.exerciseIcon}>
                <FontAwesome5 name="dumbbell" size={16} color="#4A6FA5" />
              </View>
            </View>
            
            <View style={styles.itemContent}>
              <Text style={styles.itemTitle} numberOfLines={1}>
                {item.name}
              </Text>
              <View style={styles.statsContainer}>
                <View style={styles.statBadge}>
                  <Feather name="repeat" size={12} color="#4A6FA5" />
                  <Text style={styles.statText}>{item.sets}×{item.reps}</Text>
                </View>
                <View style={styles.statBadge}>
                  <Feather name="clock" size={12} color="#4A6FA5" />
                  <Text style={styles.statText}>{formatTime(item.repInterval)}s/rép</Text>
                </View>
                <View style={styles.statBadge}>
                  <MaterialIcons name="restore" size={12} color="#4A6FA5" />
                  <Text style={styles.statText}>{formatTime(item.rest)}s repos</Text>
                </View>
              </View>
            </View>
          </View>
          
          <View style={styles.itemActions}>
            <TouchableOpacity 
              onPress={() => openModal('exercise', item)} 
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
                    {formatTime(item.duration)} secondes
                  </Text>
                </View>
              </View>
            </View>
          </View>
          
          <View style={styles.itemActions}>
            <TouchableOpacity 
              onPress={() => openModal('rest', item)} 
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
                <Text style={styles.durationBadge}>
                  ⏱️ {calculateTotalTime()}
                </Text>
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
                onPress={() => openModal('exercise')}
              >
                <Ionicons name="add-circle-outline" size={22} color="#fff" />
                <Text style={styles.addButtonText}>Exercice</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.addButton, styles.restButton]}
                onPress={() => openModal('rest')}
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
                  onPress={() => openModal('exercise')}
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
                  onPress={() => openModal('rest')}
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

        {/* Modal élégant - NE SE FERME PAS EN CLIQUANT DEHORS */}
        <Modal 
          visible={modalVisible} 
          animationType="slide" 
          transparent
          statusBarTranslucent
          onRequestClose={() => {
            // Gestion du bouton retour Android
            handleCancelModal();
          }}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalContainer}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 50 : 0}
          >
            {/* Fond non cliquable */}
            <View style={styles.modalBackdrop}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <View style={styles.modalIconContainer}>
                    {currentType === 'exercise' ? (
                      <View style={styles.modalExerciseIcon}>
                        <FontAwesome5 name="dumbbell" size={24} color="#4A6FA5" />
                      </View>
                    ) : (
                      <View style={styles.modalRestIcon}>
                        <Feather name="coffee" size={24} color="#DC2626" />
                      </View>
                    )}
                  </View>
                  <Text style={styles.modalTitle}>
                    {editingItemId ? 'Modifier' : 'Nouveau'} {currentType === 'exercise' ? 'exercice' : 'repos'}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    {editingItemId ? 'Mettez à jour les détails' : 'Remplissez les informations ci-dessous'}
                  </Text>
                </View>
                
                <ScrollView 
                  style={styles.modalScroll}
                  contentContainerStyle={styles.modalScrollContent}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  {currentType === 'exercise' ? (
                    <>
                      <View style={styles.inputGroup}>
                        <Text style={styles.inputLabel}>Nom de l'exercice</Text>
                        <View style={styles.inputWithIcon}>
                          <Feather name="type" size={20} color="#94A3B8" style={styles.inputIcon} />
                          <TextInput
                            style={styles.modalInput}
                            placeholder="ex: Pompes, Squats, Burpees..."
                            placeholderTextColor="#CBD5E1"
                            value={exName}
                            onChangeText={(text) => handleInputChange(setExName, text)}
                          />
                        </View>
                      </View>
                      
                      <View style={styles.grid}>
                        <View style={styles.gridColumn}>
                          <Text style={styles.inputLabel}>Séries</Text>
                          <View style={styles.counterInput}>
                            <TouchableOpacity
                              style={styles.counterButton}
                              onPress={() => {
                                const current = parseInt(exSets) || 1;
                                if (current > 1) {
                                  handleInputChange(setExSets, (current - 1).toString());
                                }
                              }}
                            >
                              <Text style={styles.counterButtonText}>−</Text>
                            </TouchableOpacity>
                            <TextInput
                              style={styles.counterValue}
                              value={exSets}
                              onChangeText={(text) => handleInputChange(setExSets, text)}
                              keyboardType="number-pad"
                              textAlign="center"
                            />
                            <TouchableOpacity
                              style={styles.counterButton}
                              onPress={() => {
                                const current = parseInt(exSets) || 1;
                                handleInputChange(setExSets, (current + 1).toString());
                              }}
                            >
                              <Text style={styles.counterButtonText}>+</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                        
                        <View style={styles.gridColumn}>
                          <Text style={styles.inputLabel}>Répétitions</Text>
                          <View style={styles.counterInput}>
                            <TouchableOpacity
                              style={styles.counterButton}
                              onPress={() => {
                                const current = parseInt(exReps) || 1;
                                if (current > 1) {
                                  handleInputChange(setExReps, (current - 1).toString());
                                }
                              }}
                            >
                              <Text style={styles.counterButtonText}>−</Text>
                            </TouchableOpacity>
                            <TextInput
                              style={styles.counterValue}
                              value={exReps}
                              onChangeText={(text) => handleInputChange(setExReps, text)}
                              keyboardType="number-pad"
                              textAlign="center"
                            />
                            <TouchableOpacity
                              style={styles.counterButton}
                              onPress={() => {
                                const current = parseInt(exReps) || 1;
                                handleInputChange(setExReps, (current + 1).toString());
                              }}
                            >
                              <Text style={styles.counterButtonText}>+</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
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
                          <Text style={styles.inputLabel}>Repos (s)</Text>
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
                    </>
                  ) : (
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
                  )}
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
                    onPress={addOrUpdateItem}
                  >
                    <Text style={styles.confirmActionText}>
                      {editingItemId ? 'Mettre à jour' : 'Ajouter'}
                    </Text>
                  </TouchableOpacity>
                </View>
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
    backgroundColor: 'rgba(74, 111, 165, 0.1)',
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
  itemTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 8,
  },
  restTitle: {
    color: '#DC2626',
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
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingBottom: Platform.OS === 'ios' ? 48 : 24,
    maxHeight: height * 0.85,
  },
  modalHeader: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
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
});