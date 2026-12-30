// StudyMate AI – Complete Functional Study Planner Engine
const STORAGE_KEY = 'studymate_ai_state_v2';

const defaultState = {
  subjects: [],
  tasks: [],
  timetable: [],
  quizHistory: [],
  weeklyHours: [0, 0, 0, 0, 0, 0, 0],
  chatHistory: [
    { sender: 'bot', text: 'Hi there! I am StudyMate AI Tutor. Ask me any concept, study strategy, or syllabus doubt — or generate a personalised timetable anytime.' }
  ],
  syncLogs: [],
  geminiApiKey: '',
  zapierWebhookUrl: ''
};

const demoSampleState = {
  subjects: [
    {
      id: 'sub-1',
      name: 'Digital Data & AI Literacy',
      topics: ['AI Foundations', 'Prompt Engineering', 'Zapier Automation', 'Data Visualization', 'Looker Studio'],
      completedTopics: ['AI Foundations', 'Prompt Engineering', 'Zapier Automation'],
      examDate: '2026-12-08',
      priority: 'High'
    },
    {
      id: 'sub-2',
      name: 'Programming for Problem Solving',
      topics: ['Arrays & Strings', 'Pointers', 'Recursion', 'Structures', 'File Handling'],
      completedTopics: ['Arrays & Strings', 'Pointers'],
      examDate: '2026-12-12',
      priority: 'High'
    },
    {
      id: 'sub-3',
      name: 'Engineering Mathematics',
      topics: ['Matrices & Rank', 'Eigenvalues', 'Differential Calculus', 'Partial Derivatives'],
      completedTopics: ['Matrices & Rank'],
      examDate: '2026-12-16',
      priority: 'Medium'
    }
  ],
  tasks: [
    { id: 't-1', title: 'Revise Zapier Trigger-Action Workflows', subject: 'Digital Data & AI Literacy', due: '2026-11-29', priority: 'High', done: true },
    { id: 't-2', title: 'Solve 15 Recursion Practice Problems', subject: 'Programming for Problem Solving', due: '2026-11-30', priority: 'High', done: false },
    { id: 't-3', title: 'Practice Eigenvalues & Cayley-Hamilton Theorem', subject: 'Engineering Mathematics', due: '2026-12-02', priority: 'Medium', done: false }
  ],
  timetable: [],
  quizHistory: [
    { topic: 'AI Foundations & Prompting', score: 4, total: 5, date: '2026-11-26' },
    { topic: 'C Programming Basics', score: 5, total: 5, date: '2026-11-27' }
  ],
  weeklyHours: [2.5, 3.0, 4.0, 3.5, 4.5, 2.0, 3.5],
  chatHistory: [
    { sender: 'bot', text: 'Hi there! I am StudyMate AI Tutor. Ask me any concept, study strategy, or syllabus doubt — or generate a personalised timetable anytime.' }
  ],
  syncLogs: [
    { time: 'Sample Log', action: 'Study Timetable Generated & Saved', status: 'Synced locally' },
    { time: 'Sample Log', action: 'Quiz Result Logged (5/5)', status: 'Ready for Zapier' }
  ]
};

let state = loadState();
let taskFilter = 'all';
let timerSeconds = 25 * 60;
let timerInterval = null;
let currentQuiz = [];
let scheduleGridMode = false;

