const API = "";
let token = localStorage.getItem("token") || "";
let testId = null;
let currentTest = null;

const $ = (id) => document.getElementById(id);

function toast(msg, type = "ok") {
  const t = $("toast");
  t.textContent = msg;
  t.className = "toast show " + (type === "ok" ? "ok" : "err");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.className = "toast"), 2800);
}
function authHeaders() {
  return token ? { Authorization: "Bearer " + token } : {};
}
function initials(email) { return (email || "?").slice(0, 1).toUpperCase(); }
function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function renderMath(el) {
  if (!window.renderMathInElement) return;
  renderMathInElement(el, {
    delimiters: [
      { left: "$$", right: "$$", display: true },
      { left: "$", right: "$", display: false }
    ],
    throwOnError: false
  });
}

async function loadUser() {
  if (!token) { renderGuest(); return; }
  const r = await fetch(API + "/cabinet/profile", { headers: authHeaders() });
  if (!r.ok) { token = ""; localStorage.removeItem("token"); renderGuest(); return; }
  const user = await r.json();
  renderUser(user);
}
function renderGuest() {
  $("userbar").innerHTML = `<span class="user-email">Гость</span>`;
}
function renderUser(user) {
  const badge = user.is_admin ? " · админ" : "";
  $("userbar").innerHTML = `
    <div class="avatar">${initials(user.email)}</div>
    <span class="user-email" title="${user.email}">${user.email}${badge}</span>`;
}

function getTestIdFromUrl() {
  const m = window.location.pathname.match(/\/test\/(\d+)/);
  return m ? parseInt(m[1]) : null;
}

async function loadTest() {
  testId = getTestIdFromUrl();
  if (!testId) {
    $("test-area").innerHTML = `<div class="empty">Тест не указан</div>`;
    return;
  }
  const r = await fetch(API + "/tests/" + testId);
  if (!r.ok) {
    $("test-area").innerHTML = `<div class="empty">Тест не найден</div>`;
    return;
  }
  currentTest = await r.json();
  $("test-title").textContent = currentTest.title;
  $("test-desc").innerHTML = currentTest.description || "";
  renderTest();
}

function renderTest() {
  const t = currentTest;
  $("test-area").innerHTML = `
    <form id="test-form">
      ${t.questions.map((q, i) => `
        <div class="question">
          <div class="question-head">
            <div class="question-num">${i + 1}</div>
            <div class="question-text">${q.text}</div>
          </div>
          <div class="options">
            ${q.options.map((opt, idx) => `
              <label class="option">
                <input type="radio" name="q${q.id}" value="${idx}" />
                <span class="option-radio"></span>
                <span>${opt}</span>
              </label>`).join("")}
          </div>
        </div>`).join("")}
    </form>
    <button class="btn btn-block" id="submit-test">Отправить ответы</button>
    <div id="test-result"></div>`;
  $("submit-test").onclick = submitTest;
  renderMath($("test-area"));
  renderMath($("test-desc"));
}

async function submitTest() {
  if (!token) return toast("Сначала войдите на главной странице", "err");
  const answers = [];
  $("test-form").querySelectorAll("input[type=radio]:checked").forEach((inp) => {
    answers.push({
      question_id: parseInt(inp.name.slice(1)),
      selected_index: parseInt(inp.value)
    });
  });
  if (!answers.length) return toast("Выберите хотя бы один ответ", "err");
  const r = await fetch(API + "/tests/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ test_id: testId, answers })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return toast(j.detail || "Ошибка отправки", "err");
  const ok = j.percent >= 60;
  $("test-result").innerHTML = `
    <div class="result-banner ${ok ? "ok" : "bad"}">
      <div class="result-big">${j.percent}%</div>
      <div>
        <div>${ok ? "Отличный результат!" : "Стоит повторить материал"}</div>
        <div class="result-sub">Правильных ответов: ${j.score} из ${j.total}</div>
      </div>
    </div>
    <div class="row" style="margin-top:14px">
      <a href="/" class="btn btn-ghost">← К списку тестов</a>
      <a href="/test/${testId}" class="btn btn-soft">Пройти ещё раз</a>
    </div>`;
  $("submit-test").disabled = true;
  toast("Результат сохранён");
}

loadUser();
loadTest();
