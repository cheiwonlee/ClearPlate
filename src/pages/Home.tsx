import { useMemo, useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { ko } from "date-fns/locale";
import Header from "../components/Header";
import {
  useAppStore,
  sumNutrients,
  dailyCalorieTarget,
} from "../store/useAppStore";
import { useSyncedActions } from "../hooks/useSyncedActions";
import { MEAL_SLOTS } from "../types";

// 한국인 영양섭취기준 2020 + WHO 권장량
const RECOMMENDED = {
  sodium: { max: 2000, unit: "mg", warn: 2000, danger: 3000 },
  sugar: { max: 50, unit: "g", warn: 50, danger: 75 },
  saturated: { max: 22, unit: "g", warn: 22, danger: 30 },
  trans: { max: 2, unit: "g", warn: 2, danger: 4 },
  cholesterol: { max: 300, unit: "mg", warn: 300, danger: 400 },
};

// 위해가능영양소 상세 설명 (툴팁용)
const NUTRIENT_INFO: Record<
  string,
  { emoji: string; title: string; danger: string; tip: string }
> = {
  sodium: {
    emoji: "🧂",
    title: "나트륨 (Sodium)",
    danger:
      "권장량 2,000mg 초과 시 고혈압, 위암, 골다공증, 만성신부전 위험이 커져요.",
    tip: "국·찌개 국물을 절반만 먹고, 라면 스프는 절반만 넣어보세요.",
  },
  sugar: {
    emoji: "🍰",
    title: "당류 (Sugar)",
    danger: "WHO 권장 50g 초과 시 비만, 당뇨, 충치, 지방간 위험이 커져요.",
    tip: "음료수 대신 물·차를 마시고, 간식은 과일로 바꿔보세요.",
  },
  saturated: {
    emoji: "🥩",
    title: "포화지방 (Saturated Fat)",
    danger:
      "권장 22g 초과 시 LDL(나쁜 콜레스테롤)이 높아져 동맥경화 위험이 커져요.",
    tip: "삼겹살·버터 대신 안심·살코기·올리브유를 사용해보세요.",
  },
  trans: {
    emoji: "⚠️",
    title: "트랜스지방 (Trans Fat)",
    danger:
      "WHO 권장 2g 초과 시 LDL을 높이고 HDL을 낮춰 심혈관 질환 위험이 가장 큰 지방이에요.",
    tip: "도넛·패스트리·마가린·튀김류 빈도를 줄여보세요.",
  },
  cholesterol: {
    emoji: "🩸",
    title: "콜레스테롤 (Cholesterol)",
    danger: "권장 300mg 초과 시 혈관 내벽에 침착되어 동맥경화증 위험이 커져요.",
    tip: "계란 노른자, 내장류, 새우 섭취를 조절해보세요.",
  },
};

export default function Home() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialDate = (() => {
    const d = searchParams.get("date");
    if (d) {
      try {
        return parseISO(d);
      } catch {
        return new Date();
      }
    }
    return new Date();
  })();
  const [selectedDate, setSelectedDateRaw] = useState(initialDate);
  const [calendarMode, setCalendarMode] = useState<"week" | "month">("week");
  const [calendarMonth, setCalendarMonth] = useState(initialDate);
  const [tooltipKey, setTooltipKey] = useState<string | null>(null);

  // Sync selectedDate with URL
  function setSelectedDate(d: Date) {
    setSelectedDateRaw(d);
    const key = format(d, "yyyy-MM-dd");
    const todayKey = format(new Date(), "yyyy-MM-dd");
    if (key === todayKey) setSearchParams({}, { replace: true });
    else setSearchParams({ date: key }, { replace: true });
  }

  // React to URL changes (when navigated back from AddFood with ?date=)
  useEffect(() => {
    const d = searchParams.get("date");
    if (d) {
      try {
        const parsed = parseISO(d);
        if (!isSameDay(parsed, selectedDate)) setSelectedDateRaw(parsed);
      } catch {}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const navigate = useNavigate();
  const { entries, gender, nickname } = useAppStore();
  const { removeEntry } = useSyncedActions();

  const dateKey = format(selectedDate, "yyyy-MM-dd");
  const dayEntries = useMemo(
    () => entries.filter((e) => e.date === dateKey),
    [entries, dateKey],
  );
  const totals = useMemo(() => sumNutrients(dayEntries), [dayEntries]);

  const calTarget = dailyCalorieTarget(gender);
  const fatTargetG = (calTarget * 0.2) / 9;
  const carbTargetG = Math.round((calTarget * 0.55) / 4);
  const proteinTargetG = Math.round((calTarget * 0.15) / 4);

  const overCalories = totals.calories > calTarget;
  const overFat = totals.fat * 9 > calTarget * 0.2;
  const overSodium = totals.sodium > 2000;
  const overSugar = totals.sugar > 50;
  const severeLipid =
    totals.cholesterol > 300 || totals.saturated > 22 || totals.trans > 2;

  const hasAnyEntry = dayEntries.length > 0;
  const isPastOrEvening =
    selectedDate < new Date(new Date().setHours(0, 0, 0, 0)) ||
    new Date().getHours() >= 18;
  const showLowWarnings = hasAnyEntry && isPastOrEvening;

  const lowCalories = showLowWarnings && totals.calories < 1200;
  const lowCarbs = showLowWarnings && totals.carbs < 130;
  const lowProtein = showLowWarnings && totals.protein < 50;
  const lowFat = showLowWarnings && totals.fat < 30;
  const lowFiber = showLowWarnings && totals.fiber < 20;

  function navigateToAdd(slotKey: string) {
    navigate(`/add/${slotKey}?date=${dateKey}`);
  }

  const greeting = nickname ? `${nickname}님` : "오늘";

  return (
    <div className="pb-32">
      <Header date={selectedDate} />

      {/* Greeting */}
      <div className="px-6 mt-2 mb-3 animate-fade-in-up">
        <p className="text-[12px] text-ink/50">
          안녕하세요,{" "}
          <span className="font-semibold text-sage-600">{greeting}</span> 👋
        </p>
      </div>

      {/* 캘린더 */}
      <div className="px-6 animate-fade-in-up stagger-1">
        {calendarMode === "week" ? (
          <WeekStrip
            date={selectedDate}
            onSelect={setSelectedDate}
            entries={entries}
          />
        ) : (
          <MonthGrid
            month={calendarMonth}
            selectedDate={selectedDate}
            onSelect={setSelectedDate}
            onPrev={() => setCalendarMonth(subMonths(calendarMonth, 1))}
            onNext={() => setCalendarMonth(addMonths(calendarMonth, 1))}
            entries={entries}
          />
        )}
        <button
          onClick={() =>
            setCalendarMode(calendarMode === "week" ? "month" : "week")
          }
          className="w-full mt-2 flex items-center justify-center gap-1 text-[11px] text-ink/40 py-1.5 hover:text-sage-600 transition"
        >
          {calendarMode === "week" ? "월간 보기" : "주간 보기"}
          <svg
            width="10"
            height="10"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            {calendarMode === "week" ? (
              <path
                d="M6 9l6 6 6-6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M18 15l-6-6-6 6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
        </button>
      </div>

      {/* 경고 배너들 */}
      <div className="px-6 mt-4 space-y-2 animate-fade-in-up stagger-2">
        {severeLipid && (
          <div className="rounded-3xl p-5 bg-coral/10 border border-coral/20 animate-fade-in">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-lg animate-pulse-soft">🚨</span>
              <h3 className="font-bold text-coral text-[15px]">
                심각: 지질 과다 섭취
              </h3>
            </div>
            <p className="text-[12px] leading-relaxed text-ink/70">
              혈중 콜레스테롤 농도가 높아져 혈관 내벽에 침착되면{" "}
              <b>동맥경화증</b>의 발병률이 높아져요. 비만, 암, 심혈관계 질환의
              위험도 함께 올라가요.
            </p>
            <p className="text-[11px] mt-3 text-ink/60">
              💡 포화지방(고기 비계, 버터)을 줄이고,
              불포화지방(생선·견과·올리브유) 위주로 식단을 바꿔보세요.
            </p>
          </div>
        )}
        {overCalories && (
          <Banner
            emoji="🔥"
            title="일일 권장 칼로리 초과"
            body={`하루 권장 ${calTarget.toLocaleString()}kcal를 초과했어요.`}
          />
        )}
        {overFat && !severeLipid && (
          <Banner
            emoji="🥩"
            title="지방 섭취 과다"
            body="총 에너지의 20%를 초과했어요."
          />
        )}
        {overSodium && (
          <Banner
            emoji="🧂"
            title="나트륨 과다"
            body="권장량 2,000mg을 초과했어요. 고혈압·위암 위험!"
          />
        )}
        {overSugar && (
          <Banner
            emoji="🍰"
            title="당류 과다"
            body="WHO 권장량 50g을 초과했어요. 비만·당뇨 위험!"
          />
        )}

        {lowCalories && (
          <InfoBanner
            emoji="📉"
            title="섭취 칼로리 부족"
            body="1,200kcal 미만이면 기초대사량을 못 채워요."
          />
        )}
        {lowCarbs && (
          <InfoBanner
            emoji="🍚"
            title="탄수화물 부족"
            body="뇌의 주 에너지원이에요. 130g/일 이상 권장."
          />
        )}
        {lowProtein && (
          <InfoBanner
            emoji="🥚"
            title="단백질 부족"
            body="50g/일 이하면 근육 유지가 어려워요."
          />
        )}
        {lowFat && (
          <InfoBanner
            emoji="🥑"
            title="지방 부족"
            body="지용성 비타민 흡수에 30g 이상 필요해요."
          />
        )}
        {lowFiber && (
          <InfoBanner
            emoji="🌾"
            title="식이섬유 부족"
            body="20g/일 이상 권장. 채소·과일·통곡물을 챙기세요."
          />
        )}
      </div>

      {/* 영양 카드 */}
      <div className="px-6 mt-5 animate-fade-in-up stagger-3">
        <div className="card relative overflow-hidden">
          {/* Decorative gradient blob */}
          <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-sage-100/40 blur-2xl pointer-events-none" />

          <div className="flex items-baseline justify-between relative">
            <span className="text-[11px] tracking-wider text-ink/40 font-semibold">
              CALORIES
            </span>
            <span className="text-[11px] text-ink/40">
              / {calTarget.toLocaleString()} kcal
            </span>
          </div>
          <div className="flex items-baseline gap-2 mt-1 relative">
            <span className="display text-6xl text-ink leading-none tabular-nums">
              {Math.round(totals.calories).toLocaleString()}
            </span>
            <span className="text-sm text-ink/40 mb-1">kcal</span>
          </div>

          <div className="mt-5 space-y-3 relative">
            <Macro
              label="탄수화물"
              value={totals.carbs}
              target={carbTargetG}
              color="#9CB893"
              emoji="🌾"
            />
            <Macro
              label="단백질"
              value={totals.protein}
              target={proteinTargetG}
              color="#F5C56B"
              emoji="🥚"
            />
            <Macro
              label="지방"
              value={totals.fat}
              target={Math.round(fatTargetG)}
              color="#E66E5A"
              emoji="🥑"
            />
          </div>

          <div className="mt-5 pt-5 border-t border-black/[0.06] relative">
            <div className="text-[10px] tracking-wider text-ink/40 font-semibold mb-3">
              상세 영양성분
            </div>

            <div className="text-[10px] text-ink/30 mb-1">지질 분석</div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-[12px] mb-3">
              <NutRowClickable
                nKey="saturated"
                label="포화지방"
                value={totals.saturated}
                unit="g"
                warn={totals.saturated > 22}
                onClick={setTooltipKey}
              />
              <NutRowClickable
                nKey="trans"
                label="트랜스지방"
                value={totals.trans}
                unit="g"
                warn={totals.trans > 2}
                onClick={setTooltipKey}
              />
              <NutRow
                label="불포화지방"
                value={totals.unsaturated}
                unit="g"
                good
              />
              <NutRowClickable
                nKey="cholesterol"
                label="콜레스테롤"
                value={totals.cholesterol}
                unit="mg"
                warn={totals.cholesterol > 300}
                onClick={setTooltipKey}
              />
            </div>

            <div className="text-[10px] text-ink/30 mb-1">위해가능영양소</div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-[12px] mb-3">
              <NutRowClickable
                nKey="sodium"
                label="나트륨"
                value={totals.sodium}
                unit="mg"
                warn={totals.sodium > 2000}
                onClick={setTooltipKey}
              />
              <NutRowClickable
                nKey="sugar"
                label="당류"
                value={totals.sugar}
                unit="g"
                warn={totals.sugar > 50}
                onClick={setTooltipKey}
              />
            </div>

            <div className="text-[10px] text-ink/30 mb-1">기타</div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-[12px]">
              <NutRow label="식이섬유" value={totals.fiber} unit="g" good />
            </div>

            <p className="text-[10px] text-ink/30 mt-3">
              💡 빨간 영양소를 탭하면 자세한 설명을 볼 수 있어요
            </p>
          </div>
        </div>
      </div>

      {/* Timeline */}
      <div className="px-6 mt-8 animate-fade-in-up stagger-4">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-base">📋</span>
          <h2 className="display text-xl">Timeline</h2>
        </div>
        <div className="space-y-2">
          {MEAL_SLOTS.map((slot, idx) => {
            const slotEntries = dayEntries.filter((e) => e.slot === slot.key);
            const slotCal = slotEntries.reduce(
              (s, e) => s + e.nutrients.calories * e.servings,
              0,
            );
            return (
              <div
                key={slot.key}
                className="bg-white rounded-2xl p-4 border border-black/[0.04] animate-fade-in-up"
                style={{ animationDelay: `${0.3 + idx * 0.04}s` }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-baseline gap-2">
                    <span>{slot.emoji}</span>
                    <span className="font-semibold text-[14px]">
                      {slot.label}
                    </span>
                    {slotCal > 0 && (
                      <span className="text-[11px] text-ink/40 tabular-nums">
                        {Math.round(slotCal)} kcal
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => navigateToAdd(slot.key)}
                    className="text-[12px] font-medium text-sage-600 bg-sage-50 px-3 py-1.5 rounded-full active:scale-95 transition hover:bg-sage-100"
                  >
                    + 추가
                  </button>
                </div>
                {slotEntries.length === 0 ? (
                  <p className="text-[12px] text-ink/30 mt-2">
                    등록된 식단이 없어요
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1">
                    {slotEntries.map((e) => (
                      <li
                        key={e.id}
                        className="flex justify-between items-center text-[12px]"
                      >
                        <span className="text-ink/70 truncate flex-1 min-w-0">
                          {e.name}{" "}
                          <span className="text-ink/30">
                            ×{e.servings.toFixed(1)}
                          </span>
                        </span>
                        <button
                          onClick={() => removeEntry(e.id)}
                          className="text-ink/30 hover:text-coral text-xs ml-2 shrink-0"
                        >
                          ✕
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Tooltip modal */}
      {tooltipKey && (
        <NutrientTooltip
          nutrientKey={tooltipKey}
          currentValue={(totals as any)[tooltipKey]}
          onClose={() => setTooltipKey(null)}
        />
      )}
    </div>
  );
}

// ───────────────────────────────────────────
// Tooltip / Modal
// ───────────────────────────────────────────

function NutrientTooltip({
  nutrientKey,
  currentValue,
  onClose,
}: {
  nutrientKey: string;
  currentValue: number;
  onClose: () => void;
}) {
  const info = NUTRIENT_INFO[nutrientKey];
  const rec = (RECOMMENDED as any)[nutrientKey];
  if (!info || !rec) return null;

  const ratio = currentValue / rec.max;
  const overPct = Math.round((ratio - 1) * 100);

  return (
    <div
      className="fixed inset-0 bg-black/40 z-50 flex items-end justify-center animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] bg-cream rounded-t-[32px] p-6 pb-10 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-1 bg-ink/10 rounded-full mx-auto mb-5" />

        <div className="flex items-start gap-3">
          <div className="text-4xl">{info.emoji}</div>
          <div className="flex-1">
            <div className="text-[11px] tracking-wider text-coral font-semibold">
              위해가능영양소
            </div>
            <h2 className="display text-2xl mt-0.5">{info.title}</h2>
          </div>
        </div>

        {/* Progress bar showing over */}
        <div className="mt-5 bg-white rounded-2xl p-4 border border-black/[0.04]">
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-[11px] text-ink/40">오늘 섭취량</span>
            <span className="text-[11px] text-ink/40">권장량</span>
          </div>
          <div className="flex items-baseline justify-between mb-2">
            <div>
              <span className="display text-2xl tabular-nums text-coral">
                {Math.round(currentValue)}
              </span>
              <span className="text-xs text-ink/40 ml-1">{rec.unit}</span>
            </div>
            <div>
              <span className="display text-lg tabular-nums text-ink/60">
                {rec.max.toLocaleString()}
              </span>
              <span className="text-xs text-ink/40 ml-1">{rec.unit}</span>
            </div>
          </div>
          <div className="h-2 bg-ink/[0.05] rounded-full overflow-hidden relative">
            <div
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-sage-400 via-butter to-coral rounded-full transition-all"
              style={{ width: `${Math.min(150, ratio * 100)}%` }}
            />
            <div
              className="absolute top-0 bottom-0 w-px bg-ink/30"
              style={{ left: "66.66%" }}
            />
          </div>
          {ratio > 1 && (
            <div className="text-[11px] text-coral font-semibold mt-2">
              ⚠️ 권장량보다 {overPct}% 초과
            </div>
          )}
        </div>

        <div className="mt-4 rounded-2xl p-4 bg-coral/5 border border-coral/15">
          <div className="text-[11px] font-bold text-coral mb-1.5">
            ⚠️ 왜 위험할까요?
          </div>
          <p className="text-[12.5px] leading-relaxed text-ink/75">
            {info.danger}
          </p>
        </div>

        <div className="mt-3 rounded-2xl p-4 bg-sage-50 border border-sage-100">
          <div className="text-[11px] font-bold text-sage-600 mb-1.5">
            💡 이렇게 해보세요
          </div>
          <p className="text-[12.5px] leading-relaxed text-ink/75">
            {info.tip}
          </p>
        </div>

        <button onClick={onClose} className="btn-primary mt-5">
          알겠어요
        </button>
      </div>
    </div>
  );
}

// ───────────────────────────────────────────
// Calendar components
// ───────────────────────────────────────────

function WeekStrip({
  date,
  onSelect,
  entries,
}: {
  date: Date;
  onSelect: (d: Date) => void;
  entries: any[];
}) {
  const weekStart = startOfWeek(date, { weekStartsOn: 0 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  return (
    <div className="flex justify-between">
      {weekDays.map((d) => {
        const isSelected = isSameDay(d, date);
        const isToday = isSameDay(d, new Date());
        const hasEntries = entries.some(
          (e) => e.date === format(d, "yyyy-MM-dd"),
        );
        return (
          <button
            key={d.toISOString()}
            onClick={() => onSelect(d)}
            className="flex flex-col items-center gap-2 py-2 w-9"
          >
            <span
              className={`text-[10px] tracking-wider ${isSelected ? "text-ink" : "text-ink/30"}`}
            >
              {format(d, "EEEEE", { locale: ko })}
            </span>
            <span
              className={`relative w-9 h-9 rounded-full grid place-items-center text-sm transition-all duration-200 ${
                isSelected
                  ? "bg-ink text-cream font-semibold scale-110"
                  : isToday
                    ? "text-sage-600 font-semibold"
                    : "text-ink/60"
              }`}
            >
              {format(d, "d")}
              {hasEntries && !isSelected && (
                <span className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-sage-500" />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function MonthGrid({
  month,
  selectedDate,
  onSelect,
  onPrev,
  onNext,
  entries,
}: any) {
  const monthStart = startOfMonth(month);
  const monthEnd = endOfMonth(month);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  return (
    <div className="animate-fade-in">
      <div className="flex items-center justify-between mb-2">
        <button
          onClick={onPrev}
          className="w-7 h-7 grid place-items-center text-ink/40 active:scale-90 transition"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              d="M15 18l-6-6 6-6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <span className="display text-base">
          {format(month, "yyyy년 M월", { locale: ko })}
        </span>
        <button
          onClick={onNext}
          className="w-7 h-7 grid place-items-center text-ink/40 active:scale-90 transition"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              d="M9 18l6-6-6-6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {["일", "월", "화", "수", "목", "금", "토"].map((w) => (
          <div key={w} className="text-center text-[10px] text-ink/30 py-1">
            {w}
          </div>
        ))}
        {days.map((d: Date) => {
          const isSelected = isSameDay(d, selectedDate);
          const isToday = isSameDay(d, new Date());
          const isCurrentMonth = isSameMonth(d, month);
          const hasEntries = entries.some(
            (e: any) => e.date === format(d, "yyyy-MM-dd"),
          );
          return (
            <button
              key={d.toISOString()}
              onClick={() => onSelect(d)}
              className="aspect-square grid place-items-center"
            >
              <span
                className={`relative w-8 h-8 rounded-full grid place-items-center text-[12px] transition-all ${
                  isSelected
                    ? "bg-ink text-cream font-semibold scale-110"
                    : !isCurrentMonth
                      ? "text-ink/15"
                      : isToday
                        ? "text-sage-600 font-semibold"
                        : "text-ink/60"
                }`}
              >
                {format(d, "d")}
                {hasEntries && !isSelected && isCurrentMonth && (
                  <span className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-sage-500" />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ───────────────────────────────────────────
// Banners & Cells
// ───────────────────────────────────────────

function Banner({
  emoji,
  title,
  body,
}: {
  emoji: string;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-3xl p-4 bg-butter/15 border border-butter/30 animate-fade-in">
      <div className="flex items-start gap-3">
        <span className="text-base mt-0.5">{emoji}</span>
        <div>
          <h3 className="font-semibold text-ink text-[14px]">{title}</h3>
          <p className="text-[12px] text-ink/60 mt-0.5">{body}</p>
        </div>
      </div>
    </div>
  );
}

function InfoBanner({
  emoji,
  title,
  body,
}: {
  emoji: string;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-3xl p-4 bg-sage-50 border border-sage-100 animate-fade-in">
      <div className="flex items-start gap-3">
        <span className="text-base mt-0.5">{emoji}</span>
        <div>
          <h3 className="font-semibold text-sage-600 text-[14px]">{title}</h3>
          <p className="text-[12px] text-ink/60 mt-0.5">{body}</p>
        </div>
      </div>
    </div>
  );
}

function Macro({
  label,
  value,
  target,
  color,
  emoji,
}: {
  label: string;
  value: number;
  target: number;
  color: string;
  emoji: string;
}) {
  const pct = Math.min(100, (value / target) * 100);
  return (
    <div>
      <div className="flex justify-between items-baseline mb-1.5">
        <span className="text-[12px] text-ink/60 flex items-center gap-1">
          <span className="text-xs">{emoji}</span> {label}
        </span>
        <span className="text-[12px] tabular-nums">
          <span className="font-semibold text-ink">{value.toFixed(1)}</span>
          <span className="text-ink/30"> / {target}g</span>
        </span>
      </div>
      <div className="h-1.5 bg-ink/[0.06] rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
    </div>
  );
}

function NutRow({
  label,
  value,
  unit,
  good,
}: {
  label: string;
  value: number;
  unit: string;
  good?: boolean;
}) {
  return (
    <div className="flex justify-between">
      <span className="text-ink/50">{label}</span>
      <span
        className={`tabular-nums font-medium ${good ? "text-sage-600" : "text-ink"}`}
      >
        {value.toFixed(value < 10 ? 1 : 0)}
        {unit}
      </span>
    </div>
  );
}

function NutRowClickable({
  nKey,
  label,
  value,
  unit,
  warn,
  onClick,
}: {
  nKey: string;
  label: string;
  value: number;
  unit: string;
  warn?: boolean;
  onClick: (key: string) => void;
}) {
  const handleClick = () => warn && onClick(nKey);
  return (
    <button
      onClick={handleClick}
      disabled={!warn}
      className={`flex justify-between items-center text-left ${warn ? "cursor-pointer hover:bg-coral/5 -mx-1 px-1 rounded" : ""}`}
    >
      <span className="text-ink/50 flex items-center gap-1">
        {label}
        {warn && <span className="text-[9px] text-coral">ⓘ</span>}
      </span>
      <span
        className={`tabular-nums font-medium ${warn ? "text-coral" : "text-ink"}`}
      >
        {value.toFixed(value < 10 ? 1 : 0)}
        {unit}
      </span>
    </button>
  );
}