function showToast(msg) {
  const cont = document.getElementById('toastContainer');
  if (!cont) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  cont.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

// Theme toggle
const themeBtn = document.getElementById('themeToggleBtn');
if (localStorage.getItem('studymate_theme') === 'dark') {
  document.body.classList.add('dark');
  if (themeBtn) themeBtn.textContent = '☀️ Light Mode';
}
if (themeBtn) {
  themeBtn.addEventListener('click', () => {
    const isDark = document.body.classList.toggle('dark');
    themeBtn.textContent = isDark ? '☀️ Light Mode' : '🌙 Dark Mode';
    localStorage.setItem('studymate_theme', isDark ? 'dark' : 'light');
    drawWeeklyChart();
  });
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    return { ...structuredClone(defaultState), ...JSON.parse(raw) };
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// ── Navigation ──
const tabMeta = {
  dashboard: ['Performance Dashboard', 'Track your study hours, exam readiness, and AI-powered schedule'],
  timetable: ['AI Timetable Generator', 'Enter your syllabus, exam dates, and daily hours to build a smart plan'],
  tasks: ['Tasks & Deadlines', 'Organise assignments, revision goals, and upcoming exams'],
  progress: ['Study Progress Tracker', 'Check off syllabus topics to update your overall readiness'],
  quiz: ['AI Quiz Generator', 'Generate instant topic-wise MCQs with explanations'],
  chatbot: ['AI Study Chatbot', '24/7 AI Tutor for doubts, summaries, and exam preparation'],
  automation: ['Zapier & Settings', 'Connect Gemini API & Zapier Webhooks for Google Sheets / Gmail automation']
};

function switchTab(tabId) {
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${tabId}`));
  const [title, sub] = tabMeta[tabId];
  document.getElementById('pageTitle').textContent = title;
  document.getElementById('pageSubtitle').textContent = sub;
  if (tabId === 'dashboard') renderDashboard();
}

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// ── Focus Timer ──
function updateTimerDisplay() {
  const m = String(Math.floor(timerSeconds / 60)).padStart(2, '0');
  const s = String(timerSeconds % 60).padStart(2, '0');
  document.getElementById('timerDisplay').textContent = `${m}:${s}`;
}

document.getElementById('timerToggleBtn').addEventListener('click', () => {
  const btn = document.getElementById('timerToggleBtn');
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
    btn.textContent = 'Start';
  } else {
    btn.textContent = 'Pause';
    timerInterval = setInterval(() => {
      if (timerSeconds > 0) {
        timerSeconds--;
        updateTimerDisplay();
      } else {
        clearInterval(timerInterval);
        timerInterval = null;
        btn.textContent = 'Start';
        state.weeklyHours[6] = Number((state.weeklyHours[6] + 0.42).toFixed(1));
        saveState();
        renderDashboard();
        showToast('✓ Focus session complete! 25 minutes logged.');
      }
    }, 1000);
  }
});

document.getElementById('timerResetBtn').addEventListener('click', () => {
  clearInterval(timerInterval);
  timerInterval = null;
  timerSeconds = 25 * 60;
  document.getElementById('timerToggleBtn').textContent = 'Start';
  updateTimerDisplay();
});

// ── Fast Fetch With Strict Timeout (prevents UI hangs during live demo) ──
async function fetchWithTimeout(url, options = {}, ms = 4000) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(id);
  }
}

// ── Gemini API Helper (Auto-discovers available model + Smart Fallback) ──
let cachedGeminiModel = null;

async function resolveGeminiModel() {
  if (cachedGeminiModel) return cachedGeminiModel;
  try {
    const res = await fetchWithTimeout(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(state.geminiApiKey)}`, {}, 3500);
    if (!res.ok) return null;
    const data = await res.json();
    const valid = (data.models || []).filter(m =>
      Array.isArray(m.supportedGenerationMethods) &&
      m.supportedGenerationMethods.includes('generateContent')
    );
    const preferred =
      valid.find(m => m.name.includes('flash')) ||
      valid.find(m => m.name.includes('gemini')) ||
      valid[0];
    if (preferred) {
      cachedGeminiModel = preferred.name.replace(/^models\//, '');
      return cachedGeminiModel;
    }
  } catch { /* ignore */ }
  return null;
}

async function callGemini(prompt) {
  if (!state.geminiApiKey) return null;
  const discovered = await resolveGeminiModel();
  const models = discovered
    ? [discovered]
    : ['gemini-2.5-flash', 'gemini-2.0-flash'];
  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(state.geminiApiKey)}`;
      const res = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      }, 4500);
      if (!res.ok) continue;
      const data = await res.json();
      const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (txt) return txt;
    } catch { /* try next model */ }
  }
  return null;
}

// Free no-key Live AI fallback (strict 4s timeout)
async function callFreeLiveAI(prompt) {
  try {
    const url = `https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=openai`;
    const res = await fetchWithTimeout(url, {}, 4000);
    if (!res.ok) return null;
    const txt = (await res.text()).trim();
    return txt && txt.length > 5 ? txt : null;
  } catch {
    return null;
  }
}

// Reliable CORS-free Wikipedia Knowledge Fallback for any academic/factual topic
async function callWikipediaFallback(query) {
  try {
    const clean = query
      .replace(/^(what is|what are|who is|explain|define|tell me about|meaning of|the meaning of)\s+/i, '')
      .replace(/[?!.]+$/g, '')
      .trim();
    if (!clean) return null;
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(clean)}&utf8=&format=json&origin=*`;
    const sRes = await fetch(searchUrl);
    if (!sRes.ok) return null;
    const sData = await sRes.json();
    const title = sData?.query?.search?.[0]?.title;
    if (!title) return null;
    const sumUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
    const sumRes = await fetch(sumUrl);
    if (!sumRes.ok) return null;
    const sumData = await sumRes.json();
    return sumData?.extract ? `${sumData.title}: ${sumData.extract}` : null;
  } catch {
    return null;
  }
}

async function triggerZapier(eventName, payload) {
  const entry = {
    time: new Date().toLocaleString(),
    action: eventName,
    status: state.zapierWebhookUrl ? 'Sent to Zapier Webhook' : 'Logged locally (no webhook set)'
  };
  state.syncLogs.unshift(entry);
  if (state.syncLogs.length > 15) state.syncLogs.pop();
  saveState();
  renderSyncLogs();

  if (state.zapierWebhookUrl) {
    try {
      await fetch(state.zapierWebhookUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: eventName, timestamp: new Date().toISOString(), ...payload })
      });
    } catch { /* no-cors fallback */ }
  }
}

