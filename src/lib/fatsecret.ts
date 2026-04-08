import { Nutrients, EMPTY_NUTRIENTS } from "../types";

/**
 * FatSecret API는 OAuth 인증이 필요해서 브라우저에서 직접 호출하면 안 돼요.
 * 운영 환경에서는 Supabase Edge Function 또는 Vercel Serverless Function을 만들어서
 * 거기서 FatSecret API를 호출하고, 프론트에서는 그 함수만 호출해야 안전합니다.
 *
 * 아래 endpoint(`/api/foods/search`)는 그 서버 함수의 경로 예시입니다.
 * 환경변수가 없으면 자동으로 mock 데이터로 동작합니다.
 */

export interface FoodSearchResult {
  id: string;
  name: string;
  brand?: string;
  servingDescription: string;
  nutrients: Nutrients;
}

const MOCK: FoodSearchResult[] = [
  {
    id: "mock-1",
    name: "삼겹살 구이",
    brand: "한식",
    servingDescription: "100g",
    nutrients: {
      ...EMPTY_NUTRIENTS,
      calories: 331,
      carbs: 0,
      protein: 17,
      fat: 28,
      saturated: 10.2,
      mono: 12.3,
      poly: 3.1,
      trans: 0.1,
      cholesterol: 72,
      sodium: 56,
      fiber: 0,
      sugar: 0,
    },
  },
  {
    id: "mock-2",
    name: "김치찌개",
    brand: "한식",
    servingDescription: "1인분 (400g)",
    nutrients: {
      ...EMPTY_NUTRIENTS,
      calories: 245,
      carbs: 12,
      protein: 18,
      fat: 14,
      saturated: 4.5,
      mono: 5.8,
      poly: 2.4,
      trans: 0,
      cholesterol: 35,
      sodium: 1280,
      fiber: 3,
      sugar: 4,
    },
  },
  {
    id: "mock-3",
    name: "흰쌀밥",
    brand: "한식",
    servingDescription: "1공기 (210g)",
    nutrients: {
      ...EMPTY_NUTRIENTS,
      calories: 310,
      carbs: 68,
      protein: 6,
      fat: 0.5,
      saturated: 0.1,
      mono: 0.1,
      poly: 0.2,
      trans: 0,
      cholesterol: 0,
      sodium: 4,
      fiber: 0.6,
      sugar: 0,
    },
  },
  {
    id: "mock-4",
    name: "계란 프라이",
    brand: "한식",
    servingDescription: "1개 (50g)",
    nutrients: {
      ...EMPTY_NUTRIENTS,
      calories: 92,
      carbs: 0.4,
      protein: 6.3,
      fat: 7.0,
      saturated: 2.1,
      mono: 2.8,
      poly: 1.3,
      trans: 0,
      cholesterol: 186,
      sodium: 95,
      fiber: 0,
      sugar: 0.2,
    },
  },
  {
    id: "mock-5",
    name: "아보카도 샐러드",
    brand: "양식",
    servingDescription: "1접시 (250g)",
    nutrients: {
      ...EMPTY_NUTRIENTS,
      calories: 280,
      carbs: 18,
      protein: 5,
      fat: 22,
      saturated: 3.2,
      mono: 14.5,
      poly: 2.8,
      trans: 0,
      cholesterol: 0,
      sodium: 220,
      fiber: 9,
      sugar: 6,
    },
  },
  {
    id: "mock-6",
    name: "연어 스테이크",
    brand: "양식",
    servingDescription: "150g",
    nutrients: {
      ...EMPTY_NUTRIENTS,
      calories: 312,
      carbs: 0,
      protein: 32,
      fat: 20,
      saturated: 4.3,
      mono: 6.8,
      poly: 7.2,
      trans: 0,
      cholesterol: 78,
      sodium: 110,
      fiber: 0,
      sugar: 0,
    },
  },
];

export async function searchFoods(query: string): Promise<FoodSearchResult[]> {
  // 우선순위: 환경변수 → 같은 도메인의 /api/foods-search → mock
  const endpoint =
    (import.meta.env.VITE_FATSECRET_PROXY_URL as string | undefined) ||
    (typeof window !== "undefined" && window.location.hostname !== "localhost"
      ? "/api/foods-search"
      : undefined);

  if (!endpoint) {
    // Mock 모드 (로컬 개발 + 환경변수 없음)
    await new Promise((r) => setTimeout(r, 250));
    if (!query.trim()) return MOCK;
    return MOCK.filter((f) => f.name.includes(query));
  }

  const res = await fetch(`${endpoint}?q=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error("FatSecret API 호출 실패");
  return res.json();
}
