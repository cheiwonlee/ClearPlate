import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { searchFoods, FoodSearchResult, estimateServingGrams } from '../lib/fatsecret';
import { useAppStore, FavoriteFood } from '../store/useAppStore';
import { useSyncedActions } from '../hooks/useSyncedActions';
import { MealSlot, MEAL_SLOTS, FoodEntry } from '../types';
import { NUTRIENT_INFO, HIGH_PER_100G as HIGH } from '../lib/nutrientInfo';

const CATEGORY_FOODS: Record<string, { emoji: string; items: string[] }> = {
  '한식': { emoji: '🍚', items: ['백미밥', '김치찌개', '된장찌개', '비빔밥', '불고기', '삼겹살', '김밥', '제육볶음', '냉면', '갈비탕', '잡채', '계란말이', '미역국', '떡볶이'] },
  '중식': { emoji: '🥟', items: ['짜장면', '짬뽕', '탕수육', '마파두부', '깐풍기', '볶음밥', '군만두', '훠궈', '양장피'] },
  '일식': { emoji: '🍣', items: ['초밥', '라멘', '돈카츠', '우동', '규동', '오니기리', '미소시루', '가츠동', '오코노미야키', '타코야키'] },
  '양식': { emoji: '🍝', items: ['파스타', '스테이크', '리조또', '샐러드', '오믈렛', '샌드위치', '수프', '라자냐'] },
  '패스트푸드': { emoji: '🍔', items: ['햄버거', '치킨', '피자', '감자튀김', '핫도그', '치즈버거', '너겟', '콜라'] },
  '카페/디저트': { emoji: '🍰', items: ['아메리카노', '카페라떼', '케이크', '쿠키', '마카롱', '도넛', '와플', '빙수', '크로와상', '베이글'] },
  '가공식품': { emoji: '🥫', items: ['신라면', '진라면', '컵라면', '소시지', '햄', '참치캔', '베이컨', '치즈', '요거트', '시리얼'] },
};

interface CartItem {
  food: FoodSearchResult;
  servings: number;
}

