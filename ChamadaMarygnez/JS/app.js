// Sistema de Chamada em Tempo Real - E.E. Marygnez Franzolin
// Estrutura modular em JS/CSS/IMG + Firebase Firestore em tempo real

const STORAGE_KEY = "marygnez_chamada_v2";
const FIREBASE_CFG_KEY = "marygnez_firebase_config_v1";

const ROOMS = [
  { id: "1A", name: "1º Ano A", grade: 1, section: "A", shift: "Manhã", defaultTeacher: "Profª 1º A" },
  { id: "2A", name: "2º Ano A", grade: 2, section: "A", shift: "Manhã", defaultTeacher: "Profª 2º A" },
  { id: "3A", name: "3º Ano A", grade: 3, section: "A", shift: "Manhã", defaultTeacher: "Profª 3º A" },
  { id: "4A", name: "4º Ano A", grade: 4, section: "A", shift: "Manhã", defaultTeacher: "Profª 4º A" },
  { id: "5A", name: "5º Ano A", grade: 5, section: "A", shift: "Manhã", defaultTeacher: "Profª 5º A" },
  { id: "1B", name: "1º Ano B", grade: 1, section: "B", shift: "Tarde", defaultTeacher: "Profª 1º B" },
  { id: "2B", name: "2º Ano B", grade: 2, section: "B", shift: "Tarde", defaultTeacher: "Profª 2º B" },
  { id: "3B", name: "3º Ano B", grade: 3, section: "B", shift: "Tarde", defaultTeacher: "Profª 3º B" },
  { id: "4B", name: "4º Ano B", grade: 4, section: "B", shift: "Tarde", defaultTeacher: "Profª 4º B" },
  { id: "5B", name: "5º Ano B", grade: 5, section: "B", shift: "Tarde", defaultTeacher: "Profª 5º B" },
];

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateBR(isoDate) {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

function getWeekdayLabel(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const names = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
  return names[dt.getDay()];
}

function isMonToWed(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const day = new Date(y, m - 1, d).getDay();
  return day >= 1 && day <= 3;
}

function makeStudent(id, name, lateEntry = false) {
  return {
    id,
    name: name.trim(),
    lateEntry: Boolean(lateEntry),
    status: "ativo", // "ativo" | "transferido"
    transferredDate: null,
  };
}

function createInitialState() {
  const studentsByRoom = {};
  const sampleNames = {
    "1A": ["Ana Clara Souza", "Bernardo Lima", "Caio Henrique", "Davi Lucca", "Esther Oliveira"],
    "2A": ["Alice Ferreira", "Arthur Gabriel", "Beatriz Costa", "Enzo Gabriel", "Helena Martins"],
    "3A": ["Agatha Vitória", "Benjamin Alves", "Cecília Rocha", "Gabrielly Silva", "Heitor Mendes"],
    "4A": ["Antonella Gomes", "Daniel Santos", "Emanuelly Dias", "Gustavo Ramos", "Isabella Nunes"],
    "5A": ["Allana Pereira", "Cauã Felipe", "Eduarda Melo", "Guilherme Araújo", "Larissa Barbosa"],
    "1B": ["Amanda Ribeiro", "Breno Cardoso", "Camila Monteiro", "Diego Teixeira", "Giovanna Vieira"],
    "2B": ["Ana Júlia Carvalho", "Bryan Macedo", "Clara Sophia", "Felipe Augusto", "Lívia Moura"],
    "3B": ["Bárbara Cristina", "Davi Lucas", "Heloísa Lima", "João Pedro", "Maria Eduarda"],
    "4B": ["Alícia Vitória", "Enzo Miguel", "Isadora Campos", "Kevin Souza", "Lorena Freitas"],
    "5B": ["Ana Beatriz", "Arthur Miguel", "Clara Helena", "Lucas Gabriel", "Sophia Vitória"],
  };

  ROOMS.forEach((r) => {
    const names = sampleNames[r.id] || ["Aluno 1", "Aluno 2", "Aluno 3"];
    studentsByRoom[r.id] = names.map((n, idx) => makeStudent(`${r.id}-init-${idx + 1}`, n, false));
  });

  return {
    updatedAt: Date.now(),
    staff: {
      inspectors: ["Letícia", "Inspetora 2"],
      teachers: Object.fromEntries(ROOMS.map((r) => [r.id, r.defaultTeacher])),
      peTeachers: [
        { id: "PE1", name: "Prof. Ed. Física 1", roomIds: ["1A", "2A", "3A", "1B", "2B"] },
        { id: "PE2", name: "Prof. Ed. Física 2", roomIds: ["4A", "5A", "3B", "4B", "5B"] },
      ],
    },
    studentsByRoom,
    // attendanceByDate[dateISO][roomId][studentId] = { status: "presente"|"falta"|"atestado", certNote: "" }
    attendanceByDate: {},
  };
}

let state = loadLocalState();
let currentDate = getTodayISO();
let roleType = "inspector"; // "inspector" | "teacher" | "pe"
let selectedUser = "Letícia";
let selectedRoomId = "1A";
let activeModalTab = "students";
let firestoreDb = null;
let unsubscribeFirestore = null;

function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return normalizeState(parsed);
    }
  } catch (err) {
    console.warn("Erro ao ler estado local:", err);
  }
  return createInitialState();
}

