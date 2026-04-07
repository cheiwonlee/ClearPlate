// Vercel Serverless Function: /api/foods-search

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now())
    return cachedToken.token;

  const id = process.env.FATSECRET_CLIENT_ID;
  const secret = process.env.FATSECRET_CLIENT_SECRET;
  if (!id || !secret) throw new Error("FatSecret credentials missing");

  const basic = Buffer.from(`${id}:${secret}`).toString("base64");

  const res = await fetch("https://oauth.fatsecret.com/connect/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`OAuth failed: ${res.status} - ${errBody}`);
  }

  const data = await res.json();
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000 - 60000,
  };
  return cachedToken.token;
}

function parseDescription(desc: string) {
  const get = (k: string) => {
    const m = desc.match(new RegExp(`${k}:\\s*([0-9.]+)`));
    return m ? parseFloat(m[1]) : 0;
  };
  return {
    calories: get("Calories"),
    carbs: get("Carbs"),
    protein: get("Protein"),
    fat: get("Fat"),
    saturated: 0,
    poly: 0,
    mono: 0,
    trans: 0,
    cholesterol: 0,
    sodium: 0,
    fiber: 0,
    sugar: 0,
  };
}

export default async function handler(req: any, res: any) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  if (req.method === "OPTIONS") return res.status(200).end();

  try {
    const q = (req.query.q as string) ?? "";
    if (!q.trim()) return res.status(200).json([]);

    const token = await getToken();
    const apiUrl = new URL("https://platform.fatsecret.com/rest/server.api");
    apiUrl.searchParams.set("method", "foods.search");
    apiUrl.searchParams.set("search_expression", q);
    apiUrl.searchParams.set("format", "json");
    // apiUrl.searchParams.set("region", "KR");
    apiUrl.searchParams.set("language", "ko");
    apiUrl.searchParams.set("max_results", "20");

    const apiRes = await fetch(apiUrl.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!apiRes.ok) {
      const errBody = await apiRes.text();
      throw new Error(`API failed: ${apiRes.status} - ${errBody}`);
    }

    const data = await apiRes.json();

    // FatSecret은 결과가 1건일 때 배열이 아니라 객체를 반환함 (유명한 함정)
    const rawFoods = data.foods?.food;
    const foodArray = Array.isArray(rawFoods)
      ? rawFoods
      : rawFoods
        ? [rawFoods]
        : [];

    const foods = foodArray.map((f: any) => ({
      id: f.food_id,
      name: f.food_name,
      brand: f.brand_name ?? "",
      servingDescription:
        f.food_description?.split("-")[0]?.trim() ?? "1 serving",
      nutrients: parseDescription(f.food_description ?? ""),
    }));

    res.status(200).json(foods);
  } catch (err: any) {
    console.error("foods-search error:", err);
    res.status(500).json({ error: String(err?.message ?? err) });
  }
}
