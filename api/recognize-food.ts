// Vercel Serverless Function: /api/recognize-food
// OpenAI GPT-4o Vision으로 음식 사진을 분석해서 한국어 음식명을 추정합니다.
//
// Vercel 환경변수에 등록 (VITE_ 접두사 없이!):
//   OPENAI_API_KEY = sk-... (OpenAI 플랫폼에서 발급)
//
// POST body: { image: "data:image/jpeg;base64,...", mode: "food" | "label" }
//   mode "food"  → 음식 사진을 보고 음식 이름을 추정
//   mode "label" → 영양성분표 사진을 보고 영양소 값을 추출

export const config = { api: { bodyParser: { sizeLimit: '8mb' } } };

const FOOD_PROMPT = `이 사진은 음식 사진이에요. 다음 JSON 형식으로만 답해주세요:
{
  "foods": ["음식명1", "음식명2", ...],
  "confidence": "high" | "medium" | "low"
}

규칙:
- 한국어 음식명만. 예: "김치찌개", "삼겹살구이", "치킨"
- 가장 가능성 높은 음식 1~3개를 배열로
- 한국 식약처 식품영양성분DB에 있을 법한 일반적 이름 사용
- 음식이 아니거나 인식 불가능하면 foods: []
- JSON 외 텍스트 절대 금지`;

const LABEL_PROMPT = `이 사진은 한국 식품의 영양성분표예요. 다음 JSON 형식으로만 답해주세요:
{
  "calories": 숫자 (kcal),
  "carbs": 숫자 (g),
  "sugar": 숫자 (g),
  "protein": 숫자 (g),
  "fat": 숫자 (g),
  "saturated": 숫자 (g),
  "trans": 숫자 (g),
  "cholesterol": 숫자 (mg),
  "sodium": 숫자 (mg),
  "fiber": 숫자 (g)
}

규칙:
- 숫자만. 단위 표기 금지.
- 영양성분표에 없는 값은 0
- 1회 제공량 기준으로 통일
- JSON 외 텍스트 절대 금지`;

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error('OPENAI_API_KEY missing');

    const { image, mode = 'food' } = req.body || {};
    if (!image) throw new Error('image required');

    const prompt = mode === 'label' ? LABEL_PROMPT : FOOD_PROMPT;

    const apiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini', // gpt-4o보다 약 10배 저렴, 정확도는 충분
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: image, detail: 'low' } },
            ],
          },
        ],
        max_tokens: 300,
        response_format: { type: 'json_object' },
      }),
    });

    if (!apiRes.ok) {
      const errText = await apiRes.text();
      throw new Error(`OpenAI API failed: ${apiRes.status} - ${errText.substring(0, 200)}`);
    }

    const data = await apiRes.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error('No content in response');

    const parsed = JSON.parse(content);
    res.status(200).json(parsed);
  } catch (err: any) {
    console.error('recognize-food error:', err);
    res.status(500).json({ error: String(err?.message ?? err) });
  }
}