function normalizeState(raw) {
  const base = createInitialState();
  const merged = {
    ...base,
    ...raw,
    staff: {
      ...base.staff,
      ...(raw.staff || {}),
      teachers: { ...base.staff.teachers, ...((raw.staff && raw.staff.teachers) || {}) },
      peTeachers: (raw.staff && Array.isArray(raw.staff.peTeachers) && raw.staff.peTeachers.length === 2)
        ? raw.staff.peTeachers
        : base.staff.peTeachers,
    },
    studentsByRoom: { ...base.studentsByRoom, ...(raw.studentsByRoom || {}) },
    attendanceByDate: raw.attendanceByDate || {},
  };

  ROOMS.forEach((r) => {
    const list = Array.isArray(merged.studentsByRoom[r.id]) ? merged.studentsByRoom[r.id] : [];
    merged.studentsByRoom[r.id] = list.map((s, i) => ({
      id: s.id || `${r.id}-${i + 1}`,
      name: (s.name || "").trim(),
      lateEntry: Boolean(s.lateEntry),
      status: s.status === "transferido" ? "transferido" : "ativo",
      transferredDate: s.transferredDate || null,
    })).filter((s) => s.name.length > 0);
  });

  return merged;
}

function saveLocalState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn("Erro ao salvar localmente:", err);
  }
}

async function persistState(shouldPushCloud = true) {
  state.updatedAt = Date.now();
  saveLocalState();
  if (shouldPushCloud && firestoreDb) {
    try {
      const { doc, setDoc } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");
      await setDoc(doc(firestoreDb, "marygnez_school", "main_state"), state, { merge: false });
    } catch (err) {
      console.error("Erro ao sincronizar com Firestore:", err);
      showToast("Salvo no aparelho; verifique conexão com Firestore.");
    }
  }
}

function getOrderedStudents(roomId) {
  const list = state.studentsByRoom[roomId] || [];
  // Regra solicitada:
  // 1) Alunos iniciais/normais (lateEntry === false) mantêm sua ordem de cadastro (não forçados em A-Z geral).
  // 2) Alunos que entraram depois do começo do ano ou foram transferidos para a escola (lateEntry === true)
  //    vão para o final da lista, independentemente da inicial do nome.
  const regular = list.filter((s) => !s.lateEntry);
  const late = list.filter((s) => s.lateEntry);
  return [...regular, ...late];
}

function getStudentAttendance(dateISO, roomId, studentId) {
  const dayMap = state.attendanceByDate[dateISO];
  if (!dayMap || !dayMap[roomId] || !dayMap[roomId][studentId]) {
    return { status: "presente", certNote: "" };
  }
  const item = dayMap[roomId][studentId];
  return {
    status: item.status || "presente",
    certNote: item.certNote || "",
  };
}

function setStudentAttendance(dateISO, roomId, studentId, status, certNote) {
  if (!state.attendanceByDate[dateISO]) state.attendanceByDate[dateISO] = {};
  if (!state.attendanceByDate[dateISO][roomId]) state.attendanceByDate[dateISO][roomId] = {};
  const prev = state.attendanceByDate[dateISO][roomId][studentId] || { status: "presente", certNote: "" };
  state.attendanceByDate[dateISO][roomId][studentId] = {
    status,
    certNote: certNote !== undefined ? certNote : prev.certNote,
  };
  persistState(true);
  render();
}