// ── Timetable Generator ──
function buildSmartTimetable(dailyHours, startTime) {
  const days = ['Day 1 (Today)', 'Day 2', 'Day 3', 'Day 4', 'Day 5'];
  const priorityScore = { High: 3, Medium: 2, Low: 1 };
  const pendingTopics = [];

  state.subjects.forEach(s => {
    const remaining = s.topics.filter(t => !s.completedTopics.includes(t));
    const list = remaining.length ? remaining : s.topics;
    list.forEach(topic => {
      pendingTopics.push({
        subject: s.name,
        topic,
        examDate: s.examDate,
        weight: priorityScore[s.priority] || 2
      });
    });
  });

  pendingTopics.sort((a, b) => b.weight - a.weight || a.examDate.localeCompare(b.examDate));
  if (!pendingTopics.length) return [];

  const [startH, startM] = startTime.split(':').map(Number);
  const slotsPerDay = Math.max(1, Math.min(4, Math.floor(dailyHours)));
  let idx = 0;

  return days.map(day => {
    const slots = [];
    for (let i = 0; i < slotsPerDay; i++) {
      const item = pendingTopics[idx % pendingTopics.length];
      idx++;
      const h1 = (startH + i) % 24;
      const h2 = (h1 + 1) % 24;
      const fmt = h => `${String(h).padStart(2, '0')}:${String(startM).padStart(2, '0')}`;
      slots.push({
        time: `${fmt(h1)} – ${fmt(h2)}`,
        subject: item.subject,
        topic: item.topic,
        focus: i === slotsPerDay - 1 ? 'Active Recall & Practice' : 'Deep Concept Study'
      });
    }
    return { day, slots };
  });
}

function renderSubjects() {
  document.getElementById('subjectCount').textContent = state.subjects.length;
  const el = document.getElementById('subjectList');
  el.innerHTML = state.subjects.map(s => `
    <div class="subject-chip">
      <span>${s.name} (${s.topics.length} topics • Exam: ${s.examDate})</span>
      <button onclick="removeSubject('${s.id}')" title="Remove">×</button>
    </div>
  `).join('');
}

window.removeSubject = function(id) {
  state.subjects = state.subjects.filter(s => s.id !== id);
  saveState();
  renderSubjects();
  renderProgress();
  renderDashboard();
};

document.getElementById('timetableForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = document.getElementById('subjName').value.trim();
  const topics = document.getElementById('subjTopics').value.split(',').map(t => t.trim()).filter(Boolean);
  const examDate = document.getElementById('subjExamDate').value;
  const priority = document.getElementById('subjPriority').value;
  if (!name || !topics.length) return;

  state.subjects.push({
    id: 'sub-' + Date.now(),
    name,
    topics,
    completedTopics: [],
    examDate,
    priority
  });
  saveState();
  e.target.reset();
  renderSubjects();
  renderProgress();
  renderDashboard();
});

