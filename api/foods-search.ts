// Vercel Serverless Function: /api/foods-search
// 식품의약품안전처 식품영양성분DB (I2790) 연동
///
// Vercel 환경변수에 등록:
//   FOODSAFETY_API_KEY = (식약처에서 발급받은 인증키)
//
// 식약처 API 문서: https://www.foodsafetykorea.go.kr/api/openApiInfo.do

export default async function handler(req: any, res: any) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  if (req.method === "OPTIONS") return res.status(200).end();

  try {
    const q = (req.query.q as string) ?? "";
    if (!q.trim()) return res.status(200).json([]);

    const apiKey = process.env.FOODSAFETY_API_KEY;
    if (!apiKey) throw new Error("FOODSAFETY_API_KEY missing");

    // I2790: 식품영양성분DB 검색
    // 형식: /api/{KEY}/I2790/json/{startIdx}/{endIdx}/DESC_KOR={식품명}
    const url = `http://openapi.foodsafetykorea.go.kr/api/${apiKey}/I2790/json/1/20/DESC_KOR=${encodeURIComponent(q)}`;

    const apiRes = await fetch(url);
    if (!apiRes.ok) {
      const errBody = await apiRes.text();
      throw new Error(`API failed: ${apiRes.status} - ${errBody}`);
    }

    const data = await apiRes.json();

    // 에러 응답 (검색 결과 없음 등)
    if (data.RESULT?.CODE && data.RESULT.CODE !== "INFO-000") {
      console.log("API result code:", data.RESULT.CODE, data.RESULT.MSG);
      return res.status(200).json([]);
    }

    const result = data.I2790;
    if (!result) return res.status(200).json([]);

    // RESULT 안에 INFO-200 (no data) 일 수도 있음
    if (result.RESULT?.CODE && result.RESULT.CODE !== "INFO-000") {
      return res.status(200).json([]);
    }

    const rows = result.row ?? [];

    const num = (v: any) => {
      const n = parseFloat(v);
      return isNaN(n) ? 0 : n;
    };

    const foods = rows.map((r: any, i: number) => {
      const servingWt = num(r.SERVING_WT) || num(r.SERVING_SIZE) || 100;
      const unit = r.SERVING_UNIT || "g";

      return {
        id: `${r.NUM ?? i}-${r.DESC_KOR ?? ""}`,
        name: r.DESC_KOR ?? "알 수 없음",
        brand: r.MAKER_NAME || r.GROUP_NAME || "",
        servingDescription: `${servingWt}${unit}`,
        nutrients: {
          calories: num(r.NUTR_CONT1),
          carbs: num(r.NUTR_CONT2),
          protein: num(r.NUTR_CONT3),
          fat: num(r.NUTR_CONT4),
          sugar: num(r.NUTR_CONT5),
          sodium: num(r.NUTR_CONT6),
          cholesterol: num(r.NUTR_CONT7),
          saturated: num(r.NUTR_CONT8),
          trans: num(r.NUTR_CONT9),
          // 식약처 DB에는 다불포화/단불포화/식이섬유 데이터가 없음
          poly: 0,
          mono: 0,
          fiber: 0,
        },
      };
    });

    res.status(200).json(foods);
  } catch (err: any) {
    console.error("foods-search error:", err);
    res.status(500).json({ error: String(err?.message ?? err) });
  }
}
