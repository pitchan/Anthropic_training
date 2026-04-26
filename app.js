/* =========================================================
   Claude Certified Architect — Practice Exam (front-only SPA)
   ========================================================= */

const DOMAINS = {
  1: { name: "Agentic Architecture & Orchestration", weight: 27, pill: "pill-d1" },
  2: { name: "Tool Design & MCP Integration",        weight: 18, pill: "pill-d2" },
  3: { name: "Claude Code Configuration & Workflows", weight: 20, pill: "pill-d3" },
  4: { name: "Prompt Engineering & Structured Output", weight: 20, pill: "pill-d4" },
  5: { name: "Context Management & Reliability",     weight: 15, pill: "pill-d5" },
};

const SCENARIOS = {
  1: "Customer Support Resolution Agent",
  2: "Code Generation with Claude Code",
  3: "Multi-Agent Research System",
  4: "Developer Productivity with Claude",
  5: "Claude Code for Continuous Integration",
  6: "Structured Data Extraction",
};

/* ----- App State ----- */
const state = {
  view: "home",            // home | quiz | results | review
  mode: null,              // "full" | "quick" | "domain" | "scenario"
  modeArg: null,           // domain id or scenario id
  questions: [],           // current quiz set
  current: 0,              // index in questions
  answers: {},             // questionId -> "A"|"B"|"C"|"D"
  flags: {},               // questionId -> true
  startedAt: null,
  duration: null,          // seconds, null = no limit
  timerInterval: null,
  finishedAt: null,
};

const STORAGE_KEY = "ccaf_state_v1";