function toggleStudentTransferred(roomId, studentId) {
  const list = state.studentsByRoom[roomId] || [];
  const student = list.find((s) => s.id === studentId);
  if (!student) return;

  if (student.status === "transferido") {
    student.status = "ativo";
    student.transferredDate = null;
    showToast(`${student.name} reativado na turma.`);
  } else {
    student.status = "transferido";
    student.transferredDate = currentDate;
    showToast(`${student.name} marcado como Transferido. Não será cobrado nas chamadas.`);
  }
  persistState(true);
  render();
}

function addStudentToRoom(roomId, name, isLateEntry) {
  const cleanName = (name || "").trim();
  if (!cleanName) return;
  if (!state.studentsByRoom[roomId]) state.studentsByRoom[roomId] = [];
  const newStudent = makeStudent(
    `${roomId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    cleanName,
    Boolean(isLateEntry)
  );
  state.studentsByRoom[roomId].push(newStudent);
  persistState(true);
  render();
  renderModalBody();
  showToast(isLateEntry ? `${cleanName} adicionado ao final da lista (entrada posterior/transferência).` : `${cleanName} adicionado à turma.`);
}

function markAllPresent(roomId) {
  const students = getOrderedStudents(roomId);
  if (!state.attendanceByDate[currentDate]) state.attendanceByDate[currentDate] = {};
  if (!state.attendanceByDate[currentDate][roomId]) state.attendanceByDate[currentDate][roomId] = {};

  students.forEach((st) => {
    if (st.status === "transferido") return;
    const current = state.attendanceByDate[currentDate][roomId][st.id];
    // Preserva atestado caso já esteja lançado
    if (!current || current.status !== "atestado") {
      state.attendanceByDate[currentDate][roomId][st.id] = {
        status: "presente",
        certNote: current ? current.certNote : "",
      };
    }
  });
  persistState(true);
  render();
  showToast("Todos os alunos ativos marcados como Presentes.");
}

function getVisibleRooms() {
  if (roleType === "inspector") {
    return ROOMS;
  }
  if (roleType === "teacher") {
    const match = ROOMS.find((r) => state.staff.teachers[r.id] === selectedUser);
    return match ? [match] : [ROOMS[0]];
  }
  if (roleType === "pe") {
    const pe = state.staff.peTeachers.find((p) => p.name === selectedUser) || state.staff.peTeachers[0];
    return ROOMS.filter((r) => pe.roomIds.includes(r.id));
  }
  return ROOMS;
}

function computeSummary() {
  let activeTotal = 0;
  let presentCount = 0;
  let absentCount = 0;
  let certCount = 0;
  let transferredCount = 0;
  const absences = [];
  const certificates = [];

  ROOMS.forEach((room) => {
    const students = getOrderedStudents(room.id);
    students.forEach((st) => {
      if (st.status === "transferido") {
        transferredCount += 1;
        return;
      }
      activeTotal += 1;
      const att = getStudentAttendance(currentDate, room.id, st.id);
      if (att.status === "falta") {
        absentCount += 1;
        absences.push({ room: room.name, shift: room.shift, name: st.name });
      } else if (att.status === "atestado") {
        certCount += 1;
        certificates.push({ room: room.name, shift: room.shift, name: st.name, note: att.certNote });
      } else {
        presentCount += 1;
      }
    });
  });

  return { activeTotal, presentCount, absentCount, certCount, transferredCount, absences, certificates };
}

function copySummaryText() {
  const sum = computeSummary();
  const lines = [
    `*CHAMADA - E.E. MARYGNEZ FRANZOLIN*`,
    `Data: ${formatDateBR(currentDate)} (${getWeekdayLabel(currentDate)})`,
    `Alunos ativos: ${sum.activeTotal} | Presentes: ${sum.presentCount} | Faltas: ${sum.absentCount} | Atestados: ${sum.certCount} | Transferidos: ${sum.transferredCount}`,
    ``,
    `*FALTAS (${sum.absences.length}):*`,
    ...(sum.absences.length ? sum.absences.map((a) => `• ${a.name} (${a.room} - ${a.shift})`) : ["• Nenhuma falta registrada"]),
    ``,
    `*ATESTADOS (${sum.certificates.length}):*`,
    ...(sum.certificates.length
      ? sum.certificates.map((c) => `• ${c.name} (${c.room} - ${c.shift})${c.note ? ` — ${c.note}` : ""}`)
      : ["• Nenhum atestado registrado"]),
  ];

  const text = lines.join("
");
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast("Resumo copiado para a área de transferência!"));
  } else {
    showToast("Resumo gerado no console.");
    console.log(text);
  }
}

function render() {
  const dateInput = document.getElementById("dateInput");
  if (dateInput && dateInput.value !== currentDate) {
    dateInput.value = currentDate;
  }

  populateUserSelect();

  const visibleRooms = getVisibleRooms();
  if (!visibleRooms.some((r) => r.id === selectedRoomId)) {
    selectedRoomId = visibleRooms[0] ? visibleRooms[0].id : "1A";
  }

  renderBanner();
  renderStats();
  renderRoomsGrid(visibleRooms);
  renderActiveRoom();
}

function populateUserSelect() {
  const userSelect = document.getElementById("userSelect");
  if (!userSelect) return;

  let options = [];
  if (roleType === "inspector") {
    options = state.staff.inspectors.map((name) => ({ value: name, label: `Inspetora: ${name}` }));
  } else if (roleType === "teacher") {
    options = ROOMS.map((r) => {
      const tName = state.staff.teachers[r.id] || r.defaultTeacher;
      return { value: tName, label: `${tName} (${r.name} - ${r.shift})` };
    });
  } else if (roleType === "pe") {
    options = state.staff.peTeachers.map((p) => ({ value: p.name, label: `${p.name} (Seg a Qua)` }));
  }

  userSelect.innerHTML = options.map((o) => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`).join("");
  if (options.some((o) => o.value === selectedUser)) {
    userSelect.value = selectedUser;
  } else if (options[0]) {
    selectedUser = options[0].value;
    userSelect.value = selectedUser;
  }
}