function renderTimetable() {
  const out = document.getElementById('timetableOutput');
  if (!state.timetable.length) {
    out.className = 'timetable-output';
    out.innerHTML = '<p class="muted">Add subjects and click "Generate Personalised AI Timetable" to build your schedule.</p>';
    return;
  }
  out.className = scheduleGridMode ? 'timetable-output timetable-grid-view' : 'timetable-output';
  out.innerHTML = state.timetable.map(d => `
    <div class="day-block">
      <div class="day-header">
        <span>${d.day}</span>
        <span>${d.slots.length} Study Sessions</span>
      </div>
      <div class="day-slots">
        ${d.slots.map(s => `
          <div class="slot-item">
            <div>
              <strong>${s.subject}</strong> — ${s.topic}
              <div class="muted">${s.focus}</div>
            </div>
            <span class="badge">${s.time}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');
}

document.getElementById('generateTimetableBtn').addEventListener('click', async () => {
  const dailyHours = Number(document.getElementById('dailyHours').value) || 4;
  const startTime = document.getElementById('startTime').value || '17:00';
  const btn = document.getElementById('generateTimetableBtn');
  btn.textContent = '⏳ Generating AI Schedule...';
  btn.disabled = true;

  state.timetable = buildSmartTimetable(dailyHours, startTime);
  saveState();
  renderTimetable();
  renderDashboard();
  await triggerZapier('AI Timetable Generated', { subjects: state.subjects.length, dailyHours });

  btn.textContent = '✨ Generate Personalised AI Timetable';
  btn.disabled = false;
});

document.getElementById('exportTimetableBtn').addEventListener('click', async () => {
  await triggerZapier('Timetable Exported to Google Sheets', { days: state.timetable.length });
  showToast('✓ Timetable synced to Activity Log & Zapier!');
});

document.getElementById('toggleScheduleViewBtn').addEventListener('click', () => {
  scheduleGridMode = !scheduleGridMode;
  document.getElementById('toggleScheduleViewBtn').textContent = scheduleGridMode ? 'List View' : 'Grid View';
  renderTimetable();
});

document.getElementById('downloadTimetableBtn').addEventListener('click', () => {
  if (!state.timetable.length) { showToast('Generate a timetable first!'); return; }
  const lines = state.timetable.map(d =>
    `${d.day}\n` + d.slots.map(s => `  [${s.time}] ${s.subject} - ${s.topic} (${s.focus})`).join('\n')
  ).join('\n\n');
  const blob = new Blob([`StudyMate AI - Personalised Timetable\n\n${lines}`], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'StudyMate_AI_Timetable.txt';
  a.click();
  showToast('✓ Timetable downloaded!');
});

// ── Tasks & Deadlines ──
function renderTasks() {
  const list = document.getElementById('taskList');
  const filtered = state.tasks.filter(t => {
    if (taskFilter === 'pending') return !t.done;
    if (taskFilter === 'completed') return t.done;
    return true;
  });
  if (!filtered.length) {
    list.innerHTML = '<p class="muted">No tasks in this view.</p>';
    return;
  }
  list.innerHTML = filtered.map(t => `
    <div class="task-item ${t.done ? 'done' : ''}">
      <div class="task-left">
        <input type="checkbox" ${t.done ? 'checked' : ''} onchange="toggleTask('${t.id}')" />
        <div>
          <strong>${t.title}</strong>
          <div class="muted">${t.subject} • Due: ${t.due}</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="priority-tag priority-${t.priority}">${t.priority}</span>
        <button class="btn btn-sm btn-outline" onclick="deleteTask('${t.id}')">Delete</button>
      </div>
    </div>
  `).join('');
}

window.toggleTask = function(id) {
  const t = state.tasks.find(x => x.id === id);
  if (t) {
    t.done = !t.done;
    saveState();
    renderTasks();
    renderDashboard();
    if (t.done) triggerZapier('Task Completed', { title: t.title, subject: t.subject });
  }
};

window.deleteTask = function(id) {
  state.tasks = state.tasks.filter(x => x.id !== id);
  saveState();
  renderTasks();
  renderDashboard();
};

document.getElementById('taskForm').addEventListener('submit', e => {
  e.preventDefault();
  state.tasks.unshift({
    id: 't-' + Date.now(),
    title: document.getElementById('taskTitle').value.trim(),
    subject: document.getElementById('taskSubject').value.trim(),
    due: document.getElementById('taskDue').value,
    priority: document.getElementById('taskPriority').value,
    done: false
  });
  saveState();
  e.target.reset();
  renderTasks();
  renderDashboard();
});

document.querySelectorAll('.pill').forEach(p => {
  p.addEventListener('click', () => {
    document.querySelectorAll('.pill').forEach(x => x.classList.remove('active'));
    p.classList.add('active');
    taskFilter = p.dataset.filter;
    renderTasks();
  });
});

// ── Progress Tracker ──
function calcOverallProgress() {
  let total = 0, done = 0;
  state.subjects.forEach(s => {
    total += s.topics.length;
    done += s.completedTopics.length;
  });
  return total ? Math.round((done / total) * 100) : 0;
}

function renderProgress() {
  const pct = calcOverallProgress();
  document.getElementById('overallProgressBadge').textContent = `${pct}% Overall`;
  const cont = document.getElementById('progressContainer');
  cont.innerHTML = state.subjects.map(s => {
    const spct = s.topics.length ? Math.round((s.completedTopics.length / s.topics.length) * 100) : 0;
    return `
      <div class="progress-card">
        <div class="bar-meta">
          <strong>${s.name}</strong>
          <span>${spct}%</span>
        </div>
        <div class="bar-track" style="margin:6px 0 10px;">
          <div class="bar-fill" style="width:${spct}%"></div>
        </div>
        ${s.topics.map(topic => {
          const checked = s.completedTopics.includes(topic) ? 'checked' : '';
          return `
            <label class="topic-check">
              <input type="checkbox" ${checked} onchange="toggleTopic('${s.id}', '${topic.replace(/'/g, "\\'")}')" />
              <span>${topic}</span>
            </label>
          `;
        }).join('')}
      </div>
    `;
  }).join('');
}

window.toggleTopic = function(subId, topic) {
  const s = state.subjects.find(x => x.id === subId);
  if (!s) return;
  if (s.completedTopics.includes(topic)) {
    s.completedTopics = s.completedTopics.filter(t => t !== topic);
  } else {
    s.completedTopics.push(topic);
  }
  saveState();
  renderProgress();
  renderDashboard();
};

// ── AI Quiz Generator ──
const quizBanks = {
  trig: [
    { q: 'What is the value of sin²θ + cos²θ for any real angle θ?', opts: ['0', '1', '2', 'tan²θ'], ans: 1, exp: 'Pythagorean trigonometric identity: sin²θ + cos²θ = 1.' },
    { q: 'What is the exact value of sin(30°) + cos(60°)?', opts: ['0', '0.5', '1', '√3/2'], ans: 2, exp: 'sin(30°) = 0.5 and cos(60°) = 0.5, so 0.5 + 0.5 = 1.' },
    { q: 'Which trigonometric function is equal to sin(θ) / cos(θ)?', opts: ['cot(θ)', 'sec(θ)', 'tan(θ)', 'cosec(θ)'], ans: 2, exp: 'By definition, tan(θ) = sin(θ) / cos(θ).' },
    { q: 'What is the period of the function f(x) = sin(x)?', opts: ['π/2', 'π', '2π', '4π'], ans: 2, exp: 'sin(x) repeats its values every 2π radians (360°).' },
    { q: 'If tan(θ) = 1 (for 0° < θ < 90°), what is θ?', opts: ['30°', '45°', '60°', '90°'], ans: 1, exp: 'tan(45°) = sin(45°)/cos(45°) = 1.' }
  ],
  math: [
    { q: 'What is the determinant of a 2×2 identity matrix I₂?', opts: ['0', '1', '2', '-1'], ans: 1, exp: 'det([[1,0],[0,1]]) = 1×1 - 0×0 = 1.' },
    { q: 'What is the derivative of sin(x) with respect to x?', opts: ['-cos(x)', 'cos(x)', 'tan(x)', '-sin(x)'], ans: 1, exp: 'd/dx [sin(x)] = cos(x).' },
    { q: 'According to Cayley-Hamilton theorem, every square matrix satisfies its own:', opts: ['Transpose', 'Inverse', 'Characteristic equation', 'Rank'], ans: 2, exp: 'Cayley-Hamilton states every square matrix satisfies its characteristic equation.' },
    { q: 'What is the limit of (sin x)/x as x → 0?', opts: ['0', '1', '∞', 'Undefined'], ans: 1, exp: 'Standard calculus limit: lim(x→0) sin(x)/x = 1.' },
    { q: 'If a matrix A is symmetric, then Aᵀ equals:', opts: ['-A', 'A', 'A⁻¹', '0'], ans: 1, exp: 'A symmetric matrix equals its own transpose (Aᵀ = A).' }
  ],
  prog: [
    { q: 'What is the time complexity of Binary Search on a sorted array of n elements?', opts: ['O(n)', 'O(n²)', 'O(log n)', 'O(1)'], ans: 2, exp: 'Binary Search halves the search space each step, giving O(log n).' },
    { q: 'Which data structure follows LIFO (Last In, First Out)?', opts: ['Queue', 'Stack', 'Linked List', 'Array'], ans: 1, exp: 'A Stack pushes and pops elements from the top (LIFO).' },
    { q: 'In C programming, what does the & operator return when placed before a variable?', opts: ['Value', 'Memory address', 'Data size', 'Pointer type'], ans: 1, exp: '& is the address-of operator in C.' },
    { q: 'A function calling itself directly or indirectly is known as:', opts: ['Iteration', 'Recursion', 'Polymorphism', 'Encapsulation'], ans: 1, exp: 'Recursion occurs when a function calls itself until a base condition is met.' },
    { q: 'Which sorting algorithm has O(n log n) average-case time complexity?', opts: ['Bubble Sort', 'Insertion Sort', 'Merge Sort', 'Selection Sort'], ans: 2, exp: 'Merge Sort uses divide-and-conquer for O(n log n) time.' }
  ],
  ai: [
    { q: 'Which components form the core workflow of a Zapier automation?', opts: ['Header and Footer', 'Trigger and Action', 'Compiler and Linker', 'Input and CSS'], ans: 1, exp: 'Every Zap starts with a Trigger event in one app and performs an Action in another.' },
    { q: 'Which prompt framework gives the most structured and accurate LLM output?', opts: ['Random keywords', 'Role + Context + Task + Format + Constraints', 'Single-word query', 'All-caps text'], ans: 1, exp: 'Specifying Role, Context, Task, Format, and Constraints removes ambiguity for the AI.' },
    { q: 'In Machine Learning, which type learns from labeled input-output pairs?', opts: ['Unsupervised Learning', 'Supervised Learning', 'Reinforcement Learning', 'Static Programming'], ans: 1, exp: 'Supervised learning trains models using labeled datasets.' },
    { q: 'Which tool is commonly used for building interactive BI dashboards from Google Sheets?', opts: ['Looker Studio', 'Notepad', 'WinRAR', 'Paint'], ans: 0, exp: 'Looker Studio connects directly to Google Sheets for live analytics dashboards.' },
    { q: 'What does LLM stand for in Generative AI?', opts: ['Linear Logic Model', 'Large Language Model', 'Local Learning Module', 'Linked List Method'], ans: 1, exp: 'LLM stands for Large Language Model, trained on massive text corpora.' }
  ]
};
const builtInQuizBank = quizBanks.ai;

function getTopicFallbackQuiz(topic, count) {
  const t = topic.toLowerCase();
  let bank = quizBanks.ai;
  if (t.includes('trig') || t.includes('sin') || t.includes('cos') || t.includes('angle')) {
    bank = quizBanks.trig;
  } else if (t.includes('math') || t.includes('calc') || t.includes('matrix') || t.includes('eigen') || t.includes('algebra')) {
    bank = quizBanks.math;
  } else if (t.includes('c ') || t === 'c' || t.includes('prog') || t.includes('dsa') || t.includes('data struct') || t.includes('array') || t.includes('recursion') || t.includes('python') || t.includes('java')) {
    bank = quizBanks.prog;
  }
  return bank.slice(0, count);
}

document.getElementById('generateQuizBtn').addEventListener('click', async () => {
  const topic = document.getElementById('quizTopic').value.trim() || 'AI Literacy';
  const diff = document.getElementById('quizDifficulty').value;
  const count = Number(document.getElementById('quizCount').value) || 5;
  const btn = document.getElementById('generateQuizBtn');
  const lower = topic.toLowerCase();
  const hasKnownBank =
    lower.includes('trig') || lower.includes('math') || lower.includes('calc') ||
    lower.includes('matrix') || lower.includes('prog') || lower.includes('dsa') ||
    lower.includes('c ') || lower === 'c' || lower.includes('ai') ||
    lower.includes('prompt') || lower.includes('zapier');

  // Instant load if no Gemini key & known topic (zero awkward delay during demo!)
  if (!state.geminiApiKey && hasKnownBank) {
    currentQuiz = getTopicFallbackQuiz(topic, count);
    renderQuiz();
    showToast(`✓ Quiz generated for ${topic}!`);
    return;
  }

  btn.textContent = '⏳ Generating Quiz...';
  btn.disabled = true;

  let questions = null;
  let aiText = await callGemini(`Create ${count} multiple choice questions on "${topic}" at ${diff} difficulty. Return ONLY valid JSON array of objects: [{"q":"...","opts":["A","B","C","D"],"ans":0,"exp":"..."}]`);
  if (!aiText) {
    aiText = await callFreeLiveAI(`Create ${count} multiple choice questions on "${topic}" (${diff} level). Return ONLY valid JSON array: [{"q":"...","opts":["A","B","C","D"],"ans":0,"exp":"..."}]`);
  }
  if (aiText) {
    try {
      const cleaned = aiText.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed) && parsed.length) questions = parsed;
    } catch { /* fallback */ }
  }
  currentQuiz = questions || getTopicFallbackQuiz(topic, count);
  renderQuiz();
  showToast(questions ? `✓ AI Quiz ready on ${topic}!` : `✓ Quiz generated for ${topic}!`);
  btn.textContent = '🧠 Generate AI Quiz';
  btn.disabled = false;
});

