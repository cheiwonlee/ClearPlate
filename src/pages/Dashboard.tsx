import { useMemo, useState } from 'react';
import { format, subDays, eachDayOfInterval } from 'date-fns';
import { ko } from 'date-fns/locale';
import { ResponsiveContainer, BarChart, Bar, XAxis, Tooltip, Cell, ReferenceLine } from 'recharts';
import Header from '../components/Header';
import { useAppStore, sumNutrients, dailyCalorieTarget } from '../store/useAppStore';
import { Nutrients } from '../types';

const SODIUM_QUESTIONS = [
  '라면이나 국수, 우동을 자주 먹는다',
  '통조림(생선, 장조림 등)을 자주 먹는다',
  '베이컨, 햄, 소시지를 자주 먹는다',
  '튀김이나 어묵에 간장을 찍어 먹는다',
  '간식으로 과일보다 감자칩이나 과자를 자주 먹는다',
  '국이나 찌개의 국물을 다 먹는다',
  '싱거운 음식은 잘 먹지 않는다',
  '외식을 자주 한다',
  '햄버거나 피자를 자주 먹는다',
  '인스턴트 식품이나 반조리 식품을 자주 먹는다',
];

// 한국인 영양섭취기준 2020 (성인 평균)
const TARGETS = {
  carbs: { min: 130, max: 325, unit: 'g' },     // 탄수화물 충분섭취량
  protein: { min: 50, max: 80, unit: 'g' },      // 단백질 권장섭취량
  fat: { min: 30, max: 60, unit: 'g' },          // 지방 적정 비율 (15-30%)
  sodium: { min: 0, max: 2000, unit: 'mg' },     // 만성질환위험감소섭취량
  sugar: { min: 0, max: 50, unit: 'g' },         // WHO 권장
  saturated: { min: 0, max: 22, unit: 'g' },
  cholesterol: { min: 0, max: 300, unit: 'mg' },
  fiber: { min: 20, max: 999, unit: 'g' },
};

interface NutrientEval {
  key: keyof Nutrients;
  label: string;
  emoji: string;
  status: 'good' | 'low' | 'high' | 'severe';
  value: number;
  message: string;
}

