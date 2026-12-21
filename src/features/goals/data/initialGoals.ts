import type { Goal } from '../types/goal';

export const initialGoals: Goal[] = [
  {
    id: 'goal-travel',
    title: 'Explorer le monde',
    description: 'Découvrir de nouveaux horizons et créer de beaux souvenirs.',
    imageUrl: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=900&q=85',
    category: 'Voyage',
    createdAt: '2026-01-01',
    steps: [
      { id: 't1', title: 'Définir les destinations', completed: true },
      { id: 't2', title: 'Établir un budget voyage', completed: true },
      { id: 't3', title: 'Réserver une escapade', completed: false },
    ],
  },
  {
    id: 'goal-wellbeing',
    title: 'Prendre soin de moi',
    description: 'Construire une routine qui me fait du bien, à mon rythme.',
    imageUrl: 'https://images.unsplash.com/photo-1545205597-3d9d02c29597?w=900&q=85',
    category: 'Bien-être',
    createdAt: '2026-01-02',
    steps: [
      { id: 'w1', title: 'Bouger trois fois par semaine', completed: true },
      { id: 'w2', title: 'Installer une routine du soir', completed: false },
      { id: 'w3', title: 'Faire une pause sans écran', completed: false },
    ],
  },
  {
    id: 'goal-learning',
    title: 'Apprendre chaque jour',
    description: 'Faire grandir ma curiosité et développer une nouvelle compétence.',
    imageUrl: 'https://images.unsplash.com/photo-1455390582262-044c29d8385f?w=900&q=85',
    category: 'Apprentissage',
    createdAt: '2026-01-03',
    steps: [
      { id: 'l1', title: 'Choisir une compétence', completed: true },
      { id: 'l2', title: 'Suivre une formation', completed: false },
      { id: 'l3', title: 'Créer un petit projet', completed: false },
    ],
  },
  {
    id: 'goal-slow',
    title: 'Ralentir & savourer',
    description: 'Faire plus de place aux petits moments et à la créativité.',
    imageUrl: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=900&q=85',
    category: 'Personnel',
    createdAt: '2026-01-04',
    steps: [
      { id: 's1', title: 'Lire quelques pages chaque soir', completed: true },
      { id: 's2', title: 'Tenir un journal', completed: true },
      { id: 's3', title: 'Prévoir un moment créatif', completed: true },
    ],
  },
];