function renderBanner() {
  const bannerEl = document.getElementById("statusBanner");
  if (!bannerEl) return;

  const today = getTodayISO();
  const isPast = currentDate < today;
  const isFuture = currentDate > today;
  const peDayWarning = roleType === "pe" && !isMonToWed(currentDate);

  const parts = [];
  if (isPast) {
    parts.push(`<strong>Dia anterior (${formatDateBR(currentDate)}):</strong> você está visualizando ou editando o registro de uma data passada.`);
  } else if (isFuture) {
    parts.push(`<strong>Data futura (${formatDateBR(currentDate)}):</strong> confira se esta é a data desejada.`);
  } else {
    parts.push(`<strong>Hoje (${formatDateBR(currentDate)} — ${getWeekdayLabel(currentDate)}):</strong> chamada do dia aberta.`);
  }

  if (peDayWarning) {
    parts.push(`<em>Atenção:</em> as aulas de Educação Física são de segunda a quarta-feira (${getWeekdayLabel(currentDate)}).`);
  }

  bannerEl.className = isPast || peDayWarning ? "banner" : "banner info";
  bannerEl.innerHTML = `
    <div>${parts.join(" ")}</div>
    ${isPast ? `<button class="btn btn-sm btn-primary" id="btnBackToday">Voltar para Hoje</button>` : ""}
  `;

  const btnBackToday = document.getElementById("btnBackToday");
  if (btnBackToday) {
    btnBackToday.addEventListener("click", () => {
      currentDate = getTodayISO();
      render();
    });
  }
}

function renderStats() {
  const statsEl = document.getElementById("statsGrid");
  if (!statsEl) return;
  const sum = computeSummary();

  statsEl.innerHTML = `
    <div class="stat-card">
      <div class="stat-label">Alunos Ativos</div>
      <div class="stat-value">${sum.activeTotal}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Presentes</div>
      <div class="stat-value ok">${sum.presentCount}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Faltas</div>
      <div class="stat-value absent">${sum.absentCount}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Com Atestado</div>
      <div class="stat-value cert">${sum.certCount}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Transferidos</div>
      <div class="stat-value transfer">${sum.transferredCount}</div>
    </div>
  `;
}

function renderRoomsGrid(visibleRooms) {
  const gridEl = document.getElementById("roomsGrid");
  if (!gridEl) return;

  gridEl.innerHTML = visibleRooms.map((room) => {
    const activeStudents = getOrderedStudents(room.id).filter((s) => s.status !== "transferido");
    let present = 0;
    let absent = 0;
    let cert = 0;
    activeStudents.forEach((st) => {
      const att = getStudentAttendance(currentDate, room.id, st.id);
      if (att.status === "falta") absent += 1;
      else if (att.status === "atestado") cert += 1;
      else present += 1;
    });

    const isSelected = room.id === selectedRoomId;
    const shiftBadge = room.shift === "Manhã"
      ? `<span class="badge badge-morning">Manhã</span>`
      : `<span class="badge badge-afternoon">Tarde</span>`;

    return `
      <button type="button" class="room-card ${isSelected ? "active" : ""}" data-room-id="${room.id}">
        <div class="room-card-top">
          <span class="room-name">${escapeHtml(room.name)}</span>
          ${shiftBadge}
        </div>
        <div class="panel-meta">${escapeHtml(state.staff.teachers[room.id] || room.defaultTeacher)}</div>
        <div class="panel-meta" style="margin-top:6px;">
          Ativos: <strong>${activeStudents.length}</strong> · P: <strong>${present}</strong> · F: <strong>${absent}</strong> · At: <strong>${cert}</strong>
        </div>
      </button>
    `;
  }).join("");

  gridEl.querySelectorAll(".room-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedRoomId = btn.getAttribute("data-room-id");
      render();
    });
  });
}

