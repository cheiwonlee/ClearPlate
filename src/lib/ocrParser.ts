import { Nutrients, EMPTY_NUTRIENTS } from '../types';

/**
 * 한국 영양성분표 OCR 텍스트 파서.
 * Tesseract.js가 추출한 텍스트에서 각 영양소 값을 정규식으로 찾아냄.
 */

interface NutrientPattern {
  key: keyof Nutrients;
  keywords: string[];
  unit: 'g' | 'mg' | 'kcal';
}

const PATTERNS: NutrientPattern[] = [
  { key: 'calories', keywords: ['열량', '칼로리', '에너지'], unit: 'kcal' },
  { key: 'sodium', keywords: ['나트륨'], unit: 'mg' },
  { key: 'carbs', keywords: ['탄수화물'], unit: 'g' },
  { key: 'sugar', keywords: ['당류', '당'], unit: 'g' },
  { key: 'fat', keywords: ['지방', '총지방'], unit: 'g' },
  { key: 'saturated', keywords: ['포화지방'], unit: 'g' },
  { key: 'trans', keywords: ['트랜스지방'], unit: 'g' },
  { key: 'cholesterol', keywords: ['콜레스테롤'], unit: 'mg' },
  { key: 'protein', keywords: ['단백질'], unit: 'g' },
  { key: 'fiber', keywords: ['식이섬유'], unit: 'g' },
];

/**
 * OCR 텍스트에서 영양소 값 추출
 * 예: "나트륨 350mg" → sodium: 350
 */
export function parseNutritionLabel(text: string): Partial<Nutrients> {
  const result: Partial<Nutrients> = {};
  // 줄바꿈/공백 정규화
  const normalized = text.replace(/\s+/g, ' ');

  for (const p of PATTERNS) {
    for (const keyword of p.keywords) {
      // 키워드 + 숫자 + 단위 패턴
      // 예: "나트륨 350mg", "나트륨350mg", "나트륨 350 mg"
      const unitPattern = p.unit === 'kcal' ? '(?:kcal|Kcal|KCAL|cal)' :
                          p.unit === 'mg' ? '(?:mg|Mg|MG)' :
                          '(?:g|G)(?![mM])';
      const re = new RegExp(`${keyword}\\s*([0-9]+(?:[.,][0-9]+)?)\\s*${unitPattern}`);
      const m = normalized.match(re);
      if (m) {
        const value = parseFloat(m[1].replace(',', '.'));
        if (!isNaN(value)) {
          result[p.key] = value;
          break;
        }
      }
    }
  }

  // 포화지방이 있는데 트랜스지방이 없으면 0으로 추정
  if (result.saturated !== undefined && result.trans === undefined) result.trans = 0;

  return result;
}

export function mergeWithEmpty(partial: Partial<Nutrients>): Nutrients {
  const merged = { ...EMPTY_NUTRIENTS, ...partial };
  // 불포화지방 = 총지방 - 포화 - 트랜스
  merged.unsaturated = Math.max(0, merged.fat - merged.saturated - merged.trans);
  return merged;
}
