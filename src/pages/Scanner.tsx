import { useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { useSyncedActions } from '../hooks/useSyncedActions';
import { MealSlot, MEAL_SLOTS, EMPTY_NUTRIENTS, Nutrients } from '../types';
import { parseNutritionLabel, mergeWithEmpty } from '../lib/ocrParser';

type Stage = 'capture' | 'preview' | 'scanning' | 'edit';

export default function Scanner() {
  const { slot } = useParams<{ slot: MealSlot }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const { addEntry } = useSyncedActions();

  const [stage, setStage] = useState<Stage>('capture');
  const [preview, setPreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [foodName, setFoodName] = useState('');
  const [servings, setServings] = useState(1);
  const [nutrients, setNutrients] = useState<Nutrients>(EMPTY_NUTRIENTS);

  const slotLabel = MEAL_SLOTS.find((s) => s.key === slot)?.label ?? '식단';
  const targetDate = searchParams.get('date') || format(new Date(), 'yyyy-MM-dd');

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setPreview(URL.createObjectURL(file));
    setStage('preview');
    setError(null);
  }

  async function runOCR() {
    if (!imageFile) return;
    setStage('scanning');
    setProgress(0);
    setProgressLabel('OCR 엔진 준비 중…');
    setError(null);

    try {
      // 동적 import (번들 사이즈 절약 — Scanner를 안 쓰는 사용자는 다운로드 안 함)
      const { createWorker } = await import('tesseract.js');

      setProgressLabel('한국어 모델 로딩 중…');
      const worker = await createWorker('kor+eng', 1, {
        logger: (m: any) => {
          if (m.status === 'recognizing text') {
            setProgress(Math.round(m.progress * 100));
            setProgressLabel('영양성분표 분석 중…');
          }
        },
      });

      setProgressLabel('이미지 인식 중…');
      const { data } = await worker.recognize(imageFile);
      await worker.terminate();

      const parsed = parseNutritionLabel(data.text);
      const merged = mergeWithEmpty(parsed);

      const foundCount = Object.values(parsed).filter((v) => v !== undefined && v !== 0).length;
      if (foundCount === 0) {
        setError('영양성분을 인식하지 못했어요. 직접 입력해주세요.');
      }

      setNutrients(merged);
      setStage('edit');
    } catch (err: any) {
      console.error('OCR failed:', err);
      setError(`OCR 실패: ${err?.message ?? '알 수 없는 오류'}. 직접 입력해주세요.`);
      setNutrients(EMPTY_NUTRIENTS);
      setStage('edit');
    }
  }

  function startManualEdit() {
    setNutrients(EMPTY_NUTRIENTS);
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
      nutrients: mergeWithEmpty(nutrients),
      createdAt: Date.now(),
    });
    navigate('/');
  }

  function updateField(key: keyof Nutrients, value: string) {
    const num = parseFloat(value) || 0;
    setNutrients({ ...nutrients, [key]: num });
  }

  return (
    <div className="min-h-screen bg-cream pb-32">
      {/* Top bar */}
      <div className="px-6 pt-12 pb-4 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="w-10 h-10 rounded-full bg-white border border-black/[0.05] grid place-items-center">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <div>
          <div className="text-[11px] tracking-[0.18em] text-sage-500 font-semibold">SCAN</div>
          <h1 className="display text-2xl">{slotLabel}<span className="text-sage-400">.</span></h1>
        </div>
      </div>

      {/* CAPTURE STAGE */}
      {stage === 'capture' && (
        <div className="px-6 mt-4">
          <div className="bg-white rounded-3xl p-8 border border-black/[0.04] text-center">
            <div className="text-5xl mb-3">📸</div>
            <h2 className="display text-xl">영양성분표 스캔</h2>
            <p className="text-[12px] text-ink/50 mt-2 leading-relaxed">
              제품 뒷면의 영양성분표를 촬영하면<br />
              자동으로 영양 정보를 분석해드려요.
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

          <button onClick={startManualEdit} className="w-full mt-4 bg-white rounded-2xl py-4 text-[13px] font-semibold text-ink/60 border border-black/[0.06] active:scale-[0.99] transition">
            ✏️ 직접 입력하기
          </button>

          <div className="mt-6 rounded-2xl bg-ink/[0.03] p-4 text-[11px] text-ink/50 leading-relaxed">
            <div className="font-semibold text-ink/70 mb-1">💡 OCR 사용 안내</div>
            처음 사용 시 한국어 모델(약 10MB)을 다운로드해요. 인터넷이 빠른 곳에서 한 번만 받으면 이후엔 빠르게 동작해요. OCR 정확도는 라벨의 인쇄 상태와 촬영 각도에 따라 달라질 수 있어요.
          </div>

          <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={handleFileChange} className="hidden" />
          <input ref={galleryRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
        </div>
      )}

      {/* PREVIEW STAGE */}
      {stage === 'preview' && preview && (
        <div className="px-6 mt-4">
          <div className="bg-white rounded-3xl p-3 border border-black/[0.04]">
            <img src={preview} alt="" className="rounded-2xl w-full max-h-[50vh] object-contain" />
          </div>
          <div className="grid grid-cols-2 gap-3 mt-4">
            <button onClick={() => { setStage('capture'); setPreview(null); }} className="bg-white rounded-2xl py-4 text-[13px] font-semibold text-ink/60 border border-black/[0.06] active:scale-[0.99] transition">
              다시 찍기
            </button>
            <button onClick={runOCR} className="bg-sage-500 text-cream rounded-2xl py-4 text-[13px] font-semibold active:scale-[0.99] transition">
              🔍 자동 분석
            </button>
          </div>
          <button onClick={startManualEdit} className="w-full mt-3 text-[12px] text-ink/40 underline">
            OCR 건너뛰고 직접 입력
          </button>
        </div>
      )}

      {/* SCANNING STAGE */}
      {stage === 'scanning' && (
        <div className="px-6 mt-8">
          {preview && (
            <div className="bg-white rounded-3xl p-3 border border-black/[0.04] relative overflow-hidden">
              <img src={preview} alt="" className="rounded-2xl w-full max-h-[40vh] object-contain" />
              <div className="absolute inset-x-3 h-1 bg-sage-300 shadow-[0_0_20px_rgba(85,122,77,0.6)] animate-scan" />
            </div>
          )}
          <div className="mt-6 text-center">
            <div className="display text-2xl text-sage-600">{progress}<span className="text-base text-ink/40">%</span></div>
            <p className="text-[12px] text-ink/50 mt-1">{progressLabel}</p>
          </div>
          <div className="mt-4 h-1.5 bg-ink/[0.06] rounded-full overflow-hidden">
            <div className="h-full bg-sage-500 transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {/* EDIT STAGE */}
      {stage === 'edit' && (
        <div className="px-6 mt-4 space-y-3">
          {error && (
            <div className="rounded-2xl bg-butter/15 border border-butter/30 p-3 text-[12px] text-ink/70">
              ⚠️ {error}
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
            <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-3">영양성분 (100g 또는 1회 제공량 기준)</div>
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

          <button
            onClick={handleSave}
            disabled={!foodName.trim()}
            className="btn-primary disabled:opacity-50"
          >
            {slotLabel}에 등록하기
          </button>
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
