export type ArticleCategory = '지질' | '당류' | '나트륨';

export interface Article {
  id: string;
  category: ArticleCategory;
  title: string;
  excerpt: string;
  emojis: string[];
  body: string;
}

export const ARTICLES: Article[] = [
  {
    id: 'a1', category: '지질',
    title: '혈관 청소부, 오메가-3의 비밀',
    excerpt: '착한 지방으로 불리는 불포화지방산, 어디에 많이 들어있고 어떻게 먹어야 할까요?',
    emojis: ['🐟', '🥑', '🥜'],
    body: '오메가-3 지방산은 등푸른 생선, 견과류, 아마씨에 풍부합니다. 주 2회 이상 섭취를 권장해요.',
  },
  {
    id: 'a2', category: '지질',
    title: '트랜스지방, 절대 먹으면 안 되는 이유',
    excerpt: '바삭한 튀김과 빵 속에 숨어있는 침묵의 살인마! 트랜스지방의 악영향을 알아봅니다.',
    emojis: ['🍟', '🥐', '🧈'],
    body: '트랜스지방은 LDL을 높이고 HDL을 낮춰 심혈관 질환의 주요 원인이 됩니다. 일일 2g 미만이 안전.',
  },
  {
    id: 'a3', category: '당류',
    title: '단맛의 유혹, 당류의 모든 것',
    excerpt: '가공식품 속 숨겨진 당류 찾기와 유당불내증에 대한 이해.',
    emojis: ['🍰', '🥤', '🍭'],
    body: 'WHO는 첨가당을 일일 칼로리의 5% 이하(약 25g)로 권장합니다.',
  },
  {
    id: 'a4', category: '나트륨',
    title: '국물 한 모금에 숨은 소금',
    excerpt: '한국인이 가장 많이 먹는 영양소, 나트륨. 줄이는 5가지 실천법.',
    emojis: ['🍜', '🥫', '🧂'],
    body: '한국인 평균 나트륨 섭취량은 권장량의 거의 2배. 국물을 남기는 습관이 첫걸음입니다.',
  },
];