function evaluateNutrients(totals: Nutrients, calTarget: number): NutrientEval[] {
  const evals: NutrientEval[] = [];

  // 칼로리
  if (totals.calories < calTarget * 0.6)
    evals.push({ key: 'calories', label: '칼로리', emoji: '🔥', status: 'low', value: totals.calories, message: '기초대사량보다 낮아요' });
  else if (totals.calories > calTarget * 1.1)
    evals.push({ key: 'calories', label: '칼로리', emoji: '🔥', status: 'high', value: totals.calories, message: '권장량을 초과했어요' });
  else
    evals.push({ key: 'calories', label: '칼로리', emoji: '🔥', status: 'good', value: totals.calories, message: '적정 범위' });

  // 탄수화물
  if (totals.carbs < TARGETS.carbs.min)
    evals.push({ key: 'carbs', label: '탄수화물', emoji: '🌾', status: 'low', value: totals.carbs, message: '뇌 에너지원 부족' });
  else if (totals.carbs > TARGETS.carbs.max)
    evals.push({ key: 'carbs', label: '탄수화물', emoji: '🌾', status: 'high', value: totals.carbs, message: '과다 섭취' });
  else
    evals.push({ key: 'carbs', label: '탄수화물', emoji: '🌾', status: 'good', value: totals.carbs, message: '균형 잡힘' });

  // 단백질
  if (totals.protein < TARGETS.protein.min)
    evals.push({ key: 'protein', label: '단백질', emoji: '🥚', status: 'low', value: totals.protein, message: '근육 유지 부족' });
  else if (totals.protein > TARGETS.protein.max * 1.5)
    evals.push({ key: 'protein', label: '단백질', emoji: '🥚', status: 'high', value: totals.protein, message: '과다 섭취' });
  else
    evals.push({ key: 'protein', label: '단백질', emoji: '🥚', status: 'good', value: totals.protein, message: '충분해요' });

  // 지방
  if (totals.fat < TARGETS.fat.min)
    evals.push({ key: 'fat', label: '지방', emoji: '🥑', status: 'low', value: totals.fat, message: '지용성 비타민 흡수 어려움' });
  else if (totals.fat > TARGETS.fat.max)
    evals.push({ key: 'fat', label: '지방', emoji: '🥑', status: 'high', value: totals.fat, message: '지방 과다' });
  else
    evals.push({ key: 'fat', label: '지방', emoji: '🥑', status: 'good', value: totals.fat, message: '적정' });

  // 위해가능영양소 — 초과만 평가
  if (totals.sodium > TARGETS.sodium.max * 1.5)
    evals.push({ key: 'sodium', label: '나트륨', emoji: '🧂', status: 'severe', value: totals.sodium, message: '고혈압·위암 위험' });
  else if (totals.sodium > TARGETS.sodium.max)
    evals.push({ key: 'sodium', label: '나트륨', emoji: '🧂', status: 'high', value: totals.sodium, message: '권장 초과' });
  else
    evals.push({ key: 'sodium', label: '나트륨', emoji: '🧂', status: 'good', value: totals.sodium, message: '안전' });

  if (totals.sugar > TARGETS.sugar.max * 1.5)
    evals.push({ key: 'sugar', label: '당류', emoji: '🍰', status: 'severe', value: totals.sugar, message: '비만·당뇨 위험' });
  else if (totals.sugar > TARGETS.sugar.max)
    evals.push({ key: 'sugar', label: '당류', emoji: '🍰', status: 'high', value: totals.sugar, message: '권장 초과' });
  else
    evals.push({ key: 'sugar', label: '당류', emoji: '🍰', status: 'good', value: totals.sugar, message: '안전' });

  if (totals.saturated > TARGETS.saturated.max)
    evals.push({ key: 'saturated', label: '포화지방', emoji: '🥩', status: 'high', value: totals.saturated, message: 'LDL 상승 위험' });
  else
    evals.push({ key: 'saturated', label: '포화지방', emoji: '🥩', status: 'good', value: totals.saturated, message: '적정' });

  // 식이섬유
  if (totals.fiber < TARGETS.fiber.min)
    evals.push({ key: 'fiber', label: '식이섬유', emoji: '🌾', status: 'low', value: totals.fiber, message: '20g 이상 권장' });
  else
    evals.push({ key: 'fiber', label: '식이섬유', emoji: '🌾', status: 'good', value: totals.fiber, message: '충분' });

  return evals;
}

const STATUS_STYLES = {
  good: { bg: 'bg-sage-50', border: 'border-sage-100', text: 'text-sage-600', icon: '✓' },
  low: { bg: 'bg-butter/15', border: 'border-butter/30', text: 'text-ink/70', icon: '↓' },
  high: { bg: 'bg-coral/10', border: 'border-coral/20', text: 'text-coral', icon: '↑' },
  severe: { bg: 'bg-coral/15', border: 'border-coral/30', text: 'text-coral', icon: '⚠️' },
};