function renderQuiz() {
  const cont = document.getElementById('quizContainer');
  document.getElementById('quizScoreBadge').textContent = `${currentQuiz.length} Questions`;
  cont.innerHTML = currentQuiz.map((item, idx) => `
    <div class="quiz-question">
      <h4>Q${idx + 1}. ${item.q}</h4>
      ${item.opts.map((opt, oIdx) => `
        <label class="quiz-opt">
          <input type="radio" name="q_${idx}" value="${oIdx}" />
          <span>${opt}</span>
        </label>
      `).join('')}
      <div class="quiz-feedback" id="qfb_${idx}"></div>
    </div>
  `).join('') + `<button class="btn btn-primary" onclick="submitQuiz()">Submit Quiz & View Score</button>`;
}

window.submitQuiz = function() {
  let score = 0;
  currentQuiz.forEach((item, idx) => {
    const sel = document.querySelector(`input[name="q_${idx}"]:checked`);
    const fb = document.getElementById(`qfb_${idx}`);
    if (sel && Number(sel.value) === item.ans) {
      score++;
      fb.style.color = '#059669';
      fb.textContent = `✓ Correct! ${item.exp}`;
    } else {
      fb.style.color = '#dc2626';
      fb.textContent = `✗ Correct answer: ${item.opts[item.ans]}. ${item.exp}`;
    }
  });
  const topic = document.getElementById('quizTopic').value.trim();
  document.getElementById('quizScoreBadge').textContent = `Score: ${score}/${currentQuiz.length}`;
  state.quizHistory.unshift({ topic, score, total: currentQuiz.length, date: new Date().toISOString().slice(0, 10) });
  saveState();
  renderQuizHistory();
  renderDashboard();
  triggerZapier('Quiz Completed', { topic, score, total: currentQuiz.length });
};

