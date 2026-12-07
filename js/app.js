// tudasuda — весь фронтенд в одном модуле, разбит на небольшие функции.
const WORKER_URL = ""; // ← вставь URL своего Worker (https://tudasuda-ai.XXX.workers.dev)
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- Данные и хранилище ---------- */
const DEFAULT_CATS = [
  { id: "study", name: "Учёба и Работа", color: "#9AAA78", icon: "📚", desc: "учёба, работа, проекты, дедлайны" },
  { id: "home", name: "Дом и Быт", color: "#D8A55B", icon: "🏠", desc: "уборка, готовка, продукты, быт" },
  { id: "personal", name: "Личная жизнь", color: "#E8A8B5", icon: "💖", desc: "друзья, встречи, семья" },
  { id: "health", name: "Здоровье и Спорт", color: "#6FA8A0", icon: "🏃", desc: "врачи, тренировки, лекарства" },
  { id: "hobby", name: "Хобби и Развитие", color: "#B58BC4", icon: "🎨", desc: "хобби, курсы, творчество" },
  { id: "money", name: "Финансы и Покупки", color: "#C9B03E", icon: "💰", desc: "покупки, счета, платежи" },
];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (s, n) => { const d = new Date(s + "T00:00"); d.setDate(d.getDate() + n); return iso(d); };
const toMin = (t) => (t ? +t.slice(0, 2) * 60 + +t.slice(3) : null);
const toTime = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const TODAY = iso(new Date());

function loadData() {
  try { return JSON.parse(localStorage.getItem("tudasuda")) || null; } catch { return null; }
}
function demoData() {
  return { tasks: [
    { id: "d1", title: "Подготовить презентацию по веб-программированию", date: TODAY, startTime: "13:00", endTime: null, category: "study", expense: null, completed: true },
    { id: "d2", title: "Заняться личным проектом", date: TODAY, startTime: "16:20", endTime: "17:00", category: "hobby", expense: null, completed: false },
    { id: "d3", title: "Купить килограмм картошки", date: TODAY, startTime: "18:00", endTime: null, category: "home", expense: 120, completed: false },
    { id: "d4", title: "Позвонить подруге", date: TODAY, startTime: "19:00", endTime: null, category: "personal", expense: null, completed: false },
  ], customCats: [] };
}
let state = loadData() || demoData();
const saveData = () => localStorage.setItem("tudasuda", JSON.stringify(state));
let selected = TODAY, view = { y: new Date().getFullYear(), m: new Date().getMonth() }, activeView = "calendar";

/* ---------- Задачи ---------- */
const allCats = () => [...DEFAULT_CATS, ...state.customCats];
const catOf = (id) => allCats().find((c) => c.id === id) || DEFAULT_CATS[2];
const addTask = (t) => { state.tasks.push({ id: crypto.randomUUID(), completed: false, endTime: null, expense: null, ...t }); saveData(); };
const deleteTask = (id) => { state.tasks = state.tasks.filter((t) => t.id !== id); saveData(); };
const updateTask = (id, patch) => { Object.assign(state.tasks.find((t) => t.id === id), patch); saveData(); };
const completeTask = (id) => { const t = state.tasks.find((x) => x.id === id); updateTask(id, { completed: !t.completed }); };
const moveTaskToTomorrow = (id) => { const t = state.tasks.find((x) => x.id === id); updateTask(id, { date: addDays(t.date, 1) }); };
const getTasksByDate = (d) => state.tasks.filter((t) => t.date === d).sort((a, b) => (toMin(a.startTime) ?? 9999) - (toMin(b.startTime) ?? 9999));
const getTasksByCategory = (c) => state.tasks.filter((t) => t.category === c);
const sumExpenses = (list) => list.reduce((s, t) => s + (Number.isFinite(t.expense) ? t.expense : 0), 0);
const calculateDailyExpenses = (d) => sumExpenses(getTasksByDate(d));
const calculateCategoryExpenses = (c) => sumExpenses(getTasksByCategory(c));
const endOf = (t) => (toMin(t.endTime) ?? toMin(t.startTime) + 60);
const overlaps = (a, b) => a.startTime && b.startTime && toMin(a.startTime) < endOf(b) && toMin(b.startTime) < endOf(a);

// Сдвиг на 30 минут; пересекающиеся следующие задачи сдвигаем только после подтверждения
function shiftTask(id, mins = 30) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t.startTime) return toast("У задачи нет времени");
  const move = (x) => { x.startTime = toTime(toMin(x.startTime) + mins); if (x.endTime) x.endTime = toTime(toMin(x.endTime) + mins); };
  move(t);
  const hit = getTasksByDate(t.date).filter((x) => x.id !== id && toMin(x.startTime) > toMin(t.startTime) - mins && overlaps(t, x));
  if (hit.length && confirm(`Теперь пересекаются: ${hit.map((h) => h.title).join(", ")}. Сдвинуть их тоже на ${mins} мин?`)) hit.forEach(move);
  saveData(); toast("Время сдвинуто");
}