export default function Dashboard() {
  const { entries, gender, nickname, sodiumChecks, setSodiumChecks } = useAppStore();
  const today = new Date();
  const yesterdayKey = format(subDays(today, 1), 'yyyy-MM-dd');
  const yesterdayEntries = useMemo(() => entries.filter((e) => e.date === yesterdayKey), [entries, yesterdayKey]);
  const yTotals = useMemo(() => sumNutrients(yesterdayEntries), [yesterdayEntries]);
  const calTarget = dailyCalorieTarget(gender);

  const yesterdayEvals = useMemo(
    () => yesterdayEntries.length > 0 ? evaluateNutrients(yTotals, calTarget) : [],
    [yTotals, calTarget, yesterdayEntries.length]
  );

  const [trendRange, setTrendRange] = useState<7 | 30>(7);

  // 트렌드 데이터 (7일 또는 30일)
  const trendData = useMemo(() => {
    const days = eachDayOfInterval({ start: subDays(today, trendRange - 1), end: today });
    return days.map((d) => {
      const key = format(d, 'yyyy-MM-dd');
      const dayEntries = entries.filter((e) => e.date === key);
      const totals = sumNutrients(dayEntries);
      return {
        day: format(d, trendRange === 7 ? 'EEEEE' : 'd', { locale: ko }),
        date: format(d, 'M/d'),
        calories: Math.round(totals.calories),
        sodium: Math.round(totals.sodium),
        sugar: Math.round(totals.sugar),
        saturated: parseFloat(totals.saturated.toFixed(1)),
      };
    });
  }, [entries, trendRange]);

  // 최근 7일 데이터 (호환성용 - 자주 먹은 음식 등에서 사용)
  const weekData = useMemo(() => {
    const days = eachDayOfInterval({ start: subDays(today, 6), end: today });
    return days.map((d) => {
      const key = format(d, 'yyyy-MM-dd');
      const dayEntries = entries.filter((e) => e.date === key);
      const totals = sumNutrients(dayEntries);
      return {
        day: format(d, 'EEEEE', { locale: ko }),
        date: format(d, 'M/d'),
        calories: Math.round(totals.calories),
        sodium: Math.round(totals.sodium),
        sugar: Math.round(totals.sugar),
        saturated: parseFloat(totals.saturated.toFixed(1)),
      };
    });
  }, [entries]);

  const activeDays = weekData.filter((d) => d.calories > 0);
  const weekAvgCal = activeDays.length > 0
    ? Math.round(activeDays.reduce((s, d) => s + d.calories, 0) / activeDays.length)
    : 0;

  const streak = useMemo(() => {
    let count = 0;
    for (let i = 0; i < 365; i++) {
      const key = format(subDays(today, i), 'yyyy-MM-dd');
      if (entries.some((e) => e.date === key)) count++;
      else break;
    }
    return count;
  }, [entries]);

  const topFoods = useMemo(() => {
    const cutoff = subDays(today, 30);
    const counts = new Map<string, number>();
    entries.forEach((e) => {
      if (new Date(e.date) >= cutoff) {
        counts.set(e.name, (counts.get(e.name) ?? 0) + 1);
      }
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [entries]);

  const healthScore = useMemo(() => {
    let violations = 0;
    let activeCount = 0;
    weekData.forEach((d) => {
      if (d.calories === 0) return;
      activeCount++;
      if (d.sodium > 2000) violations++;
      if (d.sugar > 50) violations++;
      if (d.saturated > 22) violations++;
      if (d.calories > calTarget) violations++;
    });
    if (activeCount === 0) return null;
    const ratio = violations / (activeCount * 4);
    if (ratio === 0) return { grade: 'A+', color: 'text-sage-600', label: '완벽해요' };
    if (ratio < 0.15) return { grade: 'A', color: 'text-sage-600', label: '아주 좋아요' };
    if (ratio < 0.3) return { grade: 'B', color: 'text-sage-500', label: '좋아요' };
    if (ratio < 0.5) return { grade: 'C', color: 'text-butter', label: '보통' };
    if (ratio < 0.7) return { grade: 'D', color: 'text-coral', label: '주의 필요' };
    return { grade: 'F', color: 'text-coral', label: '개선 필요' };
  }, [weekData, calTarget]);

  const checkScore = sodiumChecks.filter(Boolean).length;
  const risk = checkScore <= 3 ? { label: '안전', color: 'text-sage-600', bg: 'bg-sage-50', tip: '훌륭한 식습관이에요! 지금 페이스를 유지하세요.' }
            : checkScore <= 6 ? { label: '주의', color: 'text-butter', bg: 'bg-butter/15', tip: '나트륨 섭취를 줄이는 노력이 필요해요. 가공식품을 줄여보세요.' }
            : { label: '위험', color: 'text-coral', bg: 'bg-coral/10', tip: '나트륨 과잉 섭취가 의심돼요. 고혈압·위암·골다공증 위험이 높아요.' };

  const [lipidModal, setLipidModal] = useState<'good' | 'bad' | null>(null);
  const displayName = nickname || '오늘';

  function toggleCheck(i: number) {
    const next = [...sodiumChecks];
    next[i] = !next[i];
    setSodiumChecks(next);
  }

  return (
    <div className="pb-32">
      <Header date={today} subtitle="REPORT" />

      <div className="px-6 mt-2 animate-fade-in-up">
        <h2 className="display text-2xl">{displayName}님의 건강 리포트<span className="text-sage-400">.</span></h2>
        <p className="text-[12px] text-ink/40 mt-1">위해가능영양소 섭취 패턴을 한눈에 살펴봐요</p>
      </div>

      {/* 핵심 지표 3개 */}
      <div className="px-6 mt-5 grid grid-cols-3 gap-2 animate-fade-in-up stagger-1">
        <StatCard label="건강 점수" value={healthScore?.grade ?? '—'} sub={healthScore?.label ?? '데이터 부족'} color={healthScore?.color ?? 'text-ink/40'} />
        <StatCard label="연속 기록" value={`${streak}`} sub={streak > 0 ? `${streak}일째 🔥` : '시작해봐요'} color="text-ink" />
        <StatCard label="평균 칼로리" value={weekAvgCal > 0 ? weekAvgCal.toLocaleString() : '—'} sub="최근 7일 (kcal)" color="text-ink" />
      </div>

      {/* 어제 종합 리포트 */}
      <div className="px-6 mt-4 animate-fade-in-up stagger-2">
        <div className="card">
          <div className="flex items-baseline justify-between mb-3">
            <div>
              <div className="text-[11px] tracking-wider text-ink/40 font-semibold">어제의 영양 분석</div>
              <h3 className="display text-lg mt-0.5">{format(subDays(today, 1), 'M월 d일 EEEE', { locale: ko })}</h3>
            </div>
            {yesterdayEntries.length > 0 && (
              <div className="text-right">
                <div className="display text-2xl tabular-nums">{Math.round(yTotals.calories).toLocaleString()}</div>
                <div className="text-[10px] text-ink/40 -mt-1">kcal</div>
              </div>
            )}
          </div>

          {yesterdayEntries.length > 0 ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                {yesterdayEvals.map((ev) => {
                  const style = STATUS_STYLES[ev.status];
                  return (
                    <div key={ev.key} className={`rounded-xl p-2.5 border ${style.bg} ${style.border}`}>
                      <div className="flex items-center gap-1.5">
                        <span className="text-base">{ev.emoji}</span>
                        <span className="text-[11px] font-semibold text-ink/70">{ev.label}</span>
                        <span className={`ml-auto text-[10px] ${style.text}`}>{style.icon}</span>
                      </div>
                      <div className={`text-[11px] mt-1 ${style.text} font-medium`}>{ev.message}</div>
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-ink/40 mt-3 text-center">한국인 영양섭취기준 2020 기준</p>
            </>
          ) : (
            <div className="text-center py-6">
              <div className="text-3xl mb-2">📭</div>
              <p className="text-[13px] text-ink/50">어제 기록된 식단이 없어요</p>
            </div>
          )}
        </div>
      </div>

      {/* 칼로리 트렌드 (7일/30일 토글) */}
      <div className="px-6 mt-4 animate-fade-in-up stagger-3">
        <div className="card">
          <div className="flex items-baseline justify-between mb-1">
            <div>
              <div className="text-[11px] tracking-wider text-ink/40 font-semibold">
                칼로리 섭취
              </div>
              <h3 className="display text-lg mt-0.5">최근 {trendRange}일 흐름</h3>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex bg-ink/[0.04] rounded-full p-0.5">
                <button
                  onClick={() => setTrendRange(7)}
                  className={`text-[10px] px-3 py-1 rounded-full font-semibold transition ${
                    trendRange === 7 ? 'bg-ink text-cream' : 'text-ink/50'
                  }`}
                >
                  7일
                </button>
                <button
                  onClick={() => setTrendRange(30)}
                  className={`text-[10px] px-3 py-1 rounded-full font-semibold transition ${
                    trendRange === 30 ? 'bg-ink text-cream' : 'text-ink/50'
                  }`}
                >
                  30일
                </button>
              </div>
            </div>
          </div>
          <div className="h-32 mt-3 -mx-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: trendRange === 7 ? 10 : 8, fill: '#1A1F1C66' }}
                  interval={trendRange === 30 ? 4 : 0}
                />
                <ReferenceLine y={calTarget} stroke="#E66E5A" strokeDasharray="3 3" strokeWidth={1} />
                <Tooltip
                  cursor={{ fill: 'rgba(0,0,0,0.04)' }}
                  contentStyle={{ background: '#1A1F1C', border: 'none', borderRadius: 12, fontSize: 11, padding: '6px 10px' }}
                  labelStyle={{ color: '#FBF9F4', fontWeight: 600 }}
                  itemStyle={{ color: '#FBF9F4' }}
                  formatter={(v: number) => [`${v.toLocaleString()} kcal`, '섭취']}
                />
                <Bar dataKey="calories" radius={[6, 6, 0, 0]}>
                  {trendData.map((d, i) => (
                    <Cell key={i} fill={d.calories > calTarget ? '#E66E5A' : d.calories > 0 ? '#9CB893' : '#1A1F1C10'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center gap-3 text-[10px] text-ink/50 mt-2">
            <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-sm bg-sage-300" /> 정상</div>
            <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-sm bg-coral" /> 초과</div>
            <div className="flex items-center gap-1"><div className="w-3 h-px bg-coral border-t border-dashed" /> 권장 {calTarget.toLocaleString()}</div>
          </div>
        </div>
      </div>

      {/* 위해가능영양소 흐름 */}
      <div className="px-6 mt-4 animate-fade-in-up stagger-4">
        <div className="card">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold">위해가능영양소</div>
          <h3 className="display text-lg mt-0.5">최근 {trendRange}일 흐름</h3>

          <p className="text-[11px] text-ink/40 mt-1">막대를 탭하면 자세한 수치를 볼 수 있어요</p>

          <HazardChart data={trendData} dataKey="sodium" emoji="🧂" name="나트륨" limit={2000} unit="mg" color="#E66E5A" compact={trendRange === 30} />
          <HazardChart data={trendData} dataKey="sugar" emoji="🍰" name="당류" limit={50} unit="g" color="#F5C56B" compact={trendRange === 30} />
          <HazardChart data={trendData} dataKey="saturated" emoji="🥩" name="포화지방" limit={22} unit="g" color="#C26B5C" compact={trendRange === 30} />
        </div>
      </div>

      {/* 자주 먹은 음식 */}
      {topFoods.length > 0 && (
        <div className="px-6 mt-4 animate-fade-in-up stagger-5">
          <div className="card">
            <div className="text-[11px] tracking-wider text-ink/40 font-semibold">최근 30일</div>
            <h3 className="display text-lg mt-0.5">자주 먹은 음식</h3>
            <div className="mt-3 space-y-2">
              {topFoods.map(([name, count], i) => (
                <div key={name} className="flex items-center gap-3">
                  <div className="display text-base text-ink/30 w-5 tabular-nums">{i + 1}</div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-semibold truncate">{name}</div>
                  </div>
                  <div className="text-[11px] text-sage-600 font-semibold tabular-nums">{count}회</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tips */}
      <div className="px-6 mt-4">
        <div className="card">
          <div className="flex items-center gap-2 mb-3">
            <span>💡</span>
            <h3 className="font-bold text-[14px]">이렇게 바꿔보세요</h3>
          </div>
          <Tip emoji="🥩" title="기름기 적은 부위 선택하기" body="고기는 삼겹살보다 목살이나 안심을 골라보세요." />
          <Tip emoji="🥑" title="착한 지방으로 채우기" body="아보카도, 견과류 한 줌으로 간식을 바꿔보는 건 어떨까요?" />
          <Tip emoji="🍜" title="국물은 절반만" body="국이나 찌개의 국물은 나트륨의 보고. 건더기 위주로 드세요." />
        </div>
      </div>

      {/* 지질 사전 */}
      <div className="px-6 mt-5">
        <div className="flex items-center gap-2 mb-3">
          <span>📖</span>
          <h3 className="display text-lg">알기 쉬운 지질 사전</h3>
        </div>
        <p className="text-[11px] text-ink/40 mb-3">탭하면 자세한 설명을 볼 수 있어요</p>
        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => setLipidModal('good')} className="bg-sage-50 rounded-2xl p-4 border border-sage-100 active:scale-95 transition text-left">
            <div className="text-[11px] text-sage-600 font-semibold">착한 식물성 지방</div>
            <div className="text-[10px] text-ink/40">불포화지방산 (혈관청소)</div>
            <div className="text-2xl mt-3 animate-float">🥑 🥜 🐟</div>
            <div className="text-[11px] text-ink/60 mt-2">아보카도, 견과류, 등푸른 생선</div>
            <div className="text-[10px] text-sage-600 mt-2 font-semibold">자세히 보기 →</div>
          </button>
          <button onClick={() => setLipidModal('bad')} className="bg-coral/10 rounded-2xl p-4 border border-coral/20 active:scale-95 transition text-left">
            <div className="text-[11px] text-coral font-semibold">주의 동물성 지방</div>
            <div className="text-[10px] text-ink/40">포화·트랜스지방 (혈관막힘)</div>
            <div className="text-2xl mt-3 animate-float">🥩 🍔 🧈</div>
            <div className="text-[11px] text-ink/60 mt-2">삼겹살, 버터, 마가린, 가공육</div>
            <div className="text-[10px] text-coral mt-2 font-semibold">자세히 보기 →</div>
          </button>
        </div>
      </div>

      {/* 염분 체크리스트 */}
      <div className="px-6 mt-8">
        <div className="flex items-center justify-between mb-2">
          <h3 className="display text-lg">나의 염분 섭취 습관</h3>
          <span className={`pill ${risk.bg} ${risk.color} font-semibold`}>{risk.label} {checkScore}/10</span>
        </div>
        <p className="text-[12px] text-ink/50 mb-3 leading-relaxed">
          평소 식습관에 해당하는 항목을 모두 체크해보세요. 한국인의 평균 나트륨 섭취 패턴을 진단해드려요.
          체크 결과는 자동으로 저장돼요.
        </p>

        {/* 결과 안내 */}
        {checkScore > 0 && (
          <div className={`rounded-2xl p-4 mb-3 ${risk.bg} border ${
            checkScore <= 3 ? 'border-sage-100' : checkScore <= 6 ? 'border-butter/30' : 'border-coral/20'
          }`}>
            <div className="flex items-start gap-2">
              <span className="text-lg">{checkScore <= 3 ? '💚' : checkScore <= 6 ? '⚠️' : '🚨'}</span>
              <div>
                <div className={`text-[13px] font-bold ${risk.color}`}>{risk.label} 단계</div>
                <p className="text-[12px] text-ink/70 mt-0.5 leading-relaxed">{risk.tip}</p>
              </div>
            </div>
          </div>
        )}

        <div className="card !p-0 overflow-hidden">
          {SODIUM_QUESTIONS.map((q, i) => (
            <label key={i} className="flex items-center gap-3 px-5 py-3.5 border-b border-black/[0.04] last:border-0 cursor-pointer active:bg-ink/[0.02] transition">
              <button
                type="button"
                onClick={() => toggleCheck(i)}
                className={`w-5 h-5 rounded-md border-2 grid place-items-center transition shrink-0 ${
                  sodiumChecks[i] ? 'bg-ink border-ink text-cream' : 'border-ink/15'
                }`}
              >
                {sodiumChecks[i] && (
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5">
                    <path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
              <span className="text-[13px] text-ink/80 flex-1">{q}</span>
            </label>
          ))}
        </div>
      </div>

      {lipidModal && <LipidModal type={lipidModal} onClose={() => setLipidModal(null)} />}
    </div>
  );
}

// ───────────────────────────────────────────
// Components
// ───────────────────────────────────────────

function StatCard({ label, value, sub, color }: { label: string; value: string; sub: string; color: string }) {
  return (
    <div className="card !p-3">
      <div className="text-[9px] tracking-wider text-ink/40 font-semibold uppercase">{label}</div>
      <div className={`display text-2xl mt-1 tabular-nums ${color}`}>{value}</div>
      <div className="text-[10px] text-ink/50 mt-0.5 truncate">{sub}</div>
    </div>
  );
}

function HazardChart({ data, dataKey, emoji, name, limit, unit, color, compact }: any) {
  const hasData = data.some((d: any) => d[dataKey] > 0);

  return (
    <div className="mt-5 first:mt-4">
      {/* 헤더: 타이틀 + 권장값 표시 (차트와 겹치지 않도록 명확히 분리) */}
      <div className="flex justify-between items-center mb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-sm">{emoji}</span>
          <span className="text-[12px] font-semibold text-ink/70 truncate">{name}</span>
        </div>
        <span className="text-[10px] text-ink/40 tabular-nums shrink-0 ml-2">
          권장 {limit.toLocaleString()}{unit} 이하
        </span>
      </div>

      {hasData ? (
        <div className="h-20 -mx-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: compact ? 8 : 9, fill: '#1A1F1C66' }}
                interval={compact ? 4 : 0}
              />
              <ReferenceLine y={limit} stroke="#E66E5A" strokeDasharray="3 3" strokeWidth={1} />
              <Tooltip
                cursor={{ fill: 'rgba(0,0,0,0.04)' }}
                contentStyle={{ background: '#1A1F1C', border: 'none', borderRadius: 10, fontSize: 11, padding: '6px 10px' }}
                labelStyle={{ color: '#FBF9F4', fontWeight: 600, fontSize: 10 }}
                itemStyle={{ color: '#FBF9F4' }}
                formatter={(v: number) => [`${v.toLocaleString()}${unit}`, name]}
              />
              <Bar dataKey={dataKey} radius={[4, 4, 0, 0]}>
                {data.map((d: any, i: number) => (
                  <Cell key={i} fill={d[dataKey] > limit ? '#E66E5A' : d[dataKey] > 0 ? color : '#1A1F1C10'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="text-[11px] text-ink/30 text-center py-3">기록된 데이터가 없어요</div>
      )}
    </div>
  );
}

function Tip({ emoji, title, body }: { emoji: string; title: string; body: string }) {
  return (
    <div className="flex gap-3 py-2">
      <div className="text-lg shrink-0">{emoji}</div>
      <div>
        <div className="text-[13px] font-semibold">{title}</div>
        <div className="text-[12px] text-ink/50">{body}</div>
      </div>
    </div>
  );
}

function LipidModal({ type, onClose }: { type: 'good' | 'bad'; onClose: () => void }) {
  const isGood = type === 'good';
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-end justify-center animate-fade-in" onClick={onClose}>
      <div
        className="w-full max-w-[440px] bg-cream rounded-t-[32px] p-6 pb-10 max-h-[85vh] overflow-y-auto animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-1 bg-ink/10 rounded-full mx-auto mb-5" />

        <div className={`rounded-2xl p-5 ${isGood ? 'bg-sage-50' : 'bg-coral/10'}`}>
          <div className="text-4xl text-center mb-2">
            {isGood ? '🥑 🥜 🐟' : '🥩 🍔 🧈'}
          </div>
          <div className={`text-[11px] text-center font-semibold ${isGood ? 'text-sage-600' : 'text-coral'}`}>
            {isGood ? '착한 식물성 지방' : '주의 동물성 지방'}
          </div>
          <h2 className="display text-2xl text-center mt-1">
            {isGood ? '불포화지방산' : '포화·트랜스지방'}
          </h2>
        </div>

        {isGood ? (
          <div className="mt-5 space-y-4">
            <Section title="🩸 혈관 청소부 역할">
              불포화지방산은 혈관 벽에 쌓인 LDL(나쁜 콜레스테롤)을 줄이고, HDL(좋은 콜레스테롤)을 높여줘요.
              결과적으로 동맥경화와 심혈관 질환 위험을 낮춰주는 "착한 지방"이에요.
            </Section>
            <Section title="🐟 EPA·DHA — 등푸른 생선">
              연어, 고등어, 정어리, 참치에 풍부한 오메가-3 지방산이에요.
              혈관 염증을 줄이고 중성지방을 낮춰줘요. 주 2회 이상 섭취 권장.
            </Section>
            <Section title="🥑 단일불포화지방 — 식물성 기름">
              올리브유, 아보카도, 아몬드에 많은 올레산은 심혈관 보호 효과가 입증돼 있어요.
              지중해식 식단의 핵심 성분이기도 해요.
            </Section>
            <Section title="🥜 견과류와 씨앗">
              호두, 아몬드, 치아씨, 아마씨에는 ALA(알파-리놀렌산)가 풍부해요.
              매일 한 줌(약 30g)이 적정량이에요.
            </Section>
            <div className="rounded-2xl bg-sage-100 p-4 text-[12px] text-sage-600 leading-relaxed">
              💡 <b>실천 팁</b>: 요리 기름을 올리브유·카놀라유로 바꾸고, 간식을 견과류로 대체해보세요. 일주일에 두 번 생선 요리를 해보는 것도 좋아요.
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <Section title="🚨 혈관을 막는 지방">
              포화지방과 트랜스지방은 혈중 LDL(나쁜 콜레스테롤)을 높이고 혈관 벽에 쌓여 동맥을 좁게 만들어요.
              이 상태가 지속되면 동맥경화, 심근경색, 뇌졸중의 직접적인 원인이 돼요.
            </Section>
            <Section title="🥩 포화지방 — 동물성 기름">
              삼겹살, 갈비, 베이컨, 버터, 치즈, 라드 등에 많아요. 실온에서 고체 상태인 지방은 대부분 포화지방이에요.
              일일 권장량은 22g 이하예요.
            </Section>
            <Section title="🍩 트랜스지방 — 가공된 기름">
              마가린, 쇼트닝, 도넛, 페이스트리, 일부 튀김류, 전자레인지 팝콘에 들어있어요.
              포화지방보다 더 위험해요. <b>LDL을 높이고 HDL을 낮추는 이중 타격</b>을 줘요.
              WHO는 일일 2g 미만 권장.
            </Section>
            <Section title="🍔 가공육 — 발암물질 등급">
              햄, 소시지, 베이컨 같은 가공육은 WHO 산하 IARC가 1군 발암물질로 분류했어요.
              포화지방·나트륨·아질산염이 동시에 많아 더욱 주의가 필요해요.
            </Section>
            <div className="rounded-2xl bg-coral/10 p-4 text-[12px] text-coral leading-relaxed">
              ⚠️ <b>줄이는 법</b>: 고기는 안심·등심처럼 기름 적은 부위로, 우유는 저지방으로, 과자 대신 과일을. 식품 라벨에서 "부분경화유"는 트랜스지방의 신호예요.
            </div>
          </div>
        )}

        <button onClick={onClose} className="btn-primary mt-5">닫기</button>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-[14px] font-bold mb-1.5">{title}</h3>
      <p className="text-[13px] leading-relaxed text-ink/70">{children}</p>
    </div>
  );
}