function renderQuizHistory() {
  document.getElementById('quizHistoryList').innerHTML = state.quizHistory.slice(0, 5).map(h => `
    <div class="history-item">
      <div><strong>${h.topic}</strong><div class="muted">${h.date}</div></div>
      <span class="badge badge-green">${h.score}/${h.total}</span>
    </div>
  `).join('');
}

// ── AI Study Chatbot ──
function smartTutorFallback(q) {
  const lower = q.toLowerCase();
  if (lower.includes('binary') || lower.includes('search')) {
    return 'Binary Search divides a sorted list in half each step — O(log n) time — so finding an item in 1,000 elements takes at most ~10 comparisons. Linear Search checks elements one by one in O(n) time and works on unsorted lists too.';
  }
  if (lower.includes('zapier')) {
    return 'Zapier connects apps using a Trigger → Action workflow:\n1. Trigger: Event that starts the Zap (e.g., New Row in Google Sheets).\n2. Action: Task executed automatically (e.g., Send Confirmation Email via Gmail).';
  }
  if (lower.includes('ml') || lower.includes('machine learning') || lower.includes('deep learning') || lower.includes('artificial intelligence')) {
    return 'Artificial Intelligence vs Machine Learning vs Deep Learning:\n1. Artificial Intelligence (AI): Broad field of building smart systems that mimic human intelligence.\n2. Machine Learning (ML): Subset of AI where algorithms learn patterns from data without explicit hard-coding.\n3. Deep Learning (DL): Subset of ML using multi-layered neural networks for images, speech, and text.';
  }
  if (lower.includes('int') && lower.includes('float')) {
    return 'Difference between int and float:\n• int: Stores whole numbers without decimals (e.g., 5, -12, 100). Usually 4 bytes, exact arithmetic.\n• float: Stores decimal / fractional numbers (e.g., 3.14, -0.5). Uses IEEE 754 floating-point format (~6–7 digits precision).';
  }
  if (lower.includes('stack') && lower.includes('queue')) {
    return 'Stack vs Queue:\n• Stack: LIFO (Last In, First Out) — push/pop from one end (like a stack of plates).\n• Queue: FIFO (First In, First Out) — enqueue at rear, dequeue from front (like a ticket line).';
  }
  if (lower.includes('array') && lower.includes('linked')) {
    return 'Array vs Linked List:\n• Array: Contiguous memory, fixed size, O(1) random access by index.\n• Linked List: Dynamic size using nodes + pointers, O(1) insertion/deletion at head, O(n) access.';
  }
  if (lower.includes('pointer')) {
    return 'A pointer is a variable that stores the memory address of another variable (e.g., int *p = &x;). It enables dynamic memory allocation, call-by-reference, and linked data structures.';
  }
  if (lower.includes('trig')) {
    return 'Trigonometry Basics:\n• sin²θ + cos²θ = 1\n• tan(θ) = sin(θ) / cos(θ)\n• sin(30°)=1/2, cos(30°)=√3/2, tan(45°)=1.';
  }
  if (lower.includes('prompt') || lower.includes('framework')) {
    return 'Structured Prompt Engineering Framework:\n• Role: Who the AI acts as (e.g., B.Tech Tutor)\n• Context: Background info & syllabus\n• Task: Exact action required\n• Format: Table, bullets, or schedule\n• Constraints: Word limit, difficulty, or tone.';
  }
  if (lower.includes('tip') || lower.includes('exam') || lower.includes('revision')) {
    return 'Top 5 Exam Revision Tips:\n1. Use 25-min Pomodoro focus blocks (built into StudyMate!).\n2. Prioritise High-weight topics with earliest exam dates.\n3. Practice active recall using the AI Quiz Generator.\n4. Review weak topics before sleep.\n5. Keep your last day strictly for formula & summary sheets.';
  }
  return `Great question! Here is a structured study approach for "${q}":\n• Break the topic into 3 core sub-concepts.\n• Practice 2 worked examples and test yourself with a 5-question quiz.\n• Tip: Add your free Gemini API key in "Zapier & Settings" for full live LLM explanations on any topic!`;
}