function renderActiveRoom() {
  const titleEl = document.getElementById("activeRoomTitle");
  const metaEl = document.getElementById("activeRoomMeta");
  const listEl = document.getElementById("studentList");
  const btnMarkAll = document.getElementById("btnMarkAllPresent");

  const room = ROOMS.find((r) => r.id === selectedRoomId) || ROOMS[0];
  const ordered = getOrderedStudents(room.id);
  const activeCount = ordered.filter((s) => s.status !== "transferido").length;
  const transferCount = ordered.filter((s) => s.status === "transferido").length;

  if (titleEl) {
    titleEl.textContent = `${room.name} (${room.shift}) — ${formatDateBR(currentDate)}`;
  }
  if (metaEl) {
    const teacher = state.staff.teachers[room.id] || room.defaultTeacher;
    metaEl.textContent = `${teacher} · ${activeCount} aluno(s) na chamada · ${transferCount} transferido(s) · Entradas posteriores vão para o final`;
  }
  if (btnMarkAll) {
    btnMarkAll.onclick = () => markAllPresent(room.id);
  }
  if (!listEl) return;

  if (!ordered.length) {
    listEl.innerHTML = `<div class="panel-meta">Nenhum aluno cadastrado nesta sala. Clique em "Gerenciar Turmas / Alunos" para adicionar.</div>`;
    return;
  }

  let activeIndex = 0;
  listEl.innerHTML = ordered.map((st) => {
    const isTransferred = st.status === "transferido";
    const indexLabel = isTransferred ? "TR" : String(++activeIndex);
    const att = getStudentAttendance(currentDate, room.id, st.id);

    const lateBadge = st.lateEntry
      ? `<span class="badge badge-late">Entrada posterior / Final da lista</span>`
      : "";

    const transferBadge = isTransferred
      ? `<span class="badge" style="background:#e2e8f0;color:#334155;margin-left:6px;">Transferido${st.transferredDate ? ` (${formatDateBR(st.transferredDate)})` : ""}</span>`
      : "";

    const statusControls = isTransferred
      ? `<span class="panel-meta">Aluno transferido — dispensado da chamada diária.</span>`
      : `
        <button type="button" class="status-btn ${att.status === "presente" ? "active-presente" : ""}" data-st-id="${st.id}" data-status="presente">Presente</button>
        <button type="button" class="status-btn ${att.status === "falta" ? "active-falta" : ""}" data-st-id="${st.id}" data-status="falta">Falta</button>
        <button type="button" class="status-btn ${att.status === "atestado" ? "active-atestado" : ""}" data-st-id="${st.id}" data-status="atestado">Atestado</button>
      `;

    const transferBtnLabel = isTransferred ? "Reativar aluno" : "Marcar Transferido";
    const transferBtnClass = isTransferred ? "status-btn active-transferido" : "status-btn";

    const certRow = (!isTransferred && att.status === "atestado")
      ? `
        <div class="cert-note">
          <span class="badge" style="background:var(--cert-bg);color:var(--cert);">Atestado</span>
          <input type="text" class="cert-note-input" data-st-id="${st.id}" value="${escapeHtml(att.certNote)}" placeholder="Observação do atestado (ex.: atestado médico 1 dia, declaração...)" />
        </div>
      `
      : "";

    return `
      <div class="student-row ${isTransferred ? "is-transferred" : ""}">
        <div class="student-info">
          <div class="student-num">${escapeHtml(indexLabel)}</div>
          <div class="student-name-wrap">
            <div class="student-name">
              <span>${escapeHtml(st.name)}</span>
              ${lateBadge}
              ${transferBadge}
            </div>
            <div class="student-sub">${isTransferred ? "Não entra na contagem de faltas/presenças" : (st.lateEntry ? "Posicionado ao final da lista" : "Ordem da turma")}</div>
          </div>
        </div>
        <div class="status-group">
          ${statusControls}
          <button type="button" class="${transferBtnClass} btn-toggle-transfer" data-st-id="${st.id}">${transferBtnLabel}</button>
        </div>
        ${certRow}
      </div>
    `;
  }).join("");

  listEl.querySelectorAll(".status-btn[data-status]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const stId = btn.getAttribute("data-st-id");
      const newStatus = btn.getAttribute("data-status");
      setStudentAttendance(currentDate, room.id, stId, newStatus);
    });
  });

  listEl.querySelectorAll(".btn-toggle-transfer").forEach((btn) => {
    btn.addEventListener("click", () => {
      const stId = btn.getAttribute("data-st-id");
      toggleStudentTransferred(room.id, stId);
    });
  });

  listEl.querySelectorAll(".cert-note-input").forEach((inp) => {
    inp.addEventListener("change", () => {
      const stId = inp.getAttribute("data-st-id");
      setStudentAttendance(currentDate, room.id, stId, "atestado", inp.value);
    });
  });
}

