import { FontAwesome5 } from '@expo/vector-icons';

export type ExerciseCategory = {
  id: string;
  name: string;
  icon: keyof typeof FontAwesome5.glyphMap;
  color: string;
};

export type PredefinedExercise = {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  difficulty: 'Débutant' | 'Intermédiaire' | 'Avancé';
  muscleGroups: string[];
};

export const categories: ExerciseCategory[] = [
  { id: '1', name: 'Pectoraux', icon: 'dumbbell', color: '#4A6FA5' },
  { id: '2', name: 'Dos', icon: 'people-carry', color: '#38A169' },
  { id: '3', name: 'Jambes', icon: 'running', color: '#DD6B20' },
  { id: '4', name: 'Épaules', icon: 'user-friends', color: '#805AD5' },
  { id: '5', name: 'Biceps', icon: 'hand-paper', color: '#3182CE' },
  { id: '6', name: 'Triceps', icon: 'hand-rock', color: '#D53F8C' },
  { id: '7', name: 'Abdominaux', icon: 'user-injured', color: '#00B5D8' },
  { id: '8', name: 'Cardio', icon: 'heartbeat', color: '#E53E3E' },
  { id: '9', name: 'Full Body', icon: 'user', color: '#38B2AC' },
  { id: '10', name: 'Ischios', icon: 'walking', color: '#ED8936' },
];

