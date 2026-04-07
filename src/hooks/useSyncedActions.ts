import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { useAuth } from './useAuth';
import { fetchEntries, fetchProfile, insertEntry, deleteEntry, upsertProfile } from '../lib/sync';
import { FoodEntry, Gender } from '../types';

/**
 * App.tsx에서 한 번만 호출. 로그인 시 Supabase → Zustand로 데이터 끌어옴.
 */
export function useHydrateFromCloud() {
  const hydrate = useAppStore((s) => s.hydrate);
  const { user, enabled } = useAuth();

  useEffect(() => {
    if (!enabled || !user) return;
    (async () => {
      try {
        const [entries, profile] = await Promise.all([
          fetchEntries(user.id),
          fetchProfile(user.id),
        ]);
        hydrate(entries, profile.gender);
      } catch (e) {
        console.error('Cloud hydration failed:', e);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, enabled]);
}

/**
 * 여러 페이지에서 호출. 로그인 상태면 로컬+클라우드 모두 쓰고,
 * 아니면 로컬만 쓰는 액션 래퍼.
 */
export function useSyncedActions() {
  const addEntryLocal = useAppStore((s) => s.addEntry);
  const removeEntryLocal = useAppStore((s) => s.removeEntry);
  const setGenderLocal = useAppStore((s) => s.setGender);
  const { user, enabled } = useAuth();

  return {
    addEntry: async (e: FoodEntry) => {
      addEntryLocal(e);
      if (enabled && user) {
        try { await insertEntry(e, user.id); }
        catch (err) { console.error('Cloud insert failed:', err); }
      }
    },
    removeEntry: async (id: string) => {
      removeEntryLocal(id);
      if (enabled && user) {
        try { await deleteEntry(id); }
        catch (err) { console.error('Cloud delete failed:', err); }
      }
    },
    setGender: async (g: Gender) => {
      setGenderLocal(g);
      if (enabled && user) {
        try { await upsertProfile(user.id, g); }
        catch (err) { console.error('Profile upsert failed:', err); }
      }
    },
  };
}