function openModal(initialTab = "students") {
  activeModalTab = initialTab;
  const backdrop = document.getElementById("manageModal");
  if (!backdrop) return;
  backdrop.classList.add("open");
  renderModalBody();
}

function closeModal() {
  const backdrop = document.getElementById("manageModal");
  if (!backdrop) return;
  backdrop.classList.remove("open");
}

function renderModalBody() {
  const body = document.getElementById("modalBody");
  if (!body) return;

  body.innerHTML = `
    <div class="tabs">
      <button type="button" class="tab-btn ${activeModalTab === "students" ? "active" : ""}" data-tab="students">1. Alunos e Transferências</button>
      <button type="button" class="tab-btn ${activeModalTab === "staff" ? "active" : ""}" data-tab="staff">2. Professoras, Ed. Física e Inspetoras</button>
      <button type="button" class="tab-btn ${activeModalTab === "cloud" ? "active" : ""}" data-tab="cloud">3. Sincronização (Firebase)</button>
    </div>
    <div id="modalTabContent"></div>
  `;

  body.querySelectorAll(".tab-btn").forEach((b) => {
    b.addEventListener("click", () => {
      activeModalTab = b.getAttribute("data-tab");
      renderModalBody();
    });
  });

  const tabContainer = document.getElementById("modalTabContent");
  if (!tabContainer) return;

  if (activeModalTab === "students") {
    const room = ROOMS.find((r) => r.id === selectedRoomId) || ROOMS[0];
    const list = getOrderedStudents(room.id);

    tabContainer.innerHTML = `
      <div class="form-row">
        <select id="modalRoomSelect">
          ${ROOMS.map((r) => `<option value="${r.id}" ${r.id === room.id ? "selected" : ""}>${r.name} (${r.shift})</option>`).join("")}
        </select>
        <input type="text" id="newStudentName" placeholder="Nome completo do aluno" />
      </div>
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:12px;cursor:pointer;">
        <input type="checkbox" id="newStudentLateEntry" />
        <span>Entrou após o início do ano ou foi transferido para esta escola (vai para o <strong>final da lista</strong>)</span>
      </label>
      <div class="form-row">
        <button type="button" class="btn btn-primary" id="btnAddStudent">Adicionar Aluno</button>
      </div>
      <div class="panel-meta" style="margin-bottom:8px;">Lista atual da sala (${list.length} cadastrados):</div>
      <div>
        ${list.map((s) => `
          <div class="manage-item">
            <div>
              <strong>${escapeHtml(s.name)}</strong>
              ${s.lateEntry ? `<span class="badge badge-late">Final da lista</span>` : ""}
              ${s.status === "transferido" ? `<span class="badge" style="background:#e2e8f0;color:#334155;">Transferido</span>` : ""}
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-sm modal-toggle-late" data-id="${s.id}">${s.lateEntry ? "Mover p/ início" : "Mover p/ final"}</button>
              <button type="button" class="btn btn-sm modal-toggle-tr" data-id="${s.id}">${s.status === "transferido" ? "Reativar" : "Transferido"}</button>
            </div>
          </div>
        `).join("")}
      </div>
    `;

    document.getElementById("modalRoomSelect").addEventListener("change", (e) => {
      selectedRoomId = e.target.value;
      render();
      renderModalBody();
    });

    document.getElementById("btnAddStudent").addEventListener("click", () => {
      const nameInp = document.getElementById("newStudentName");
      const lateChk = document.getElementById("newStudentLateEntry");
      if (!nameInp.value.trim()) {
        showToast("Digite o nome do aluno.");
        return;
      }
      addStudentToRoom(room.id, nameInp.value, lateChk.checked);
    });

    tabContainer.querySelectorAll(".modal-toggle-late").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const st = (state.studentsByRoom[room.id] || []).find((x) => x.id === id);
        if (!st) return;
        st.lateEntry = !st.lateEntry;
        persistState(true);
        render();
        renderModalBody();
      });
    });

    tabContainer.querySelectorAll(".modal-toggle-tr").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        toggleStudentTransferred(room.id, id);
        renderModalBody();
      });
    });
  } else if (activeModalTab === "staff") {
    tabContainer.innerHTML = `
      <div class="panel-meta" style="margin-bottom:10px;">Inspetoras:</div>
      <div class="form-row">
        <input type="text" id="insp1Input" value="${escapeHtml(state.staff.inspectors[0] || "Letícia")}" placeholder="Inspetora 1" />
        <input type="text" id="insp2Input" value="${escapeHtml(state.staff.inspectors[1] || "Inspetora 2")}" placeholder="Inspetora 2" />
      </div>
      <div class="panel-meta" style="margin-bottom:8px;">Professoras das 10 salas:</div>
      ${ROOMS.map((r) => `
        <div class="manage-item">
          <span><strong>${r.name} (${r.shift})</strong></span>
          <input type="text" class="teacher-name-input" data-room="${r.id}" value="${escapeHtml(state.staff.teachers[r.id] || r.defaultTeacher)}" />
        </div>
      `).join("")}
      <div class="panel-meta" style="margin:12px 0 8px;">Professores de Educação Física (Segunda a Quarta):</div>
      ${state.staff.peTeachers.map((pe, idx) => `
        <div class="manage-item">
          <span><strong>Ed. Física ${idx + 1}</strong></span>
          <input type="text" class="pe-name-input" data-idx="${idx}" value="${escapeHtml(pe.name)}" />
        </div>
      `).join("")}
      <div style="margin-top:12px;">
        <button type="button" class="btn btn-primary" id="btnSaveStaff">Salvar Equipe</button>
      </div>
    `;

    document.getElementById("btnSaveStaff").addEventListener("click", () => {
      const i1 = document.getElementById("insp1Input").value.trim() || "Letícia";
      const i2 = document.getElementById("insp2Input").value.trim() || "Inspetora 2";
      state.staff.inspectors = [i1, i2];

      tabContainer.querySelectorAll(".teacher-name-input").forEach((inp) => {
        const rid = inp.getAttribute("data-room");
        state.staff.teachers[rid] = inp.value.trim() || ROOMS.find((x) => x.id === rid).defaultTeacher;
      });

      tabContainer.querySelectorAll(".pe-name-input").forEach((inp) => {
        const idx = Number(inp.getAttribute("data-idx"));
        if (state.staff.peTeachers[idx]) {
          state.staff.peTeachers[idx].name = inp.value.trim() || `Prof. Ed. Física ${idx + 1}`;
        }
      });

      selectedUser = i1;
      persistState(true);
      render();
      showToast("Equipe atualizada e sincronizada.");
    });
  } else if (activeModalTab === "cloud") {
    const savedCfg = localStorage.getItem(FIREBASE_CFG_KEY) || "";
    tabContainer.innerHTML = `
      <div class="panel-meta" style="margin-bottom:10px;">
        Cole abaixo o objeto JSON ou trecho <code>firebaseConfig</code> do projeto <strong>escola-marygnez-franzolin</strong> para sincronizar em tempo real entre todos os aparelhos.
      </div>
      <textarea id="firebaseCfgTextarea" rows="8" style="width:100%;font-family:monospace;font-size:12px;" placeholder='{"apiKey":"...","authDomain":"...","projectId":"escola-marygnez-franzolin",...}'>${escapeHtml(savedCfg)}</textarea>
      <div style="display:flex;gap:8px;margin-top:12px;">
        <button type="button" class="btn btn-primary" id="btnConnectFirebase">Salvar e Conectar</button>
        <button type="button" class="btn" id="btnClearFirebase">Usar Modo Local</button>
      </div>
    `;

    document.getElementById("btnConnectFirebase").addEventListener("click", async () => {
      const raw = document.getElementById("firebaseCfgTextarea").value.trim();
      const parsed = parseFirebaseConfig(raw);
      if (!parsed || !parsed.projectId) {
        showToast("Configuração inválida: verifique o firebaseConfig.");
        return;
      }
      localStorage.setItem(FIREBASE_CFG_KEY, JSON.stringify(parsed, null, 2));
      await initFirebaseSync(parsed);
    });

    document.getElementById("btnClearFirebase").addEventListener("click", () => {
      localStorage.removeItem(FIREBASE_CFG_KEY);
      if (unsubscribeFirestore) {
        unsubscribeFirestore();
        unsubscribeFirestore = null;
      }
      firestoreDb = null;
      updateSyncPill("local", "Modo Local");
      showToast("Modo local ativado.");
    });
  }
}

