import { Nutrients, EMPTY_NUTRIENTS } from '../types';

/**
 * 음식 사진 / 영양성분표 사진을 GPT-4o Vision API에 보내서 분석
 * 서버 함수(/api/recognize-food)를 통해 호출되며, 키는 서버에만 존재
 */

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// 큰 이미지는 리사이즈해서 업로드 (속도/비용 절감)
async function resizeImage(file: File, maxDim = 1024): Promise<string> {
  const img = new Image();
  const url = URL.createObjectURL(file);
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
    img.src = url;
  });

  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
  URL.revokeObjectURL(url);

  return canvas.toDataURL('image/jpeg', 0.8);
}

export interface FoodRecognitionResult {
  foods: string[];
  confidence: 'high' | 'medium' | 'low';
}

export async function recognizeFood(file: File): Promise<FoodRecognitionResult> {
  const isProduction = typeof window !== 'undefined' && window.location.hostname !== 'localhost';
  if (!isProduction) {
    // 로컬 개발 시 mock
    await new Promise((r) => setTimeout(r, 500));
    return { foods: ['김치찌개', '백미밥'], confidence: 'high' };
  }

  const image = await resizeImage(file, 1024);
  const res = await fetch('/api/recognize-food', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image, mode: 'food' }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || '음식 인식 실패');
  }

  return res.json();
}

export async function recognizeNutritionLabel(file: File): Promise<Nutrients> {
  const isProduction = typeof window !== 'undefined' && window.location.hostname !== 'localhost';
  if (!isProduction) {
    await new Promise((r) => setTimeout(r, 500));
    return { ...EMPTY_NUTRIENTS, calories: 285, sodium: 480, carbs: 32, sugar: 6, protein: 12, fat: 14, saturated: 5.2, trans: 0.1, cholesterol: 45, fiber: 2.1 };
  }

  const image = await resizeImage(file, 1024);
  const res = await fetch('/api/recognize-food', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image, mode: 'label' }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || '영양성분표 인식 실패');
  }

  const parsed = await res.json();
  // 불포화지방 계산
  const fat = parsed.fat || 0;
  const saturated = parsed.saturated || 0;
  const trans = parsed.trans || 0;
  return {
    ...EMPTY_NUTRIENTS,
    ...parsed,
    unsaturated: Math.max(0, fat - saturated - trans),
  };
}