function renderChat() {
  const box = document.getElementById('chatMessages');
  box.innerHTML = state.chatHistory.map(m => `<div class="msg ${m.sender}">${m.text}</div>`).join('');
  box.scrollTop = box.scrollHeight;
}

window.sendQuickPrompt = function(text) {
  document.getElementById('chatInput').value = text;
  document.getElementById('chatForm').dispatchEvent(new Event('submit'));
};

const clearChatBtn = document.getElementById('clearChatBtn');
if (clearChatBtn) {
  clearChatBtn.addEventListener('click', () => {
    state.chatHistory = [
      { sender: 'bot', text: 'Hi there! I am StudyMate AI Tutor. Ask me any concept, study strategy, or syllabus doubt — or generate a personalised timetable anytime.' }
    ];
    saveState();
    renderChat();
    showToast('✓ Chat cleared!');
  });
}

document.getElementById('chatForm').addEventListener('submit', async e => {
  e.preventDefault();
  const input = document.getElementById('chatInput');
  const q = input.value.trim();
  if (!q) return;
  input.value = '';
  state.chatHistory.push({ sender: 'user', text: q });
  renderChat();

  let aiReply = await callGemini(`You are StudyMate AI, a helpful B.Tech study tutor. Give a clear, concise answer to: ${q}`);
  if (!aiReply) {
    aiReply = await callFreeLiveAI(`You are StudyMate AI, a concise student study tutor. Answer clearly in 3-5 short sentences: ${q}`);
  }
  if (!aiReply) {
    aiReply = await callWikipediaFallback(q);
  }
  state.chatHistory.push({ sender: 'bot', text: aiReply || smartTutorFallback(q) });
  saveState();
  renderChat();
});

// ── Dashboard & Chart ──
function renderDashboard() {
  const pct = calcOverallProgress();
  document.getElementById('statSyllabus').textContent = `${pct}%`;

  const pending = state.tasks.filter(t => !t.done).length;
  document.getElementById('statTasks').textContent = pending;

  const sortedExams = [...state.subjects].sort((a, b) => a.examDate.localeCompare(b.examDate));
  document.getElementById('statNextExam').textContent = sortedExams.length ? `Next exam: ${sortedExams[0].examDate}` : 'No exams added';

  const totalQ = state.quizHistory.reduce((acc, x) => acc + x.total, 0);
  const totalS = state.quizHistory.reduce((acc, x) => acc + x.score, 0);
  const avg = totalQ ? Math.round((totalS / totalQ) * 100) : 0;
  document.getElementById('statQuizAvg').textContent = `${avg}%`;
  document.getElementById('statQuizCount').textContent = `${state.quizHistory.length} quizzes taken`;

  const hrs = state.weeklyHours.reduce((a, b) => a + b, 0);
  document.getElementById('statHours').textContent = `${hrs.toFixed(1)} hrs`;

  // Subject bars
  const barsEl = document.getElementById('dashboardSubjectBars');
  barsEl.innerHTML = state.subjects.length
    ? state.subjects.map(s => {
        const spct = s.topics.length ? Math.round((s.completedTopics.length / s.topics.length) * 100) : 0;
        return `
          <div class="bar-row">
            <div class="bar-meta"><span>${s.name}</span><span>${spct}%</span></div>
            <div class="bar-track"><div class="bar-fill" style="width:${spct}%"></div></div>
          </div>
        `;
      }).join('')
    : '<p class="muted">No subjects added yet. Go to <strong>AI Timetable Generator</strong> to add your syllabus, or click <strong>✨ Load Demo Data</strong> above.</p>';

  // Today plan preview
  if (!state.timetable.length && state.subjects.length) state.timetable = buildSmartTimetable(4, '17:00');
  const today = state.timetable[0];
  document.getElementById('dashboardTodayPlan').innerHTML = today
    ? today.slots.map(s => `
        <div class="slot-item">
          <div><strong>${s.subject}</strong> — ${s.topic} <span class="muted">(${s.focus})</span></div>
          <span class="badge">${s.time}</span>
        </div>`).join('')
    : '<p class="muted">Add subjects in AI Timetable Generator to see today’s AI-recommended study slots.</p>';

  drawWeeklyChart();
}

