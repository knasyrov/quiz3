const API = "";
let token = localStorage.getItem("token") || "";
let testId = null;
let admQuestions = [];

const $ = (id) => document.getElementById(id);

function toast(msg, type = "ok") {
  const t = $("toast");
  t.textContent = msg;
  t.className = "toast show " + (type === "ok" ? "ok" : "err");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.className = "toast"), 2800);
}
function authHeaders() { return token ? { Authorization: "Bearer " + token } : {}; }
function initials(email) { return (email || "?").slice(0, 1).toUpperCase(); }

async function loadUser() {
  if (!token) { location.href = "/"; return; }
  const r = await fetch(API + "/cabinet/profile", { headers: authHeaders() });
  if (!r.ok) { token = ""; localStorage.removeItem("token"); location.href = "/"; return; }
  const user = await r.json();
  if (!user.is_admin) { location.href = "/"; return; }
  $("userbar").innerHTML = `
    <div class="avatar">${initials(user.email)}</div>
    <span class="user-email">${user.email} · админ</span>`;
}

function getTestIdFromUrl() {
  const m = window.location.pathname.match(/\/admin\/test\/(\d+)/);
  return m ? parseInt(m[1]) : null;
}

async function uploadImage(file) {
  const fd = new FormData();
  fd.append("file", file);
  const r = await fetch(API + "/uploads/image", {
    method: "POST", headers: authHeaders(), body: fd,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.detail || "Ошибка загрузки");
  return j.url;
}

function admQuestionCard(q, qi) {
  const card = document.createElement("div");
  card.className = "question";
  card.dataset.qi = qi;
  card.innerHTML = `
    <div class="row" style="margin-bottom:8px">
      <b>Вопрос ${qi + 1}</b>
      <span class="spacer"></span>
      <button class="btn btn-ghost" type="button" data-del-q="${qi}" style="padding:4px 8px;font-size:12px">Удалить</button>
    </div>
    <div class="field">
      <label>Текст вопроса</label>
      <div class="adm-q-text" data-placeholder="Введите вопрос…"></div>
    </div>
    <div class="field">
      <label>Варианты ответов (отметьте правильный)</label>
      <div class="adm-options"></div>
      <button class="btn btn-ghost" type="button" data-add-opt="${qi}" style="margin-top:6px;padding:4px 10px;font-size:12px">+ Вариант</button>
    </div>
  `;
  const textEl = card.querySelector(".adm-q-text");
  textEl.innerHTML = q.text || "";
  attachEditor(textEl, { onUpload: uploadImage });

  const optsWrap = card.querySelector(".adm-options");
  (q.options || []).forEach((opt, oi) => {
    optsWrap.appendChild(admOptionRow(qi, oi, opt, q.correct_index === oi));
  });

  card.querySelector(`[data-del-q="${qi}"]`).onclick = () => {
    admQuestions.splice(qi, 1);
    renderAdmQuestions();
  };
  card.querySelector(`[data-add-opt="${qi}"]`).onclick = () => {
    admQuestions[qi].options.push("");
    renderAdmQuestions();
  };
  return card;
}

function admOptionRow(qi, oi, html, correct) {
  const row = document.createElement("div");
  row.className = "row";
  row.style.cssText = "margin-bottom:6px;align-items:flex-start";
  row.innerHTML = `
    <input type="radio" name="adm-correct-${qi}" ${correct ? "checked" : ""} style="margin-top:10px" />
    <div class="adm-opt-text" style="flex:1" data-placeholder="Вариант ${oi + 1}"></div>
    <button class="btn btn-ghost" type="button" style="padding:4px 8px;font-size:12px">✕</button>
  `;
  const optEl = row.querySelector(".adm-opt-text");
  optEl.innerHTML = html || "";
  attachEditor(optEl, { onUpload: uploadImage });

  row.querySelector("input[type=radio]").onchange = () => {
    admQuestions[qi].correct_index = oi;
  };
  row.querySelector("button").onclick = () => {
    admQuestions[qi].options.splice(oi, 1);
    if (admQuestions[qi].correct_index >= admQuestions[qi].options.length) {
      admQuestions[qi].correct_index = 0;
    }
    renderAdmQuestions();
  };
  return row;
}

function renderAdmQuestions() {
  const wrap = $("ed-questions-list");
  wrap.innerHTML = "";
  admQuestions.forEach((q, qi) => wrap.appendChild(admQuestionCard(q, qi)));
}

function collectQuestions() {
  return admQuestions.map((q, qi) => {
    const card = document.querySelector(`[data-qi="${qi}"]`);
    const text = card.querySelector(".adm-q-text").innerHTML.trim();
    const options = [...card.querySelectorAll(".adm-opt-text")].map((el) => el.innerHTML.trim());
    return { text, options, correct_index: q.correct_index };
  });
}

async function loadTest() {
  testId = getTestIdFromUrl();
  if (!testId) { location.href = "/admin"; return; }
  const [tr, sr] = await Promise.all([
    fetch(API + "/admin/tests/" + testId, { headers: authHeaders() }),
    fetch(API + "/subjects"),
  ]);
  if (!tr.ok) { toast("Тест не найден", "err"); return; }
  const t = await tr.json();
  const subjects = await sr.json();

  $("ed-title").value = t.title;
  $("ed-desc").value = t.description || "";
  $("ed-subject").innerHTML = `<option value="">— без дисциплины —</option>` +
    subjects.map((s) => `<option value="${s.id}">${s.name}</option>`).join("");
  $("ed-subject").value = t.subject_id || "";

  admQuestions = t.questions.map((q) => ({
    text: q.text,
    options: q.options,
    correct_index: q.correct_index,
  }));
  renderAdmQuestions();
  await loadVersions();
}

async function loadVersions() {
  const r = await fetch(API + `/admin/tests/${testId}/versions`, { headers: authHeaders() });
  if (!r.ok) return;
  const versions = await r.json();
  const list = $("ed-versions-list");
  list.innerHTML = versions.slice().reverse().map((v) => `
    <div class="history-item">
      <div>
        <div class="history-title">v${v.version_number} ${v.is_current ? "· текущая" : ""}</div>
        <div class="history-date">${new Date(v.created_at).toLocaleString("ru-RU")} · ${v.questions_count} вопр.${v.note ? " · " + v.note : ""}</div>
      </div>
      ${v.is_current ? "" : `<button class="btn btn-soft" data-restore="${v.id}" style="padding:4px 10px;font-size:12px">Сделать текущей</button>`}
    </div>
  `).join("");
  list.querySelectorAll("[data-restore]").forEach((b) => {
    b.onclick = () => restoreVersion(parseInt(b.dataset.restore));
  });
}

async function restoreVersion(versionId) {
  if (!confirm("Сделать эту версию текущей? Будет создана новая версия-копия.")) return;
  const r = await fetch(API + `/admin/tests/${testId}/versions/${versionId}/restore`, {
    method: "POST", headers: authHeaders(),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return toast(j.detail || "Ошибка", "err");
  toast("Восстановлено как v" + j.version_number);
  await loadTest();
}

async function saveTest() {
  const title = $("ed-title").value.trim();
  const description = $("ed-desc").value.trim();
  const subjectVal = $("ed-subject").value;
  const subject_id = subjectVal ? parseInt(subjectVal) : null;
  const note = $("ed-note").value.trim();
  const questions = collectQuestions();
  if (!title) return toast("Введите название", "err");
  if (!questions.length) return toast("Добавьте хотя бы один вопрос", "err");
  for (const q of questions) {
    if (!q.text) return toast("У вопроса пустой текст", "err");
    if (q.options.some((o) => !o)) return toast("Заполните все варианты", "err");
  }
  const r = await fetch(API + "/admin/tests/" + testId, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ title, description, subject_id, questions, note }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return toast(j.detail || "Ошибка сохранения", "err");
  toast("Создана версия v" + j.version_number);
  $("ed-note").value = "";
  await loadVersions();
}

$("ed-add-question").onclick = () => {
  admQuestions.push({ text: "", options: ["", "", "", ""], correct_index: 0 });
  renderAdmQuestions();
};
$("ed-save").onclick = saveTest;

loadUser().then(loadTest);
