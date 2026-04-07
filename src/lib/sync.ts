import { supabase } from './supabase';
import { FoodEntry, Gender, Nutrients } from '../types';

/**
 * Supabase DB row shape (snake_case) <-> app FoodEntry (camelCase) 변환
 */

type EntryRow = {
  id: string;
  user_id: string;
  date: string;
  slot: string;
  food_name: string;
  servings: number;
  calories: number; carbs: number; protein: number; fat: number;
  saturated: number; poly: number; mono: number; trans: number;
  cholesterol: number; sodium: number; fiber: number; sugar: number;
  created_at: string;
};

function rowToEntry(r: EntryRow): FoodEntry {
  const nutrients: Nutrients = {
    calories: r.calories, carbs: r.carbs, protein: r.protein, fat: r.fat,
    saturated: r.saturated, poly: r.poly, mono: r.mono, trans: r.trans,
    cholesterol: r.cholesterol, sodium: r.sodium, fiber: r.fiber, sugar: r.sugar,
  };
  return {
    id: r.id,
    name: r.food_name,
    slot: r.slot as FoodEntry['slot'],
    date: r.date,
    servings: Number(r.servings),
    nutrients,
    createdAt: new Date(r.created_at).getTime(),
  };
}

function entryToRow(e: FoodEntry, userId: string) {
  return {
    id: e.id,
    user_id: userId,
    date: e.date,
    slot: e.slot,
    food_name: e.name,
    servings: e.servings,
    ...e.nutrients,
  };
}

export async function fetchEntries(userId: string): Promise<FoodEntry[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('food_entries')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as EntryRow[]).map(rowToEntry);
}

export async function insertEntry(entry: FoodEntry, userId: string) {
  if (!supabase) return;
  const { error } = await supabase.from('food_entries').insert(entryToRow(entry, userId));
  if (error) throw error;
}

export async function deleteEntry(id: string) {
  if (!supabase) return;
  const { error } = await supabase.from('food_entries').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchProfile(userId: string): Promise<{ gender: Gender | null }> {
  if (!supabase) return { gender: null };
  const { data } = await supabase.from('profiles').select('gender').eq('id', userId).maybeSingle();
  return { gender: (data?.gender as Gender) ?? null };
}

export async function upsertProfile(userId: string, gender: Gender) {
  if (!supabase) return;
  const target = gender === 'male' ? 2600 : 2000;
  const { error } = await supabase
    .from('profiles')
    .upsert({ id: userId, gender, daily_calorie_target: target });
  if (error) throw error;
}