function drawWeeklyChart() {
  const canvas = document.getElementById('hoursChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const maxVal = Math.max(5, ...state.weeklyHours);
  const chartH = 165;
  const baseY = 195;
  const barW = 42;
  const gap = 26;
  const startX = 40;

  ctx.strokeStyle = '#e5e7eb';
  ctx.beginPath();
  ctx.moveTo(25, baseY);
  ctx.lineTo(500, baseY);
  ctx.stroke();

  state.weeklyHours.forEach((val, i) => {
    const h = (val / maxVal) * chartH;
    const x = startX + i * (barW + gap);
    const y = baseY - h;

    ctx.fillStyle = '#4f46e5';
    ctx.fillRect(x, y, barW, h);

    ctx.fillStyle = document.body.classList.contains('dark') ? '#f1f5f9' : '#111827';
    ctx.font = '11px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${val}h`, x + barW / 2, y - 6);

    ctx.fillStyle = document.body.classList.contains('dark') ? '#94a3b8' : '#64748b';
    ctx.fillText(labels[i], x + barW / 2, baseY + 18);
  });
}

// ── Settings & Zapier ──
function renderSyncLogs() {
  document.getElementById('syncLogList').innerHTML = state.syncLogs.map(l => `
    <div class="history-item">
      <div><strong>${l.action}</strong><div class="muted">${l.time}</div></div>
      <span class="badge">${l.status}</span>
    </div>
  `).join('');
}

document.getElementById('saveSettingsBtn').addEventListener('click', () => {
  state.geminiApiKey = document.getElementById('geminiApiKey').value.trim();
  state.zapierWebhookUrl = document.getElementById('zapierWebhookUrl').value.trim();
  saveState();
  document.getElementById('aiModeLabel').textContent = state.geminiApiKey ? 'Gemini AI + Smart Engine' : 'Smart AI Engine Active';
  showToast('✓ Configuration saved locally!');
});

document.getElementById('testWebhookBtn').addEventListener('click', async () => {
  await triggerZapier('Manual Test Ping from StudyMate AI', { student: 'Team StudyMate AI' });
  showToast('✓ Test automation event logged & sent!');
});

// ── Init ──
(function init() {
  document.getElementById('geminiApiKey').value = state.geminiApiKey || '';
  document.getElementById('zapierWebhookUrl').value = state.zapierWebhookUrl || '';
  document.getElementById('aiModeLabel').textContent = state.geminiApiKey ? 'Gemini AI + Smart Engine' : 'Smart AI Engine Active';
  renderSubjects();
  renderTimetable();
  renderTasks();
  renderProgress();
  renderQuizHistory();
  renderChat();
  renderSyncLogs();
  renderDashboard();

  const urlTab = new URLSearchParams(window.location.search).get('tab');
  if (urlTab && tabMeta[urlTab]) {
    if (urlTab === 'quiz') {
      currentQuiz = builtInQuizBank.slice(0, 4);
      renderQuiz();
    }
    const landing = document.getElementById('landingScreen');
    if (landing) landing.classList.add('hidden');
    switchTab(urlTab);
  }
})();

// ── Landing Screen Controls ──
window.enterApp = function(tabId = 'dashboard') {
  const landing = document.getElementById('landingScreen');
  if (landing) landing.classList.add('hidden');
  switchTab(tabId);
};

const launchBtn = document.getElementById('launchAppBtn');
if (launchBtn) launchBtn.addEventListener('click', () => enterApp('dashboard'));

const replayBtn = document.getElementById('replayIntroBtn');
if (replayBtn) {
  replayBtn.addEventListener('click', () => {
    const landing = document.getElementById('landingScreen');
    if (landing) landing.classList.remove('hidden');
  });
}

// ── Demo Data & Reset Controls ──
function refreshAllViews() {
  renderSubjects();
  renderTimetable();
  renderTasks();
  renderProgress();
  renderQuizHistory();
  renderChat();
  renderSyncLogs();
  renderDashboard();
}

const loadDemoBtn = document.getElementById('loadDemoBtn');
if (loadDemoBtn) {
  loadDemoBtn.addEventListener('click', () => {
    state = {
      ...structuredClone(demoSampleState),
      geminiApiKey: state.geminiApiKey,
      zapierWebhookUrl: state.zapierWebhookUrl
    };
    saveState();
    refreshAllViews();
    showToast('✓ Sample B.Tech demo data loaded!');
  });
}

const resetDataBtn = document.getElementById('resetDataBtn');
if (resetDataBtn) {
  resetDataBtn.addEventListener('click', () => {
    state = {
      ...structuredClone(defaultState),
      geminiApiKey: state.geminiApiKey,
      zapierWebhookUrl: state.zapierWebhookUrl
    };
    saveState();
    refreshAllViews();
    showToast('✓ Workspace reset to 0% fresh start!');
  });
}