/* ---------- Рендер ---------- */
function taskCard(t, all = getTasksByDate(t.date)) {
  const c = catOf(t.category), clash = all.some((o) => o.id !== t.id && overlaps(t, o));
  const time = t.startTime ? t.startTime + (t.endTime ? "–" + t.endTime : "") : "";
  return `<div class="task ${t.completed ? "done" : ""}" style="--c:${c.color}">
    <input type="checkbox" data-act="done" data-id="${t.id}" ${t.completed ? "checked" : ""} aria-label="Выполнено">
    <div><div class="t"><b>${time}</b> ${esc(t.title)}</div>
    <div class="tag">${c.icon} ${esc(c.name)}${t.expense != null ? " · ~" + t.expense + " сом" : ""} ${clash ? '<span class="warn">Пересечение</span>' : ""}</div>
    <div class="row"><button class="btn small" data-act="shift" data-id="${t.id}">+30 мин</button>
    <button class="btn small" data-act="tomorrow" data-id="${t.id}">На завтра</button>
    <button class="btn small" data-act="edit" data-id="${t.id}">✏️</button>
    <button class="btn small" data-act="del" data-id="${t.id}">🗑</button></div></div></div>`;
}
function renderCalendar() {
  const first = new Date(view.y, view.m, 1), days = new Date(view.y, view.m + 1, 0).getDate(), lead = (first.getDay() + 6) % 7;
  $("monthTitle").textContent = first.toLocaleDateString("ru", { month: "long", year: "numeric" });
  let h = ["П", "В", "С", "Ч", "П", "С", "В"].map((d) => `<div class="dow">${d}</div>`).join("") + '<div class="day empty"></div>'.repeat(lead);
  for (let d = 1; d <= days; d++) {
    const key = iso(new Date(view.y, view.m, d)), list = getTasksByDate(key), sum = sumExpenses(list);
    h += `<button class="day ${key === TODAY ? "today" : ""} ${key === selected ? "sel" : ""}" data-date="${key}">${d}${list.length ? `<br>${list.length} дел${sum ? `<br>${sum}с` : ""}` : ""}</button>`;
  }
  $("calendar").innerHTML = h;
}
function renderAgenda() {
  const list = getTasksByDate(selected), done = list.filter((t) => t.completed).length;
  const timed = list.filter((t) => t.startTime), untimed = list.filter((t) => !t.startTime);
  const date = new Date(selected + "T00:00").toLocaleDateString("ru", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  $("agenda").innerHTML = `<h3>${date}</h3><p>Прогресс: ${done} из ${list.length} задач выполнено.</p>
    ${list.length ? "" : "<p>🌸 На этот день дел нет. Добавь что-нибудь!</p>"}
    ${timed.map((t) => taskCard(t, list)).join("")}
    ${untimed.length ? "<h3>Без времени</h3>" + untimed.map((t) => taskCard(t, list)).join("") : ""}
    <div class="budget">План трат на сегодня: ${calculateDailyExpenses(selected)} сом 💰</div>`;
}
function renderSide() {
  $("sideCats").innerHTML = allCats().map((c) => `<button class="btn small chip" style="--c:${c.color}" data-cat="${c.id}">${c.icon} ${esc(c.name)}</button>`).join("");
}
function renderCategories() {
  $("catView").innerHTML = "<h2>Разделы</h2>" + allCats().map((c) => {
    const l = getTasksByCategory(c.id), custom = state.customCats.some((x) => x.id === c.id);
    return `<div class="task" style="--c:${c.color}"><span>${c.icon}</span><div><b>${esc(c.name)}</b> — ${l.length} задач, ${calculateCategoryExpenses(c.id)} сом
      <div class="tag">${esc(c.desc)}</div>${l.map((t) => `<div>${t.date} ${t.startTime || ""} ${esc(t.title)}</div>`).join("")}
      ${custom ? `<button class="btn small" data-act="editcat" data-id="${c.id}">✏️</button> <button class="btn small" data-act="delcat" data-id="${c.id}">🗑</button>` : ""}</div></div>`;
  }).join("");
}
function renderOverview() {
  const open = state.tasks.filter((t) => !t.completed), over = open.filter((t) => t.date < TODAY);
  const section = (title, l) => `<h3>${title} (${l.length})</h3>${l.map((t) => taskCard(t, [])).join("") || "<p>Пусто ✨</p>"}`;
  $("overviewView").innerHTML = `<h2>Итоги</h2><p>Всего: ${state.tasks.length} · Выполнено: ${state.tasks.length - open.length} · Осталось: ${open.length} · Просрочено: ${over.length} · Расходы: ${sumExpenses(state.tasks)} сом</p>
    ${section("Просроченные", over)}${over.length ? '<button class="btn small" data-act="alltoday">Перенести все на сегодня</button>' : ""}
    ${section("Сегодня", open.filter((t) => t.date === TODAY))}
    ${section("Ближайшие дни", open.filter((t) => t.date > TODAY && t.date <= addDays(TODAY, 7)))}`;
}
function renderAll() {
  renderSide(); renderCalendar(); renderAgenda(); renderCategories(); renderOverview();
  ["calendar", "categories", "overview"].forEach((v) => ($("view-" + v).hidden = v !== activeView));
  document.querySelectorAll(".nav").forEach((b) => b.classList.toggle("active", b.dataset.view === activeView));
}
let toastTimer;
function toast(msg) { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 2500); }

