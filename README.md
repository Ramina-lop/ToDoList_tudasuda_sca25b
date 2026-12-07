# tudasuda ★ — AI Smart To-Do & Day Planner
Ramina Zununova, SCA-25B, Ala-Too International University, Web Programming.

## Запуск
VS Code → Live Server → открыть index.html (порт 5500).

## AI (Cloudflare Worker + Gemini)
1. Ключ: https://aistudio.google.com/ → Get API key.
2. `cd worker && npx wrangler login && npx wrangler secret put GEMINI_API_KEY`
3. В worker/wrangler.toml впиши свой GitHub Pages адрес в ALLOWED_ORIGIN, затем `npx wrangler deploy`.
4. Скопируй выданный URL в `WORKER_URL` в js/app.js.
5. Проверка: напиши задачу и нажми «Добавить через AI!» — откроется окно предпросмотра.

Погода: Open-Meteo, ключ не нужен. Данные: localStorage.
Счётчик посещений локальный (только этот браузер).
