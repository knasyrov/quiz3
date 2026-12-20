const API = "";
let token = localStorage.getItem("token") || "";
let currentUser = null;
let subjects = [];
let activeSubjectId = null;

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
function initials(email) {
  return (email || "?").slice(0, 1).toUpperCase();
}
function fmtDate(s) {
  return new Date(s).toLocaleString("ru-RU", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  });
}
function scoreClass(p) {
  return p >= 70 ? "score-good" : p >= 40 ? "score-mid" : "score-bad";
}
function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function plural(n) {
  const m = n % 10, h = n % 100;
  if (m === 1 && h !== 11) return "";
  if (m >= 2 && m <= 4 && (h < 10 || h >= 20)) return "а";
  return "ов";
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

async function login() {
  const username = $("login-email").value.trim();
  const password = $("login-pass").value;
  if (!username || !password) return toast("Заполните все поля", "err");
  const r = await fetch(API + "/auth/login", {
    method: "POST",
    body: new URLSearchParams({ username, password })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return toast(j.detail || "Ошибка входа", "err");
  token = j.access_token;
  localStorage.setItem("token", token);
  toast("Добро пожаловать!");
  boot();
}
async function register() {
  const email = $("reg-email").value.trim();
  const password = $("reg-pass").value;
  if (!email || password.length < 6) return toast("Email и пароль ≥ 6 символов", "err");
  const r = await fetch(API + "/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return toast(j.detail || "Ошибка регистрации", "err");
  token = j.access_token;
  localStorage.setItem("token", token);
  toast("Аккаунт создан!");
  boot();
}
function logout() {
  token = "";
  currentUser = null;
  activeSubjectId = null;
  localStorage.removeItem("token");
  renderUser();
  $("auth-section").classList.remove("hidden");
  $("app-section").classList.add("hidden");
  toast("Вы вышли из системы");
}
async function fetchProfile() {
  if (!token) return null;
  const r = await fetch(API + "/cabinet/profile", { headers: authHeaders() });
  return r.ok ? r.json() : null;
}
function renderUser() {
  const bar = $("userbar");
  const adminLink = $("admin-link");
  if (!currentUser) {
    bar.innerHTML = `<span class="user-email">Гость</span>`;
    if (adminLink) adminLink.classList.add("hidden");
    return;
  }
  const badge = currentUser.is_admin ? " · админ" : "";
  bar.innerHTML = `
    <div class="avatar">${initials(currentUser.email)}</div>
    <span class="user-email" title="${currentUser.email}">${currentUser.email}${badge}</span>
    <button class="btn btn-ghost" id="logout-btn">Выйти</button>`;
  $("logout-btn").onclick = logout;
  if (adminLink) adminLink.classList.toggle("hidden", !currentUser.is_admin);
}

async function loadSubjects() {
  const r = await fetch(API + "/subjects");
  subjects = await r.json();
  renderSubjects();
}
function renderSubjects() {
  const grid = $("subjects-grid");
  if (!subjects.length) {
    grid.innerHTML = `<div class="empty">Дисциплины не добавлены</div>`;
    return;
  }
  grid.innerHTML = subjects.map((s) => `
    <div class="subject-card ${activeSubjectId === s.id ? "active" : ""}" data-subject="${s.id}">
      <div class="subject-icon" style="background:${s.color}">${s.icon}</div>
      <div class="subject-info">
        <div class="subject-name">${escapeHtml(s.name)}</div>
        <div class="subject-count">${s.tests_count} тест${plural(s.tests_count)}</div>
      </div>
    </div>`).join("");
  grid.querySelectorAll(".subject-card").forEach((c) => {
    c.onclick = () => filterBySubject(parseInt(c.dataset.subject));
  });
}
function filterBySubject(id) {
  activeSubjectId = (activeSubjectId === id) ? null : id;
  const subj = subjects.find((s) => s.id === activeSubjectId);
  $("tests-title").textContent = subj ? "Тесты · " + subj.name : "Тесты";
  renderSubjects();
  loadTests();
}

async function loadTests() {
  let url = API + "/tests";
  if (activeSubjectId) url += "?subject_id=" + activeSubjectId;
  const r = await fetch(url);
  const tests = await r.json();
  const list = $("tests-list");
  if (!tests.length) {
    list.innerHTML = `<div class="empty">Пока нет доступных тестов</div>`;
    return;
  }
  list.innerHTML = tests.map((t) => {
    const badge = t.subject
      ? `<span class="subject-count" style="color:${t.subject.color}">${t.subject.icon} ${escapeHtml(t.subject.name)}</span>`
      : "";
    return `
      <div class="test-card" data-id="${t.id}">
        <div class="test-card-info">
          <div class="test-card-title">${escapeHtml(t.title)}</div>
          <div class="test-card-desc">${escapeHtml(t.description || "Без описания")} ${badge}</div>
        </div>
        <a class="btn btn-soft" href="/test/${t.id}">Пройти</a>
      </div>`;
  }).join("");
  renderMath(list);
}

async function loadHistory() {
  if (!token) return;
  const r = await fetch(API + "/cabinet/history", { headers: authHeaders() });
  if (!r.ok) return;
  const items = await r.json();
  const list = $("history-list");
  if (!items.length) {
    list.innerHTML = `<div class="empty">Пока нет пройденных тестов</div>`;
    return;
  }
  list.innerHTML = items.map((a) => `
    <div class="history-item">
      <div>
        <div class="history-title">${escapeHtml(a.test_title)}</div>
        <div class="history-date">${fmtDate(a.completed_at)}</div>
      </div>
      <div class="history-score ${scoreClass(a.percent)}">${a.score}/${a.total} · ${a.percent}%</div>
    </div>`).join("");
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.onclick = () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    const isLogin = tab.dataset.tab === "login";
    $("login-form").classList.toggle("hidden", !isLogin);
    $("register-form").classList.toggle("hidden", isLogin);
  };
});

async function boot() {
  if (!token) {
    $("auth-section").classList.remove("hidden");
    $("app-section").classList.add("hidden");
    renderUser();
    return;
  }
  currentUser = await fetchProfile();
  if (!currentUser) { logout(); return; }
  $("auth-section").classList.add("hidden");
  $("app-section").classList.remove("hidden");
  renderUser();
  await loadSubjects();
  loadTests();
  loadHistory();
}

$("login-btn").onclick = login;
$("register-btn").onclick = register;
$("login-pass").addEventListener("keydown", (e) => e.key === "Enter" && login());
$("reg-pass").addEventListener("keydown", (e) => e.key === "Enter" && register());
$("filter-reset").onclick = () => {
  activeSubjectId = null;
  $("tests-title").textContent = "Тесты";
  renderSubjects();
  loadTests();
};

boot();