/* ---------- Диалоги ---------- */
function openTaskDialog(task = {}, title = "Задача") {
  const f = $("form");
  $("dlgTitle").textContent = title;
  f.category.innerHTML = allCats().map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
  f.title.value = task.title || ""; f.date.value = task.date || selected; f.startTime.value = task.startTime || "";
  f.endTime.value = task.endTime || ""; f.category.value = task.category || "personal"; f.expense.value = task.expense ?? "";
  f.dataset.id = task.id || "";
  $("dlg").showModal();
}
$("form").addEventListener("submit", (e) => {
  if (e.submitter?.value !== "ok") return;
  const f = e.target, data = { title: f.title.value.trim(), date: f.date.value, startTime: f.startTime.value || null, endTime: f.endTime.value || null, category: f.category.value, expense: f.expense.value === "" ? null : Math.max(0, +f.expense.value), currency: "KGS" };
  if (f.dataset.id) updateTask(f.dataset.id, data); else addTask(data);
  selected = data.date; toast("Сохранено ★"); renderAll();
});
function openCatDialog(c) {
  const f = $("catForm"); f.name.value = c?.name || ""; f.desc.value = c?.desc || ""; f.dataset.id = c?.id || ""; $("catDlg").showModal();
}
$("catForm").addEventListener("submit", (e) => {
  if (e.submitter?.value !== "ok") return;
  const f = e.target, id = f.dataset.id;
  if (id) Object.assign(state.customCats.find((c) => c.id === id), { name: f.name.value.trim(), desc: f.desc.value.trim() });
  else state.customCats.push({ id: "c" + Date.now(), name: f.name.value.trim(), desc: f.desc.value.trim(), color: "#8C6A5D", icon: "⭐" });
  saveData(); toast("Раздел сохранён"); renderAll();
});

/* ---------- AI через Worker ---------- */
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/, DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// Не доверяем ответу нейросети: проверяем каждое поле
function validateAiTask(r) {
  if (!r || typeof r.title !== "string" || !r.title.trim()) throw new Error("Нет названия задачи");
  const ids = allCats().map((c) => c.id);
  return {
    title: r.title.trim().slice(0, 100),
    date: DATE_RE.test(r.date) ? r.date : selected,
    startTime: TIME_RE.test(r.startTime) ? r.startTime : null,
    endTime: TIME_RE.test(r.endTime) ? r.endTime : null,
    category: ids.includes(r.category) ? r.category : "personal",
    expense: Number.isFinite(r.expense) && r.expense >= 0 ? r.expense : null,
    currency: "KGS",
  };
}
async function addViaAI() {
  const text = $("aiText").value.trim();
  if (!text) return toast("Сначала напиши задачу");
  if (!WORKER_URL) return ($("status").textContent = "AI не настроен: вставь URL Worker в js/app.js. Можно добавить задачу вручную.");
  $("aiBtn").disabled = true; $("status").textContent = "⏳ AI думает...";
  try {
    const res = await fetch(WORKER_URL, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, today: TODAY, categories: allCats().map((c) => ({ id: c.id, desc: c.name + ": " + c.desc })) }) });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.error || "Ошибка " + res.status);
    if (data.result.needsClarification) { $("status").textContent = "AI уточняет: " + data.result.clarificationQuestion; return; }
    $("status").textContent = "";
    openTaskDialog(validateAiTask(data.result), "Проверь задачу от AI");
    $("aiText").value = "";
  } catch (err) {
    $("status").textContent = "AI недоступен (" + err.message + "). Добавь задачу вручную.";
  } finally { $("aiBtn").disabled = false; }
}

