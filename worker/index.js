// Cloudflare Worker: принимает текст, вызывает Gemini, возвращает JSON.
// Ключ хранится в секретах: wrangler secret put GEMINI_API_KEY
const MODEL = "gemini-3-flash-preview"; // проверь доступность на бесплатном тарифе в документации Gemini

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = [env.ALLOWED_ORIGIN, "https://ramina-lop.github.io/ToDoList_tudasuda_sca25b/", "http://127.0.0.1:5500", "http://localhost:5500"];
    const cors = {
      "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : env.ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    const reply = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: { ...cors, "Content-Type": "application/json" } });

    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST") return reply({ error: "Method not allowed" }, 405);
    if (!allowed.includes(origin)) return reply({ error: "Origin not allowed" }, 403);

    let body;
    try { body = await request.json(); } catch { return reply({ error: "Bad JSON" }, 400); }
    const text = String(body.text || "").trim();
    if (!text || text.length > 500) return reply({ error: "Text must be 1-500 chars" }, 400);
    const today = /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : "";
    const cats = Array.isArray(body.categories) ? body.categories.slice(0, 20) : [];

    const prompt = `Today is ${today}. Extract ONE task from the user's text (Russian). Never invent time, date or amount: use null if absent.
Categories (id: description): ${cats.map(c => `${c.id}: ${String(c.desc).slice(0, 200)}`).join("; ")}.
Return JSON: {"title":string,"date":"YYYY-MM-DD"|null,"startTime":"HH:MM"|null,"endTime":"HH:MM"|null,"category":id,"expense":number|null,"currency":"KGS"|null,"needsClarification":boolean,"clarificationQuestion":string|null}.
User text: """${text}"""`;

    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
          }),
        }
      );
      if (!r.ok) return reply({ error: "Gemini error " + r.status }, 502);
      const data = await r.json();
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      return reply({ result: JSON.parse(raw) });
    } catch {
      return reply({ error: "AI response invalid" }, 502);
    }
  },
};
