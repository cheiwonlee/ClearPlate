import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { FoodEntry, Gender, Nutrients, EMPTY_NUTRIENTS } from '../types';

interface AppState {
  gender: Gender | null;
  nickname: string | null;
  profilePhoto: string | null;
  setGender: (g: Gender) => void;
  setNickname: (n: string) => void;
  setProfilePhoto: (photo: string | null) => void;
  entries: FoodEntry[];
  addEntry: (e: FoodEntry) => void;
  addEntries: (es: FoodEntry[]) => void;
  removeEntry: (id: string) => void;
  favorites: FavoriteFood[];
  addFavorite: (f: FavoriteFood) => void;
  removeFavorite: (id: string) => void;
  notificationsEnabled: boolean;
  setNotificationsEnabled: (b: boolean) => void;
  sodiumChecks: boolean[];
  setSodiumChecks: (checks: boolean[]) => void;
  hydrate: (entries: FoodEntry[], gender: Gender | null, nickname?: string | null) => void;
  reset: () => void;
}

export interface FavoriteFood {
  id: string;
  name: string;
  brand?: string;
  category?: string;
  servingDescription: string;
  nutrients: Nutrients;
  addedAt: number;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      gender: null,
      nickname: null,
      profilePhoto: null,
      setGender: (g) => set({ gender: g }),
      setNickname: (n) => set({ nickname: n }),
      setProfilePhoto: (photo) => set({ profilePhoto: photo }),
      entries: [],
      addEntry: (e) => set((s) => ({ entries: [...s.entries, e] })),
      addEntries: (es) => set((s) => ({ entries: [...s.entries, ...es] })),
      removeEntry: (id) => set((s) => ({ entries: s.entries.filter((x) => x.id !== id) })),
      favorites: [],
      addFavorite: (f) => set((s) => {
        if (s.favorites.some((x) => x.id === f.id)) return s;
        return { favorites: [f, ...s.favorites] };
      }),
      removeFavorite: (id) => set((s) => ({ favorites: s.favorites.filter((x) => x.id !== id) })),
      notificationsEnabled: false,
      setNotificationsEnabled: (b) => set({ notificationsEnabled: b }),
      sodiumChecks: Array(10).fill(false),
      setSodiumChecks: (checks) => set({ sodiumChecks: checks }),
      hydrate: (entries, gender, nickname) => set({ entries, gender, nickname: nickname ?? null }),
      reset: () => set({ gender: null, nickname: null, profilePhoto: null, entries: [], favorites: [], sodiumChecks: Array(10).fill(false) }),
    }),
    { name: 'clearplate-store' }
  )
);

export function sumNutrients(entries: FoodEntry[]): Nutrients {
  return entries.reduce((acc, e) => {
    const k = Object.keys(acc) as (keyof Nutrients)[];
    k.forEach((key) => (acc[key] += (e.nutrients[key] ?? 0) * e.servings));
    return acc;
  }, { ...EMPTY_NUTRIENTS });
}

export function dailyCalorieTarget(gender: Gender | null): number {
  return gender === 'male' ? 2600 : 2000;
}
