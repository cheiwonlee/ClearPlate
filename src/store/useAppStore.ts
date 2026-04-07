import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { FoodEntry, Gender, Nutrients, EMPTY_NUTRIENTS } from '../types';

interface AppState {
  gender: Gender | null;
  setGender: (g: Gender) => void;
  entries: FoodEntry[];
  addEntry: (e: FoodEntry) => void;
  removeEntry: (id: string) => void;
  hydrate: (entries: FoodEntry[], gender: Gender | null) => void;
  reset: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      gender: null,
      setGender: (g) => set({ gender: g }),
      entries: [],
      addEntry: (e) => set((s) => ({ entries: [...s.entries, e] })),
      removeEntry: (id) => set((s) => ({ entries: s.entries.filter((x) => x.id !== id) })),
      hydrate: (entries, gender) => set({ entries, gender }),
      reset: () => set({ gender: null, entries: [] }),
    }),
    { name: 'clearplate-store' }
  )
);

export function sumNutrients(entries: FoodEntry[]): Nutrients {
  return entries.reduce((acc, e) => {
    const k = Object.keys(acc) as (keyof Nutrients)[];
    k.forEach((key) => (acc[key] += e.nutrients[key] * e.servings));
    return acc;
  }, { ...EMPTY_NUTRIENTS });
}

export function dailyCalorieTarget(gender: Gender | null): number {
  return gender === 'male' ? 2600 : 2000;
}
