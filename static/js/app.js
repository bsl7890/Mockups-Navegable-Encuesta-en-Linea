/* ================== DATA ================== */
const USERS = {
  jocelyn: { name: 'Jocelyn Sepúlveda', role: 'Product Owner', initials: 'JS', pass: 'admin123', admin: true },
  benjamin: { name: 'Benjamín Santander', role: 'Scrum Master', initials: 'BS', pass: 'admin123', admin: true },
  matias: { name: 'Matías Santander', role: 'Desarrollo', initials: 'MS', pass: 'admin123', admin: true },
  usuario: { name: 'Usuario normal', role: 'Encuestado', initials: 'UN', pass: '1234', admin: false }
};

let currentUser = null;
let editingId = null;
let answeringId = null;
let currentQuestions = [];
let answeredSurveys = new Set();

// Seed data
let surveys = [
  {
    id: 1, title: 'Encuesta Clima Laboral 2026', desc: 'Evalúa el ambiente de trabajo del equipo Scrum.',
    status: 'active', anon: true, requireLogin: true, closeDate: '2026-12-31',
    createdAt: '2026-11-20',
    questions: [
      { type: 'radio', text: '¿Qué tan satisfecho estás con la plataforma?', options: ['Muy satisfecho','Satisfecho','Neutral','Insatisfecho'] },
      { type: 'radio', text: '¿Cómo calificarías la comunicación del equipo?', options: ['Excelente','Buena','Regular','Mala'] },
      { type: 'checkbox', text: '¿Qué aspectos mejorarías?', options: ['Tiempos','Comunicación','Herramientas','Capacitación'] },
      { type: 'text', text: 'Comentarios adicionales', options: [] }
    ],
    responses: [
      { answers: ['Muy satisfecho','Excelente',['Tiempos'],'Buen trabajo en general'], date: '2026-11-28' },
      { answers: ['Satisfecho','Buena',['Comunicación'],''], date: '2026-11-27' },
      { answers: ['Muy satisfecho','Excelente',[],'Todo perfecto'], date: '2026-11-26' },
      { answers: ['Neutral','Regular',['Herramientas','Capacitación'],'Falta más formación'], date: '2026-11-25' },
      { answers: ['Satisfecho','Buena',['Tiempos'],''], date: '2026-11-24' }
    ]
  },
  {
    id: 2, title: 'Sondeo de Preferencias', desc: 'Conoce las preferencias de nuestros usuarios.',
    status: 'draft', anon: true, requireLogin: false, closeDate: '',
    createdAt: '2026-11-28',
    questions: [
      { type: 'radio', text: '¿Qué dispositivo usas más?', options: ['Celular','Computador','Tablet'] },
      { type: 'text', text: '¿Qué te gustaría ver en la app?', options: [] }
    ],
    responses: []
  },
  {
    id: 3, title: 'Satisfacción del Cliente', desc: 'Encuesta de cierre del servicio 2026.',
    status: 'closed', anon: true, requireLogin: true, closeDate: '2026-11-15',
    createdAt: '2026-10-01',
    questions: [
      { type: 'radio', text: '¿Recomendarías nuestro servicio?', options: ['Sí, definitivamente','Probablemente','No'] },
      { type: 'text', text: 'Comentarios', options: [] }
    ],
    responses: [
      { answers: ['Sí, definitivamente','Muy buen servicio'], date: '2026-11-10' },
      { answers: ['Probablemente','Bueno pero mejorable'], date: '2026-11-08' }
    ]
  }
];

/* ================== LOGIN ================== */
function doLogin() {
  const userKey = document.getElementById('login-user').value;
  const pass = document.getElementById('login-pass').value;
  const errEl = document.getElementById('login-error');
  errEl.classList.add('hidden-view');

  if (!userKey) { errEl.textContent = 'Selecciona un usuario.'; errEl.classList.remove('hidden-view'); return; }
  const user = USERS[userKey];
  if (user.pass !== pass) { errEl.textContent = 'Contraseña incorrecta.'; errEl.classList.remove('hidden-view'); return; }

  currentUser = { key: userKey, ...user };
  document.getElementById('view-login').classList.add('hidden-view');
  document.getElementById('app-layout').classList.remove('hidden-view');

  document.getElementById('user-name').textContent = user.name;
  document.getElementById('user-role').textContent = user.role;
  document.getElementById('user-avatar').textContent = user.initials;

  if (!user.admin) {
    document.getElementById('admin-nav').innerHTML = `
      <button onclick="showView('answerList')" class="nav-link active" data-nav="answerList">Encuestas disponibles</button>
    `;
    showView('answerList');
  } else {
    showView('dashboard');
  }
}

