import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDays, format, isSameDay, startOfWeek } from 'date-fns';
import { ko } from 'date-fns/locale';
import Header from '../components/Header';
import { useAppStore, sumNutrients, dailyCalorieTarget } from '../store/useAppStore';
import { useSyncedActions } from '../hooks/useSyncedActions';
import { MEAL_SLOTS, MealSlot } from '../types';

export default function Home() {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const navigate = useNavigate();
  const { entries, gender } = useAppStore();
  const { removeEntry } = useSyncedActions();

  const dateKey = format(selectedDate, 'yyyy-MM-dd');
  const dayEntries = useMemo(() => entries.filter((e) => e.date === dateKey), [entries, dateKey]);
  const totals = useMemo(() => sumNutrients(dayEntries), [dayEntries]);

  const calTarget = dailyCalorieTarget(gender);
  const fatTargetG = (calTarget * 0.2) / 9; // 지방 권장량 g
  const carbTargetG = Math.round((calTarget * 0.55) / 4);
  const proteinTargetG = Math.round((calTarget * 0.15) / 4);

  // 경고 로직
  const overCalories = totals.calories > calTarget;
  const overFat = totals.fat * 9 > calTarget * 0.2;
  const severeLipid =
    totals.cholesterol > 300 || totals.saturated > 22 || totals.trans > 2;

  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 0 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  return (
    <div className="pb-32">
      <Header date={selectedDate} />

      {/* 주간 캘린더 */}
      <div className="px-6">
        <div className="flex justify-between">
          {weekDays.map((d) => {
            const isSelected = isSameDay(d, selectedDate);
            const isToday = isSameDay(d, new Date());
            return (
              <button
                key={d.toISOString()}
                onClick={() => setSelectedDate(d)}
                className="flex flex-col items-center gap-2 py-2 w-9"
              >
                <span className={`text-[10px] tracking-wider ${isSelected ? 'text-ink' : 'text-ink/30'}`}>
                  {format(d, 'EEEEE', { locale: ko })}
                </span>
                <span
                  className={`w-9 h-9 rounded-full grid place-items-center text-sm transition ${
                    isSelected
                      ? 'bg-ink text-cream font-semibold'
                      : isToday
                      ? 'text-sage-600 font-semibold'
                      : 'text-ink/60'
                  }`}
                >
                  {format(d, 'd')}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 경고 배너 */}
      <div className="px-6 mt-6 space-y-3">
        {severeLipid && (
          <div className="rounded-3xl p-5 bg-coral/10 border border-coral/20">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-lg">🚨</span>
              <h3 className="font-bold text-coral text-[15px]">심각: 지질 과다 섭취 경고</h3>
            </div>
            <p className="text-[13px] leading-relaxed text-ink/70">
              콜레스테롤 과다 섭취로 인해 혈중 콜레스테롤 농도가 높으면 콜레스테롤이 혈관 내벽에 침착되어
              <span className="font-semibold text-ink"> 동맥경화증의 발병률</span>이 높아져요. 비만, 암,
              심혈관계 질환도 걸릴 수 있어요.
            </p>
            <p className="text-[12px] mt-3 text-ink/60">
              💡 포화지방(고기 비계, 버터)을 줄이고, 불포화지방(생선, 견과류, 올리브유) 위주로 식단을 바꿔보세요.
            </p>
          </div>
        )}
        {overCalories && (
          <Banner
            title="일일 권장 칼로리 초과"
            body={`하루 권장 섭취 열량(${calTarget.toLocaleString()}kcal)을 초과했어요.`}
          />
        )}
        {overFat && !severeLipid && (
          <Banner
            title="지방 섭취 과다"
            body="지방 섭취량이 하루 권장량(총 에너지의 20%)을 초과했어요."
          />
        )}
      </div>

      {/* 오늘의 영양 카드 */}
      <div className="px-6 mt-5">
        <div className="card grain">
          <div className="flex items-baseline justify-between">
            <span className="text-[11px] tracking-wider text-ink/40 font-semibold">CALORIES</span>
            <span className="text-[11px] text-ink/40">/ {calTarget.toLocaleString()} kcal</span>
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="display text-6xl text-ink leading-none tabular-nums">
              {Math.round(totals.calories).toLocaleString()}
            </span>
            <span className="text-sm text-ink/40 mb-1">kcal</span>
          </div>

          <div className="mt-5 space-y-3">
            <Macro label="탄수화물" value={totals.carbs} target={carbTargetG} color="#9CB893" />
            <Macro label="단백질" value={totals.protein} target={proteinTargetG} color="#F5C56B" />
            <Macro label="지방" value={totals.fat} target={Math.round(fatTargetG)} color="#E66E5A" />
          </div>

          {/* 상세 지질 */}
          <div className="mt-5 pt-5 border-t border-black/[0.06]">
            <div className="text-[10px] tracking-wider text-ink/40 font-semibold mb-3">상세 지방 분석</div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-[12px]">
              <NutRow label="포화지방" value={totals.saturated} unit="g" />
              <NutRow label="트랜스지방" value={totals.trans} unit="g" warn={totals.trans > 2} />
              <NutRow label="다불포화" value={totals.poly} unit="g" />
              <NutRow label="단불포화" value={totals.mono} unit="g" />
              <NutRow label="콜레스테롤" value={totals.cholesterol} unit="mg" warn={totals.cholesterol > 300} />
              <NutRow label="나트륨" value={totals.sodium} unit="mg" warn={totals.sodium > 2000} />
              <NutRow label="식이섬유" value={totals.fiber} unit="g" />
              <NutRow label="당류" value={totals.sugar} unit="g" />
            </div>
          </div>
        </div>
      </div>

      {/* 식단 슬롯 */}
      <div className="px-6 mt-8">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-base">📋</span>
          <h2 className="display text-xl">Timeline</h2>
        </div>
        <div className="space-y-2">
          {MEAL_SLOTS.map((slot) => {
            const slotEntries = dayEntries.filter((e) => e.slot === slot.key);
            return (
              <MealSlotCard
                key={slot.key}
                label={slot.label}
                entries={slotEntries}
                onAdd={() => navigate(`/add/${slot.key}`)}
                onRemove={removeEntry}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Banner({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-3xl p-4 bg-butter/15 border border-butter/30">
      <div className="flex items-start gap-3">
        <span className="text-base mt-0.5">⚠️</span>
        <div>
          <h3 className="font-semibold text-ink text-[14px]">{title}</h3>
          <p className="text-[12px] text-ink/60 mt-0.5">{body}</p>
        </div>
      </div>
    </div>
  );
}

function Macro({ label, value, target, color }: { label: string; value: number; target: number; color: string }) {
  const pct = Math.min(100, (value / target) * 100);
  return (
    <div>
      <div className="flex justify-between items-baseline mb-1.5">
        <span className="text-[12px] text-ink/60">{label}</span>
        <span className="text-[12px] tabular-nums">
          <span className="font-semibold text-ink">{value.toFixed(1)}</span>
          <span className="text-ink/30"> / {target}g</span>
        </span>
      </div>
      <div className="h-1.5 bg-ink/[0.06] rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function NutRow({ label, value, unit, warn }: { label: string; value: number; unit: string; warn?: boolean }) {
  return (
    <div className="flex justify-between">
      <span className="text-ink/50">{label}</span>
      <span className={`tabular-nums font-medium ${warn ? 'text-coral' : 'text-ink'}`}>
        {value.toFixed(value < 10 ? 1 : 0)}{unit}
      </span>
    </div>
  );
}

function MealSlotCard({
  label, entries, onAdd, onRemove,
}: {
  label: string;
  entries: ReturnType<typeof useAppStore.getState>['entries'];
  onAdd: () => void;
  onRemove: (id: string) => void;
}) {
  const slotCal = entries.reduce((s, e) => s + e.nutrients.calories * e.servings, 0);
  return (
    <div className="bg-white rounded-2xl p-4 border border-black/[0.04]">
      <div className="flex items-center justify-between">
        <div className="flex items-baseline gap-2">
          <span className="font-semibold text-[14px]">{label}</span>
          {slotCal > 0 && (
            <span className="text-[11px] text-ink/40 tabular-nums">{Math.round(slotCal)} kcal</span>
          )}
        </div>
        <button
          onClick={onAdd}
          className="text-[12px] font-medium text-sage-600 bg-sage-50 px-3 py-1.5 rounded-full active:scale-95 transition"
        >
          + 추가
        </button>
      </div>
      {entries.length === 0 ? (
        <p className="text-[12px] text-ink/30 mt-2">등록된 식단이 없어요</p>
      ) : (
        <ul className="mt-2 space-y-1">
          {entries.map((e) => (
            <li key={e.id} className="flex justify-between items-center text-[12px]">
              <span className="text-ink/70">{e.name} <span className="text-ink/30">×{e.servings}</span></span>
              <button onClick={() => onRemove(e.id)} className="text-ink/30 hover:text-coral">✕</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
