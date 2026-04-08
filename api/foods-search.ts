// Vercel Serverless Function: /api/foods-search
// 공공데이터포털 — 식품의약품안전처 식품영양성분DB정보 (FoodNtrCpntDbInfo02)
//
// Vercel 환경변수에 등록 (VITE_ 접두사 없이!):
//   FOODSAFETY_API_KEY = (공공데이터포털에서 발급받은 일반 인증키)
//
// AMT_NUM 필드 매핑 (식약처 통합DB 표준):
//   AMT_NUM1=에너지(kcal), 3=단백질(g), 4=지방(g), 6=탄수화물(g),
//   7=당류(g), 8=식이섬유(g), 13=나트륨(mg),
//   22=콜레스테롤(mg), 23=포화지방산(g), 24=트랜스지방산(g)
//
// ※ 영양성분은 모두 100g 기준이에요. 실제 섭취량은 앱에서 servings(배수)로 조절.

const BASE_URL =
  "https://apis.data.go.kr/1471000/FoodNtrCpntDbInfo02/getFoodNtrCpntDbInq02";

export default async function handler(req: any, res: any) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  if (req.method === "OPTIONS") return res.status(200).end();

  try {
    const q = (req.query.q as string) ?? "";
    if (!q.trim()) return res.status(200).json([]);

    const apiKey = process.env.FOODSAFETY_API_KEY;
    if (!apiKey) throw new Error("FOODSAFETY_API_KEY missing");

    const url =
      `${BASE_URL}?serviceKey=${apiKey}` +
      `&type=json` +
      `&numOfRows=20` +
      `&pageNo=1` +
      `&FOOD_NM_KR=${encodeURIComponent(q)}`;

    const apiRes = await fetch(url);
    const rawText = await apiRes.text();

    if (!apiRes.ok) {
      throw new Error(
        `API failed: ${apiRes.status} - ${rawText.substring(0, 300)}`,
      );
    }
    if (!rawText.trim().startsWith("{") && !rawText.trim().startsWith("[")) {
      throw new Error(`Non-JSON response: ${rawText.substring(0, 300)}`);
    }

    const data = JSON.parse(rawText);

    // 응답 구조: header/body가 최상위에 직접 오는 경우와 response 안에 들어있는 경우 모두 대응
    const header = data?.header ?? data?.response?.header;
    const body = data?.body ?? data?.response?.body;

    if (header && header.resultCode !== "00") {
      console.log("API error:", header.resultCode, header.resultMsg);
      return res.status(200).json([]);
    }

    // items 처리: 배열, items.item(nested), 객체 등 모두 대응
    let items: any[] = [];
    const rawItems = body?.items;
    if (Array.isArray(rawItems)) {
      items = rawItems;
    } else if (rawItems?.item) {
      items = Array.isArray(rawItems.item) ? rawItems.item : [rawItems.item];
    }

    const num = (v: any) => {
      const n = parseFloat(v);
      return isNaN(n) ? 0 : n;
    };

    // SERVING_SIZE는 "100g" 같은 문자열로 옴 → 숫자와 단위 분리
    const parseServing = (s: string | undefined) => {
      if (!s) return { size: 100, unit: "g" };
      const m = String(s).match(/([\d.]+)\s*([a-zA-Z가-힣]*)/);
      if (!m) return { size: 100, unit: "g" };
      return { size: parseFloat(m[1]) || 100, unit: m[2] || "g" };
    };

    const foods = items.map((r: any, i: number) => {
      const name = r.FOOD_NM_KR || r.DESC_KOR || "알 수 없음";
      const maker = r.MAKER_NM || r.MAKER_NAME || r.SELLER_MANUFAC_NM || "";
      const { size, unit } = parseServing(r.SERVING_SIZE);

      // 카테고리 정보가 있으면 brand 자리에 표시
      const category = r.FOOD_CAT1_NM || r.DB_GRP_NM || "";
      const displayBrand = maker || category;

      return {
        id: r.FOOD_CD || `${i}-${name}`,
        name,
        brand: displayBrand,
        servingDescription: `${size}${unit}`,
        nutrients: {
          calories: num(r.AMT_NUM1), // 에너지 (kcal)
          protein: num(r.AMT_NUM3), // 단백질 (g)
          fat: num(r.AMT_NUM4), // 지방 (g)
          carbs: num(r.AMT_NUM6), // 탄수화물 (g)
          sugar: num(r.AMT_NUM7), // 당류 (g)
          fiber: num(r.AMT_NUM8), // 식이섬유 (g)
          sodium: num(r.AMT_NUM13), // 나트륨 (mg)
          cholesterol: num(r.AMT_NUM22), // 콜레스테롤 (mg)
          saturated: num(r.AMT_NUM23), // 포화지방산 (g)
          trans: num(r.AMT_NUM24), // 트랜스지방산 (g)
          // 식약처 02 DB는 단·다불포화지방 합계를 별도로 제공하지 않음
          poly: 0,
          mono: 0,
        },
      };
    });

    res.status(200).json(foods);
  } catch (err: any) {
    console.error("foods-search error:", err);
    res.status(500).json({ error: String(err?.message ?? err) });
  }
}
