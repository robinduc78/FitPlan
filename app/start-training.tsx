import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Vibration,
  SafeAreaView,
  Animated,
  Easing,
  Modal,
  Alert,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { getTrainings, type Training, type ExerciseItem, type RestItem } from './storage';
import { Ionicons, Feather } from '@expo/vector-icons';

type TrainingState = 'initial' | 'exercise' | 'rest' | 'betweenSets' | 'finished';

export default function StartTraining() {
  const { trainingId } = useLocalSearchParams();
  const [training, setTraining] = useState<Training | null>(null);
  const [trainingState, setTrainingState] = useState<TrainingState>('initial');
  const [timeLeft, setTimeLeft] = useState(3);
  const [currentItemIndex, setCurrentItemIndex] = useState(0);
  const [currentSet, setCurrentSet] = useState(0); // Index du set (0-based)
  const [currentRep, setCurrentRep] = useState(1);
  const [isPaused, setIsPaused] = useState(false);
  const [isResting, setIsResting] = useState(false);
  const [isStarted, setIsStarted] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  
  // Références pour le timer
  const timerRef = useRef<any>(null);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const startTimeRef = useRef<number>(0);
  const remainingTimeRef = useRef<number>(timeLeft);
  
  // État pour le temps total restant
  const [totalTimeRemaining, setTotalTimeRemaining] = useState<number>(0);
  const totalTrainingTimeRef = useRef<number>(0);
  const initialCountdownRef = useRef<any>(null);
  
  // Constantes
  const INITIAL_COUNTDOWN = 3;

  // Fonction pour obtenir le premier exercice
  const getFirstExercise = () => {
    if (!training) return null;
    
    for (let i = 0; i < training.sequence.length; i++) {
      if (training.sequence[i].type === 'exercise') {
        return training.sequence[i] as ExerciseItem;
      }
    }
    
    return null;
  };

  // Fonction pour obtenir le prochain exercice
  const getNextExercise = () => {
    if (!training) return null;
    
    // Chercher le prochain item de type exercise
    for (let i = currentItemIndex + 1; i < training.sequence.length; i++) {
      if (training.sequence[i].type === 'exercise') {
        return training.sequence[i] as ExerciseItem;
      }
    }
    
    return null;
  };

  // Calculer la progression du training
  const getTrainingProgressPercent = () => {
    if (!training || totalTrainingTimeRef.current === 0) return 0;
    
    // Temps total du training + compte à rebours initial
    const totalDuration = totalTrainingTimeRef.current + INITIAL_COUNTDOWN;
    const timeElapsed = totalDuration - totalTimeRemaining;
    
    return Math.max(0, Math.min(100, (timeElapsed / totalDuration) * 100));
  };

  // Charger le training
  useEffect(() => {
    const loadTraining = async () => {
      const trainings = await getTrainings();
      const found = trainings.find((t: Training) => t.id === trainingId);
      if (found) {
        setTraining(found);
        
        // Utiliser le temps total stocké
        const totalTime = found.totalTime || 0;
        totalTrainingTimeRef.current = totalTime;
        setTotalTimeRemaining(totalTime + INITIAL_COUNTDOWN);
      }
    };
    loadTraining();
  }, [trainingId]);


  // Animation de pulse
  useEffect(() => {
    if (trainingState === 'exercise' && !isPaused && isStarted) {
      const pulseAnimation = Animated.loop(
        Animated.sequence([
          Animated.timing(fadeAnim, {
            toValue: 0.7,
            duration: 300,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 300,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
      pulseAnimation.start();
      
      return () => pulseAnimation.stop();
    } else {
      fadeAnim.setValue(1);
    }
  }, [trainingState, isPaused, isStarted]);

  // Timer pour le compte à rebours initial
  useEffect(() => {
    if (trainingState === 'initial' && isStarted && !isPaused) {
      let count = INITIAL_COUNTDOWN;
      setTimeLeft(count);
      
      initialCountdownRef.current = setInterval(() => {
        count -= 0.1;
        setTimeLeft(prev => {
          const newTime = Math.max(0, prev - 0.1);
          return Math.round(newTime * 10) / 10;
        });
        
        // Mettre à jour le temps total restant
        setTotalTimeRemaining(prev => Math.max(0, prev - 0.1));
        
        if (count <= 0) {
          clearInterval(initialCountdownRef.current);
          initialCountdownRef.current = null;
          handleNextStep();
        }
      }, 100);
      
      return () => {
        if (initialCountdownRef.current) {
          clearInterval(initialCountdownRef.current);
          initialCountdownRef.current = null;
        }
      };
    }
  }, [isStarted, isPaused, trainingState]);

  // Timer principal (après l'initial)
  useEffect(() => {
    if (!training || !isStarted || isPaused || trainingState === 'finished' || trainingState === 'initial') return;

    startTimeRef.current = Date.now();
    remainingTimeRef.current = timeLeft;

    const tick = () => {
      const now = Date.now();
      const elapsed = (now - startTimeRef.current) / 1000;
      const newTime = Math.max(0, remainingTimeRef.current - elapsed);
      setTimeLeft(newTime);

      // Mettre à jour le temps total restant
      setTotalTimeRemaining(prev => {
        const updated = Math.max(0, prev - elapsed);
        return updated;
      });

      if (newTime <= 0 && timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
        handleNextStep();
      }
    };

    timerRef.current = setInterval(tick, 50);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPaused, trainingState, currentItemIndex, currentSet, currentRep, training, isStarted, timeLeft]);

  const formatTime = (seconds: number, isRest: boolean = false) => {
    if (isRest || seconds % 1 === 0) {
      return Math.round(seconds).toString();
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

  const startTraining = () => {
    setIsStarted(true);
    Vibration.vibrate(100);
  };

  const handleNextStep = () => {
    if (!training) return;

    switch (trainingState) {
      case 'initial':
        startFirstItem();
        break;

      case 'exercise':
        handleExerciseStep();
        break;

      case 'rest':
        handleRestComplete();
        break;

      case 'betweenSets':
        handleBetweenSetsComplete();
        break;

      case 'finished':
        break;
    }
  };

  const startFirstItem = () => {
    if (!training || training.sequence.length === 0) {
      setTrainingState('finished');
      return;
    }

    const firstItem = training.sequence[0];
    if (firstItem.type === 'exercise') {
      setTrainingState('exercise');
      setCurrentSet(0);
      setCurrentRep(1);
      setTimeLeft((firstItem as ExerciseItem).repInterval);
      setIsResting(false);
    } else {
      setTrainingState('rest');
      setTimeLeft((firstItem as RestItem).duration);
      setIsResting(true);
    }
  };

  const handleExerciseStep = () => {
    if (!training) return;

    const currentItem = training.sequence[currentItemIndex] as ExerciseItem;
    const currentSetData = currentItem.sets[currentSet];
    
    if (currentRep < currentSetData.reps) {
      setCurrentRep(prev => prev + 1);
      setTimeLeft(currentItem.repInterval);
      Vibration.vibrate(100);
    } else {
      if (currentSet < currentItem.sets.length - 1) {
        setTrainingState('betweenSets');
        setTimeLeft(currentItem.rest);
        setIsResting(true);
        Vibration.vibrate(500);
      } else {
        goToNextItem();
      }
    }
  };

  const handleBetweenSetsComplete = () => {
    if (!training) return;

    const currentItem = training.sequence[currentItemIndex] as ExerciseItem;
    
    setCurrentSet(prev => prev + 1);
    setCurrentRep(1);
    setTrainingState('exercise');
    setTimeLeft(currentItem.repInterval);
    setIsResting(false);
  };

  const handleRestComplete = () => {
    goToNextItem();
  };

  const goToNextItem = () => {
    if (!training) return;

    const nextIndex = currentItemIndex + 1;
    
    if (nextIndex >= training.sequence.length) {
      setTrainingState('finished');
      Vibration.vibrate(1000); // Vibration unique à la fin
      setTotalTimeRemaining(0);
      return;
    }

    setCurrentItemIndex(nextIndex);
    setCurrentSet(0);
    setCurrentRep(1);

    const nextItem = training.sequence[nextIndex];
    if (nextItem.type === 'exercise') {
      setTrainingState('exercise');
      setTimeLeft((nextItem as ExerciseItem).repInterval);
      setIsResting(false);
    } else {
      setTrainingState('rest');
      setTimeLeft((nextItem as RestItem).duration);
      setIsResting(true);
    }
  };

  const togglePause = () => {
    if (!isStarted) {
      startTraining();
    } else {
      setIsPaused(!isPaused);
      if (!isPaused) {
        Vibration.vibrate(100);
      }
    }
  };

  const confirmStopTraining = () => {
    setShowConfirmModal(true);
  };

  const stopTraining = () => {
    setShowConfirmModal(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (initialCountdownRef.current) {
      clearInterval(initialCountdownRef.current);
      initialCountdownRef.current = null;
    }
    router.replace('/training');
  };

  const goToHome = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (initialCountdownRef.current) {
      clearInterval(initialCountdownRef.current);
      initialCountdownRef.current = null;
    }
    router.replace('/');
  };

  const cancelStopTraining = () => {
    setShowConfirmModal(false);
  };

  if (!training) {
    return (
      <SafeAreaView style={[styles.container, styles.loadingContainer]}>
        <View style={styles.loadingContent}>
          <Ionicons name="barbell-outline" size={60} color="#4A6FA5" />
          <Text style={styles.loadingText}>Chargement du training...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const currentItem = training.sequence[currentItemIndex];
  const nextExercise = getNextExercise();
  const firstExercise = getFirstExercise();
  const trainingProgressPercent = getTrainingProgressPercent();

  // Rendu du contenu selon l'état
  const renderContent = () => {
    switch (trainingState) {
      case 'initial':
        return (
          <>
            <View style={styles.initialHeader}>
              <Ionicons name="barbell-outline" size={50} color="#000000ff" />
              <Text style={styles.title}>Préparez-vous !</Text>
            </View>
            
            <View style={styles.countdownContainer}>
              <Text style={styles.countdown}>
                {formatTime(timeLeft, true)}
              </Text>
              <Text style={styles.countdownLabel}>secondes</Text>
            </View>
            
            {firstExercise && (
              <View style={styles.firstExerciseContainer}>
                <Text style={styles.firstExerciseLabel}>Premier exercice:</Text>
                <Text style={styles.firstExerciseName}>{firstExercise.name}</Text>
                <Text style={styles.firstExerciseDetails}>
                  {firstExercise.sets.length} séries
                </Text>
              </View>
            )}
            
            <View style={styles.trainingInfo}>
              <Text style={styles.trainingName}>{training.name}</Text>
              <View style={styles.trainingStats}>
                <View style={styles.statItem}>
                  <Feather name="activity" size={16} color="#00ff44ff" />
                  <Text style={styles.statText}>
                    {training.sequence.filter(item => item.type === 'exercise').length} exercices
                  </Text>
                </View>
                <View style={styles.statItem}>
                  <Ionicons name="time-outline" size={16} color="#0000ffff" />
                  <Text style={styles.statText}>
                    {formatTotalTime(training.totalTime || 0)}
                  </Text>
                </View>
                <View style={styles.statItem}>
                  <Ionicons name="flame-outline" size={16} color="#ff5900ff" />
                  <Text style={styles.statText}>
                    {training.totalCalories || 0} kcal
                  </Text>
                </View>
              </View>
            </View>
          </>
        );

      case 'exercise':
        if (!currentItem || currentItem.type !== 'exercise') return null;
        const exercise = currentItem as ExerciseItem;
        const currentSetData = exercise.sets[currentSet];
        // CORRECTION : Calculer la progression uniquement pour la répétition actuelle
        const progressPercent = Math.max(0, Math.min(100, 
          ((exercise.repInterval - timeLeft) / exercise.repInterval) * 100
        ));
        
        return (
          <>
            <View style={styles.exerciseHeader}>
              <Animated.View style={{ opacity: fadeAnim }}>
                <Ionicons name="barbell-outline" size={50} color="#fff" />
              </Animated.View>
              <Text style={styles.title}>EXERCICE</Text>
            </View>
            
            <Text style={styles.exerciseName}>{exercise.name}</Text>
            
            <View style={styles.countdownContainer}>
              <Text style={styles.countdown}>
                {formatTime(timeLeft, isResting)}
              </Text>
              <Text style={styles.countdownLabel}>
                {isResting ? 'secondes de repos' : 'secondes'}
              </Text>
            </View>
            
            {!isResting ? (
              <>
                <View style={styles.repInfo}>
                  <Text style={styles.repText}>
                    Série {currentSet + 1}/{exercise.sets.length} • Rép {currentRep}/{currentSetData.reps}
                  </Text>
                  {currentSetData.weight && (
                    <Text style={styles.weightText}>
                      Poids: {currentSetData.weight}kg
                    </Text>
                  )}
                  <Text style={styles.repSubText}>
                    Temps par répétition: {formatTime(exercise.repInterval)}s
                  </Text>
                </View>
                
                <View style={styles.progressBar}>
                  <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
                </View>
              </>
            ) : (
              <Text style={styles.subtitle}>Repos entre répétitions</Text>
            )}
            
            <View style={styles.infoContainer}>
              <View style={styles.setsPreview}>
                <Text style={styles.setsPreviewTitle}>Configuration des séries:</Text>
                <View style={styles.setsList}>
                  {exercise.sets.map((set, index) => (
                    <View key={index} style={[
                      styles.setPreviewItem,
                      index === currentSet && styles.currentSetPreviewItem
                    ]}>
                      <Text style={[
                        styles.setPreviewText,
                        index === currentSet && styles.currentSetPreviewText
                      ]}>
                        S{index + 1}: {set.reps} rep{set.reps > 1 ? 's' : ''}
                        {set.weight ? ` • ${set.weight}kg` : ''}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          </>
        );

      case 'rest':
        if (!currentItem || currentItem.type !== 'rest') return null;
        const rest = currentItem as RestItem;
        
        return (
          <>
            <View style={styles.restHeader}>
              <Ionicons name="time-outline" size={50} color="#fff" />
              <Text style={styles.title}>REPOS</Text>
            </View>
            
            <View style={styles.countdownContainer}>
              <Text style={styles.countdown}>{formatTime(timeLeft, true)}</Text>
              <Text style={styles.countdownLabel}>secondes restantes</Text>
            </View>
            
            <View style={styles.restInfo}>
              <Text style={styles.infoText}>
                Profitez de ce temps pour récupérer
              </Text>
              
              {nextExercise && (
                <View style={styles.nextExerciseContainer}>
                  <Text style={styles.nextExerciseLabel}>Exercice suivant:</Text>
                  <Text style={styles.nextExerciseName}>{nextExercise.name}</Text>
                  <Text style={styles.nextExerciseDetails}>
                    {nextExercise.sets.length} séries
                  </Text>
                </View>
              )}
              
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { 
                  width: `${((rest.duration - timeLeft) / rest.duration) * 100}%`,
                  backgroundColor: '#fff'
                }]} />
              </View>
            </View>
          </>
        );

      case 'betweenSets':
        if (!currentItem || currentItem.type !== 'exercise') return null;
        const exerciseRest = currentItem as ExerciseItem;
        const nextSetData = exerciseRest.sets[currentSet + 1];
        
        return (
          <>
            <View style={styles.betweenSetsHeader}>
              <Ionicons name="cafe-outline" size={50} color="#fff" />
              <Text style={styles.title}>REPOS ENTRE SÉRIES</Text>
            </View>
            
            <View style={styles.countdownContainer}>
              <Text style={styles.countdown}>{formatTime(timeLeft, true)}</Text>
              <Text style={styles.countdownLabel}>secondes restantes</Text>
            </View>
            
            <View style={styles.betweenSetsInfo}>
              <Text style={styles.subtitle}>
                {exerciseRest.name}
              </Text>
              <Text style={styles.infoText}>
                Série {currentSet + 1} terminée • Prochaine série: {nextSetData?.reps || 0} répétitions
                {nextSetData?.weight ? ` • ${nextSetData.weight}kg` : ''}
              </Text>
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { 
                  width: `${((exerciseRest.rest - timeLeft) / exerciseRest.rest) * 100}%`
                }]} />
              </View>
            </View>
          </>
        );

      case 'finished':
        return (
          <>
            <View style={styles.finishedHeader}>
              <Ionicons name="diamond-outline" size={60} color="#c5c5c5ff" />
              <Text style={styles.title}>TRAINING TERMINÉ !</Text>
            </View>
            
            <Text style={styles.finishedText}>🎉 Félicitations ! 🎉</Text>
            
            <View style={styles.finishedInfo}>
              <Text style={styles.trainingName}>{training.name}</Text>
              <View style={styles.statsGrid}>
                <View style={styles.statCard}>
                  <Ionicons name="barbell-outline" size={24} color="#4aa553ff" />
                  <Text style={styles.statCardValue}>
                    {training.sequence.filter(item => item.type === 'exercise').length}
                  </Text>
                  <Text style={styles.statCardLabel}>Exercices</Text>
                </View>
                <View style={styles.statCard}>
                  <Ionicons name="timer-outline" size={24} color="#0342a1ff" />
                  <Text style={styles.statCardValue}>
                    {formatTotalTime(training.totalTime || 0)}
                  </Text>
                  <Text style={styles.statCardLabel}>Durée totale</Text>
                </View>
                <View style={styles.statCard}>
                  <Ionicons name="flame-outline" size={24} color="#ff5900ff" />
                  <Text style={styles.statCardValue}>
                    {training.totalCalories || 0} 
                  </Text>
                  <Text style={styles.statCardLabel}>kcal brulés</Text>
                </View>
              </View>
            </View>
            
            <Text style={styles.encouragementText}>
              Excellent travail ! Vous progressez chaque jour 🚀
            </Text>
          </>
        );

      default:
        return null;
    }
  };

  const getBackgroundColor = () => {
    switch (trainingState) {
      case 'initial':
        return ['#1a365d', '#2d3748'];
      case 'exercise':
        return isResting ? ['#2c5282', '#4a6fa5'] : ['#22543d', '#38a169'];
      case 'rest':
        return ['#742a2a', '#c53030'];
      case 'betweenSets':
        return ['#744210', '#ed8936'];
      case 'finished':
        return ['#234e52', '#38b2ac'];
      default:
        return ['#1a365d', '#2d3748'];
    }
  };

  const [bgColor1, bgColor2] = getBackgroundColor();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: bgColor1 }]}>
      {/* Modal de confirmation */}
      <Modal
        transparent={true}
        visible={showConfirmModal}
        animationType="fade"
        onRequestClose={cancelStopTraining}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Ionicons name="warning-outline" size={50} color="#FFD700" />
            <Text style={styles.modalTitle}>Quitter le training ?</Text>
            <Text style={styles.modalText}>
              Voulez-vous vraiment quitter ce training ? Votre progression sera perdue.
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity 
                style={[styles.modalButton, styles.modalCancelButton]} 
                onPress={cancelStopTraining}
              >
                <Text style={styles.modalButtonText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalButton, styles.modalConfirmButton]} 
                onPress={stopTraining}
              >
                <Text style={styles.modalButtonText}>Quitter</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* En-tête avec temps total restant */}
      {(trainingState !== 'initial' && trainingState !== 'finished') && (
        <View style={styles.totalTimeContainer}>
          <Ionicons name="timer-outline" size={16} color="#fff" />
          <Text style={styles.totalTimeText}>
            Temps restant: {formatTotalTime(totalTimeRemaining)}
          </Text>
        </View>
      )}

      <View style={styles.content}>
        {renderContent()}
      </View>

      {/* Indicateur de progression */}
      {trainingState !== 'initial' && trainingState !== 'finished' && currentItem && (
        <View style={styles.progressContainer}>
          <View style={styles.progressInfo}>
            <Text style={styles.progressText}>
              {formatTotalTime(totalTimeRemaining)} restants
            </Text>
            <Text style={styles.progressText}>
              • {formatTotalTime(totalTrainingTimeRef.current + INITIAL_COUNTDOWN - totalTimeRemaining)} écoulés
            </Text>
          </View>
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBarBackground}>
              <View style={[
                styles.progressBarFill, 
                { width: `${trainingProgressPercent}%` }
              ]} />
            </View>
          </View>
        </View>
      )}

      {/* Contrôles */}
      <View style={styles.controlsContainer}>
        {trainingState !== 'finished' ? (
          <>
            <TouchableOpacity 
              style={[styles.controlButton, styles.pauseButton]} 
              onPress={togglePause}
            >
              <Ionicons 
                name={!isStarted ? 'play-circle' : (isPaused ? 'play-circle' : 'pause-circle')} 
                size={24} 
                color="#fff" 
              />
              <Text style={styles.controlButtonText}>
                {!isStarted ? 'Commencer' : (isPaused ? 'Reprendre' : 'Pause')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.smallStopButton]} 
              onPress={confirmStopTraining}
            >
              <Ionicons name="close-circle" size={20} color="#fff" />
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TouchableOpacity
              style={[styles.controlButton, styles.homeButton]}
              onPress={goToHome}
            >
              <Ionicons name="home" size={24} color="#fff" />
              <Text style={styles.controlButtonText}>Accueil</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.controlButton, styles.trainingListButton]}
              onPress={stopTraining}
            >
              <Ionicons name="list" size={24} color="#fff" />
              <Text style={styles.controlButtonText}>Trainings</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContent: {
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 20,
    fontSize: 18,
    color: '#fff',
    fontWeight: '600',
  },
  totalTimeContainer: {
    position: 'absolute',
    top: 60,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    zIndex: 10,
  },
  totalTimeText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  initialHeader: {
    alignItems: 'center',
    marginBottom: 30,
  },
  exerciseHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  restHeader: {
    alignItems: 'center',
    marginBottom: 30,
  },
  betweenSetsHeader: {
    alignItems: 'center',
    marginBottom: 30,
  },
  finishedHeader: {
    alignItems: 'center',
    marginBottom: 30,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    marginTop: 15,
    textAlign: 'center',
    color: '#fff',
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 5,
  },
  countdownContainer: {
    alignItems: 'center',
    marginVertical: 30,
  },
  countdown: {
    fontSize: 96,
    fontWeight: '800',
    color: '#fff',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 3, height: 3 },
    textShadowRadius: 10,
    letterSpacing: 2,
  },
  countdownLabel: {
    fontSize: 18,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 10,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  firstExerciseContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    padding: 15,
    borderRadius: 15,
    marginBottom: 20,
    alignItems: 'center',
    width: '90%',
  },
  firstExerciseLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    marginBottom: 5,
  },
  firstExerciseName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#e8ec00ff',
    marginBottom: 5,
    textAlign: 'center',
  },
  firstExerciseDetails: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  exerciseName: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 10,
    textAlign: 'center',
    color: '#fff',
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 5,
    paddingHorizontal: 20,
  },
  repInfo: {
    alignItems: 'center',
    marginBottom: 20,
  },
  repText: {
    fontSize: 22,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 5,
  },
  weightText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFD700',
    marginBottom: 5,
  },
  repSubText: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  subtitle: {
    fontSize: 20,
    marginBottom: 20,
    textAlign: 'center',
    color: '#fff',
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  trainingInfo: {
    alignItems: 'center',
    marginTop: 30,
  },
  trainingName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 15,
    textAlign: 'center',
  },
  trainingStats: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 2,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  infoContainer: {
    marginTop: 30,
    width: '100%',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  infoItem: {
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  infoText: {
    fontSize: 18,
    marginBottom: 15,
    textAlign: 'center',
    color: '#fff',
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  restInfo: {
    alignItems: 'center',
    marginTop: 20,
  },
  nextExerciseContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    padding: 15,
    borderRadius: 15,
    marginVertical: 20,
    alignItems: 'center',
  },
  nextExerciseLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    marginBottom: 5,
  },
  nextExerciseName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 5,
    textAlign: 'center',
  },
  nextExerciseDetails: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  betweenSetsInfo: {
    alignItems: 'center',
    marginTop: 20,
  },
  finishedText: {
    fontSize: 30,
    fontWeight: 'bold',
    marginVertical: 20,
    color: 'rgba(16, 185, 129, 0.8)',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 3, height: 3 },
    textShadowRadius: 10,
  },
  finishedInfo: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 20,
    padding: 20,
    marginTop: 20,
    width: '90%',
    height: '50%',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 5,
    width: '100%',
  },
  statCard: {
    width: '48%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    marginBottom: 12,
  },
  statCardValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#fff',
    marginTop: 4,
  },
  statCardLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  encouragementText: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    marginTop: 25,
    paddingHorizontal: 20,
    fontStyle: 'italic',
  },
  progressContainer: {
    position: 'absolute',
    top: 10,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
  },
  progressInfo: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 8,
  },
  progressText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    marginHorizontal: 8,
  },
  progressBarContainer: {
    width: '100%',
  },
  progressBarBackground: {
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#fff',
    borderRadius: 2,
  },
  progressBar: {
    width: '80%',
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 10,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#FFD700',
    borderRadius: 3,
  },
  controlsContainer: {
    paddingHorizontal: 20,
    paddingBottom: 30,
    paddingTop: 10,
    backgroundColor: 'transparent',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  controlButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 15,
    flex: 1,
    marginRight: 10,
    height: 60,
  },
  smallStopButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(220, 38, 38, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  pauseButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  homeButton: {
    backgroundColor: 'rgba(74, 111, 165, 0.8)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  trainingListButton: {
    backgroundColor: 'rgba(16, 185, 129, 0.8)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  controlButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1a365d',
    borderRadius: 20,
    padding: 25,
    alignItems: 'center',
    width: '85%',
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 15,
    marginBottom: 10,
    textAlign: 'center',
  },
  modalText: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    marginBottom: 25,
    lineHeight: 22,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  modalButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginHorizontal: 5,
  },
  modalCancelButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  modalConfirmButton: {
    backgroundColor: 'rgba(220, 38, 38, 0.8)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  modalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  // Nouveaux styles pour l'affichage des séries
  setsPreview: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 12,
    width: '100%',
  },
  setsPreviewTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 8,
    textAlign: 'center',
  },
  setsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  setPreviewItem: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  currentSetPreviewItem: {
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    borderColor: '#FFD700',
  },
  setPreviewText: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.7)',
  },
  currentSetPreviewText: {
    color: '#FFD700',
    fontWeight: '600',
  },
});