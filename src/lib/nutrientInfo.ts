/**
 * 위해가능영양소 설명 사전.
 * Home과 AddFood의 툴팁에서 공유해서 사용.
 */

export interface NutrientInfoEntry {
  emoji: string;
  title: string;
  danger: string;
  tip: string;
  limit: number;
  unit: string;
}

export const NUTRIENT_INFO: Record<string, NutrientInfoEntry> = {
  sodium: {
    emoji: '🧂',
    title: '나트륨 (Sodium)',
    danger: '권장량 2,000mg 초과 시 고혈압, 위암, 골다공증, 만성신부전 위험이 커져요.',
    tip: '국·찌개 국물을 절반만 먹고, 라면 스프는 절반만 넣어보세요.',
    limit: 2000,
    unit: 'mg',
  },
  sugar: {
    emoji: '🍰',
    title: '당류 (Sugar)',
    danger: 'WHO 권장 50g 초과 시 비만, 당뇨, 충치, 지방간 위험이 커져요.',
    tip: '음료수 대신 물·차를 마시고, 간식은 과일로 바꿔보세요.',
    limit: 50,
    unit: 'g',
  },
  saturated: {
    emoji: '🥩',
    title: '포화지방 (Saturated Fat)',
    danger: '권장 22g 초과 시 LDL(나쁜 콜레스테롤)이 높아져 동맥경화 위험이 커져요.',
    tip: '삼겹살·버터 대신 안심·살코기·올리브유를 사용해보세요.',
    limit: 22,
    unit: 'g',
  },
  trans: {
    emoji: '⚠️',
    title: '트랜스지방 (Trans Fat)',
    danger: 'WHO 권장 2g 초과 시 LDL을 높이고 HDL을 낮춰 심혈관 질환 위험이 가장 큰 지방이에요.',
    tip: '도넛·패스트리·마가린·튀김류 빈도를 줄여보세요.',
    limit: 2,
    unit: 'g',
  },
  cholesterol: {
    emoji: '🩸',
    title: '콜레스테롤 (Cholesterol)',
    danger: '권장 300mg 초과 시 혈관 내벽에 침착되어 동맥경화증 위험이 커져요.',
    tip: '계란 노른자, 내장류, 새우 섭취를 조절해보세요.',
    limit: 300,
    unit: 'mg',
  },
};

// 100g 기준 "고함량" 임계값 (선택 전 음식 평가용)
export const HIGH_PER_100G = {
  sodium: 600,
  sugar: 17,
  saturated: 5,
  trans: 0.5,
  cholesterol: 150,
};