function doLogout() {
  currentUser = null;
  answeredSurveys.clear();
  document.getElementById('app-layout').classList.add('hidden-view');
  document.getElementById('view-login').classList.remove('hidden-view');
  document.getElementById('login-user').value = '';
  document.getElementById('login-pass').value = '';
  document.getElementById('admin-nav').innerHTML = `
    <button onclick="showView('dashboard')" class="nav-link active" data-nav="dashboard">Encuestas</button>
    <button onclick="showView('create')" class="nav-link" data-nav="create">Nueva encuesta</button>
    <button onclick="showView('results')" class="nav-link" data-nav="results">Resultados</button>
  `;
}

/* ================== NAVIGATION ================== */
function showView(name) {
  ['dashboard','create','results','answer','answerList'].forEach(v => {
    const el = document.getElementById('view-' + v);
    if (el) el.classList.add('hidden-view');
  });

  const target = document.getElementById('view-' + name);
  if (target) {
    target.classList.remove('hidden-view');
    target.classList.remove('fade');
    void target.offsetWidth;
    target.classList.add('fade');
  }

  document.querySelectorAll('.nav-link').forEach(el => el.classList.remove('active'));
  const navBtn = document.querySelector(`.nav-link[data-nav="${name}"]`);
  if (navBtn) navBtn.classList.add('active');

  document.getElementById('sidebar').classList.remove('open');

  if (name === 'dashboard') renderSurveys();
  if (name === 'create' && !editingId) resetForm();
  if (name === 'results') renderResultsEmpty();
  if (name === 'answerList') renderAnswerList();

  window.scrollTo(0, 0);
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

/* ================== DASHBOARD ================== */
function renderSurveys() {
  const search = (document.getElementById('search-input').value || '').toLowerCase();
  const list = document.getElementById('survey-list');
  const empty = document.getElementById('empty-list');
  const filtered = surveys.filter(s => s.title.toLowerCase().includes(search));

  document.getElementById('stat-total').textContent = surveys.length;
  document.getElementById('stat-active').textContent = surveys.filter(s => s.status === 'active').length;
  document.getElementById('stat-closed').textContent = surveys.filter(s => s.status === 'closed').length;
  document.getElementById('stat-responses').textContent = surveys.reduce((a, s) => a + s.responses.length, 0);

  if (filtered.length === 0) {
    list.innerHTML = '';
    empty.classList.remove('hidden-view');
    return;
  }
  empty.classList.add('hidden-view');

  list.innerHTML = filtered.map(s => {
    const badge = s.status === 'active' ? '<span class="badge badge-active">Activa</span>'
                  : s.status === 'closed' ? '<span class="badge badge-closed">Cerrada</span>'
                  : '<span class="badge badge-draft">Borrador</span>';
    const respCount = s.responses.length;
    const qCount = s.questions.length;

    let actions = '';
    if (currentUser.admin) {
      actions += `<button onclick="openEdit(${s.id})" class="btn btn-secondary btn-sm">Editar</button>`;
      if (s.status === 'active') {
        actions += `<button onclick="toggleStatus(${s.id})" class="btn btn-danger btn-sm">Cerrar</button>`;
      } else if (s.status === 'draft' || s.status === 'closed') {
        actions += `<button onclick="toggleStatus(${s.id})" class="btn btn-success btn-sm">Activar</button>`;
      }
      actions += `<button onclick="openResults(${s.id})" class="btn btn-secondary btn-sm">Resultados</button>`;
      actions += `<button onclick="deleteSurvey(${s.id})" class="btn btn-ghost btn-sm">Eliminar</button>`;
    } else {
      if (s.status === 'active') {
        const alreadyAnswered = answeredSurveys.has(s.id);
        if (alreadyAnswered) {
          actions += `<button class="btn btn-secondary btn-sm" disabled style="opacity:0.6;cursor:not-allowed;">Respondida</button>`;
        } else {
          actions += `<button onclick="openAnswer(${s.id})" class="btn btn-primary btn-sm">Responder</button>`;
        }
      }
    }

    return `
      <div class="p-4 hover:bg-gray-50 transition">
        <div class="flex flex-col md:flex-row md:items-center gap-3">
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2 mb-1 flex-wrap">
              <h4 class="font-medium text-gray-900 truncate">${s.title}</h4>
              ${badge}
            </div>
            <p class="text-sm text-gray-500">${qCount} preguntas · ${respCount} respuestas · Creada ${s.createdAt}</p>
          </div>
          <div class="flex flex-wrap gap-2">${actions}</div>
        </div>
      </div>
    `;
  }).join('');
}

function toggleStatus(id) {
  const s = surveys.find(x => x.id === id);
  if (!s) return;
  if (s.status === 'active') {
    s.status = 'closed';
    toast('Encuesta cerrada');
  } else {
    s.status = 'active';
    toast('Encuesta activada');
  }
  renderSurveys();
}

function deleteSurvey(id) {
  if (!confirm('¿Eliminar esta encuesta? Esta acción no se puede deshacer.')) return;
  surveys = surveys.filter(s => s.id !== id);
  toast('Encuesta eliminada');
  renderSurveys();
}

/* ================== CREATE / EDIT ================== */
function resetForm() {
  editingId = null;
  document.getElementById('form-title').textContent = 'Nueva encuesta';
  document.getElementById('f-title').value = '';
  document.getElementById('f-desc').value = '';
  document.getElementById('f-anon').checked = true;
  document.getElementById('f-login').checked = true;
  document.getElementById('f-close').value = '';
  currentQuestions = [];
  renderQuestions();
}

function openEdit(id) {
  const s = surveys.find(x => x.id === id);
  if (!s) return;
  editingId = id;
  document.getElementById('form-title').textContent = 'Editar encuesta';
  document.getElementById('f-title').value = s.title;
  document.getElementById('f-desc').value = s.desc;
  document.getElementById('f-anon').checked = s.anon;
  document.getElementById('f-login').checked = s.requireLogin;
  document.getElementById('f-close').value = s.closeDate;
  currentQuestions = JSON.parse(JSON.stringify(s.questions));
  renderQuestions();
  showView('create');
}

function addQuestion() {
  currentQuestions.push({ type: 'radio', text: '', options: ['Opción 1', 'Opción 2'] });
  renderQuestions();
}

function removeQuestion(i) {
  currentQuestions.splice(i, 1);
  renderQuestions();
}

function updateQuestion(i, field, value) {
  currentQuestions[i][field] = value;
}

function addOption(qi) {
  currentQuestions[qi].options.push('Nueva opción');
  renderQuestions();
}

function removeOption(qi, oi) {
  currentQuestions[qi].options.splice(oi, 1);
  renderQuestions();
}

function updateOption(qi, oi, value) {
  currentQuestions[qi].options[oi] = value;
}

function renderQuestions() {
  document.getElementById('q-count').textContent = currentQuestions.length + ' pregunta' + (currentQuestions.length === 1 ? '' : 's');
  const list = document.getElementById('questions-list');
  if (currentQuestions.length === 0) {
    list.innerHTML = '<p class="text-sm text-gray-500 text-center py-4">Aún no hay preguntas. Agrega la primera.</p>';
    return;
  }
  list.innerHTML = currentQuestions.map((q, i) => {
    const typeLabel = q.type === 'radio' ? 'Selección única' : q.type === 'checkbox' ? 'Casillas (múltiple)' : 'Texto libre';
    let optionsHtml = '';
    if (q.type !== 'text') {
      optionsHtml = '<div class="space-y-1 mt-2">' +
        q.options.map((o, j) => `
          <div class="option-row">
            <span class="text-gray-400 text-sm">${q.type === 'radio' ? '○' : '☐'}</span>
            <input type="text" value="${escapeHtml(o)}" oninput="updateOption(${i},${j},this.value)" class="input" style="padding: 5px 8px; font-size: 13px;">
            <button onclick="removeOption(${i},${j})" class="btn btn-ghost btn-sm" title="Quitar">Quitar</button>
          </div>
        `).join('') +
        `<button onclick="addOption(${i})" class="btn btn-ghost btn-sm mt-1">+ Agregar opción</button>
        </div>`;
    }
    return `
      <div class="question-card">
        <div class="flex items-start gap-2 mb-2">
          <span class="w-6 h-6 bg-blue-100 text-blue-700 rounded flex items-center justify-center text-xs font-semibold flex-shrink-0">${i+1}</span>
          <input type="text" value="${escapeHtml(q.text)}" oninput="updateQuestion(${i},'text',this.value)" placeholder="Escribe la pregunta..." class="input flex-1" style="font-weight: 500;">
          <select onchange="updateQuestion(${i},'type',this.value); renderQuestions();" class="select" style="width: 160px; padding: 5px 8px; font-size: 13px;">
            <option value="radio" ${q.type==='radio'?'selected':''}>Selección única</option>
            <option value="checkbox" ${q.type==='checkbox'?'selected':''}>Casillas</option>
            <option value="text" ${q.type==='text'?'selected':''}>Texto libre</option>
          </select>
          <button onclick="removeQuestion(${i})" class="btn btn-ghost btn-sm" title="Eliminar">Eliminar</button>
        </div>
        <div class="ml-8">
          <p class="text-xs text-gray-500 mb-1">${typeLabel}</p>
          ${optionsHtml}
        </div>
      </div>
    `;
  }).join('');
}

function saveSurvey(status) {
  const title = document.getElementById('f-title').value.trim();
  if (!title) { toast('El título es obligatorio'); return; }
  if (currentQuestions.length === 0) { toast('Agrega al menos una pregunta'); return; }
  for (let i = 0; i < currentQuestions.length; i++) {
    if (!currentQuestions[i].text.trim()) { toast(`La pregunta ${i+1} necesita texto`); return; }
  }

  const data = {
    title,
    desc: document.getElementById('f-desc').value.trim(),
    anon: document.getElementById('f-anon').checked,
    requireLogin: document.getElementById('f-login').checked,
    closeDate: document.getElementById('f-close').value,
    questions: JSON.parse(JSON.stringify(currentQuestions))
  };

  if (editingId) {
    const s = surveys.find(x => x.id === editingId);
    Object.assign(s, data);
    s.status = status === 'active' ? 'active' : (status === 'draft' ? 'draft' : s.status);
    toast('Encuesta actualizada');
    editingId = null;
  } else {
    const newId = surveys.length > 0 ? Math.max(...surveys.map(s => s.id)) + 1 : 1;
    surveys.push({
      id: newId,
      status: status === 'active' ? 'active' : 'draft',
      createdAt: new Date().toISOString().split('T')[0],
      responses: [],
      ...data
    });
    toast('Encuesta creada');
  }
  showView('dashboard');
}

/* ================== ANSWER ================== */
function openAnswer(id) {
  const s = surveys.find(x => x.id === id);
  if (!s || s.status !== 'active') { toast('Encuesta no disponible'); return; }
  if (answeredSurveys.has(id)) { toast('Ya respondiste esta encuesta'); return; }

  answeringId = id;
  document.getElementById('ans-title').textContent = s.title;
  document.getElementById('ans-desc').textContent = s.desc || '';

  const form = document.getElementById('answer-form');
  form.innerHTML = s.questions.map((q, i) => {
    let input = '';
    if (q.type === 'radio') {
      input = '<div class="space-y-2">' + q.options.map((o, j) => `
        <label class="flex items-center gap-2 p-2 border border-gray-200 rounded hover:bg-gray-50 cursor-pointer">
          <input type="radio" name="a${i}" value="${escapeHtml(o)}" required>
          <span class="text-sm text-gray-800">${escapeHtml(o)}</span>
        </label>
      `).join('') + '</div>';
    } else if (q.type === 'checkbox') {
      input = '<div class="grid grid-cols-1 md:grid-cols-2 gap-2">' + q.options.map((o, j) => `
        <label class="flex items-center gap-2 p-2 border border-gray-200 rounded hover:bg-gray-50 cursor-pointer">
          <input type="checkbox" name="a${i}" value="${escapeHtml(o)}">
          <span class="text-sm text-gray-800">${escapeHtml(o)}</span>
        </label>
      `).join('') + '</div>';
    } else {
      input = `<textarea name="a${i}" rows="3" class="textarea" placeholder="Escribe tu respuesta..."></textarea>`;
    }
    return `
      <div>
        <label class="block text-sm font-medium text-gray-800 mb-2">${i+1}. ${escapeHtml(q.text)}</label>
        ${input}
      </div>
    `;
  }).join('') + `
    <div class="flex items-center gap-2 text-xs text-gray-500 bg-blue-50 p-3 rounded border border-blue-100">
      <span>Tus respuestas son privadas.</span> ${s.anon ? '<span>Esta encuesta es anónima.</span>' : ''}
    </div>
    <button type="submit" class="btn btn-primary w-full">Enviar respuestas</button>
  `;
  showView('answer');
}

function submitAnswer(e) {
  e.preventDefault();
  const s = surveys.find(x => x.id === answeringId);
  if (!s) return;
  if (answeredSurveys.has(s.id)) { toast('Ya respondiste esta encuesta'); return; }

  const answers = s.questions.map((q, i) => {
    if (q.type === 'radio') {
      const el = document.querySelector(`input[name="a${i}"]:checked`);
      return el ? el.value : '';
    } else if (q.type === 'checkbox') {
      return Array.from(document.querySelectorAll(`input[name="a${i}"]:checked`)).map(el => el.value);
    } else {
      return document.querySelector(`textarea[name="a${i}"]`).value;
    }
  });

  s.responses.push({ answers, date: new Date().toISOString().split('T')[0] });
  answeredSurveys.add(s.id);
  toast('Respuesta enviada correctamente');

  if (currentUser.admin) {
    showView('dashboard');
  } else {
    showView('answerList');
  }
}

function goBackFromAnswer() {
  if (currentUser.admin) showView('dashboard');
  else showView('answerList');
}

/* Answer list for normal user */
function renderAnswerList() {
  const active = surveys.filter(s => s.status === 'active');
  const grid = document.getElementById('answerList-grid');
  const empty = document.getElementById('answerList-empty');

  if (active.length === 0) {
    grid.innerHTML = '';
    empty.classList.remove('hidden-view');
    return;
  }
  empty.classList.add('hidden-view');

  grid.innerHTML = active.map(s => {
    const alreadyAnswered = answeredSurveys.has(s.id);
    return `
      <div class="card p-5 hover:border-blue-300 transition">
        <div class="flex items-center gap-2 mb-2">
          <span class="badge badge-active">Activa</span>
        </div>
        <h3 class="font-medium text-gray-900 mb-1">${s.title}</h3>
        <p class="text-sm text-gray-500 mb-4">${s.desc || 'Sin descripción'}</p>
        <p class="text-xs text-gray-500 mb-3">${s.questions.length} preguntas</p>
        ${alreadyAnswered
          ? '<button class="btn btn-secondary w-full" disabled style="opacity:0.6;cursor:not-allowed;">Respondida</button>'
          : `<button onclick="openAnswer(${s.id})" class="btn btn-primary w-full">Responder</button>`
        }
      </div>
    `;
  }).join('');
}

/* ================== RESULTS ================== */
let chartDistrib = null, chartDays = null;

function renderResultsEmpty() {
  document.getElementById('no-results').classList.remove('hidden-view');
  document.getElementById('results-content').classList.add('hidden-view');
}

function openResults(id) {
  const s = surveys.find(x => x.id === id);
  if (!s) return;

  // Cambiar a la vista de resultados primero
  showView('results');

  document.getElementById('res-subtitle').textContent = s.title + ' · ' + s.responses.length + ' respuestas';
  document.getElementById('no-results').classList.add('hidden-view');
  document.getElementById('results-content').classList.remove('hidden-view');

  document.getElementById('r-total').textContent = s.responses.length;
  document.getElementById('r-complete').textContent = s.responses.filter(r => r.answers.every(a => a !== '' && a !== null && (Array.isArray(a) ? a.length > 0 : true))).length;

  const firstRadio = s.questions.findIndex(q => q.type === 'radio');
  if (firstRadio >= 0 && s.responses.length > 0) {
    const vals = s.responses.map(r => r.answers[firstRadio]).filter(a => typeof a === 'string');
    const scoreMap = { 'Muy satisfecho': 5, 'Satisfecho': 4, 'Neutral': 3, 'Insatisfecho': 2, 'Muy insatisfecho': 1,
                       'Excelente': 5, 'Buena': 4, 'Bueno': 4, 'Regular': 3, 'Mala': 2, 'Malo': 1,
                       'Sí, definitivamente': 5, 'Probablemente': 3, 'No': 1 };
    const scores = vals.map(v => scoreMap[v] || 3);
    const avg = (scores.reduce((a,b)=>a+b,0) / scores.length).toFixed(1);
    document.getElementById('r-avg').textContent = avg + '/5';
  } else {
    document.getElementById('r-avg').textContent = '-';
  }

  const last = s.responses[s.responses.length - 1];
  document.getElementById('r-last').textContent = last ? last.date : '-';

  // Renderizar gráficos después de que la vista sea visible
  setTimeout(() => renderCharts(s), 50);

  const textQs = s.questions.map((q, i) => ({ q, i })).filter(x => x.q.type === 'text');
  const commentsList = document.getElementById('comments-list');
  const noComments = document.getElementById('no-comments');
  const allComments = [];
  s.responses.forEach(r => {
    textQs.forEach(tq => {
      const val = r.answers[tq.i];
      if (val && typeof val === 'string' && val.trim()) {
        allComments.push({ text: val, date: r.date, question: tq.q.text });
      }
    });
  });
  if (allComments.length === 0) {
    commentsList.innerHTML = '';
    noComments.classList.remove('hidden-view');
  } else {
    noComments.classList.add('hidden-view');
    commentsList.innerHTML = allComments.slice(-5).reverse().map(c => `
      <div class="p-3 bg-gray-50 rounded border border-gray-100">
        <p class="text-sm text-gray-800">"${escapeHtml(c.text)}"</p>
        <p class="text-xs text-gray-500 mt-1">${c.question} · ${c.date}</p>
      </div>
    `).join('');
  }
}

function renderCharts(s) {
  if (chartDistrib) chartDistrib.destroy();
  if (chartDays) chartDays.destroy();

  const q = s.questions[0];
  const labels = q.options.length > 0 ? q.options : ['Respuestas'];
  const counts = labels.map(opt => s.responses.filter(r => {
    const a = r.answers[0];
    return Array.isArray(a) ? a.includes(opt) : a === opt;
  }).length);

  const colors = ['#2563eb', '#3b82f6', '#60a5fa', '#93c5fd', '#bfdbfe'];

  chartDistrib = new Chart(document.getElementById('chart-distrib'), {
    type: 'doughnut',
    data: { labels, datasets: [{ data: counts, backgroundColor: colors, borderWidth: 1, borderColor: '#fff' }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { font: { size: 12 } } } }, cutout: '60%' }
  });

  const days = {};
  s.responses.forEach(r => { days[r.date] = (days[r.date] || 0) + 1; });
  const dayLabels = Object.keys(days).sort();
  const dayCounts = dayLabels.map(d => days[d]);

  chartDays = new Chart(document.getElementById('chart-days'), {
    type: 'bar',
    data: { labels: dayLabels.length ? dayLabels : ['Sin datos'], datasets: [{ label: 'Respuestas', data: dayCounts.length ? dayCounts : [0], backgroundColor: '#2563eb', borderRadius: 4 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: '#f3f4f6' } } } }
  });
}

/* ================== UTILS ================== */
function escapeHtml(s) {
  if (s == null) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
}