/* ---------- Голос ---------- */
function setupVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec, on = false;
  $("micBtn").addEventListener("click", () => {
    if (!SR) return ($("status").textContent = "Голосовой ввод не поддерживается этим браузером. Пиши текстом.");
    if (on) return rec.stop();
    rec = new SR(); rec.lang = "ru-RU";
    rec.onstart = () => { on = true; $("micBtn").textContent = "⏹"; };
    rec.onend = () => { on = false; $("micBtn").textContent = "🎤"; };
    rec.onresult = (e) => ($("aiText").value = e.results[0][0].transcript);
    rec.onerror = (e) => ($("status").textContent = e.error === "not-allowed" ? "Нет доступа к микрофону." : "Ошибка голоса: " + e.error);
    rec.start();
  });
}

/* ---------- Погода (Open-Meteo, Бишкек) ---------- */
const WMO = (c) => (c === 0 ? "Ясно ☀️" : c < 4 ? "Облачно ⛅" : c < 70 ? "Дождь 🌧" : c < 80 ? "Снег ❄️" : "Гроза ⛈");
const tipFor = (t) => (t < 5 ? "Прохладно — оденься теплее!" : t > 25 ? "Жарко — пей больше воды!" : "Хорошая погода для дел!");
async function loadWeather() {
  try {
    const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=42.87&longitude=74.59&current=temperature_2m,weather_code");
    const c = (await r.json()).current;
    const w = { t: Math.round(c.temperature_2m), code: c.weather_code };
    localStorage.setItem("tudasuda-weather", JSON.stringify(w)); showWeather(w);
  } catch {
    const old = JSON.parse(localStorage.getItem("tudasuda-weather") || "null");
    old ? showWeather(old, " (последние данные)") : ($("wTemp").textContent = "Погода недоступна");
  }
}
function showWeather(w, note = "") {
  $("wTemp").textContent = `Bishkek · ${w.t}°C · ${WMO(w.code)}${note}`; $("wTip").textContent = tipFor(w.t);
}

/* ---------- События ---------- */
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act],[data-date],[data-cat],[data-view]"); if (!el) return;
  const { act, id, date, cat, view: v } = el.dataset;
  if (date) { selected = date; return renderAll(); }
  if (v) { activeView = v; $("side").classList.remove("open"); return renderAll(); }
  if (cat) { activeView = "categories"; renderAll(); return $("catView").scrollIntoView(); }
  const task = state.tasks.find((t) => t.id === id);
  if (act === "shift") shiftTask(id);
  else if (act === "tomorrow") { moveTaskToTomorrow(id); toast("Перенесено на завтра"); }
  else if (act === "edit") return openTaskDialog(task, "Редактировать");
  else if (act === "del") { if (!confirm("Удалить задачу?")) return; deleteTask(id); toast("Удалено"); }
  else if (act === "alltoday") { if (!confirm("Перенести все просроченные на сегодня?")) return; state.tasks.filter((t) => !t.completed && t.date < TODAY).forEach((t) => (t.date = TODAY)); saveData(); }
  else if (act === "editcat") return openCatDialog(state.customCats.find((c) => c.id === id));
  else if (act === "delcat") { if (!confirm("Удалить раздел? Задачи перейдут в «Личная жизнь».")) return; state.tasks.forEach((t) => t.category === id && (t.category = "personal")); state.customCats = state.customCats.filter((c) => c.id !== id); saveData(); }
  else return;
  renderAll();
});
document.addEventListener("change", (e) => { if (e.target.dataset.act === "done") { completeTask(e.target.dataset.id); renderAll(); } });
$("prev").onclick = () => { view.m--; if (view.m < 0) { view.m = 11; view.y--; } renderCalendar(); };
$("next").onclick = () => { view.m++; if (view.m > 11) { view.m = 0; view.y++; } renderCalendar(); };
$("aiBtn").onclick = addViaAI;
$("manualBtn").onclick = () => openTaskDialog({ title: $("aiText").value.trim() }, "Новая задача");
$("addCat").onclick = () => openCatDialog();
$("menuBtn").onclick = () => $("side").classList.toggle("open");
$("resetDemo").onclick = () => { if (confirm("Заменить все данные демо-задачами?")) { state = demoData(); saveData(); renderAll(); } };

/* ---------- Старт ---------- */
const QUOTES = ["Ты сегодня молодец!", "Осталось совсем немного дел ★", "Не забудь сделать небольшой перерыв!"];
$("bubble").textContent = QUOTES[0];
setInterval(() => ($("bubble").textContent = QUOTES[Math.floor(Math.random() * QUOTES.length)]), 20000);
$("today").textContent = new Date().toLocaleDateString("ru", { day: "numeric", month: "long", year: "numeric" });
const visits = +localStorage.getItem("tudasuda-visits") + 1 || 1; localStorage.setItem("tudasuda-visits", visits); $("visits").textContent = String(visits).padStart(5, "0");
setupVoice(); loadWeather(); renderAll();