function parseFirebaseConfig(input) {
  if (!input) return null;
  try {
    return JSON.parse(input);
  } catch (_) {
    const match = input.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const jsonLike = match[0]
      .replace(/([a-zA-Z0-9_]+)\s*:/g, '"$1":')
      .replace(/'/g, '"')
      .replace(/,\s*}/g, "}");
    try {
      return JSON.parse(jsonLike);
    } catch (err) {
      return null;
    }
  }
}

async function initFirebaseSync(cfg) {
  try {
    const { initializeApp, getApps } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");
    const { getFirestore, doc, onSnapshot, setDoc, getDoc } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");

    const app = getApps().length ? getApps()[0] : initializeApp(cfg);
    firestoreDb = getFirestore(app);

    const docRef = doc(firestoreDb, "marygnez_school", "main_state");
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      await setDoc(docRef, state);
    }

    if (unsubscribeFirestore) unsubscribeFirestore();
    unsubscribeFirestore = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const remote = normalizeState(docSnap.data());
        if (!remote.updatedAt || remote.updatedAt >= (state.updatedAt || 0)) {
          state = remote;
          saveLocalState();
          render();
        }
      }
    });

    updateSyncPill("live", "Sincronizado ao Vivo");
    showToast("Conectado ao Firebase Firestore!");
  } catch (err) {
    console.error("Falha ao conectar Firebase:", err);
    updateSyncPill("local", "Modo Local");
    showToast("Não foi possível conectar ao Firebase agora.");
  }
}

