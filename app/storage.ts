import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'TRAININGS';

export type ExerciseSet = {
  reps: number;
  weight?: number;
};

export type ExerciseItem = {
  id: string;
  type: 'exercise';
  name: string;
  sets: ExerciseSet[];
  repInterval: number;
  rest: number;
  calories: number;
  categoryId?: string;
};

export type RestItem = {
  id: string;
  type: 'rest';
  duration: number;
};

export type SequenceItem = ExerciseItem | RestItem;

export type Training = {
  id: string;
  name: string;
  sequence: SequenceItem[];
  totalTime: number;
  totalCalories: number;
};

export async function getTrainings(): Promise<Training[]> {
  const data = await AsyncStorage.getItem(KEY);
  const trainings = data ? JSON.parse(data) : [];

  // Migration des anciens trainings vers le nouveau format
  const migratedTrainings = trainings.map((training: any) => {
    if (!training.sequence) return training;
    
    // Migration de la séquence
    const migratedSequence = training.sequence.map((item: any) => {
      if (item.type === 'exercise') {
        // Vérifier si c'est l'ancien format (sets est un nombre)
        if (typeof item.sets === 'number') {
          // Convertir l'ancien format vers le nouveau
          const sets: ExerciseSet[] = [];
          for (let i = 0; i < item.sets; i++) {
            sets.push({
              reps: item.reps || 10,
              weight: undefined
            });
          }
          return {
            ...item,
            sets,
            repInterval: item.repInterval || 1.0,
            rest: item.rest || 60.0
          };
        }
        // Si c'est déjà le nouveau format, vérifier les champs manquants
        return {
          ...item,
          repInterval: item.repInterval || 1.0,
          rest: item.rest || 60.0
        };
      }
      return item;
    });

    // Calculer le temps total si manquant
    let totalTime = training.totalTime;
    if (!totalTime) {
      totalTime = calculateTotalTime(migratedSequence);
    }

    // Calculer les calories totales si manquantes
    let totalCalories = training.totalCalories;
    if (!totalCalories) {
      totalCalories = calculateTotalCalories(migratedSequence);
    }

    return {
      ...training,
      sequence: migratedSequence,
      totalTime,
      totalCalories
    } as Training;
  });

  return migratedTrainings;
}

export async function saveTraining(training: Training) {
  const existing = await getTrainings();
  const index = existing.findIndex((t) => t.id === training.id);
  if (index > -1) {
    existing[index] = training;
  } else {
    existing.push(training);
  }
  await AsyncStorage.setItem(KEY, JSON.stringify(existing));
}

export async function deleteTraining(id: string) {
  const existing = await getTrainings();
  const updated = existing.filter((t) => t.id !== id);
  await AsyncStorage.setItem(KEY, JSON.stringify(updated));
}

// Fonction pour calculer le temps total (pour la rétrocompatibilité)
function calculateTotalTime(sequence: SequenceItem[]): number {
  let total = 0;
  sequence.forEach(item => {
    if (item.type === 'exercise') {
      const totalReps = item.sets.reduce((sum, set) => sum + set.reps, 0);
      total += totalReps * item.repInterval + (item.sets.length - 1) * item.rest;
    } else {
      total += item.duration;
    }
  });
  return Math.round(total);
}

// Fonction pour calculer les calories totales (pour la rétrocompatibilité)
function calculateTotalCalories(sequence: SequenceItem[]): number {
  return sequence.reduce((total, item) => {
    if (item.type === 'exercise') {
      return total + (item.calories || 0);
    }
    return total;
  }, 0);
}