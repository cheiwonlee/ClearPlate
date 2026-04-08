import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { searchFoods, FoodSearchResult, estimateServingGrams } from '../lib/fatsecret';
import { useAppStore } from '../store/useAppStore';
import { useSyncedActions } from '../hooks/useSyncedActions';
import { MealSlot, MEAL_SLOTS, FoodEntry } from '../types';

const CATEGORIES: { emoji: string; label: string; seed: string }[] = [
  { emoji: '🍚', label: '한식', seed: '밥' },
  { emoji: '🥟', label: '중식', seed: '짜장면' },
  { emoji: '🍣', label: '일식', seed: '초밥' },
  { emoji: '🍝', label: '양식', seed: '파스타' },
  { emoji: '🍔', label: '패스트푸드', seed: '햄버거' },
  { emoji: '🍰', label: '카페/디저트', seed: '케이크' },
  { emoji: '🥫', label: '가공식품', seed: '라면' },
  { emoji: '✏️', label: '직접입력', seed: '__focus__' },
];

const HIGH = { sodium: 600, sugar: 17, saturated: 5, trans: 0.5, cholesterol: 150 };

interface CartItem {
  food: FoodSearchResult;
  servings: number; // 100g 기준 배수
}

export default function AddFood() {
  const { slot } = useParams<{ slot: MealSlot }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addEntries } = useSyncedActions();
  const entries = useAppStore((s) => s.entries);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<Map<string, CartItem>>(new Map());
  const [detailFood, setDetailFood] = useState<FoodSearchResult | null>(null);

  const slotLabel = MEAL_SLOTS.find((s) => s.key === slot)?.label ?? '식단';
  const targetDate = searchParams.get('date') || format(new Date(), 'yyyy-MM-dd');
  const isToday = targetDate === format(new Date(), 'yyyy-MM-dd');

  const { data: results = [], isFetching } = useQuery({
    queryKey: ['foods', query],
    queryFn: () => searchFoods(query),
    enabled: query.length > 0,
  });

  const recent = useMemo(
    () => Array.from(new Map(entries.slice(-15).reverse().map((e) => [e.name, e])).values()).slice(0, 5),
    [entries]
  );

  function toggleCart(food: FoodSearchResult) {
    const next = new Map(cart);
    if (next.has(food.id)) next.delete(food.id);
    else {
      const grams = estimateServingGrams(food.category, food.name);
      next.set(food.id, { food, servings: grams / 100 });
    }
    setCart(next);
  }

  function updateServings(id: string, servings: number) {
    const next = new Map(cart);
    const item = next.get(id);
    if (item) {
      next.set(id, { ...item, servings: Math.max(0.1, parseFloat(servings.toFixed(2))) });
      setCart(next);
    }
  }

  function removeFromCart(id: string) {
    const next = new Map(cart);
    next.delete(id);
    setCart(next);
  }

  async function handleSubmit() {
    if (cart.size === 0 || !slot) return;
    const newEntries: FoodEntry[] = Array.from(cart.values()).map((item) => ({
      id: crypto.randomUUID(),
      name: item.food.name,
      slot,
      date: targetDate,
      servings: item.servings,
      nutrients: item.food.nutrients,
      createdAt: Date.now(),
    }));
    await addEntries(newEntries);
    navigate('/');
  }

  function handleCategoryClick(seed: string) {
    if (seed === '__focus__') {
      setQuery('');
      setTimeout(() => searchInputRef.current?.focus(), 50);
    } else setQuery(seed);
  }

  const cartTotalCal = Array.from(cart.values()).reduce(
    (sum, item) => sum + item.food.nutrients.calories * item.servings, 0
  );

  return (
    <div className={`min-h-screen ${cart.size > 0 ? 'pb-72' : 'pb-32'}`}>
      <div className="px-6 pt-12 pb-4 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="w-10 h-10 rounded-full bg-white border border-black/[0.05] grid place-items-center">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <div>
          <div className="text-[11px] tracking-[0.18em] text-sage-500 font-semibold">
            {isToday ? 'ADD MEAL' : format(new Date(targetDate), 'yyyy.MM.dd')}
          </div>
          <h1 className="display text-2xl">{slotLabel}<span className="text-sage-400">.</span></h1>
        </div>
      </div>

      <div className="px-6">
        <div className="bg-white rounded-2xl px-5 py-4 border border-black/[0.05] flex items-center gap-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-ink/30">
            <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" strokeLinecap="round" />
          </svg>
          <input
            ref={searchInputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="예: 배추김치, 신라면, 삼겹살구이"
            className="flex-1 bg-transparent outline-none text-[14px] placeholder:text-ink/30"
          />
          {query && <button onClick={() => setQuery('')} className="text-ink/30 text-sm">✕</button>}
        </div>
      </div>

      <div className="px-6 mt-3 grid grid-cols-2 gap-3">
        <button onClick={() => navigate(`/scan/${slot}?date=${targetDate}`)} className="bg-sage-50 rounded-2xl py-4 flex flex-col items-center gap-1 border border-black/[0.04] active:scale-95 transition">
          <span className="text-2xl">📷</span>
          <span className="text-[12px] font-medium text-ink/70">사진으로 촬영</span>
        </button>
        <button onClick={() => navigate(`/scan/${slot}?date=${targetDate}`)} className="bg-butter/15 rounded-2xl py-4 flex flex-col items-center gap-1 border border-black/[0.04] active:scale-95 transition">
          <span className="text-2xl">🖼️</span>
          <span className="text-[12px] font-medium text-ink/70">갤러리에서</span>
        </button>
      </div>

      {recent.length > 0 && !query && (
        <div className="px-6 mt-6">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">최근 선택한 음식</div>
          <div className="flex flex-wrap gap-2">
            {recent.map((r) => (
              <button key={r.id} onClick={() => setQuery(r.name)} className="px-3 py-1.5 rounded-full bg-white border border-black/[0.06] text-[12px] text-ink/70">
                {r.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {query ? (
        <div className="px-6 mt-5">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">
            {isFetching ? '검색 중…' : `검색 결과 ${results.length}건`}
          </div>
          <div className="space-y-2">
            {results.map((r) => (
              <FoodResultCard
                key={r.id}
                food={r}
                selected={cart.has(r.id)}
                onToggle={() => toggleCart(r)}
                onDetail={() => setDetailFood(r)}
              />
            ))}
            {!isFetching && results.length === 0 && (
              <div className="bg-white rounded-2xl p-6 text-center text-[13px] text-ink/40">
                검색 결과가 없어요. 다른 검색어를 시도해보세요.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="px-6 mt-6">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-3">음식 카테고리</div>
          <div className="grid grid-cols-4 gap-3">
            {CATEGORIES.map((c) => (
              <button key={c.label} onClick={() => handleCategoryClick(c.seed)} className="bg-white rounded-2xl py-4 border border-black/[0.04] active:scale-95 transition">
                <div className="text-2xl">{c.emoji}</div>
                <div className="text-[11px] text-ink/60 mt-1">{c.label}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Cart */}
      {cart.size > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-40">
          <div className="mx-auto max-w-[440px] bg-white border-t border-black/[0.08] shadow-[0_-8px_24px_rgba(0,0,0,0.06)]">
            <div className="px-5 pt-3 pb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-ink text-cream display text-xs grid place-items-center">{cart.size}</div>
                <span className="text-[12px] font-semibold">선택한 음식</span>
              </div>
              <span className="display text-base tabular-nums">{Math.round(cartTotalCal)} kcal</span>
            </div>
            <div className="px-5 pb-2 max-h-60 overflow-y-auto space-y-2">
              {Array.from(cart.values()).map((item) => (
                <CartItemRow
                  key={item.food.id}
                  item={item}
                  onUpdate={(s) => updateServings(item.food.id, s)}
                  onRemove={() => removeFromCart(item.food.id)}
                />
              ))}
            </div>
            <div className="px-5 pb-6 pt-2">
              <button onClick={handleSubmit} className="btn-primary">
                {slotLabel}에 {cart.size}개 등록하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail modal */}
      {detailFood && (
        <FoodDetailModal food={detailFood} onClose={() => setDetailFood(null)} />
      )}
    </div>
  );
}

function CartItemRow({ item, onUpdate, onRemove }: { item: CartItem; onUpdate: (s: number) => void; onRemove: () => void }) {
  const grams = item.servings * 100;
  const baseGrams = estimateServingGrams(item.food.category, item.food.name);

  // 인분 프리셋 (각 음식별 1인분 추정 그램수에 비례)
  const presets = [
    { label: '한 입', grams: 20 },
    { label: '소접시', grams: 80 },
    { label: '1인분', grams: baseGrams },
    { label: '큰그릇', grams: Math.round(baseGrams * 1.5) },
  ];

  const currentLabel = presets.find((p) => Math.abs(p.grams - grams) < 5)?.label;

  return (
    <div className="bg-cream rounded-xl px-3 py-2.5">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="text-[12px] font-semibold truncate">{item.food.name}</div>
          <div className="text-[10px] text-ink/40 mt-0.5">
            {Math.round(grams)}g · {Math.round(item.food.nutrients.calories * item.servings)}kcal
          </div>
        </div>
        <button onClick={onRemove} className="w-5 h-5 grid place-items-center text-ink/30 hover:text-coral text-xs shrink-0">✕</button>
      </div>

      {/* Preset chips */}
      <div className="flex gap-1.5 mt-2 flex-wrap">
        {presets.map((p) => (
          <button
            key={p.label}
            onClick={() => onUpdate(p.grams / 100)}
            className={`text-[10px] px-2 py-1 rounded-full font-medium transition ${
              currentLabel === p.label ? 'bg-ink text-cream' : 'bg-white text-ink/60 border border-black/[0.05]'
            }`}
          >
            {p.label} <span className="text-[9px] opacity-60">{p.grams}g</span>
          </button>
        ))}
        <div className="flex items-center gap-1 ml-auto">
          <button onClick={() => onUpdate(item.servings - 0.1)} className="w-5 h-5 rounded-full bg-white border border-black/[0.05] text-[10px] grid place-items-center">−</button>
          <button onClick={() => onUpdate(item.servings + 0.1)} className="w-5 h-5 rounded-full bg-white border border-black/[0.05] text-[10px] grid place-items-center">+</button>
        </div>
      </div>
    </div>
  );
}

function FoodResultCard({ food, selected, onToggle, onDetail }: {
  food: FoodSearchResult; selected: boolean; onToggle: () => void; onDetail: () => void;
}) {
  const n = food.nutrients;
  const risks: string[] = [];
  if (n.sodium > HIGH.sodium) risks.push('고나트륨');
  if (n.sugar > HIGH.sugar) risks.push('고당류');
  if (n.saturated > HIGH.saturated) risks.push('고포화지방');
  if (n.trans > HIGH.trans) risks.push('트랜스지방');
  if (n.cholesterol > HIGH.cholesterol) risks.push('고콜레스테롤');

  return (
    <div className={`rounded-2xl p-4 border transition ${
      selected ? 'bg-sage-50 border-sage-300' : 'bg-white border-black/[0.04]'
    }`}>
      <div className="flex justify-between items-start gap-2">
        <button onClick={onToggle} className="flex-1 min-w-0 text-left">
          <div className="font-semibold text-[14px] truncate">{food.name}</div>
          <div className="text-[10px] text-ink/40 mt-0.5">{food.brand} · {food.servingDescription}</div>
        </button>
        <button onClick={onDetail} className="w-7 h-7 rounded-full bg-ink/[0.04] grid place-items-center text-ink/40 shrink-0" title="영양성분 자세히 보기">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button onClick={onToggle} className="text-right shrink-0">
          <div className="display text-lg tabular-nums leading-none">{Math.round(n.calories)}</div>
          <div className="text-[9px] text-ink/40">kcal</div>
        </button>
        <button onClick={onToggle} className={`shrink-0 w-7 h-7 rounded-full grid place-items-center text-sm transition ${
          selected ? 'bg-sage-500 text-cream' : 'bg-ink/[0.06] text-ink/40'
        }`}>
          {selected ? '✓' : '+'}
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1 mt-3 text-center">
        <NutCell label="탄수" value={n.carbs} unit="g" />
        <NutCell label="단백" value={n.protein} unit="g" />
        <NutCell label="지방" value={n.fat} unit="g" />
        <NutCell label="나트륨" value={n.sodium} unit="mg" warn={n.sodium > HIGH.sodium} />
      </div>

      {risks.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {risks.map((r) => (
            <span key={r} className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-coral/15 text-coral">⚠️ {r}</span>
          ))}
        </div>
      )}
    </div>
  );
}

function FoodDetailModal({ food, onClose }: { food: FoodSearchResult; onClose: () => void }) {
  const n = food.nutrients;
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-end justify-center" onClick={onClose}>
      <div className="w-full max-w-[440px] bg-cream rounded-t-[32px] p-6 pb-10 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="w-12 h-1 bg-ink/10 rounded-full mx-auto mb-4" />
        <div className="text-[11px] tracking-wider text-sage-500 font-semibold">FOOD DETAIL</div>
        <h3 className="display text-2xl mt-1">{food.name}</h3>
        <p className="text-[12px] text-ink/40">{food.brand} · {food.servingDescription} 기준</p>

        {/* Calorie hero */}
        <div className="mt-5 bg-white rounded-2xl p-5 border border-black/[0.04]">
          <div className="text-[10px] text-ink/40 tracking-wider font-semibold">CALORIES</div>
          <div className="display text-5xl tabular-nums mt-1">{Math.round(n.calories)}<span className="text-base text-ink/40 ml-2">kcal</span></div>
        </div>

        {/* Macros */}
        <div className="mt-3">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">3대 영양소</div>
          <div className="grid grid-cols-3 gap-2">
            <DetailStat label="탄수화물" value={n.carbs} unit="g" />
            <DetailStat label="단백질" value={n.protein} unit="g" />
            <DetailStat label="지방" value={n.fat} unit="g" />
          </div>
        </div>

        {/* Lipid breakdown */}
        <div className="mt-3">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">지질 분석</div>
          <div className="grid grid-cols-2 gap-2">
            <DetailStat label="포화지방" value={n.saturated} unit="g" warn={n.saturated > HIGH.saturated} />
            <DetailStat label="트랜스지방" value={n.trans} unit="g" warn={n.trans > HIGH.trans} />
            <DetailStat label="불포화지방" value={n.unsaturated} unit="g" good />
            <DetailStat label="콜레스테롤" value={n.cholesterol} unit="mg" warn={n.cholesterol > HIGH.cholesterol} />
          </div>
        </div>

        {/* Hazard */}
        <div className="mt-3">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">위해가능영양소</div>
          <div className="grid grid-cols-2 gap-2">
            <DetailStat label="나트륨" value={n.sodium} unit="mg" warn={n.sodium > HIGH.sodium} />
            <DetailStat label="당류" value={n.sugar} unit="g" warn={n.sugar > HIGH.sugar} />
          </div>
        </div>

        {/* Other */}
        <div className="mt-3">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">기타</div>
          <div className="grid grid-cols-2 gap-2">
            <DetailStat label="식이섬유" value={n.fiber} unit="g" good />
          </div>
        </div>

        <button onClick={onClose} className="btn-primary mt-5">닫기</button>
      </div>
    </div>
  );
}

function DetailStat({ label, value, unit, warn, good }: { label: string; value: number; unit: string; warn?: boolean; good?: boolean }) {
  const color = warn ? 'text-coral' : good ? 'text-sage-600' : 'text-ink';
  return (
    <div className="bg-white rounded-xl px-3 py-2.5 border border-black/[0.04]">
      <div className="text-[10px] text-ink/40">{label}</div>
      <div className={`display text-lg tabular-nums ${color}`}>
        {value < 10 ? value.toFixed(1) : Math.round(value)}<span className="text-[10px] text-ink/40 font-normal ml-0.5">{unit}</span>
      </div>
    </div>
  );
}

function NutCell({ label, value, unit, warn }: { label: string; value: number; unit: string; warn?: boolean }) {
  return (
    <div className="bg-ink/[0.03] rounded-lg py-1.5">
      <div className={`text-[11px] tabular-nums font-semibold ${warn ? 'text-coral' : 'text-ink/80'}`}>
        {value < 10 ? value.toFixed(1) : Math.round(value)}<span className="text-[9px] text-ink/40 font-normal">{unit}</span>
      </div>
      <div className="text-[9px] text-ink/40">{label}</div>
    </div>
  );
}
