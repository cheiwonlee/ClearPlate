import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { searchFoods, FoodSearchResult } from '../lib/fatsecret';
import { useAppStore } from '../store/useAppStore';
import { useSyncedActions } from '../hooks/useSyncedActions';
import { MealSlot, MEAL_SLOTS } from '../types';

const CATEGORIES = [
  { emoji: '🍚', label: '한식' },
  { emoji: '🥟', label: '중식' },
  { emoji: '🍣', label: '일식' },
  { emoji: '🍝', label: '양식' },
  { emoji: '🍔', label: '패스트푸드' },
  { emoji: '🍰', label: '카페/디저트' },
  { emoji: '🥫', label: '가공식품' },
  { emoji: '✏️', label: '직접입력' },
];

export default function AddFood() {
  const { slot } = useParams<{ slot: MealSlot }>();
  const navigate = useNavigate();
  const { addEntry } = useSyncedActions();
  const entries = useAppStore((s) => s.entries);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<FoodSearchResult | null>(null);
  const [servings, setServings] = useState(1);

  const slotLabel = MEAL_SLOTS.find((s) => s.key === slot)?.label ?? '식단';

  const { data: results = [], isFetching } = useQuery({
    queryKey: ['foods', query],
    queryFn: () => searchFoods(query),
    enabled: query.length > 0,
  });

  const recent = Array.from(new Map(entries.slice(-10).reverse().map((e) => [e.name, e])).values()).slice(0, 4);

  function handleAdd() {
    if (!selected || !slot) return;
    addEntry({
      id: crypto.randomUUID(),
      name: selected.name,
      slot,
      date: format(new Date(), 'yyyy-MM-dd'),
      servings,
      nutrients: selected.nutrients,
      createdAt: Date.now(),
    });
    navigate('/');
  }

  return (
    <div className="pb-32 min-h-screen">
      {/* Top bar */}
      <div className="px-6 pt-12 pb-4 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="w-10 h-10 rounded-full bg-white border border-black/[0.05] grid place-items-center">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <div>
          <div className="text-[11px] tracking-[0.18em] text-sage-500 font-semibold">ADD MEAL</div>
          <h1 className="display text-2xl">{slotLabel}<span className="text-sage-400">.</span></h1>
        </div>
      </div>

      {/* Search */}
      <div className="px-6">
        <div className="bg-white rounded-2xl px-5 py-4 border border-black/[0.05] flex items-center gap-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-ink/30">
            <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" strokeLinecap="round" />
          </svg>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="어떤 음식을 드셨나요?"
            className="flex-1 bg-transparent outline-none text-[14px] placeholder:text-ink/30"
          />
        </div>
      </div>

      {/* Camera buttons */}
      <div className="px-6 mt-3 grid grid-cols-2 gap-3">
        <CameraBtn emoji="📷" label="사진으로 촬영" tone="sage" onClick={() => navigate(`/scan/${slot}`)} />
        <CameraBtn emoji="🖼️" label="갤러리에서" tone="butter" onClick={() => navigate(`/scan/${slot}`)} />
      </div>

      {/* Recent */}
      {recent.length > 0 && !query && (
        <div className="px-6 mt-6">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">최근 선택한 음식</div>
          <div className="flex flex-wrap gap-2">
            {recent.map((r) => (
              <button
                key={r.id}
                onClick={() => setQuery(r.name)}
                className="px-3 py-1.5 rounded-full bg-white border border-black/[0.06] text-[12px] text-ink/70"
              >
                {r.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Categories or results */}
      {query ? (
        <div className="px-6 mt-5">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">
            {isFetching ? '검색 중…' : `검색 결과 ${results.length}건`}
          </div>
          <div className="space-y-2">
            {results.map((r) => (
              <button
                key={r.id}
                onClick={() => { setSelected(r); setServings(1); }}
                className="w-full text-left bg-white rounded-2xl p-4 border border-black/[0.04] active:scale-[0.99] transition"
              >
                <div className="flex justify-between items-baseline">
                  <div>
                    <div className="font-semibold text-[14px]">{r.name}</div>
                    <div className="text-[11px] text-ink/40">{r.brand} · {r.servingDescription}</div>
                  </div>
                  <div className="text-right">
                    <div className="display text-lg tabular-nums">{Math.round(r.nutrients.calories)}</div>
                    <div className="text-[10px] text-ink/40 -mt-1">kcal</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="px-6 mt-6">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-3">음식 카테고리</div>
          <div className="grid grid-cols-4 gap-3">
            {CATEGORIES.map((c) => (
              <button key={c.label} onClick={() => setQuery(c.label)} className="bg-white rounded-2xl py-4 border border-black/[0.04] active:scale-95 transition">
                <div className="text-2xl">{c.emoji}</div>
                <div className="text-[11px] text-ink/60 mt-1">{c.label}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Selection modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/30 z-50 flex items-end justify-center" onClick={() => setSelected(null)}>
          <div className="w-full max-w-[440px] bg-cream rounded-t-[32px] p-6 pb-10" onClick={(e) => e.stopPropagation()}>
            <div className="w-12 h-1 bg-ink/10 rounded-full mx-auto mb-4" />
            <div className="text-[11px] tracking-wider text-sage-500 font-semibold">SELECTED</div>
            <h3 className="display text-2xl mt-1">{selected.name}</h3>
            <p className="text-[12px] text-ink/40">{selected.servingDescription}</p>

            <div className="mt-5 grid grid-cols-4 gap-2 text-center">
              <Stat label="kcal" value={Math.round(selected.nutrients.calories * servings)} />
              <Stat label="탄수" value={`${(selected.nutrients.carbs * servings).toFixed(1)}g`} />
              <Stat label="단백" value={`${(selected.nutrients.protein * servings).toFixed(1)}g`} />
              <Stat label="지방" value={`${(selected.nutrients.fat * servings).toFixed(1)}g`} />
            </div>

            <div className="mt-5 flex items-center justify-between bg-white rounded-2xl p-4">
              <span className="text-[13px]">섭취량</span>
              <div className="flex items-center gap-3">
                <button onClick={() => setServings(Math.max(0.5, servings - 0.5))} className="w-8 h-8 rounded-full bg-ink/[0.06] grid place-items-center">−</button>
                <span className="display text-xl tabular-nums w-10 text-center">{servings}</span>
                <button onClick={() => setServings(servings + 0.5)} className="w-8 h-8 rounded-full bg-ink/[0.06] grid place-items-center">+</button>
              </div>
            </div>

            <button onClick={handleAdd} className="btn-primary mt-4">기록하기</button>
          </div>
        </div>
      )}
    </div>
  );
}

function CameraBtn({ emoji, label, tone, onClick }: { emoji: string; label: string; tone: 'sage' | 'butter'; onClick?: () => void }) {
  const bg = tone === 'sage' ? 'bg-sage-50' : 'bg-butter/15';
  return (
    <button onClick={onClick} className={`${bg} rounded-2xl py-5 flex flex-col items-center gap-1 border border-black/[0.04] active:scale-95 transition`}>
      <span className="text-2xl">{emoji}</span>
      <span className="text-[12px] font-medium text-ink/70">{label}</span>
    </button>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-white rounded-xl py-3">
      <div className="display text-lg tabular-nums">{value}</div>
      <div className="text-[10px] text-ink/40">{label}</div>
    </div>
  );
}