/* ----- Utilities ----- */
const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "html") node.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null) node.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return node;
};
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const formatDuration = (sec) => {
  if (sec == null) return "--:--";
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
};
const renderRich = (text) =>
  String(text)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/`([^`]+)`/g, "<code>$1</code>");

/* ----- Persistence ----- */
function saveState() {
  if (state.view !== "quiz") {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  const snapshot = {
    mode: state.mode, modeArg: state.modeArg,
    questionIds: state.questions.map((q) => q.id),
    current: state.current,
    answers: state.answers,
    flags: state.flags,
    startedAt: state.startedAt,
    duration: state.duration,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
}
function loadSavedSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch { return null; }
}
function clearSavedSession() {
  localStorage.removeItem(STORAGE_KEY);
}

/* ----- Top bar status ----- */
function updateTopbar() {
  const bar = $("#topbar-status");
  bar.innerHTML = "";
  if (state.view === "quiz") {
    const left = state.duration
      ? state.duration - Math.floor((Date.now() - state.startedAt) / 1000)
      : null;
    if (left != null) {
      const cls = left < 60 ? "timer-danger" : left < 600 ? "timer-warn" : "";
      bar.append(el("span", { class: cls }, `⏱ ${formatDuration(left)}`));
    }
    const total = state.questions.length;
    const answered = Object.keys(state.answers).length;
    bar.append(el("span", { class: "ml-4 text-ink-500" }, `${answered}/${total} répondues`));
  }
}

/* =========================================================
   HOME
   ========================================================= */
function renderHome() {
  const app = $("#app");
  app.innerHTML = "";

  const totalQ = QUESTIONS.length;
  const byDomain = Object.fromEntries(Object.keys(DOMAINS).map((d) => [d, 0]));
  for (const q of QUESTIONS) byDomain[q.domain]++;

  const hero = el("section", { class: "card p-8 mb-8 fade-in" },
    el("div", { class: "flex items-start justify-between gap-6 flex-wrap" },
      el("div", { class: "max-w-2xl" },
        el("div", { class: "text-xs font-semibold tracking-widest text-brand-600 uppercase mb-2" }, "Préparation à la certification"),
        el("h1", { class: "text-3xl md:text-4xl font-extrabold leading-tight mb-3" }, "Claude Certified Architect — Foundations"),
        el("p", { class: "text-ink-600 leading-relaxed" },
          "Entraîne-toi sur ", el("strong", {}, `${totalQ} questions`),
          " couvrant les 5 domaines de l'examen. Format proche du vrai test : QCM à 4 options, explication détaillée pour chaque réponse."),
      ),
      el("div", { class: "flex flex-col gap-2 min-w-[220px]" },
        el("div", { class: "text-xs text-ink-500" }, "Examen officiel"),
        el("div", { class: "text-sm" }, "60 questions · 120 min"),
        el("div", { class: "text-sm" }, "Score min. : 720 / 1000"),
      )
    )
  );

  // Resume banner
  const saved = loadSavedSession();
  let resumeBanner = null;
  if (saved && saved.questionIds && saved.questionIds.length) {
    resumeBanner = el("div", { class: "card p-4 mb-6 flex items-center justify-between gap-4 border-brand-300 bg-brand-50 fade-in" },
      el("div", {},
        el("div", { class: "font-semibold text-brand-800" }, "Session en cours"),
        el("div", { class: "text-sm text-brand-700" },
          `${Object.keys(saved.answers || {}).length} / ${saved.questionIds.length} répondues — mode : ${saved.mode}`)
      ),
      el("div", { class: "flex gap-2" },
        el("button", { class: "btn btn-primary", onclick: resumeQuiz }, "Reprendre"),
        el("button", { class: "btn btn-ghost", onclick: () => { clearSavedSession(); renderHome(); } }, "Abandonner"),
      )
    );
  }

  // Modes
  const modes = el("section", { class: "grid md:grid-cols-2 gap-4 mb-8" },
    modeCard({
      title: "Examen complet",
      subtitle: "60 questions · 120 minutes",
      desc: "Conditions réelles : timer, distribution pondérée par domaine, score final 100–1000.",
      cta: "Démarrer l'examen",
      onclick: () => startQuiz({ mode: "full" }),
      featured: true,
    }),
    modeCard({
      title: "Quiz rapide",
      subtitle: "10 questions · sans timer",
      desc: "Questions tirées au hasard pour s'échauffer ou réviser.",
      cta: "Lancer",
      onclick: () => startQuiz({ mode: "quick" }),
    }),
  );

  // Domain practice
  const domainSection = el("section", { class: "mb-8" },
    el("h2", { class: "text-lg font-bold mb-3" }, "Entraînement par domaine"),
    el("div", { class: "grid md:grid-cols-2 lg:grid-cols-3 gap-3" },
      ...Object.entries(DOMAINS).map(([id, d]) =>
        el("button", {
          class: "card p-4 text-left hover:border-brand-300 transition",
          onclick: () => startQuiz({ mode: "domain", modeArg: Number(id) }),
        },
          el("div", { class: `pill ${d.pill} mb-2` }, `Domaine ${id} · ${d.weight}%`),
          el("div", { class: "font-semibold mb-1" }, d.name),
          el("div", { class: "text-sm text-ink-500" }, `${byDomain[id] || 0} questions disponibles`),
        )
      )
    )
  );

  // Scenario practice
  const scenarioSection = el("section", { class: "mb-8" },
    el("h2", { class: "text-lg font-bold mb-3" }, "Entraînement par scénario"),
    el("div", { class: "grid md:grid-cols-2 lg:grid-cols-3 gap-3" },
      ...Object.entries(SCENARIOS).map(([id, name]) => {
        const count = QUESTIONS.filter((q) => q.scenario === Number(id)).length;
        return el("button", {
          class: "card p-4 text-left hover:border-brand-300 transition",
          onclick: count ? () => startQuiz({ mode: "scenario", modeArg: Number(id) }) : null,
          disabled: count === 0 ? "" : null,
        },
          el("div", { class: "text-xs text-ink-500 mb-2" }, `Scénario ${id}`),
          el("div", { class: "font-semibold mb-1" }, name),
          el("div", { class: "text-sm text-ink-500" }, `${count} questions`),
        );
      })
    )
  );

  app.append(hero);
  if (resumeBanner) app.append(resumeBanner);
  app.append(modes, domainSection, scenarioSection);
}

function modeCard({ title, subtitle, desc, cta, onclick, featured }) {
  return el("div", { class: `card p-6 ${featured ? "ring-2 ring-brand-500" : ""}` },
    el("div", { class: "flex items-baseline justify-between mb-2" },
      el("h3", { class: "text-xl font-bold" }, title),
      featured ? el("span", { class: "pill pill-d1" }, "Recommandé") : null,
    ),
    el("div", { class: "text-sm text-ink-500 mb-3" }, subtitle),
    el("p", { class: "text-ink-700 mb-5 text-sm" }, desc),
    el("button", { class: "btn btn-primary", onclick }, cta),
  );
}

/* =========================================================
   QUIZ
   ========================================================= */
function startQuiz({ mode, modeArg = null }) {
  let pool;
  let count;
  let duration = null;

  if (mode === "full") {
    // Pondérer par domaine pour matcher l'examen réel (au mieux selon ce qu'on a)
    const target = { 1: 16, 2: 11, 3: 12, 4: 12, 5: 9 }; // total 60
    const picked = [];
    for (const [d, n] of Object.entries(target)) {
      const subset = shuffle(QUESTIONS.filter((q) => q.domain === Number(d)));
      picked.push(...subset.slice(0, Math.min(n, subset.length)));
    }
    // Compléter si certains domaines manquent
    const remaining = QUESTIONS.filter((q) => !picked.includes(q));
    while (picked.length < Math.min(60, QUESTIONS.length) && remaining.length) {
      picked.push(remaining.pop());
    }
    pool = shuffle(picked);
    count = pool.length;
    duration = 120 * 60;
  } else if (mode === "quick") {
    pool = shuffle(QUESTIONS).slice(0, Math.min(10, QUESTIONS.length));
    count = pool.length;
  } else if (mode === "domain") {
    pool = shuffle(QUESTIONS.filter((q) => q.domain === modeArg));
    count = pool.length;
  } else if (mode === "scenario") {
    pool = shuffle(QUESTIONS.filter((q) => q.scenario === modeArg));
    count = pool.length;
  }

  if (!pool || !pool.length) {
    alert("Aucune question disponible pour ce mode.");
    return;
  }

  state.view = "quiz";
  state.mode = mode;
  state.modeArg = modeArg;
  state.questions = pool;
  state.current = 0;
  state.answers = {};
  state.flags = {};
  state.startedAt = Date.now();
  state.duration = duration;
  state.finishedAt = null;

  if (state.timerInterval) clearInterval(state.timerInterval);
  if (duration) {
    state.timerInterval = setInterval(() => {
      const left = duration - Math.floor((Date.now() - state.startedAt) / 1000);
      if (left <= 0) { finishQuiz(true); return; }
      updateTopbar();
    }, 1000);
  }

  saveState();
  renderQuiz();
}

function resumeQuiz() {
  const saved = loadSavedSession();
  if (!saved) { renderHome(); return; }
  const qs = saved.questionIds.map((id) => QUESTIONS.find((q) => q.id === id)).filter(Boolean);
  if (!qs.length) { clearSavedSession(); renderHome(); return; }

  state.view = "quiz";
  state.mode = saved.mode;
  state.modeArg = saved.modeArg;
  state.questions = qs;
  state.current = saved.current || 0;
  state.answers = saved.answers || {};
  state.flags = saved.flags || {};
  state.startedAt = saved.startedAt || Date.now();
  state.duration = saved.duration;

  if (state.timerInterval) clearInterval(state.timerInterval);
  if (state.duration) {
    state.timerInterval = setInterval(() => {
      const left = state.duration - Math.floor((Date.now() - state.startedAt) / 1000);
      if (left <= 0) { finishQuiz(true); return; }
      updateTopbar();
    }, 1000);
  }
  renderQuiz();
}

function renderQuiz() {
  const app = $("#app");
  app.innerHTML = "";

  const q = state.questions[state.current];
  const d = DOMAINS[q.domain];
  const total = state.questions.length;
  const answered = Object.keys(state.answers).length;
  const progressPct = Math.round((answered / total) * 100);

  // Header strip
  const header = el("div", { class: "mb-4" },
    el("div", { class: "flex items-center justify-between mb-2" },
      el("div", { class: "flex items-center gap-2" },
        el("span", { class: `pill ${d.pill}` }, `Domaine ${q.domain}`),
        q.scenario ? el("span", { class: "pill bg-ink-100 text-ink-600" }, `Scénario ${q.scenario}`) : null,
        el("span", { class: "text-xs text-ink-500 ml-2" }, `Question ${state.current + 1} / ${total}`),
      ),
      el("div", { class: "flex gap-2" },
        el("button", {
          class: `btn btn-ghost ${state.flags[q.id] ? "!bg-yellow-100 !border-yellow-300" : ""}`,
          onclick: () => { state.flags[q.id] = !state.flags[q.id]; saveState(); renderQuiz(); }
        }, state.flags[q.id] ? "★ Marquée" : "☆ Marquer"),
      )
    ),
    el("div", { class: "progress" }, el("div", { style: `width:${progressPct}%` }))
  );

  // Question card
  const qCard = el("section", { class: "card p-7 mb-6 fade-in" },
    el("div", { class: "qtext text-lg leading-relaxed mb-6", html: renderRich(q.question) }),
    el("div", { class: "flex flex-col gap-3" },
      ...["A", "B", "C", "D"].map((letter) => {
        const selected = state.answers[q.id] === letter;
        return el("button", {
          class: `choice ${selected ? "selected" : ""}`,
          onclick: () => {
            state.answers[q.id] = letter;
            saveState();
            renderQuiz();
            updateTopbar();
          }
        },
          el("div", { class: "letter" }, letter),
          el("div", { class: "qtext flex-1", html: renderRich(q.options[letter]) }),
        );
      })
    )
  );

  // Navigator
  const navigator = el("section", { class: "card p-5 mb-6" },
    el("div", { class: "flex items-center justify-between mb-3" },
      el("div", { class: "text-sm font-semibold" }, "Navigation"),
      el("div", { class: "text-xs text-ink-500" }, `${answered} / ${total} répondues`)
    ),
    el("div", { class: "qgrid" },
      ...state.questions.map((qq, idx) => {
        const cls = [
          state.answers[qq.id] ? "answered" : "",
          state.flags[qq.id] ? "flagged" : "",
          idx === state.current ? "current" : "",
        ].filter(Boolean).join(" ");
        return el("button", {
          class: cls,
          onclick: () => { state.current = idx; renderQuiz(); }
        }, idx + 1);
      })
    ),
    el("div", { class: "flex gap-3 text-xs text-ink-500 mt-3" },
      el("span", {}, "▢ Non répondue"),
      el("span", { class: "text-brand-700" }, "▢ Répondue"),
      el("span", { class: "text-yellow-700" }, "★ Marquée"),
    )
  );

  // Footer actions
  const footer = el("div", { class: "flex items-center justify-between gap-3" },
    el("button", {
      class: "btn btn-ghost",
      disabled: state.current === 0 ? "" : null,
      onclick: () => { state.current = Math.max(0, state.current - 1); renderQuiz(); }
    }, "← Précédent"),
    el("div", { class: "flex gap-2" },
      el("button", { class: "btn btn-danger", onclick: confirmAbandon }, "Abandonner"),
      state.current === total - 1
        ? el("button", { class: "btn btn-primary", onclick: () => finishQuiz(false) }, "Terminer →")
        : el("button", { class: "btn btn-primary", onclick: () => { state.current = Math.min(total - 1, state.current + 1); renderQuiz(); } }, "Suivant →"),
    )
  );

  app.append(header, qCard, navigator, footer);
  updateTopbar();
}

function confirmAbandon() {
  if (!confirm("Abandonner la session en cours ? Tes réponses seront perdues.")) return;
  if (state.timerInterval) clearInterval(state.timerInterval);
  clearSavedSession();
  state.view = "home";
  renderHome();
  updateTopbar();
}

/* =========================================================
   FINISH + RESULTS
   ========================================================= */
function finishQuiz(timeUp = false) {
  if (!timeUp) {
    const unanswered = state.questions.filter((q) => !state.answers[q.id]).length;
    if (unanswered > 0) {
      if (!confirm(`Il reste ${unanswered} question(s) non répondue(s). Terminer quand même ?`)) return;
    }
  }
  if (state.timerInterval) clearInterval(state.timerInterval);
  state.finishedAt = Date.now();
  state.view = "results";
  clearSavedSession();
  renderResults(timeUp);
  updateTopbar();
}

function computeScore() {
  let correct = 0;
  const byDomain = {};
  for (const q of state.questions) {
    const d = q.domain;
    if (!byDomain[d]) byDomain[d] = { total: 0, correct: 0 };
    byDomain[d].total++;
    if (state.answers[q.id] === q.correct) {
      correct++;
      byDomain[d].correct++;
    }
  }
  const pct = state.questions.length ? correct / state.questions.length : 0;
  // Map to scaled 100-1000
  const scaled = Math.round(100 + pct * 900);
  return { correct, total: state.questions.length, pct, scaled, byDomain };
}

function renderResults(timeUp) {
  const app = $("#app");
  app.innerHTML = "";
  const score = computeScore();
  const passed = score.scaled >= 720;
  const elapsed = Math.floor(((state.finishedAt || Date.now()) - state.startedAt) / 1000);

  const hero = el("section", { class: "card p-8 mb-6 fade-in text-center" },
    timeUp ? el("div", { class: "pill pill-d5 mb-3 mx-auto inline-flex" }, "⏱ Temps écoulé") : null,
    el("div", { class: "text-sm text-ink-500 mb-2 uppercase tracking-widest" }, "Score"),
    el("div", { class: `text-7xl font-extrabold mb-2 ${passed ? "text-green-600" : "text-red-600"}` }, score.scaled),
    el("div", { class: "text-ink-500 mb-4" }, `/ 1000 — minimum requis : 720`),
    el("div", { class: "inline-flex items-center gap-3 mb-6" },
      el("span", { class: `pill ${passed ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}` },
        passed ? "✓ Réussi" : "✗ Non atteint"),
      el("span", { class: "text-sm text-ink-500" }, `${score.correct} / ${score.total} bonnes réponses`),
      el("span", { class: "text-sm text-ink-500" }, `Temps : ${formatDuration(elapsed)}`),
    ),
  );

  const breakdown = el("section", { class: "card p-6 mb-6" },
    el("h2", { class: "font-bold mb-4" }, "Performance par domaine"),
    el("div", { class: "flex flex-col gap-3" },
      ...Object.entries(DOMAINS).map(([id, d]) => {
        const r = score.byDomain[id] || { total: 0, correct: 0 };
        if (!r.total) return null;
        const pct = Math.round((r.correct / r.total) * 100);
        return el("div", {},
          el("div", { class: "flex items-center justify-between mb-1" },
            el("div", { class: "flex items-center gap-2" },
              el("span", { class: `pill ${d.pill}` }, `D${id}`),
              el("span", { class: "text-sm font-medium" }, d.name),
            ),
            el("span", { class: "text-sm font-mono text-ink-700" }, `${r.correct}/${r.total} · ${pct}%`),
          ),
          el("div", { class: "progress" }, el("div", { style: `width:${pct}%` })),
        );
      }).filter(Boolean)
    )
  );

  const actions = el("div", { class: "flex flex-wrap gap-3 justify-center" },
    el("button", { class: "btn btn-primary", onclick: () => { state.view = "review"; renderReview(); } }, "Voir la correction"),
    el("button", { class: "btn btn-ghost", onclick: () => { state.view = "home"; renderHome(); } }, "Retour à l'accueil"),
  );

  app.append(hero, breakdown, actions);
}

/* =========================================================
   REVIEW
   ========================================================= */
function renderReview() {
  const app = $("#app");
  app.innerHTML = "";
  const score = computeScore();

  const header = el("section", { class: "card p-5 mb-5 flex items-center justify-between flex-wrap gap-3" },
    el("div", {},
      el("div", { class: "font-bold text-lg" }, "Correction détaillée"),
      el("div", { class: "text-sm text-ink-500" }, `${score.correct} / ${score.total} correctes — score : ${score.scaled}/1000`)
    ),
    el("div", { class: "flex gap-2" },
      el("button", { class: "btn btn-ghost", onclick: () => { state.view = "results"; renderResults(false); } }, "← Score"),
      el("button", { class: "btn btn-primary", onclick: () => { state.view = "home"; renderHome(); } }, "Accueil"),
    )
  );

  // Mini-navigator with right/wrong colors
  const nav = el("section", { class: "card p-4 mb-5" },
    el("div", { class: "qgrid" },
      ...state.questions.map((qq, idx) => {
        const ans = state.answers[qq.id];
        const isCorrect = ans === qq.correct;
        const cls = ans == null ? "" : isCorrect ? "review-correct" : "review-wrong";
        return el("button", {
          class: cls,
          onclick: () => {
            const target = document.getElementById(`rq-${qq.id}`);
            if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }, idx + 1);
      })
    )
  );

  const list = el("div", { class: "flex flex-col gap-5" },
    ...state.questions.map((q, idx) => {
      const d = DOMAINS[q.domain];
      const ans = state.answers[q.id];
      const isCorrect = ans === q.correct;
      return el("section", { id: `rq-${q.id}`, class: "card p-6" },
        el("div", { class: "flex items-center justify-between mb-3" },
          el("div", { class: "flex items-center gap-2 flex-wrap" },
            el("span", { class: `pill ${d.pill}` }, `D${q.domain}`),
            q.scenario ? el("span", { class: "pill bg-ink-100 text-ink-600" }, `Scénario ${q.scenario}`) : null,
            el("span", { class: "text-xs text-ink-500" }, `Question ${idx + 1}`),
          ),
          ans == null
            ? el("span", { class: "pill bg-ink-100 text-ink-600" }, "Non répondue")
            : isCorrect
              ? el("span", { class: "pill bg-green-100 text-green-800" }, "✓ Correcte")
              : el("span", { class: "pill bg-red-100 text-red-800" }, "✗ Incorrecte")
        ),
        el("div", { class: "qtext text-base mb-4 leading-relaxed", html: renderRich(q.question) }),
        el("div", { class: "flex flex-col gap-2 mb-4" },
          ...["A", "B", "C", "D"].map((letter) => {
            let cls = "choice locked";
            if (letter === q.correct) cls += " correct";
            else if (letter === ans) cls += " incorrect";
            return el("div", { class: cls },
              el("div", { class: "letter" }, letter),
              el("div", { class: "qtext flex-1", html: renderRich(q.options[letter]) }),
            );
          })
        ),
        el("div", { class: "border-t border-ink-100 pt-4" },
          el("div", { class: "text-xs uppercase tracking-widest text-ink-500 mb-2 font-semibold" }, "Explication"),
          el("div", { class: "explanation text-ink-700 leading-relaxed text-sm", html: renderRich(q.explanation) })
        )
      );
    })
  );

  app.append(header, nav, list);
}

/* =========================================================
   BOOT
   ========================================================= */
document.addEventListener("DOMContentLoaded", () => {
  if (typeof QUESTIONS === "undefined" || !QUESTIONS.length) {
    $("#app").innerHTML = `
      <div class="card p-6 text-center text-ink-600">
        Aucune question chargée. Le fichier <code>questions.js</code> est introuvable ou vide.
      </div>`;
    return;
  }
  renderHome();
});