function updateSyncPill(mode, label) {
  const pill = document.getElementById("syncPill");
  if (!pill) return;
  pill.className = `sync-pill ${mode}`;
  pill.innerHTML = `<span class="dot"></span><span>${escapeHtml(label)}</span>`;
}

function showToast(msg) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

document.addEventListener("DOMContentLoaded", () => {
  const dateInput = document.getElementById("dateInput");
  const btnPrevDay = document.getElementById("btnPrevDay");
  const btnNextDay = document.getElementById("btnNextDay");
  const roleSelect = document.getElementById("roleSelect");
  const userSelect = document.getElementById("userSelect");
  const btnCopySummary = document.getElementById("btnCopySummary");
  const btnOpenManage = document.getElementById("btnOpenManage");
  const btnCloseModal = document.getElementById("btnCloseModal");
  const manageModal = document.getElementById("manageModal");

  dateInput.value = currentDate;
  dateInput.addEventListener("change", (e) => {
    if (e.target.value) {
      currentDate = e.target.value;
      render();
    }
  });

  const shiftDate = (deltaDays) => {
    const [y, m, d] = currentDate.split("-").map(Number);
    const dt = new Date(y, m - 1, d + deltaDays);
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    const dd = String(dt.getDate()).padStart(2, "0");
    currentDate = `${yy}-${mm}-${dd}`;
    render();
  };

  btnPrevDay.addEventListener("click", () => shiftDate(-1));
  btnNextDay.addEventListener("click", () => shiftDate(1));

  roleSelect.addEventListener("change", (e) => {
    roleType = e.target.value;
    populateUserSelect();
    render();
  });

  userSelect.addEventListener("change", (e) => {
    selectedUser = e.target.value;
    render();
  });

  btnCopySummary.addEventListener("click", copySummaryText);
  btnOpenManage.addEventListener("click", () => openModal("students"));
  btnCloseModal.addEventListener("click", closeModal);
  manageModal.addEventListener("click", (e) => {
    if (e.target === manageModal) closeModal();
  });

  render();

  const savedCfg = localStorage.getItem(FIREBASE_CFG_KEY);
  if (savedCfg) {
    const parsed = parseFirebaseConfig(savedCfg);
    if (parsed && parsed.projectId) {
      initFirebaseSync(parsed);
    }
  }
});