export const predefinedExercises: PredefinedExercise[] = [
  // Pectoraux
  { id: '1', name: 'Développé couché', description: 'Exercice de base pour les pectoraux', categoryId: '1', difficulty: 'Intermédiaire', muscleGroups: ['Pectoraux', 'Triceps', 'Épaules'] },
  { id: '2', name: 'Pompes', description: 'Exercice au poids du corps', categoryId: '1', difficulty: 'Débutant', muscleGroups: ['Pectoraux', 'Triceps', 'Épaules'] },
  { id: '3', name: 'Écarté couché', description: 'Isolation des pectoraux', categoryId: '1', difficulty: 'Débutant', muscleGroups: ['Pectoraux'] },
  { id: '4', name: 'Développé incliné', description: 'Pour le haut des pectoraux', categoryId: '1', difficulty: 'Intermédiaire', muscleGroups: ['Pectoraux supérieurs', 'Épaules'] },
  { id: '5', name: 'Dips', description: 'Exercice complet', categoryId: '1', difficulty: 'Avancé', muscleGroups: ['Pectoraux', 'Triceps'] },

  // Dos
  { id: '6', name: 'Tractions', description: 'Exercice fondamental pour le dos', categoryId: '2', difficulty: 'Intermédiaire', muscleGroups: ['Dorsaux', 'Biceps'] },
  { id: '7', name: 'Rowing barre', description: 'Développe l\'épaisseur du dos', categoryId: '2', difficulty: 'Intermédiaire', muscleGroups: ['Dorsaux', 'Trapèzes'] },
  { id: '8', name: 'Pull-over', description: 'Étirement et contraction du dos', categoryId: '2', difficulty: 'Débutant', muscleGroups: ['Dorsaux', 'Pectoraux'] },
  { id: '9', name: 'Tirage vertical', description: 'Pour la largeur du dos', categoryId: '2', difficulty: 'Débutant', muscleGroups: ['Dorsaux', 'Biceps'] },
  { id: '10', name: 'Shrugs', description: 'Pour les trapèzes', categoryId: '2', difficulty: 'Débutant', muscleGroups: ['Trapèzes'] },

  // Jambes
  { id: '11', name: 'Squats', description: 'Roi des exercices pour les jambes', categoryId: '3', difficulty: 'Intermédiaire', muscleGroups: ['Quadriceps', 'Fessiers', 'Ischios'] },
  { id: '12', name: 'Fentes', description: 'Exercice unilatéral', categoryId: '3', difficulty: 'Débutant', muscleGroups: ['Quadriceps', 'Fessiers'] },
  { id: '13', name: 'Presse à cuisses', description: 'Alternative au squat', categoryId: '3', difficulty: 'Débutant', muscleGroups: ['Quadriceps', 'Fessiers'] },
  { id: '14', name: 'Extensions de jambes', description: 'Isolation des quadriceps', categoryId: '3', difficulty: 'Débutant', muscleGroups: ['Quadriceps'] },

  // Épaules
  { id: '15', name: 'Développé militaire', description: 'Exercice de base pour les épaules', categoryId: '4', difficulty: 'Intermédiaire', muscleGroups: ['Épaules', 'Triceps'] },
  { id: '16', name: 'Élévations latérales', description: 'Pour les deltoïdes latéraux', categoryId: '4', difficulty: 'Débutant', muscleGroups: ['Épaules'] },
  { id: '17', name: 'Oiseau', description: 'Pour les deltoïdes postérieurs', categoryId: '4', difficulty: 'Débutant', muscleGroups: ['Épaules postérieures'] },
  { id: '18', name: 'Élévations frontales', description: 'Pour les deltoïdes antérieurs', categoryId: '4', difficulty: 'Débutant', muscleGroups: ['Épaules antérieures'] },

  // Biceps
  { id: '19', name: 'Curl barre', description: 'Exercice de base pour les biceps', categoryId: '5', difficulty: 'Débutant', muscleGroups: ['Biceps'] },
  { id: '20', name: 'Curl haltères', description: 'Permet une meilleure isolation', categoryId: '5', difficulty: 'Débutant', muscleGroups: ['Biceps'] },
  { id: '21', name: 'Curl marteau', description: 'Pour le brachial antérieur', categoryId: '5', difficulty: 'Débutant', muscleGroups: ['Biceps', 'Avant-bras'] },
  { id: '22', name: 'Curl concentré', description: 'Isolation maximale', categoryId: '5', difficulty: 'Débutant', muscleGroups: ['Biceps'] },

  // Triceps
  { id: '23', name: 'Extensions nuque', description: 'Pour la longue portion du triceps', categoryId: '6', difficulty: 'Débutant', muscleGroups: ['Triceps'] },
  { id: '24', name: 'Kick-back', description: 'Isolation du triceps', categoryId: '6', difficulty: 'Débutant', muscleGroups: ['Triceps'] },
  { id: '25', name: 'Barre au front', description: 'Exercice efficace pour les triceps', categoryId: '6', difficulty: 'Intermédiaire', muscleGroups: ['Triceps'] },
  { id: '26', name: 'Poulie haute', description: 'Pour la finition', categoryId: '6', difficulty: 'Débutant', muscleGroups: ['Triceps'] },

  // Abdominaux
  { id: '27', name: 'Crunch', description: 'Exercice de base pour les abdos', categoryId: '7', difficulty: 'Débutant', muscleGroups: ['Grand droit'] },
  { id: '28', name: 'Relevés de jambes', description: 'Pour le bas des abdos', categoryId: '7', difficulty: 'Débutant', muscleGroups: ['Grand droit', 'Obliques'] },
  { id: '29', name: 'Gainage', description: 'Exercice isométrique', categoryId: '7', difficulty: 'Débutant', muscleGroups: ['Transverse', 'Grand droit'] },
  { id: '30', name: 'Russian twist', description: 'Pour les obliques', categoryId: '7', difficulty: 'Intermédiaire', muscleGroups: ['Obliques', 'Grand droit'] },
  { id: '31', name: 'Mountain climber', description: 'Exercice dynamique', categoryId: '7', difficulty: 'Intermédiaire', muscleGroups: ['Grand droit', 'Obliques'] },

  // Cardio
  { id: '32', name: 'Burpees', description: 'Exercice complet cardio', categoryId: '8', difficulty: 'Avancé', muscleGroups: ['Full Body', 'Cardio'] },
  { id: '33', name: 'Jumping jacks', description: 'Échauffement cardio', categoryId: '8', difficulty: 'Débutant', muscleGroups: ['Cardio'] },
  { id: '34', name: 'Corde à sauter', description: 'Cardio efficace', categoryId: '8', difficulty: 'Intermédiaire', muscleGroups: ['Cardio', 'Mollets'] },
  { id: '35', name: 'Montée de genoux', description: 'Cardio dynamique', categoryId: '8', difficulty: 'Débutant', muscleGroups: ['Cardio', 'Abdominaux'] },

  // Full Body
  { id: '36', name: 'Thrusters', description: 'Squat + développé', categoryId: '9', difficulty: 'Avancé', muscleGroups: ['Jambes', 'Épaules'] },
  { id: '37', name: 'Clean & Press', description: 'Exercice olympique', categoryId: '9', difficulty: 'Avancé', muscleGroups: ['Full Body'] },
  { id: '38', name: 'Kettlebell swing', description: 'Exercice balistique', categoryId: '9', difficulty: 'Intermédiaire', muscleGroups: ['Fessiers', 'Dos'] },

  // Ischios
  { id: '39', name: 'Leg curl', description: 'Isolation des ischios', categoryId: '10', difficulty: 'Débutant', muscleGroups: ['Ischios'] },
  { id: '40', name: 'Soulevé de terre jambes tendues', description: 'Pour les ischios et fessiers', categoryId: '10', difficulty: 'Intermédiaire', muscleGroups: ['Ischios', 'Fessiers', 'Dos'] },
  { id: '41', name: 'Good morning', description: 'Exercice pour les ischios', categoryId: '10', difficulty: 'Avancé', muscleGroups: ['Ischios', 'Fessiers', 'Dos'] },
];

export const getExercisesByCategory = (categoryId: string) => {
  return predefinedExercises.filter(exercise => exercise.categoryId === categoryId);
};

export const getCategoryById = (categoryId: string) => {
  return categories.find(category => category.id === categoryId);
};