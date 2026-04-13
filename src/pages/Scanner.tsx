import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { useSyncedActions } from '../hooks/useSyncedActions';
import { MealSlot, MEAL_SLOTS, EMPTY_NUTRIENTS, Nutrients, FoodEntry } from '../types';
import { recognizeFood, recognizeNutritionLabel } from '../lib/vision';
import { searchFoods, FoodSearchResult, estimateServingGrams } from '../lib/fatsecret';

type Mode = 'food' | 'label';
type Stage = 'mode-pick' | 'capture' | 'preview' | 'scanning' | 'food-results' | 'edit';

interface PickedItem {
  food: FoodSearchResult;
  servings: number;
}

export default function Scanner() {
  const { slot } = useParams<{ slot: MealSlot }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const { addEntry, addEntries } = useSyncedActions();

  const [mode, setMode] = useState<Mode>('food');
  const [stage, setStage] = useState<Stage>('mode-pick');
  const [preview, setPreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [progressLabel, setProgressLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [recognizedFoods, setRecognizedFoods] = useState<string[]>([]);
  const [searchResultsByFood, setSearchResultsByFood] = useState<Map<string, FoodSearchResult[]>>(new Map());
  // 멀티셀렉트: 여러 음식을 카트에 담을 수 있음
  const [picked, setPicked] = useState<Map<string, PickedItem>>(new Map());

  const [foodName, setFoodName] = useState('');
  const [servings, setServings] = useState(1);
  const [nutrients, setNutrients] = useState<Nutrients>(EMPTY_NUTRIENTS);

  const slotLabel = MEAL_SLOTS.find((s) => s.key === slot)?.label ?? '식단';
  const targetDate = searchParams.get('date') || format(new Date(), 'yyyy-MM-dd');
  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const isToday = targetDate === todayKey;
  const isManualMode = searchParams.get('manual') === '1';

  // manual=1 파라미터로 진입 시 바로 edit 단계로
  useEffect(() => {
    if (isManualMode) {
      setNutrients(EMPTY_NUTRIENTS);
      setFoodName('');
      setStage('edit');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setPreview(URL.createObjectURL(file));
    setStage('preview');
    setError(null);
  }

  async function runAnalysis() {
    if (!imageFile) return;
    setStage('scanning');
    setProgressLabel(mode === 'food' ? '음식 인식 중…' : '영양성분표 분석 중…');
    setError(null);
    setPicked(new Map());

    try {
      if (mode === 'food') {
        const result = await recognizeFood(imageFile);
        if (result.foods.length === 0) {
          setError('음식을 인식하지 못했어요. 다른 사진으로 시도해보세요.');
          setStage('preview');
          return;
        }

        setProgressLabel('영양 정보 검색 중…');
        const resultsMap = new Map<string, FoodSearchResult[]>();
        for (const name of result.foods) {
          try {
            const foods = await searchFoods(name);
            if (foods.length > 0) resultsMap.set(name, foods.slice(0, 5));
          } catch { /* skip */ }
        }

        setRecognizedFoods(result.foods);
        setSearchResultsByFood(resultsMap);
        setStage('food-results');
      } else {
        const extracted = await recognizeNutritionLabel(imageFile);
        const foundCount = Object.values(extracted).filter((v) => v !== 0).length;
        if (foundCount === 0) {
          setError('영양성분을 인식하지 못했어요. 직접 입력해주세요.');
        }
        setNutrients(extracted);
        setStage('edit');
      }
    } catch (err: any) {
      console.error('Analysis failed:', err);
      setError(`인식 실패: ${err?.message ?? '알 수 없는 오류'}`);
      if (mode === 'label') {
        setNutrients(EMPTY_NUTRIENTS);
        setStage('edit');
      } else {
        setStage('preview');
      }
    }
  }

  function togglePick(food: FoodSearchResult) {
    const next = new Map(picked);
    if (next.has(food.id)) next.delete(food.id);
    else {
      const grams = estimateServingGrams(food.category, food.name);
      next.set(food.id, { food, servings: grams / 100 });
    }
    setPicked(next);
  }

  async function saveMultiple() {
    if (picked.size === 0 || !slot) return;
    const newEntries: FoodEntry[] = Array.from(picked.values()).map((item) => ({
      id: crypto.randomUUID(),
      name: item.food.name,
      slot,
      date: targetDate,
      servings: item.servings,
      nutrients: item.food.nutrients,
      createdAt: Date.now(),
    }));
    await addEntries(newEntries);
    navigate(isToday ? '/' : `/?date=${targetDate}`);
  }

  function startManualEdit() {
    setNutrients(EMPTY_NUTRIENTS);
    setFoodName('');
    setStage('edit');
  }

  async function handleSave() {
    if (!foodName.trim() || !slot) return;
    await addEntry({
      id: crypto.randomUUID(),
      name: foodName.trim(),
      slot,
      date: targetDate,
      servings,
      nutrients,
      createdAt: Date.now(),
    });
    navigate(isToday ? '/' : `/?date=${targetDate}`);
  }

  function updateField(key: keyof Nutrients, value: string) {
    const num = parseFloat(value) || 0;
    setNutrients({ ...nutrients, [key]: num });
  }

  const pickedTotalCal = Array.from(picked.values()).reduce(
    (sum, item) => sum + item.food.nutrients.calories * item.servings, 0
  );

  return (
    <div className={`min-h-screen bg-cream ${picked.size > 0 ? 'pb-44' : 'pb-32'}`}>
      <div className="sticky top-0 z-30 bg-cream/85 backdrop-blur-md">
        <div className="px-6 pt-12 pb-4 flex items-center gap-3">
          <button onClick={() => navigate(isToday ? '/' : `/?date=${targetDate}`)} className="w-10 h-10 rounded-full bg-white border border-black/[0.05] grid place-items-center shadow-sm active:scale-95 transition">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <div>
            <div className="text-[11px] tracking-[0.18em] text-sage-500 font-semibold">
              {isManualMode ? 'MANUAL' : 'SCAN'}
            </div>
            <h1 className="display text-2xl">{slotLabel}<span className="text-sage-400">.</span></h1>
          </div>
        </div>
      </div>

      {/* MODE PICK */}
      {stage === 'mode-pick' && (
        <div className="px-6 mt-4 animate-fade-in-up">
          <h2 className="display text-xl mb-1">무엇을 찍었나요?</h2>
          <p className="text-[12px] text-ink/50 mb-5">사진의 종류를 선택해주세요</p>

          <div className="space-y-3">
            <button
              onClick={() => { setMode('food'); setStage('capture'); }}
              className="w-full bg-white rounded-3xl p-5 border border-black/[0.05] flex items-center gap-4 active:scale-[0.98] transition shadow-sm hover:border-sage-300"
            >
              <div className="w-16 h-16 rounded-2xl bg-sage-50 grid place-items-center text-4xl shrink-0">🍱</div>
              <div className="flex-1 text-left min-w-0">
                <div className="display text-xl">음식 사진</div>
                <p className="text-[12px] text-ink/50 mt-0.5 leading-relaxed">AI가 음식을 자동 인식해서 등록해드려요</p>
                <div className="text-[10px] text-sage-600 font-semibold mt-1">⚡ AI 추천</div>
              </div>
              <span className="text-ink/30">→</span>
            </button>

            <button
              onClick={() => { setMode('label'); setStage('capture'); }}
              className="w-full bg-white rounded-3xl p-5 border border-black/[0.05] flex items-center gap-4 active:scale-[0.98] transition shadow-sm hover:border-butter"
            >
              <div className="w-16 h-16 rounded-2xl bg-butter/15 grid place-items-center text-4xl shrink-0">📋</div>
              <div className="flex-1 text-left min-w-0">
                <div className="display text-xl">영양성분표</div>
                <p className="text-[12px] text-ink/50 mt-0.5 leading-relaxed">제품 뒷면의 영양 정보를 자동 입력</p>
              </div>
              <span className="text-ink/30">→</span>
            </button>

            <button
              onClick={startManualEdit}
              className="w-full bg-white/50 rounded-2xl p-4 text-[13px] font-semibold text-ink/60 border border-black/[0.06] active:scale-[0.99] transition"
            >
              ✏️ 직접 입력하기
            </button>
          </div>
        </div>
      )}

      {/* CAPTURE */}
      {stage === 'capture' && (
        <div className="px-6 mt-4 animate-fade-in-up">
          <button onClick={() => setStage('mode-pick')} className="text-[11px] text-ink/40 mb-3">← 다시 선택</button>
          <div className="bg-white rounded-3xl p-8 border border-black/[0.04] text-center">
            <div className="text-5xl mb-3 animate-float">{mode === 'food' ? '🍱' : '📋'}</div>
            <h2 className="display text-xl">{mode === 'food' ? '음식 사진 촬영' : '영양성분표 스캔'}</h2>
            <p className="text-[12px] text-ink/50 mt-2 leading-relaxed whitespace-pre-line">
              {mode === 'food'
                ? '한 그릇이 잘 보이게 찍어주세요.\nAI가 자동으로 음식을 인식해드려요.'
                : '제품 뒷면의 영양성분표를\n또렷하게 찍어주세요.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-4">
            <button onClick={() => fileRef.current?.click()} className="bg-sage-50 rounded-2xl py-6 flex flex-col items-center gap-2 border border-sage-100 active:scale-95 transition">
              <span className="text-3xl">📷</span>
              <span className="text-[13px] font-semibold text-sage-600">사진 촬영</span>
            </button>
            <button onClick={() => galleryRef.current?.click()} className="bg-butter/15 rounded-2xl py-6 flex flex-col items-center gap-2 border border-butter/30 active:scale-95 transition">
              <span className="text-3xl">🖼️</span>
              <span className="text-[13px] font-semibold text-ink/70">갤러리에서</span>
            </button>
          </div>

          <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={handleFileChange} className="hidden" />
          <input ref={galleryRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
        </div>
      )}

      {/* PREVIEW */}
      {stage === 'preview' && preview && (
        <div className="px-6 mt-4 animate-fade-in-up">
          {error && (
            <div className="rounded-2xl bg-coral/10 border border-coral/20 p-3 text-[12px] text-coral mb-3">⚠️ {error}</div>
          )}
          <div className="bg-white rounded-3xl p-3 border border-black/[0.04]">
            <img src={preview} alt="" className="rounded-2xl w-full max-h-[50vh] object-contain" />
          </div>
          <div className="grid grid-cols-2 gap-3 mt-4">
            <button onClick={() => { setStage('capture'); setPreview(null); setError(null); }} className="bg-white rounded-2xl py-4 text-[13px] font-semibold text-ink/60 border border-black/[0.06] active:scale-[0.99] transition">
              다시 찍기
            </button>
            <button onClick={runAnalysis} className="bg-sage-500 text-cream rounded-2xl py-4 text-[13px] font-semibold active:scale-[0.99] transition">
              ✨ AI 분석
            </button>
          </div>
          <button onClick={startManualEdit} className="w-full mt-3 text-[12px] text-ink/40 underline">
            건너뛰고 직접 입력
          </button>
        </div>
      )}

      {/* SCANNING */}
      {stage === 'scanning' && (
        <div className="px-6 mt-8 animate-fade-in">
          {preview && (
            <div className="bg-white rounded-3xl p-3 border border-black/[0.04] relative overflow-hidden">
              <img src={preview} alt="" className="rounded-2xl w-full max-h-[40vh] object-contain" />
              <div className="absolute inset-x-3 h-1 bg-sage-300 shadow-[0_0_20px_rgba(85,122,77,0.6)] animate-scan" />
            </div>
          )}
          <div className="mt-6 text-center">
            <div className="text-3xl animate-pulse-soft">{mode === 'food' ? '🤖' : '🔍'}</div>
            <p className="text-[13px] text-ink/60 mt-2 font-semibold">{progressLabel}</p>
            <p className="text-[11px] text-ink/40 mt-1">
              {mode === 'food' ? 'GPT-4o Vision으로 분석 중…' : '잠시만 기다려주세요…'}
            </p>
          </div>
        </div>
      )}

      {/* FOOD RESULTS — 멀티셀렉트 */}
      {stage === 'food-results' && (
        <div className="px-6 mt-4 animate-fade-in-up">
          <div className="card">
            <div className="text-[11px] tracking-wider text-sage-500 font-semibold">RECOGNIZED</div>
            <h2 className="display text-xl mt-1">인식된 음식</h2>
            <p className="text-[12px] text-ink/50 mt-1">여러 개 선택 가능해요. 원하는 걸 모두 탭하세요.</p>

            <div className="mt-4 flex flex-wrap gap-2">
              {recognizedFoods.map((name) => (
                <span key={name} className="px-3 py-1.5 rounded-full bg-sage-50 text-sage-600 text-[12px] font-semibold truncate max-w-full">
                  {name}
                </span>
              ))}
            </div>
          </div>

          {recognizedFoods.map((name) => {
            const results = searchResultsByFood.get(name) ?? [];
            return (
              <div key={name} className="mt-4">
                <div className="text-[11px] text-ink/40 mb-2 font-semibold flex items-center justify-between">
                  <span className="truncate flex-1 min-w-0">{name}</span>
                  <span className="shrink-0 ml-2">{results.length}건</span>
                </div>
                <div className="space-y-2">
                  {results.length === 0 ? (
                    <div className="bg-white rounded-2xl p-4 text-center text-[12px] text-ink/40">
                      식약처 DB에서 결과를 못 찾았어요
                    </div>
                  ) : (
                    results.map((food) => {
                      const isSelected = picked.has(food.id);
                      return (
                        <button
                          key={food.id}
                          onClick={() => togglePick(food)}
                          className={`w-full rounded-2xl p-3 border flex items-center gap-3 active:scale-[0.99] transition ${
                            isSelected ? 'bg-sage-50 border-sage-300' : 'bg-white border-black/[0.04]'
                          }`}
                        >
                          <div className="text-left flex-1 min-w-0">
                            <div className="text-[13px] font-semibold line-clamp-2 leading-tight break-all">{food.name}</div>
                            <div className="text-[10px] text-ink/40 mt-0.5 truncate">{food.brand} · {food.servingDescription}</div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="display text-base tabular-nums">{Math.round(food.nutrients.calories)}</div>
                            <div className="text-[9px] text-ink/40">kcal</div>
                          </div>
                          <div className={`shrink-0 w-7 h-7 rounded-full grid place-items-center text-sm transition ${
                            isSelected ? 'bg-sage-500 text-cream' : 'bg-ink/[0.06] text-ink/40'
                          }`}>
                            {isSelected ? '✓' : '+'}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}

          <button onClick={() => { setStage('preview'); }} className="w-full mt-4 text-[12px] text-ink/40 underline">
            다시 분석 / 직접 입력
          </button>
        </div>
      )}

      {/* EDIT */}
      {stage === 'edit' && (
        <div className="px-6 mt-4 space-y-3 animate-fade-in-up">
          {error && (
            <div className="rounded-2xl bg-butter/15 border border-butter/30 p-3 text-[12px] text-ink/70">⚠️ {error}</div>
          )}
          {isManualMode && (
            <div className="rounded-2xl bg-sage-50 border border-sage-100 p-3 text-[12px] text-sage-600">
              ✏️ 음식 이름과 영양성분을 직접 입력해주세요
            </div>
          )}

          <div className="card">
            <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">음식 이름</div>
            <input
              type="text"
              value={foodName}
              onChange={(e) => setFoodName(e.target.value)}
              placeholder="예: 신라면, 빼빼로, 직접 만든 김치찌개"
              className="w-full bg-cream rounded-xl px-4 py-3 text-[14px] outline-none border border-black/[0.06] focus:border-sage-300"
            />
          </div>

          <div className="card">
            <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-3">영양성분</div>
            <div className="grid grid-cols-2 gap-3">
              <NumField label="칼로리" value={nutrients.calories} unit="kcal" onChange={(v) => updateField('calories', v)} />
              <NumField label="나트륨" value={nutrients.sodium} unit="mg" onChange={(v) => updateField('sodium', v)} />
              <NumField label="탄수화물" value={nutrients.carbs} unit="g" onChange={(v) => updateField('carbs', v)} />
              <NumField label="당류" value={nutrients.sugar} unit="g" onChange={(v) => updateField('sugar', v)} />
              <NumField label="단백질" value={nutrients.protein} unit="g" onChange={(v) => updateField('protein', v)} />
              <NumField label="지방" value={nutrients.fat} unit="g" onChange={(v) => updateField('fat', v)} />
              <NumField label="포화지방" value={nutrients.saturated} unit="g" onChange={(v) => updateField('saturated', v)} />
              <NumField label="트랜스지방" value={nutrients.trans} unit="g" onChange={(v) => updateField('trans', v)} />
              <NumField label="콜레스테롤" value={nutrients.cholesterol} unit="mg" onChange={(v) => updateField('cholesterol', v)} />
              <NumField label="식이섬유" value={nutrients.fiber} unit="g" onChange={(v) => updateField('fiber', v)} />
            </div>
          </div>

          <div className="card flex items-center justify-between">
            <span className="text-[13px] font-semibold">섭취량</span>
            <div className="flex items-center gap-3">
              <button onClick={() => setServings(Math.max(0.1, servings - 0.5))} className="w-8 h-8 rounded-full bg-ink/[0.06] grid place-items-center">−</button>
              <span className="display text-xl tabular-nums w-10 text-center">{servings.toFixed(1)}</span>
              <button onClick={() => setServings(servings + 0.5)} className="w-8 h-8 rounded-full bg-ink/[0.06] grid place-items-center">+</button>
            </div>
          </div>

          <button onClick={handleSave} disabled={!foodName.trim()} className="btn-primary disabled:opacity-50">
            {slotLabel}에 등록하기
          </button>
        </div>
      )}

      {/* Sticky picked cart */}
      {picked.size > 0 && stage === 'food-results' && (
        <div className="fixed bottom-0 left-0 right-0 z-40 animate-slide-up">
          <div className="mx-auto max-w-[440px] bg-white border-t border-black/[0.08] shadow-[0_-8px_24px_rgba(0,0,0,0.06)] px-5 pt-3 pb-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-ink text-cream display text-xs grid place-items-center">{picked.size}</div>
                <span className="text-[12px] font-semibold">선택한 음식</span>
              </div>
              <span className="display text-base tabular-nums">{Math.round(pickedTotalCal)} kcal</span>
            </div>
            <button onClick={saveMultiple} className="btn-primary">
              {slotLabel}에 {picked.size}개 등록하기
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function NumField({ label, value, unit, onChange }: { label: string; value: number; unit: string; onChange: (v: string) => void }) {
  return (
    <div>
      <div className="text-[10px] text-ink/40 mb-1">{label}</div>
      <div className="bg-cream rounded-xl px-3 py-2 border border-black/[0.06] flex items-baseline gap-1">
        <input
          type="number"
          step="0.1"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0"
          className="flex-1 min-w-0 bg-transparent outline-none text-[14px] tabular-nums font-semibold"
        />
        <span className="text-[11px] text-ink/40">{unit}</span>
      </div>
    </div>
  );
}