export default function AddFood() {
  const { slot } = useParams<{ slot: MealSlot }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addEntries } = useSyncedActions();
  const entries = useAppStore((s) => s.entries);
  const favorites = useAppStore((s) => s.favorites);
  const addFavorite = useAppStore((s) => s.addFavorite);
  const removeFavorite = useAppStore((s) => s.removeFavorite);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [cart, setCart] = useState<Map<string, CartItem>>(new Map());
  const [detailFood, setDetailFood] = useState<FoodSearchResult | null>(null);

  const slotLabel = MEAL_SLOTS.find((s) => s.key === slot)?.label ?? '식단';
  const targetDate = searchParams.get('date') || format(new Date(), 'yyyy-MM-dd');
  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const isToday = targetDate === todayKey;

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

  function toggleFavorite(food: FoodSearchResult) {
    const isFav = favorites.some((f) => f.id === food.id);
    if (isFav) removeFavorite(food.id);
    else addFavorite({
      id: food.id,
      name: food.name,
      brand: food.brand,
      category: food.category,
      servingDescription: food.servingDescription,
      nutrients: food.nutrients,
      addedAt: Date.now(),
    });
  }

  function addFavoriteToCart(fav: FavoriteFood) {
    toggleCart({
      id: fav.id,
      name: fav.name,
      brand: fav.brand,
      category: fav.category,
      servingDescription: fav.servingDescription,
      nutrients: fav.nutrients,
    });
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
    // 선택한 날짜로 돌아가기 (오늘이면 query 생략)
    navigate(isToday ? '/' : `/?date=${targetDate}`);
  }

  function handleCategoryClick(label: string) {
    if (label === '직접입력') {
      setQuery('');
      setActiveCategory(null);
      setTimeout(() => searchInputRef.current?.focus(), 50);
      return;
    }
    setActiveCategory(activeCategory === label ? null : label);
    setQuery('');
  }

  function handleFoodChipClick(name: string) {
    setQuery(name);
    setActiveCategory(null);
  }

  function handleManualEntry() {
    navigate(`/scan/${slot}?date=${targetDate}&manual=1`);
  }

  const cartTotalCal = Array.from(cart.values()).reduce(
    (sum, item) => sum + item.food.nutrients.calories * item.servings, 0
  );

  return (
    <div className={`min-h-screen ${cart.size > 0 ? 'pb-72' : 'pb-32'}`}>
      <div className="sticky top-0 z-30 bg-cream/85 backdrop-blur-md">
        <div className="px-6 pt-12 pb-4 flex items-center gap-3">
          <button onClick={() => navigate(isToday ? '/' : `/?date=${targetDate}`)} className="w-10 h-10 rounded-full bg-white border border-black/[0.05] grid place-items-center shrink-0 active:scale-95 transition shadow-sm">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <div>
            <div className="text-[11px] tracking-[0.18em] text-sage-500 font-semibold">
              {isToday ? 'ADD MEAL' : format(new Date(targetDate), 'yyyy.MM.dd')}
            </div>
            <h1 className="display text-2xl">{slotLabel}<span className="text-sage-400">.</span></h1>
          </div>
        </div>
      </div>

      <div className="px-6 animate-fade-in-up">
        <div className="bg-white rounded-2xl px-5 py-4 border border-black/[0.05] flex items-center gap-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-ink/30 shrink-0">
            <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" strokeLinecap="round" />
          </svg>
          <input
            ref={searchInputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActiveCategory(null); }}
            placeholder="예: 김치찌개, 신라면, 삼겹살"
            className="flex-1 min-w-0 bg-transparent outline-none text-[14px] placeholder:text-ink/30"
          />
          {query && <button onClick={() => setQuery('')} className="text-ink/30 text-sm shrink-0">✕</button>}
        </div>
        {query.length > 0 && (
          <p className="text-[10px] text-ink/40 mt-1.5 px-1">
            💡 오타나 공백은 자동으로 보정돼요
          </p>
        )}
      </div>

      {/* Quick actions */}
      <div className="px-6 mt-3 grid grid-cols-3 gap-2 animate-fade-in-up stagger-1">
        <button onClick={() => navigate(`/scan/${slot}?date=${targetDate}`)} className="bg-sage-50 rounded-2xl py-4 flex flex-col items-center gap-1 border border-black/[0.04] active:scale-95 transition">
          <span className="text-2xl">📷</span>
          <span className="text-[11px] font-medium text-ink/70">사진 촬영</span>
        </button>
        <button onClick={() => navigate(`/scan/${slot}?date=${targetDate}`)} className="bg-butter/15 rounded-2xl py-4 flex flex-col items-center gap-1 border border-black/[0.04] active:scale-95 transition">
          <span className="text-2xl">🖼️</span>
          <span className="text-[11px] font-medium text-ink/70">갤러리</span>
        </button>
        <button onClick={handleManualEntry} className="bg-white rounded-2xl py-4 flex flex-col items-center gap-1 border border-black/[0.04] active:scale-95 transition">
          <span className="text-2xl">✏️</span>
          <span className="text-[11px] font-medium text-ink/70">직접 입력</span>
        </button>
      </div>

      {/* Favorites */}
      {favorites.length > 0 && !query && !activeCategory && (
        <div className="px-6 mt-6 animate-fade-in-up stagger-2">
          <div className="flex items-center justify-between mb-2">
            <div className="text-[11px] tracking-wider text-ink/40 font-semibold flex items-center gap-1">
              <span>⭐</span> 즐겨찾기
            </div>
            <span className="text-[10px] text-ink/30">{favorites.length}개</span>
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1 pb-2">
            {favorites.map((fav) => (
              <button
                key={fav.id}
                onClick={() => addFavoriteToCart(fav)}
                className={`shrink-0 rounded-2xl p-3 border transition active:scale-95 w-36 ${
                  cart.has(fav.id) ? 'bg-sage-50 border-sage-300' : 'bg-white border-black/[0.04]'
                }`}
              >
                <div className="text-left">
                  <div className="text-[12px] font-semibold line-clamp-2 leading-tight h-[30px]">{fav.name}</div>
                  <div className="text-[9px] text-ink/40 truncate mt-0.5">{fav.brand}</div>
                  <div className="display text-base tabular-nums mt-1">
                    {Math.round(fav.nutrients.calories)}
                    <span className="text-[9px] text-ink/40 ml-0.5">kcal</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {recent.length > 0 && !query && !activeCategory && (
        <div className="px-6 mt-6 animate-fade-in-up stagger-2">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">최근 선택한 음식</div>
          <div className="flex flex-wrap gap-2">
            {recent.map((r) => (
              <button key={r.id} onClick={() => setQuery(r.name)} className="max-w-full px-3 py-1.5 rounded-full bg-white border border-black/[0.06] text-[12px] text-ink/70 active:scale-95 transition truncate">
                {r.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {query && (
        <div className="px-6 mt-5 animate-fade-in-up">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">
            {isFetching ? '검색 중…' : `검색 결과 ${results.length}건`}
          </div>
          <div className="space-y-2">
            {results.map((r, i) => (
              <div key={r.id} className="animate-fade-in-up" style={{ animationDelay: `${Math.min(i * 0.03, 0.3)}s` }}>
                <FoodResultCard
                  food={r}
                  selected={cart.has(r.id)}
                  isFavorite={favorites.some((f) => f.id === r.id)}
                  onToggle={() => toggleCart(r)}
                  onToggleFavorite={() => toggleFavorite(r)}
                  onDetail={() => setDetailFood(r)}
                />
              </div>
            ))}
            {!isFetching && results.length === 0 && (
              <div className="bg-white rounded-2xl p-6 text-center text-[13px] text-ink/40">
                검색 결과가 없어요. 다른 검색어를 시도해보세요.
              </div>
            )}
          </div>
        </div>
      )}

      {!query && (
        <div className="px-6 mt-6 animate-fade-in-up stagger-3">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-3">음식 카테고리</div>
          <div className="grid grid-cols-4 gap-3">
            {Object.entries(CATEGORY_FOODS).map(([label, data]) => (
              <button
                key={label}
                onClick={() => handleCategoryClick(label)}
                className={`rounded-2xl py-4 border transition active:scale-95 ${
                  activeCategory === label ? 'bg-sage-100 border-sage-300' : 'bg-white border-black/[0.04]'
                }`}
              >
                <div className="text-2xl">{data.emoji}</div>
                <div className="text-[11px] text-ink/60 mt-1">{label}</div>
              </button>
            ))}
          </div>

          {activeCategory && CATEGORY_FOODS[activeCategory] && (
            <div className="mt-5 animate-fade-in-up">
              <div className="flex items-center justify-between mb-2">
                <div className="text-[11px] tracking-wider text-sage-600 font-semibold">
                  {CATEGORY_FOODS[activeCategory].emoji} {activeCategory} 인기 음식
                </div>
                <span className="text-[10px] text-ink/40">탭하면 검색돼요</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {CATEGORY_FOODS[activeCategory].items.map((name) => (
                  <button
                    key={name}
                    onClick={() => handleFoodChipClick(name)}
                    className="px-3 py-2 rounded-xl bg-white border border-black/[0.06] text-[12px] text-ink/70 active:scale-95 transition hover:border-sage-300 hover:bg-sage-50"
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {cart.size > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 animate-slide-up">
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

      {detailFood && <FoodDetailModal food={detailFood} onClose={() => setDetailFood(null)} />}
    </div>
  );
}

function CartItemRow({ item, onUpdate, onRemove }: { item: CartItem; onUpdate: (s: number) => void; onRemove: () => void }) {
  const grams = item.servings * 100;
  const baseGrams = estimateServingGrams(item.food.category, item.food.name);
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
          <div className="text-[12px] font-semibold line-clamp-2 leading-tight break-all">{item.food.name}</div>
          <div className="text-[10px] text-ink/40 mt-0.5">
            {Math.round(grams)}g · {Math.round(item.food.nutrients.calories * item.servings)}kcal
          </div>
        </div>
        <button onClick={onRemove} className="w-5 h-5 grid place-items-center text-ink/30 hover:text-coral text-xs shrink-0">✕</button>
      </div>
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

function FoodResultCard({ food, selected, isFavorite, onToggle, onToggleFavorite, onDetail }: {
  food: FoodSearchResult; selected: boolean; isFavorite: boolean; onToggle: () => void; onToggleFavorite: () => void; onDetail: () => void;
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
          <div className="font-semibold text-[14px] line-clamp-2 leading-tight break-all">{food.name}</div>
          <div className="text-[10px] text-ink/40 mt-1 truncate">{food.brand} · {food.servingDescription}</div>
        </button>
        <div className="flex gap-1 shrink-0">
          <button
            onClick={onToggleFavorite}
            className={`w-7 h-7 grid place-items-center transition active:scale-90 ${
              isFavorite ? 'text-butter' : 'text-ink/20 hover:text-butter'
            }`}
            title={isFavorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill={isFavorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" strokeLinejoin="round" />
            </svg>
          </button>
          <button onClick={onDetail} className="w-7 h-7 rounded-full bg-ink/[0.04] grid place-items-center text-ink/40 hover:bg-sage-100 hover:text-sage-600 transition" title="자세히 보기">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
      </div>
      <div className="flex items-end justify-between mt-2 gap-3">
        <div className="grid grid-cols-4 gap-1 text-center flex-1">
          <NutCell label="탄수" value={n.carbs} unit="g" />
          <NutCell label="단백" value={n.protein} unit="g" />
          <NutCell label="지방" value={n.fat} unit="g" />
          <NutCell label="나트륨" value={n.sodium} unit="mg" warn={n.sodium > HIGH.sodium} />
        </div>
        <button onClick={onToggle} className="flex items-center gap-2 shrink-0">
          <div className="text-right">
            <div className="display text-lg tabular-nums leading-none">{Math.round(n.calories)}</div>
            <div className="text-[9px] text-ink/40">kcal</div>
          </div>
          <div className={`w-7 h-7 rounded-full grid place-items-center text-sm transition ${
            selected ? 'bg-sage-500 text-cream' : 'bg-ink/[0.06] text-ink/40'
          }`}>
            {selected ? '✓' : '+'}
          </div>
        </button>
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
  const [tooltipKey, setTooltipKey] = useState<string | null>(null);
  const n = food.nutrients;

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-end justify-center animate-fade-in" onClick={onClose}>
      <div className="w-full max-w-[440px] bg-cream rounded-t-[32px] p-6 pb-10 max-h-[85vh] overflow-y-auto animate-slide-up" onClick={(e) => e.stopPropagation()}>
        <div className="w-12 h-1 bg-ink/10 rounded-full mx-auto mb-4" />
        <div className="text-[11px] tracking-wider text-sage-500 font-semibold">FOOD DETAIL</div>
        <h3 className="display text-2xl mt-1 line-clamp-3 leading-tight break-all">{food.name}</h3>
        <p className="text-[12px] text-ink/40 mt-1 line-clamp-2 break-all">{food.brand} · {food.servingDescription} 기준</p>

        <div className="mt-5 bg-white rounded-2xl p-5 border border-black/[0.04]">
          <div className="text-[10px] text-ink/40 tracking-wider font-semibold">CALORIES</div>
          <div className="display text-5xl tabular-nums mt-1">{Math.round(n.calories)}<span className="text-base text-ink/40 ml-2">kcal</span></div>
        </div>

        <div className="mt-3">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">3대 영양소</div>
          <div className="grid grid-cols-3 gap-2">
            <DetailStat label="탄수화물" value={n.carbs} unit="g" />
            <DetailStat label="단백질" value={n.protein} unit="g" />
            <DetailStat label="지방" value={n.fat} unit="g" />
          </div>
        </div>

        <div className="mt-3">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">지질 분석</div>
          <div className="grid grid-cols-2 gap-2">
            <DetailStat nKey="saturated" label="포화지방" value={n.saturated} unit="g" warn={n.saturated > HIGH.saturated} onClick={setTooltipKey} />
            <DetailStat nKey="trans" label="트랜스지방" value={n.trans} unit="g" warn={n.trans > HIGH.trans} onClick={setTooltipKey} />
            <DetailStat label="불포화지방" value={n.unsaturated} unit="g" good />
            <DetailStat nKey="cholesterol" label="콜레스테롤" value={n.cholesterol} unit="mg" warn={n.cholesterol > HIGH.cholesterol} onClick={setTooltipKey} />
          </div>
        </div>

        <div className="mt-3">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">위해가능영양소</div>
          <div className="grid grid-cols-2 gap-2">
            <DetailStat nKey="sodium" label="나트륨" value={n.sodium} unit="mg" warn={n.sodium > HIGH.sodium} onClick={setTooltipKey} />
            <DetailStat nKey="sugar" label="당류" value={n.sugar} unit="g" warn={n.sugar > HIGH.sugar} onClick={setTooltipKey} />
          </div>
        </div>

        <div className="mt-3">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">기타</div>
          <div className="grid grid-cols-2 gap-2">
            <DetailStat label="식이섬유" value={n.fiber} unit="g" good />
          </div>
        </div>

        <p className="text-[10px] text-ink/30 mt-3 text-center">💡 빨간 영양소를 탭하면 이유를 볼 수 있어요</p>
        <button onClick={onClose} className="btn-primary mt-4">닫기</button>
      </div>

      {tooltipKey && <RiskTooltip nutrientKey={tooltipKey} onClose={() => setTooltipKey(null)} />}
    </div>
  );
}

function RiskTooltip({ nutrientKey, onClose }: { nutrientKey: string; onClose: () => void }) {
  const info = NUTRIENT_INFO[nutrientKey];
  if (!info) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center px-6 animate-fade-in" onClick={onClose}>
      <div className="w-full max-w-[380px] bg-cream rounded-3xl p-6 animate-slide-up" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <div className="text-3xl">{info.emoji}</div>
          <div className="flex-1 min-w-0">
            <div className="text-[11px] tracking-wider text-coral font-semibold">고함량 영양소</div>
            <h2 className="display text-xl mt-0.5">{info.title}</h2>
          </div>
        </div>
        <div className="mt-4 rounded-2xl p-4 bg-coral/5 border border-coral/15">
          <div className="text-[11px] font-bold text-coral mb-1.5">⚠️ 왜 빨갛게 표시됐나요?</div>
          <p className="text-[12.5px] leading-relaxed text-ink/75">
            이 음식 100g에 {info.title.split(' ')[0]}이(가) 기준량보다 높게 들어있어요.
            일일 권장량은 {info.limit.toLocaleString()}{info.unit} 이하예요.
          </p>
        </div>
        <div className="mt-3 rounded-2xl p-4 bg-coral/5 border border-coral/10">
          <div className="text-[11px] font-bold text-coral mb-1.5">🚨 과다 섭취 시</div>
          <p className="text-[12.5px] leading-relaxed text-ink/75">{info.danger}</p>
        </div>
        <div className="mt-3 rounded-2xl p-4 bg-sage-50 border border-sage-100">
          <div className="text-[11px] font-bold text-sage-600 mb-1.5">💡 이렇게 해보세요</div>
          <p className="text-[12.5px] leading-relaxed text-ink/75">{info.tip}</p>
        </div>
        <button onClick={onClose} className="btn-primary mt-4">알겠어요</button>
      </div>
    </div>
  );
}

function DetailStat({ nKey, label, value, unit, warn, good, onClick }: {
  nKey?: string; label: string; value: number; unit: string; warn?: boolean; good?: boolean; onClick?: (key: string) => void;
}) {
  const color = warn ? 'text-coral' : good ? 'text-sage-600' : 'text-ink';
  const clickable = warn && nKey && onClick;

  const content = (
    <>
      <div className="text-[10px] text-ink/40 flex items-center gap-1">
        {label}
        {clickable && <span className="text-[9px] text-coral">ⓘ</span>}
      </div>
      <div className={`display text-lg tabular-nums ${color}`}>
        {value < 10 ? value.toFixed(1) : Math.round(value)}
        <span className="text-[10px] text-ink/40 font-normal ml-0.5">{unit}</span>
      </div>
    </>
  );

  if (clickable) {
    return (
      <button
        onClick={() => onClick(nKey!)}
        className="bg-white rounded-xl px-3 py-2.5 border border-coral/20 hover:border-coral/40 transition text-left"
      >
        {content}
      </button>
    );
  }

  return (
    <div className="bg-white rounded-xl px-3 py-2.5 border border-black/[0.04]">
      {content}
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
