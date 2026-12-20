const API = "";
let token = localStorage.getItem("token") || "";
let currentUser = null;
let subjects = [];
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
function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// ---------- Auth guard ----------
async function guard() {
  if (!token) { location.href = "/"; return; }
  const r = await fetch(API + "/cabinet/profile", { headers: authHeaders() });
  if (!r.ok) { token = ""; localStorage.removeItem("token"); location.href = "/"; return; }
  currentUser = await r.json();
  if (!currentUser.is_admin) { location.href = "/"; return; }
  $("userbar").innerHTML = `
    <div class="avatar">${initials(currentUser.email)}</div>
    <span class="user-email">${currentUser.email} · админ</span>`;
}

// ---------- Subjects ----------
async function loadSubjects() {
  const r = await fetch(API + "/subjects");
  subjects = await r.json();
  renderAdminSubjects();
  renderAdminSubjectSelect();
}
function renderAdminSubjects() {
  const list = $("subjects-admin-list");
  if (!subjects.length) {
    list.innerHTML = `<div class="empty">Дисциплины не добавлены</div>`;
    return;
  }
  list.innerHTML = subjects.map((s) => `
    <div class="subj-admin-item">
      <div class="subj-admin-name">${s.icon} ${escapeHtml(s.name)} <span class="subject-count">(${s.tests_count})</span></div>
      <button class="btn btn-ghost" data-del-subj="${s.id}" style="padding:5px 10px;font-size:12px">Удалить</button>
    </div>`).join("");
  list.querySelectorAll("[data-del-subj]").forEach((b) => {
    b.onclick = () => deleteSubject(parseInt(b.dataset.delSubj));
  });
}
async function createSubject() {
  const name = $("subj-name").value.trim();
  const description = $("subj-desc").value.trim();
  const icon = $("subj-icon").value.trim() || "📘";
  const color = $("subj-color").value;
  if (!name) return toast("Введите название", "err");
  const r = await fetch(API + "/subjects", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name, description, icon, color })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return toast(j.detail || "Ошибка создания", "err");
  toast("Дисциплина добавлена: " + j.name);
  $("subj-name").value = "";
  $("subj-desc").value = "";
  await loadSubjects();
}
async function deleteSubject(id) {
  if (!confirm("Удалить дисциплину? Тесты останутся, но станут без дисциплины.")) return;
  const r = await fetch(API + "/subjects/" + id, {
    method: "DELETE", headers: authHeaders()
  });
  if (!r.ok) return toast("Ошибка удаления", "err");
  toast("Дисциплина удалена");
  await loadSubjects();
}
function renderAdminSubjectSelect() {
  const sel = $("adm-subject");
  if (!sel) return;
  const cur = sel.value;
  sel.innerHTML = `<option value="">— без дисциплины —</option>` +
    subjects.map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join("");
  if (cur) sel.value = cur;
}

// ---------- Tests list ----------
async function loadAdminTests() {
  const r = await fetch(API + "/admin/tests", { headers: authHeaders() });
  if (!r.ok) return;
  const tests = await r.json();
  const list = $("adm-tests-list");
  if (!tests.length) {
    list.innerHTML = `<div class="empty">Тестов пока нет</div>`;
    return;
  }
  list.innerHTML = tests.map((t) => `
    <div class="test-card">
      <div class="test-card-info">
        <div class="test-card-title">${escapeHtml(t.title)}</div>
        <div class="test-card-desc">v${t.version_number} · ${t.questions_count} вопр. · ${escapeHtml(t.subject || "без дисциплины")}${t.versions_count > 1 ? ` · всего версий: ${t.versions_count}` : ""}</div>
      </div>
      <div class="row">
        <a class="btn btn-soft" href="/admin/test/${t.id}">Редактировать</a>
        <button class="btn btn-ghost" data-del-test="${t.id}" style="padding:6px 10px;font-size:12px">Удалить</button>
      </div>
    </div>
  `).join("");
  list.querySelectorAll("[data-del-test]").forEach((b) => {
    b.onclick = () => deleteTest(parseInt(b.dataset.delTest));
  });
}
async function deleteTest(id) {
  if (!confirm("Удалить тест целиком?")) return;
  const r = await fetch(API + "/admin/tests/" + id, {
    method: "DELETE", headers: authHeaders(),
  });
  if (!r.ok) return toast("Ошибка удаления", "err");
  toast("Тест удалён");
  loadAdminTests();
}

// ---------- Test builder ----------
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
  (q.options || ["", "", "", ""]).forEach((opt, oi) => {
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
  const wrap = $("adm-questions-list");
  wrap.innerHTML = "";
  admQuestions.forEach((q, qi) => wrap.appendChild(admQuestionCard(q, qi)));
}

function collectAdmQuestions() {
  return admQuestions.map((q, qi) => {
    const card = document.querySelector(`[data-qi="${qi}"]`);
    const text = card.querySelector(".adm-q-text").innerHTML.trim();
    const options = [...card.querySelectorAll(".adm-opt-text")].map((el) => el.innerHTML.trim());
    return { text, options, correct_index: q.correct_index };
  });
}

async function createTest() {
  const title = $("adm-title").value.trim();
  const description = $("adm-desc").value.trim();
  const subjectVal = $("adm-subject").value;
  const subject_id = subjectVal ? parseInt(subjectVal) : null;
  const questions = collectAdmQuestions();
  if (!title) return toast("Введите название", "err");
  if (!questions.length) return toast("Добавьте хотя бы один вопрос", "err");
  for (const q of questions) {
    if (!q.text) return toast("У вопроса пустой текст", "err");
    if (q.options.some((o) => !o)) return toast("Заполните все варианты", "err");
  }
  const r = await fetch(API + "/admin/tests", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ title, description, subject_id, questions }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return toast(j.detail || "Ошибка создания", "err");
  toast("Тест создан: " + j.title);
  $("adm-title").value = "";
  $("adm-desc").value = "";
  admQuestions = [];
  renderAdmQuestions();
  await loadSubjects();
  loadAdminTests();
}

// ---------- Boot ----------
async function boot() {
  await guard();
  if (!currentUser) return;
  await loadSubjects();
  admQuestions = [{
    text: "<p>2 + 2 = ?</p>",
    options: ["<p>3</p>", "<p>4</p>", "<p>5</p>"],
    correct_index: 1,
  }];
  renderAdmQuestions();
  $("subj-create").onclick = createSubject;
  $("adm-create").onclick = createTest;
  $("adm-add-question").onclick = () => {
    admQuestions.push({ text: "", options: ["", "", "", ""], correct_index: 0 });
    renderAdmQuestions();
  };
  $("adm-refresh-tests").onclick = loadAdminTests;
  await loadAdminTests();
}

boot();
