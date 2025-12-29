import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'TRAININGS';

export async function getTrainings() {
  const data = await AsyncStorage.getItem(KEY);
  return data ? JSON.parse(data) : [];
}

export async function saveTraining(training: any) {
  const existing = await getTrainings();
  // check if updating an existing training
  const index = existing.findIndex((t: any) => t.id === training.id);
  if (index > -1) {
    existing[index] = training;
  } else {
    existing.push(training);
  }
  await AsyncStorage.setItem(KEY, JSON.stringify(existing));
}

// Nouvelle fonction pour supprimer un training par id
export async function deleteTraining(id: string) {
  const existing = await getTrainings();
  const updated = existing.filter((t: any) => t.id !== id);
  await AsyncStorage.setItem(KEY, JSON.stringify(updated));
}