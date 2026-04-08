// Vercel Serverless Function: /api/foods-search
// 공공데이터포털 — 식품의약품안전처 식품영양성분DB정보 (FoodNtrCpntDbInfo02)
//
// Vercel 환경변수에 등록 (VITE_ 접두사 없이!):
//   FOODSAFETY_API_KEY = (공공데이터포털에서 발급받은 일반 인증키)
//
// ※ 인증키는 발급받은 그대로 붙여넣으세요. 코드가 추가 인코딩하지 않아요.
//   (공공데이터포털 키는 보통 이미 URL-safe 형태)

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

    // serviceKey는 발급받은 그대로 (이미 인코딩됨)
    // 음식명만 인코딩
    const url =
      `${BASE_URL}?serviceKey=${apiKey}` +
      `&type=json` +
      `&numOfRows=20` +
      `&pageNo=1` +
      `&FOOD_NM_KR=${encodeURIComponent(q)}`;

    console.log("Calling:", url.replace(apiKey, "[KEY]"));

    const apiRes = await fetch(url);
    const rawText = await apiRes.text();

    console.log("Status:", apiRes.status);
    console.log("Response (first 800 chars):", rawText.substring(0, 800));

    if (!apiRes.ok) {
      throw new Error(
        `API failed: ${apiRes.status} - ${rawText.substring(0, 300)}`,
      );
    }

    if (!rawText.trim().startsWith("{") && !rawText.trim().startsWith("[")) {
      throw new Error(`Non-JSON response: ${rawText.substring(0, 300)}`);
    }

    const data = JSON.parse(rawText);

    // data.go.kr 표준 응답 구조
    const header = data?.header ?? data?.response?.header;
    const body = data?.body ?? data?.response?.body;

    if (header && header.resultCode !== "00") {
      console.log("API error:", header.resultCode, header.resultMsg);
      return res.status(200).json([]);
    }

    // items 처리: 배열 / 객체 / 빈값 모두 대응
    let items = body?.items ?? [];
    if (!Array.isArray(items)) {
      if (items.item)
        items = Array.isArray(items.item) ? items.item : [items.item];
      else items = [];
    }

    console.log("Parsed items count:", items.length);

    const num = (v: any) => {
      const n = parseFloat(v);
      return isNaN(n) ? 0 : n;
    };

    // FoodNtrCpntDbInfo02 응답 필드 매핑
    // FOOD_NM_KR: 식품명, MAKER_NAME: 제조사
    // SERVING_SIZE: 1회제공량, NUTR_CONT_SRTN_QNT: 영양성분 기준량 (보통 100g)
    // AMT_NUM1: 에너지(kcal)    AMT_NUM3: 단백질(g)     AMT_NUM4: 지방(g)
    // AMT_NUM6: 탄수화물(g)     AMT_NUM7: 당류(g)        AMT_NUM8: 식이섬유(g)
    // AMT_NUM13: 나트륨(mg)     AMT_NUM22: 콜레스테롤(mg)
    // AMT_NUM23: 포화지방산(g)  AMT_NUM24: 트랜스지방산(g)
    const foods = items.map((r: any, i: number) => {
      const name = r.FOOD_NM_KR || r.DESC_KOR || "알 수 없음";
      const maker = r.MAKER_NAME || r.BSSH_NM || "";
      const servingSize =
        num(r.SERVING_SIZE) || num(r.NUTR_CONT_SRTN_QNT) || 100;
      const unit = r.SERVING_UNIT || r.NUTR_CONT_SRTN_QNT_UNIT || "g";

      return {
        id: `${r.FOOD_CD ?? i}-${name}`,
        name,
        brand: maker,
        servingDescription: `${servingSize}${unit}`,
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
          // 식약처 DB에 없는 항목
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
