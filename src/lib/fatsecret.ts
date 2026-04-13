import { Nutrients, EMPTY_NUTRIENTS } from '../types';

/**
 * 음식 검색 클라이언트 (식약처 식품영양성분DB 프록시)
 *
 * 연관 검색 기능:
 * - 공백 제거, 공백 추가 등 변형된 쿼리를 병렬로 검색
 * - 자주 발생하는 오타(찌게→찌개 등)를 자동 보정
 * - 결과를 중복 제거 후 관련성 순으로 정렬
 */

export interface FoodSearchResult {
  id: string;
  name: string;
  brand?: string;
  category?: string;
  servingDescription: string;
  nutrients: Nutrients;
}

/** 카테고리·이름 기반 1인분 그램수 추정 */
export function estimateServingGrams(category?: string, name?: string): number {
  const c = category || '';
  const n = name || '';

  if (/라면|컵라면/.test(n)) return 120;
  if (/밥$|공기밥|쌀밥/.test(n)) return 210;
  if (/김밥/.test(n)) return 230;
  if (/국|탕|찌개|전골/.test(n)) return 350;
  if (/우유/.test(n)) return 200;
  if (/사과|배|복숭아/.test(n)) return 200;
  if (/바나나/.test(n)) return 100;

  if (/밥류/.test(c)) return 210;
  if (/면류/.test(c)) return 200;
  if (/국|탕|찌개/.test(c)) return 350;
  if (/음료/.test(c)) return 200;
  if (/과자|빵/.test(c)) return 50;
  if (/과일/.test(c)) return 150;
  if (/유제품/.test(c)) return 200;

  return 100;
}

/** 한국어 음식명 흔한 오타 → 정정 맵 */
const TYPO_MAP: Record<string, string> = {
  '찌게': '찌개',
  '볼음': '볶음',
  '볼음밥': '볶음밥',
  '떡복이': '떡볶이',
  '떡볶기': '떡볶이',
  '부대찌게': '부대찌개',
  '김치찌게': '김치찌개',
  '된장찌게': '된장찌개',
  '낙지볼음': '낙지볶음',
  '제육볼음': '제육볶음',
  '짜짱면': '짜장면',
  '짬봉': '짬뽕',
  '수육': '수육',
  '치킨': '치킨',
  '마라탕': '마라탕',
};

/**
 * 검색어 변형 생성
 * 예: "김치 찌게" → ["김치 찌게", "김치찌게", "김치 찌개", "김치찌개"]
 */
function generateVariations(query: string): string[] {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const variations = new Set<string>();
  variations.add(trimmed);

  // 공백 제거 버전
  const noSpace = trimmed.replace(/\s+/g, '');
  variations.add(noSpace);

  // 오타 보정
  let corrected = trimmed;
  for (const [bad, good] of Object.entries(TYPO_MAP)) {
    if (corrected.includes(bad)) {
      corrected = corrected.replace(new RegExp(bad, 'g'), good);
    }
  }
  if (corrected !== trimmed) {
    variations.add(corrected);
    variations.add(corrected.replace(/\s+/g, ''));
  }

  // 2글자 이상이면 첫 단어만 (예: "신라면 블랙" → "신라면")
  const firstWord = trimmed.split(/\s+/)[0];
  if (firstWord.length >= 2 && firstWord !== trimmed) {
    variations.add(firstWord);
  }

  return Array.from(variations).slice(0, 4); // 너무 많은 호출 방지
}

const MOCK: FoodSearchResult[] = [
  {
    id: 'mock-1', name: '백미밥', brand: '밥류', category: '밥류',
    servingDescription: '100g',
    nutrients: { ...EMPTY_NUTRIENTS, calories: 143, carbs: 31, protein: 2.5, fat: 0.3, saturated: 0.1, unsaturated: 0.2, sodium: 2, fiber: 0.3 },
  },
  {
    id: 'mock-2', name: '김치찌개', brand: '국·탕·찌개류', category: '국·탕·찌개류',
    servingDescription: '100g',
    nutrients: { ...EMPTY_NUTRIENTS, calories: 61, carbs: 3, protein: 4.5, fat: 3.5, saturated: 1.1, unsaturated: 2.4, cholesterol: 9, sodium: 320, fiber: 0.8, sugar: 1 },
  },
];

async function fetchRaw(query: string): Promise<FoodSearchResult[]> {
  const res = await fetch(`/api/foods-search?q=${encodeURIComponent(query)}`);
  if (!res.ok) return [];
  return res.json();
}

export async function searchFoods(query: string): Promise<FoodSearchResult[]> {
  const isLocal = typeof window !== 'undefined' && window.location.hostname === 'localhost';

  if (isLocal) {
    await new Promise((r) => setTimeout(r, 200));
    if (!query.trim()) return MOCK;
    return MOCK.filter((f) => f.name.includes(query));
  }

  const variations = generateVariations(query);
  if (variations.length === 0) return [];

  // 병렬 호출
  const responses = await Promise.allSettled(variations.map((v) => fetchRaw(v)));

  // 결과 병합 + 중복 제거 (id 기준)
  const seen = new Map<string, FoodSearchResult>();
  const queryLower = query.toLowerCase().replace(/\s+/g, '');

  responses.forEach((res) => {
    if (res.status === 'fulfilled') {
      res.value.forEach((food) => {
        if (!seen.has(food.id)) seen.set(food.id, food);
      });
    }
  });

  // 관련성 순 정렬: 원본 쿼리에 가장 가까운 것 우선
  return Array.from(seen.values()).sort((a, b) => {
    const aName = a.name.toLowerCase().replace(/\s+/g, '');
    const bName = b.name.toLowerCase().replace(/\s+/g, '');
    const aExact = aName === queryLower ? 0 : aName.startsWith(queryLower) ? 1 : 2;
    const bExact = bName === queryLower ? 0 : bName.startsWith(queryLower) ? 1 : 2;
    return aExact - bExact;
  });
}
