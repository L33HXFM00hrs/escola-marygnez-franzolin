import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
    import { 
      getAuth, 
      signInAnonymously, 
      signInWithCustomToken, 
      onAuthStateChanged 
    } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
    import { 
      getFirestore, 
      doc, 
      setDoc, 
      onSnapshot, 
      collection, 
      writeBatch 
    } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';

    // =========================================================================
    // 1. RESOLUÇÃO DA CONFIGURAÇÃO DO FIREBASE (AMBIENTE, MODAL OU MODO LOCAL)
    // =========================================================================
    const CUSTOM_CONFIG_STORAGE_KEY = 'mf_firebase_config_v1';
    const LOCAL_DB_STORAGE_KEY = 'mf_local_database_v1';
    const WHO_STORAGE_KEY = 'mf_chamada_who_v1';

    function loadCustomFirebaseConfig() {
      try {
        const raw = localStorage.getItem(CUSTOM_CONFIG_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.apiKey && parsed.projectId) {
          return parsed;
        }
      } catch (e) {}
      return null;
    }

    function resolveFirebaseConfig() {
      const customCfg = loadCustomFirebaseConfig();
      if (customCfg) {
        return { config: customCfg, source: 'custom' };
      }
      if (typeof __firebase_config !== 'undefined' && __firebase_config) {
        try {
          const envCfg = JSON.parse(__firebase_config);
          if (envCfg && envCfg.apiKey && envCfg.projectId) {
            return { config: envCfg, source: 'environment' };
          }
        } catch (e) {}
      }
      return { config: null, source: 'local' };
    }

    const resolved = resolveFirebaseConfig();
    let app = null;
    let auth = null;
    let db = null;
    let isCloudMode = false;

    if (resolved.config) {
      try {
        app = getApps().length ? getApps()[0] : initializeApp(resolved.config, 'marygnez_cloud');
        auth = getAuth(app);
        db = getFirestore(app);
        isCloudMode = true;
      } catch (err) {
        console.error('Erro ao inicializar Firebase, usando modo local:', err);
        isCloudMode = false;
      }
    }

    const appId = (resolved.config && resolved.config.projectId)
      ? `marygnez-${resolved.config.projectId}`
      : (typeof __app_id !== 'undefined' ? __app_id : 'marygnez-franzolin-app');

    // =========================================================================
    // 2. DADOS INICIAIS DA ESCOLA MARYGNEZ FRANZOLIN
    // =========================================================================
    const DEFAULT_CLASSES = [
      { id: '1A', name: '1º Ano A', period: 'Manhã', teacher: 'Profª Luciana', peTeacherId: 'pe1' },
      { id: '2A', name: '2º Ano A', period: 'Manhã', teacher: 'Profª Talita', peTeacherId: 'pe1' },
      { id: '3A', name: '3º Ano A', period: 'Manhã', teacher: 'Profª Mabel', peTeacherId: 'pe1' },
      { id: '4A', name: '4º Ano A', period: 'Manhã', teacher: 'Profª Ângela', peTeacherId: 'pe1' },
      { id: '5A', name: '5º Ano A', period: 'Manhã', teacher: 'Profª Eveli', peTeacherId: 'pe1' },
      { id: '1B', name: '1º Ano B', period: 'Tarde', teacher: 'Profª Ana', peTeacherId: 'pe2' },
      { id: '2B', name: '2º Ano B', period: 'Tarde', teacher: 'Profª Veridiana', peTeacherId: 'pe2' },
      { id: '3B', name: '3º Ano B', period: 'Tarde', teacher: 'Profª Silvana', peTeacherId: 'pe2' },
      { id: '4B', name: '4º Ano B', period: 'Tarde', teacher: 'Profª Sandra', peTeacherId: 'pe2' },
      { id: '5B', name: '5º Ano B', period: 'Tarde', teacher: 'Profª Rosângela', peTeacherId: 'pe2' },
    ];

    const DEFAULT_PE_TEACHERS = [
      { id: 'pe2', name: 'Profª Cintia (Ed. Física 2)', period: 'Tarde' },
      { id: 'pe1', name: 'Prof. Danilo (Ed. Física 1)', period: 'Manhã' },
    ];

    const DEFAULT_INSPECTORS = [
      { id: 'insp1', name: 'Letícia' },
      { id: 'insp2', name: 'Flora' },
    ];

    const DEFAULT_LEADERSHIP = [
      { id: 'dir1', name: 'Erik', roleTitle: 'Diretor' },
      { id: 'coord1', name: 'Gedivaldo', roleTitle: 'Coordenador' },
      { id: 'sec1', name: 'Fabi', roleTitle: 'Secretária' },
      { id: 'est1', name: 'Hayuri', roleTitle: 'Estagiária' },
      { id: 'est2', name: 'Mariana', roleTitle: 'Estagiária' },
    ];

    const SAMPLE_STUDENTS_BY_CLASS = {
      '1A': ['Alice Oliveira', 'Arthur Santos', 'Bernardo Lima', 'Cecília Costa', 'Davi Souza'],
      '2A': ['Enzo Gabriel', 'Helena Rodrigues', 'Heitor Almeida', 'Isabella Pereira', 'João Miguel'],
      '3A': ['Laura Ferreira', 'Lorenzo Alves', 'Manuela Gomes', 'Matheus Ribeiro', 'Valentina Martins'],
      '4A': ['Miguel Carvalho', 'Sophia Rocha', 'Pedro Henrique', 'Sophia Barbosa', 'Lucas Dias'],
      '5A': ['Gabriel Nascimento', 'Maria Clara', 'Rafael Araújo', 'Júlia Fernandes', 'Guilherme Melo'],
      '1B': ['Antonella Castro', 'Benício Cardoso', 'Elisa Correia', 'Gael Teixeira', 'Lívia Mendes'],
      '2B': ['Joaquim Moreira', 'Lorena Nunes', 'Nicolas Vieira', 'Maitê Monteiro', 'Samuel Cavalcanti'],
      '3B': ['Theo Freitas', 'Maria Luiza', 'Isaac Pinto', 'Beatriz Moura', 'Caio Campos'],
      '4B': ['Daniel Batista', 'Clara Duarte', 'Emanuel Freitas', 'Esther Ramos', 'Henrique Azevedo'],
      '5B': ['Leonardo Cunha', 'Yasmin Rezende', 'Murilo Farias', 'Sarah Guimarães', 'Vitor Hugo'],
    };

    function buildDefaultStudentsList() {
      const list = [];
      Object.entries(SAMPLE_STUDENTS_BY_CLASS).forEach(([classId, names]) => {
        names.forEach((name, idx) => {
          list.push({
            id: `${classId}_st_${idx + 1}`,
            name,
            classId,
            placement: 'alphabetical',
            endOrder: null,
            active: true,
            createdAt: Date.now() + idx,
          });
        });
      });
      return sortClassStudents(list);
    }

    function sortClassStudents(list) {
      return [...list].sort((a, b) => {
        const aIsEnd = a.placement === 'end';
        const bIsEnd = b.placement === 'end';

        if (aIsEnd !== bIsEnd) {
          return aIsEnd ? 1 : -1;
        }

        if (aIsEnd && bIsEnd) {
          const orderA = Number(a.endOrder ?? a.createdAt ?? 0);
          const orderB = Number(b.endOrder ?? b.createdAt ?? 0);
          if (orderA !== orderB) return orderA - orderB;
        }

        return String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR');
      });
    }

    function isStudentEnrolledOnDate(student, dateISO) {
      if (!student || !student.enrollmentDate || !dateISO) return true;
      return dateISO >= student.enrollmentDate;
    }

    // =========================================================================
    // 3. ESTADO GLOBAL DA APLICAÇÃO E FALLBACK LOCAL
    // =========================================================================
    function isWeekendISO(dateISO) {
      if (!dateISO || !dateISO.includes('-')) return false;
      const [y, m, d] = dateISO.split('-').map(Number);
      const day = new Date(y, m - 1, d).getDay();
      return day === 0 || day === 6; // 0 = Domingo, 6 = Sábado
    }

    function normalizeToWeekdayISO(dateISO, direction = -1) {
      let current = dateISO;
      let guard = 0;
      while (isWeekendISO(current) && guard < 10) {
        current = shiftDateISO(current, direction);
        guard++;
      }
      return current;
    }

    function stepWeekdayISO(dateISO, deltaDays) {
      let current = shiftDateISO(dateISO, deltaDays);
      let guard = 0;
      while (isWeekendISO(current) && guard < 10) {
        current = shiftDateISO(current, deltaDays >= 0 ? 1 : -1);
        guard++;
      }
      return current;
    }

    function getAllKnownAttendanceByDate() {
      const merged = { ...(state.localDb?.attendanceByDate || {}) };
      if (state.cloudAttendanceCache) {
        Object.entries(state.cloudAttendanceCache).forEach(([dKey, recs]) => {
          merged[dKey] = { ...(merged[dKey] || {}), ...(recs || {}) };
        });
      }
      return merged;
    }

    function getMonthNamePtBr(monthIndex0) {
      const months = [
        'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
      ];
      return months[monthIndex0] || '';
    }

    function formatCertificateSummary(rec) {
      if (!rec) return '';
      const parts = [];
      if (rec.cid) parts.push(`CID: ${rec.cid}`);
      if (rec.note) parts.push(rec.note);
      return parts.join(' • ');
    }

    function buildMonthSheetHTML(classId, yearMonth) {
      const cls = state.classesConfig.find((c) => c.id === classId) || state.classesConfig[0];
      const [yStr, mStr] = (yearMonth || state.selectedDate.slice(0, 7)).split('-');
      const year = Number(yStr) || new Date().getFullYear();
      const monthIdx0 = (Number(mStr) || 1) - 1;
      const daysInMonth = new Date(year, monthIdx0 + 1, 0).getDate();
      const monthLabel = `${getMonthNamePtBr(monthIdx0)} / ${year}`;

      const monthLastDayISO = `${year}-${String(monthIdx0 + 1).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
      const classStudents = sortClassStudents(
        state.students.filter((s) => s.classId === cls.id && isStudentEnrolledOnDate(s, monthLastDayISO))
      );

      const allDatesMap = getAllKnownAttendanceByDate();

      const dayHeaders = [];
      for (let day = 1; day <= daysInMonth; day++) {
        const dateISO = `${year}-${String(monthIdx0 + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dObj = new Date(year, monthIdx0, day);
        const dow = dObj.getDay();
        const isWknd = dow === 0 || dow === 6;
        const dowLetters = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
        dayHeaders.push(`
          <th class="${isWknd ? 'print-weekend-col' : ''}" style="min-width:22px;">
            <div>${String(day).padStart(2, '0')}</div>
            <div style="font-size:7px;font-weight:600;">${dowLetters[dow]}</div>
          </th>
        `);
      }

      const certificateNotes = [];

      const studentRows = classStudents.map((st, idx) => {
        let totalC = 0;
        let totalF = 0;
        const studentCertDays = [];
        const studentCertObs = [];

        const dayCells = [];
        for (let day = 1; day <= daysInMonth; day++) {
          const dateISO = `${year}-${String(monthIdx0 + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const dObj = new Date(year, monthIdx0, day);
          const dow = dObj.getDay();
          const isWknd = dow === 0 || dow === 6;

          if (isWknd) {
            dayCells.push(`<td class="print-weekend-col">-</td>`);
            continue;
          }

          if (!isStudentEnrolledOnDate(st, dateISO)) {
            dayCells.push(`<td class="print-weekend-col" title="Ainda não matriculado">-</td>`);
            continue;
          }

          const rec = allDatesMap[dateISO]?.[st.id] || {};
          let symbol = '';
          if (rec.status === 'P') {
            symbol = 'C';
            totalC++;
          } else if (rec.status === 'F') {
            symbol = 'F';
            totalF++;
          } else if (rec.status === 'A') {
            symbol = 'F';
            totalF++;
            studentCertDays.push(`${String(day).padStart(2, '0')}/${String(monthIdx0 + 1).padStart(2, '0')}`);
            const certDetail = formatCertificateSummary(rec);
            if (certDetail && !studentCertObs.includes(certDetail)) {
              studentCertObs.push(certDetail);
            }
          } else if (rec.status === 'T') {
            symbol = 'T';
          }

          dayCells.push(`<td>${symbol}</td>`);
        }

        if (studentCertDays.length > 0) {
          const daysStr = studentCertDays.join(', ');
          const obsStr = studentCertObs.length > 0 ? ` — ${studentCertObs.join(' / ')}` : '';
          certificateNotes.push(
            `<li><strong>${escapeHTML(st.name)}:</strong> ${studentCertDays.length} ${studentCertDays.length === 1 ? 'dia' : 'dias'} de atestado (${escapeHTML(daysStr)})${escapeHTML(obsStr)}</li>`
          );
        }

        return `
          <tr>
            <td>${idx + 1}</td>
            <td class="col-student">${escapeHTML(st.name)}</td>
            ${dayCells.join('')}
            <td><strong>${totalC}</strong></td>
            <td><strong>${totalF}</strong></td>
          </tr>
        `;
      }).join('');

      const certificateFooterHTML = `
        <div style="margin-top: 12px; border: 1px solid #000; padding: 8px 10px; background: #fff;">
          <div style="font-size: 10px; font-weight: 800; text-transform: uppercase; margin-bottom: 4px;">
            Anotações de Atestados Médicos / Justificativas (Registrados como F na frequência)
          </div>
          ${
            certificateNotes.length > 0
              ? `<ul style="margin: 0; padding-left: 16px; font-size: 10px; line-height: 1.45;">${certificateNotes.join('')}</ul>`
              : `<div style="font-size: 10px;">Nenhum atestado registrado neste mês para esta turma.</div>`
          }
        </div>
      `;

      return `
        <div id="printable-month-document" style="font-family: 'Inter', Arial, sans-serif; color: #000; background: #fff;">
          <div style="display:flex; justify-content:space-between; align-items:flex-end; border-bottom: 2px solid #000; padding-bottom: 8px; margin-bottom: 10px;">
            <div>
              <div style="font-size: 15px; font-weight: 800; text-transform: uppercase;">Escola Marygnez Franzolin — Registro Mensal de Frequência</div>
              <div style="font-size: 11px; margin-top: 3px;">
                <strong>Turma:</strong> ${escapeHTML(cls.name)} (${escapeHTML(cls.period)}) &nbsp;|&nbsp;
                <strong>Professora da Sala:</strong> ${escapeHTML(cls.teacher)} &nbsp;|&nbsp;
                <strong>Mês Referente:</strong> ${escapeHTML(monthLabel)}
              </div>
            </div>
            <div style="font-size: 10px; text-align: right;">
              <div><strong>Legenda:</strong> C = Compareceu &nbsp;|&nbsp; F = Falta &nbsp;|&nbsp; T = Transferido</div>
              <div style="margin-top:2px;">Sábados e domingos sem aula</div>
            </div>
          </div>

          <table class="print-month-table" style="width:100%; border-collapse:collapse; font-size:9px; color:#000;">
            <thead>
              <tr>
                <th style="border:1px solid #000; padding:3px; width:24px;">Nº</th>
                <th class="col-student" style="border:1px solid #000; padding:3px 5px; text-align:left;">Aluno(a)</th>
                ${dayHeaders.join('')}
                <th style="border:1px solid #000; padding:3px; min-width:22px;">C</th>
                <th style="border:1px solid #000; padding:3px; min-width:22px;">F</th>
              </tr>
            </thead>
            <tbody>
              ${studentRows || `<tr><td colspan="${daysInMonth + 4}" style="border:1px solid #000; padding:10px; text-align:center;">Nenhum aluno cadastrado nesta turma.</td></tr>`}
            </tbody>
          </table>

          ${certificateFooterHTML}
        </div>
      `;
    }

    function renderMonthPrintPreview() {
      const classSelect = document.getElementById('month-print-class-select');
      const monthInput = document.getElementById('month-print-month-input');
      const container = document.getElementById('month-print-sheet-container');
      if (!classSelect || !monthInput || !container) return;

      container.innerHTML = buildMonthSheetHTML(classSelect.value, monthInput.value);
    }

    function getAllowedClassesForMonthPrint() {
      if (isFullAccessUser() || isFloraUser()) {
        return state.classesConfig;
      }
      const assignedIds = getTeacherAssignedClassIds();
      if (assignedIds.length > 0) {
        return state.classesConfig.filter((cls) => assignedIds.includes(cls.id));
      }
      const fallbackClass = state.classesConfig.find((cls) => cls.id === state.selectedClassId);
      return fallbackClass ? [fallbackClass] : [];
    }

    function openMonthPrintModal() {
      const overlay = document.getElementById('month-print-overlay');
      const classSelect = document.getElementById('month-print-class-select');
      const monthInput = document.getElementById('month-print-month-input');

      const allowedClasses = getAllowedClassesForMonthPrint();
      const targetClassId = allowedClasses.some((c) => c.id === state.selectedClassId)
        ? state.selectedClassId
        : (allowedClasses[0]?.id || state.selectedClassId);

      classSelect.innerHTML = allowedClasses.map((cls) => `
        <option value="${escapeHTML(cls.id)}" ${cls.id === targetClassId ? 'selected' : ''}>
          ${escapeHTML(cls.name)} (${escapeHTML(cls.period)}) — ${escapeHTML(cls.teacher)}
        </option>
      `).join('');

      const isSingleTeacherLock = !isFullAccessUser() && !isFloraUser() && allowedClasses.length <= 1;
      classSelect.disabled = isSingleTeacherLock;
      classSelect.classList.toggle('opacity-75', isSingleTeacherLock);
      classSelect.classList.toggle('cursor-not-allowed', isSingleTeacherLock);

      const baseDate = isWeekendISO(state.selectedDate)
        ? normalizeToWeekdayISO(state.selectedDate, -1)
        : state.selectedDate;
      monthInput.value = baseDate.slice(0, 7);

      renderMonthPrintPreview();
      overlay.classList.remove('hidden');
      overlay.classList.add('flex');
    }

    function closeMonthPrintModal() {
      const overlay = document.getElementById('month-print-overlay');
      document.body.classList.remove('printing-month-sheet');
      overlay.classList.add('hidden');
      overlay.classList.remove('flex');
    }

    function downloadMonthSheetFile() {
      const classSelect = document.getElementById('month-print-class-select');
      const monthInput = document.getElementById('month-print-month-input');
      const classId = classSelect.value;
      const yearMonth = monthInput.value;
      const cls = state.classesConfig.find((c) => c.id === classId) || state.classesConfig[0];
      const sheetHtml = buildMonthSheetHTML(classId, yearMonth);

      const fullHtmlDocument = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<title>Chamada Mensal - ${cls.name} - ${yearMonth}</title>
<style>
  @page {
    size: A4 landscape;
    margin: 10mm;
  }
  body {
    font-family: Arial, Helvetica, sans-serif;
    color: #000000;
    background: #ffffff;
    margin: 0;
    padding: 8mm;
  }
  .print-month-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 9px;
    color: #000000;
  }
  .print-month-table th,
  .print-month-table td {
    border: 1px solid #000000;
    padding: 2px 3px;
    text-align: center;
    color: #000000;
    background: #ffffff;
  }
  .print-month-table th.col-student,
  .print-month-table td.col-student {
    text-align: left;
    padding-left: 5px;
    white-space: nowrap;
  }
  .print-weekend-col {
    background: #e5e7eb !important;
    color: #374151 !important;
  }
</style>
</head>
<body>
${sheetHtml}
<script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };<\/script>
</body>
</html>`;

      const blob = new Blob([fullHtmlDocument], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chamada-${cls.id.toLowerCase()}-${yearMonth}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Arquivo mensal A4 baixado! Abra e imprima em paisagem (preto e branco).');
    }

    function getTodayLocalISO() {
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const d = String(now.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    function loadSavedPrefs() {
      try {
        const raw = localStorage.getItem('mf_chamada_prefs');
        if (raw) return JSON.parse(raw);
      } catch (e) {}
      return {};
    }

    function loadSavedWho() {
      try {
        return localStorage.getItem(WHO_STORAGE_KEY) || '';
      } catch (e) {
        return '';
      }
    }

    function loadLocalDatabase() {
      try {
        const raw = localStorage.getItem(LOCAL_DB_STORAGE_KEY);
        if (raw) return JSON.parse(raw);
      } catch (e) {}
      return {
        classes: [...DEFAULT_CLASSES],
        peTeachers: [...DEFAULT_PE_TEACHERS],
        inspectors: [...DEFAULT_INSPECTORS],
        leadership: [...DEFAULT_LEADERSHIP],
        students: buildDefaultStudentsList(),
        attendanceByDate: {},
      };
    }

    function saveLocalDatabase(localDb) {
      try {
        localStorage.setItem(LOCAL_DB_STORAGE_KEY, JSON.stringify(localDb));
      } catch (e) {}
    }

    const savedPrefs = loadSavedPrefs();
    const initialLocalDb = loadLocalDatabase();
    const initialSavedWho = loadSavedWho();

    const state = {
      user: null,
      isCloudMode,
      configSource: resolved.source,
      todayDate: getTodayLocalISO(),
      selectedDate: getTodayLocalISO(),
      activeRole: savedPrefs.activeRole || 'inspector', // 'inspector' | 'teacher' | 'pe'
      selectedClassId: savedPrefs.selectedClassId || '1A',
      selectedPeId: savedPrefs.selectedPeId || 'pe1',
      operatorName: initialSavedWho,
      fullAccessUnlocked: false,
      hasConfirmedWhoThisSession: false,
      pendingActionAfterWho: null,
      periodFilter: 'all', // 'all' | 'Manhã' | 'Tarde'
      searchStudent: '',
      classesConfig: initialLocalDb.classes || [...DEFAULT_CLASSES],
      peTeachers: initialLocalDb.peTeachers || [...DEFAULT_PE_TEACHERS],
      inspectors: initialLocalDb.inspectors || [...DEFAULT_INSPECTORS],
      leadership: initialLocalDb.leadership || [...DEFAULT_LEADERSHIP],
      students: sortClassStudents(initialLocalDb.students || buildDefaultStudentsList()),
      attendanceMap: (initialLocalDb.attendanceByDate && initialLocalDb.attendanceByDate[getTodayLocalISO()]) || {},
      localDb: initialLocalDb,
      unsubAttendance: null,
      activeNoteStudentId: null,
      activeTransferStudentId: null,
      manageTab: 'students',
      manageClassId: '1A',
      isBulkMode: false,
      editingStudentId: null,
    };

    function savePrefs() {
      try {
        localStorage.setItem('mf_chamada_prefs', JSON.stringify({
          activeRole: state.activeRole,
          selectedClassId: state.selectedClassId,
          selectedPeId: state.selectedPeId,
        }));
      } catch (e) {}
    }

    function saveOperatorName(name) {
      state.operatorName = name;
      state.hasConfirmedWhoThisSession = true;
      try {
        localStorage.setItem(WHO_STORAGE_KEY, name);
      } catch (e) {}
    }

    // =========================================================================
    // 4. UTILITÁRIOS DE DATA, SEGURANÇA HTML E UI
    // =========================================================================
    function escapeHTML(str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    }

    function shiftDateISO(dateISO, deltaDays) {
      const [y, m, d] = dateISO.split('-').map(Number);
      const date = new Date(y, m - 1, d);
      date.setDate(date.getDate() + deltaDays);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }

    function formatDateDisplay(dateISO) {
      if (!dateISO || !dateISO.includes('-')) {
        return { short: dateISO || '', weekday: '', dayIndex: 0 };
      }
      const [y, m, d] = dateISO.split('-').map(Number);
      const date = new Date(y, m - 1, d);
      const daysOfWeek = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
      return {
        short: `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`,
        weekday: daysOfWeek[date.getDay()],
        dayIndex: date.getDay(), // 0=Dom, 1=Seg, 2=Ter, 3=Qua, 4=Qui, 5=Sex, 6=Sab
      };
    }

    let toastTimeout = null;
    function showToast(msg) {
      const container = document.getElementById('toast-container');
      const label = document.getElementById('toast-message');
      label.textContent = msg;
      container.classList.remove('hidden');
      clearTimeout(toastTimeout);
      toastTimeout = setTimeout(() => {
        container.classList.add('hidden');
      }, 3200);
    }

    function setSyncStatus(isSyncing) {
      const dot = document.getElementById('sync-dot');
      const label = document.getElementById('sync-label');
      if (!state.isCloudMode) {
        dot.className = 'w-2 h-2 rounded-full bg-amber-300';
        label.textContent = 'Modo Local (Configure a nuvem na aba 3)';
        return;
      }
      if (isSyncing) {
        dot.className = 'w-2 h-2 rounded-full bg-amber-300 animate-ping';
        label.textContent = 'Sincronizando...';
      } else {
        dot.className = 'w-2 h-2 rounded-full bg-emerald-300 animate-pulse';
        label.textContent = 'Sincronizado em tempo real';
      }
    }

    // =========================================================================
    // 5. IDENTIFICAÇÃO E CONFIRMAÇÃO DE QUEM FAZ A CHAMADA
    // =========================================================================
    function getEffectiveOperatorName() {
      if (state.hasConfirmedWhoThisSession && state.operatorName && state.operatorName.trim()) {
        return state.operatorName.trim();
      }
      return '';
    }

    function getRoleLabel() {
      const op = getEffectiveOperatorName();
      return op || 'Não identificado';
    }

    function normalizePersonName(name) {
      return String(name || '').trim().toLowerCase();
    }

    const FULL_ACCESS_PASSWORD = 'marygnez175';

    function isLetíciaUser() {
      const n = normalizePersonName(state.operatorName || getEffectiveOperatorName());
      return n === 'letícia' || n === 'leticia' || n.startsWith('letícia ') || n.startsWith('leticia ');
    }

    function isFullAccessCandidateName(nameValue) {
      const n = normalizePersonName(nameValue);
      if (!n) return false;
      if (n === 'letícia' || n === 'leticia' || n.startsWith('letícia ') || n.startsWith('leticia ')) {
        return true;
      }
      const leadershipNames = (state.leadership || []).map((l) => normalizePersonName(l.name));
      return (
        leadershipNames.includes(n) ||
        n.startsWith('erik') ||
        n.startsWith('gedivaldo') ||
        n.startsWith('fabi') ||
        n.startsWith('hayuri')
      );
    }

    function isFullAccessUser() {
      if (!state.fullAccessUnlocked) return false;
      const n = normalizePersonName(state.operatorName || getEffectiveOperatorName());
      return isFullAccessCandidateName(n);
    }

    function syncPasswordFieldVisibility(nameValue, boxId, inputId) {
      const box = document.getElementById(boxId);
      const input = document.getElementById(inputId);
      if (!box) return;
      const needsPass = isFullAccessCandidateName(nameValue);
      box.classList.toggle('hidden', !needsPass);
      if (!needsPass && input) {
        input.value = '';
      }
    }

    function isFloraUser() {
      const n = normalizePersonName(state.operatorName || getEffectiveOperatorName());
      return n === 'flora' || n.startsWith('flora ');
    }

    function canManageSchoolData() {
      return isFullAccessUser();
    }

    function getTeacherAssignedClassIds() {
      const n = normalizePersonName(state.operatorName || getEffectiveOperatorName());
      if (!n) return [];
      const matched = [];
      state.classesConfig.forEach((cls) => {
        const tName = normalizePersonName(cls.teacher);
        if (tName && (n === tName || n.includes(tName) || tName.includes(n))) {
          matched.push(cls.id);
        }
      });
      if (matched.length > 0) return matched;

      const peMatch = (state.peTeachers || []).find((pe) => {
        const pName = normalizePersonName(pe.name);
        return pName && (n === pName || n.includes(pName) || pName.includes(n));
      });
      if (peMatch) {
        return state.classesConfig.filter((c) => c.peTeacherId === peMatch.id).map((c) => c.id);
      }
      return [];
    }

    function isRestrictedTeacherUser() {
      if (isFullAccessUser() || isFloraUser()) return false;
      return getTeacherAssignedClassIds().length > 0;
    }

    function enforceUserAccessRules() {
      if (isFullAccessUser() || isFloraUser()) return;
      const assignedIds = getTeacherAssignedClassIds();
      if (assignedIds.length > 0) {
        state.activeRole = 'teacher';
        if (!assignedIds.includes(state.selectedClassId)) {
          state.selectedClassId = assignedIds[0];
        }
      }
    }

    function buildWhoCandidates() {
      const currentOperator = getEffectiveOperatorName() || state.operatorName || '';
      const candidates = [
        ...state.inspectors.map((i) => ({
          label: i.name,
          tag: 'Inspetora',
          badgeClass: 'bg-blue-100 text-blue-900',
        })),
        ...state.classesConfig.map((c) => ({
          label: c.teacher,
          tag: `${c.name} • ${c.period}`,
          badgeClass: c.period === 'Manhã' ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700',
        })),
        ...state.peTeachers.map((p) => ({ label: p.name, tag: 'Ed. Física', badgeClass: 'bg-indigo-100 text-indigo-800' })),
        ...state.leadership.map((l) => ({
          label: l.name,
          tag: l.roleTitle || 'Gestão',
          badgeClass: 'bg-emerald-100 text-emerald-900',
        })),
      ];
      return { candidates, currentOperator };
    }

    function renderEntryWhoGate() {
      const gateEl = document.getElementById('entry-who-gate');
      if (!gateEl) return;

      if (state.hasConfirmedWhoThisSession) {
        gateEl.classList.add('hidden');
        gateEl.classList.remove('flex');
        return;
      }

      const { candidates, currentOperator } = buildWhoCandidates();
      const optionsContainer = document.getElementById('gate-who-options');
      const input = document.getElementById('gate-who-custom-input');

      if (optionsContainer) {
        optionsContainer.innerHTML = candidates.map((item) => {
          const isSelected = Boolean(currentOperator) && currentOperator === item.label;
          return `
            <button
              type="button"
              data-gate-who-choice="${escapeHTML(item.label)}"
              class="gate-who-choice-btn w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-between transition ${
                isSelected
                  ? 'bg-blue-900 text-white border-blue-900 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-200'
              }"
            >
              <span class="truncate">${escapeHTML(item.label)}</span>
              <span class="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-md ml-2 shrink-0 ${
                isSelected ? 'bg-white/20 text-white' : item.badgeClass
              }">${escapeHTML(item.tag)}</span>
            </button>
          `;
        }).join('');
      }

      if (input && !input.value) {
        input.value = currentOperator;
      }
      syncPasswordFieldVisibility(input?.value || '', 'gate-password-box', 'gate-who-password-input');

      gateEl.classList.remove('hidden');
      gateEl.classList.add('flex');
    }

    function openWhoModal(pendingCallback = null) {
      state.pendingActionAfterWho = typeof pendingCallback === 'function' ? pendingCallback : null;

      const modal = document.getElementById('modal-who');
      const optionsContainer = document.getElementById('who-quick-options');
      const input = document.getElementById('who-custom-input');

      const currentOperator = getEffectiveOperatorName();

      const candidates = [
        ...state.inspectors.map((i) => ({
          label: i.name,
          tag: 'Inspetora',
          badgeClass: 'bg-blue-100 text-blue-900',
        })),
        ...state.classesConfig.map((c) => ({
          label: c.teacher,
          tag: `${c.name} • ${c.period}`,
          badgeClass: c.period === 'Manhã' ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700',
        })),
        ...state.peTeachers.map((p) => ({ label: p.name, tag: 'Ed. Física', badgeClass: 'bg-indigo-100 text-indigo-800' })),
        ...state.leadership.map((l) => ({
          label: l.name,
          tag: l.roleTitle || 'Gestão',
          badgeClass: 'bg-emerald-100 text-emerald-900',
        })),
      ];

      optionsContainer.innerHTML = candidates.map((item) => {
        const isSelected = Boolean(currentOperator) && currentOperator === item.label;
        return `
          <button
            type="button"
            data-who-choice="${escapeHTML(item.label)}"
            class="who-choice-btn w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-between transition ${
              isSelected
                ? 'bg-blue-900 text-white border-blue-900 shadow-xs'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-200'
            }"
          >
            <span class="truncate">${escapeHTML(item.label)}</span>
            <span class="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-md ml-2 shrink-0 ${
              isSelected ? 'bg-white/20 text-white' : item.badgeClass
            }">${escapeHTML(item.tag)}</span>
          </button>
        `;
      }).join('');

      input.value = currentOperator;
      syncPasswordFieldVisibility(input.value, 'who-password-box', 'who-password-input');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }

    function closeWhoModal() {
      state.pendingActionAfterWho = null;
      const modal = document.getElementById('modal-who');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function ensureOperatorConfirmed(actionCallback) {
      if (state.hasConfirmedWhoThisSession) {
        actionCallback();
        return;
      }
      openWhoModal(actionCallback);
    }

    // =========================================================================
    // 6. CONEXÃO EM TEMPO REAL COM FIRESTORE + FALLBACK LOCAL
    // =========================================================================
    function buildEffectiveAttendanceMap(dateISO, rawDayRecords) {
      const merged = { ...(rawDayRecords || {}) };

      const allDatesMap = { ...(state.localDb?.attendanceByDate || {}) };
      if (state.cloudAttendanceCache) {
        Object.entries(state.cloudAttendanceCache).forEach(([dKey, recs]) => {
          allDatesMap[dKey] = { ...(allDatesMap[dKey] || {}), ...(recs || {}) };
        });
      }
      allDatesMap[dateISO] = { ...(allDatesMap[dateISO] || {}), ...(rawDayRecords || {}) };

      const sortedDates = Object.keys(allDatesMap).sort();

      state.students.forEach((st) => {
        const currentRec = merged[st.id];
        if (currentRec && currentRec.status) {
          return;
        }

        let latestTransferRec = null;
        let activeCertificateRec = null;

        for (const dKey of sortedDates) {
          if (dKey > dateISO) break;
          const recOnDay = allDatesMap[dKey]?.[st.id];
          if (recOnDay && recOnDay.status) {
            if (recOnDay.status === 'T') {
              latestTransferRec = recOnDay;
              activeCertificateRec = null;
            } else if (recOnDay.status === 'A') {
              latestTransferRec = null;
              const startDate = recOnDay.certificateStartDate || dKey;
              const certDays = Math.max(1, Number(recOnDay.certificateDays || 1));
              const endDate = shiftDateISO(startDate, certDays - 1);
              if (dateISO >= startDate && dateISO <= endDate) {
                activeCertificateRec = {
                  ...recOnDay,
                  certificateStartDate: startDate,
                  certificateDays: certDays,
                };
              } else {
                activeCertificateRec = null;
              }
            } else {
              latestTransferRec = null;
              activeCertificateRec = null;
            }
          }
        }

        if (latestTransferRec) {
          merged[st.id] = {
            ...latestTransferRec,
            status: 'T',
            inheritedFromPreviousDay: true,
          };
        } else if (activeCertificateRec) {
          merged[st.id] = {
            ...activeCertificateRec,
            status: 'A',
            inheritedCertificate: true,
          };
        }
      });

      return merged;
    }

    function subscribeToDailyAttendance(dateISO) {
      if (!state.cloudAttendanceCache) {
        state.cloudAttendanceCache = {};
      }

      const cachedDay =
        (state.cloudAttendanceCache && state.cloudAttendanceCache[dateISO]) ||
        (state.localDb.attendanceByDate && state.localDb.attendanceByDate[dateISO]) ||
        {};
      state.attendanceMap = buildEffectiveAttendanceMap(dateISO, cachedDay);
      renderAll();

      if (!state.isCloudMode || !state.user) {
        setSyncStatus(false);
        return;
      }

      if (state.unsubAttendance) {
        state.unsubAttendance();
      }
      setSyncStatus(true);

      const allAttendanceColRef = collection(db, 'artifacts', appId, 'public', 'data', 'daily_attendance');
      state.unsubAttendance = onSnapshot(
        allAttendanceColRef,
        (querySnapshot) => {
          const cache = {};
          querySnapshot.forEach((dSnap) => {
            const dId = dSnap.id;
            const dData = dSnap.data() || {};
            cache[dId] = dData.records || {};
          });
          state.cloudAttendanceCache = cache;
          const rawDay = cache[dateISO] || {};
          state.attendanceMap = buildEffectiveAttendanceMap(dateISO, rawDay);
          setSyncStatus(false);
          renderAll();
        },
        (err) => {
          console.error('Erro ao escutar chamada:', err);
          hideLoadingScreen();
          setSyncStatus(false);
        }
      );
    }

    function initFirestoreListeners() {
      if (!state.isCloudMode || !state.user) {
        document.getElementById('loading-screen').classList.add('hidden');
        subscribeToDailyAttendance(state.selectedDate);
        return;
      }

      const configDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'school_settings', 'main');
      onSnapshot(
        configDocRef,
        async (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            if (data.classes) state.classesConfig = data.classes;
            if (data.peTeachers) {
              const list = [...data.peTeachers];
              const cintiaIdx = list.findIndex((p) => /cintia/i.test(p.name || ''));
              const daniloIdx = list.findIndex((p) => /danilo/i.test(p.name || ''));
              if (cintiaIdx !== -1 && daniloIdx !== -1 && cintiaIdx > daniloIdx) {
                const [cintia] = list.splice(cintiaIdx, 1);
                const newDaniloIdx = list.findIndex((p) => /danilo/i.test(p.name || ''));
                list.splice(newDaniloIdx, 0, cintia);
              }
              state.peTeachers = list;
            }
            if (data.inspectors) state.inspectors = data.inspectors;
            renderAll();
          } else {
            try {
              await setDoc(configDocRef, {
                classes: DEFAULT_CLASSES,
                peTeachers: DEFAULT_PE_TEACHERS,
                inspectors: DEFAULT_INSPECTORS,
                initializedAt: Date.now(),
              });
            } catch (err) {
              console.error('Erro ao inicializar configurações:', err);
            }
          }
        },
        (err) => console.error('Erro configurações:', err)
      );

      const studentsColRef = collection(db, 'artifacts', appId, 'public', 'data', 'students');
      onSnapshot(
        studentsColRef,
        async (snapshot) => {
          if (snapshot.empty) {
            try {
              const batch = writeBatch(db);
              buildDefaultStudentsList().forEach((st) => {
                const stRef = doc(db, 'artifacts', appId, 'public', 'data', 'students', st.id);
                batch.set(stRef, st);
              });
              await batch.commit();
            } catch (err) {
              console.error('Erro ao criar alunos iniciais:', err);
            }
          } else {
            const loaded = [];
            snapshot.forEach((docSnap) => {
              const data = docSnap.data();
              if (data.active !== false) {
                loaded.push({ id: docSnap.id, ...data });
              }
            });
            state.students = sortClassStudents(loaded);
          }

          document.getElementById('loading-screen').classList.add('hidden');
          renderAll();
        },
        (err) => {
          console.error('Erro ao escutar alunos:', err);
          document.getElementById('loading-screen').classList.add('hidden');
        }
      );

      subscribeToDailyAttendance(state.selectedDate);
      setTimeout(() => {
        hideLoadingScreen();
        renderEntryWhoGate();
      }, 1500);
    }

    // =========================================================================
    // 7. AÇÕES DE ATUALIZAÇÃO DA CHAMADA E CADASTROS
    // =========================================================================
    async function updateStudentAttendance(studentId, status, note = null, transferDate = null, cid = null) {
      if (isWeekendISO(state.selectedDate) && (status === 'P' || status === 'F' || status === 'A')) {
        showToast('Sábado e domingo não têm aula: não é possível registrar presença ou falta.');
        return;
      }

      const currentRecord = state.attendanceMap[studentId] || {};
      const finalNote = note !== null ? note : (status === 'A' ? (currentRecord.note || '') : '');
      const finalCid = cid !== null ? cid : (status === 'A' ? (currentRecord.cid || '') : '');
      const finalTransferDate = status === 'T'
        ? (transferDate !== null ? transferDate : (currentRecord.transferDate || state.selectedDate))
        : '';

      const updatedRecord = {
        status,
        note: finalNote,
        cid: finalCid,
        transferDate: finalTransferDate,
        updatedBy: getRoleLabel(),
        updatedAt: Date.now(),
      };

      state.attendanceMap[studentId] = updatedRecord;

      if (!state.isCloudMode) {
        if (!state.localDb.attendanceByDate) state.localDb.attendanceByDate = {};
        if (!state.localDb.attendanceByDate[state.selectedDate]) state.localDb.attendanceByDate[state.selectedDate] = {};
        state.localDb.attendanceByDate[state.selectedDate][studentId] = updatedRecord;
        saveLocalDatabase(state.localDb);
        renderAll();
        return;
      }

      if (!state.user) return;
      renderAll();

      try {
        const attendanceDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'daily_attendance', state.selectedDate);
        await setDoc(
          attendanceDocRef,
          {
            date: state.selectedDate,
            records: { [studentId]: updatedRecord },
            lastUpdatedAt: Date.now(),
          },
          { merge: true }
        );
      } catch (err) {
        console.error('Erro ao salvar chamada:', err);
        showToast('Erro de conexão ao salvar. Tente novamente.');
      }
    }

    async function markClassAllPresent(classId) {
      if (isWeekendISO(state.selectedDate)) {
        showToast('Sábado e domingo não têm aula: não é possível registrar presença ou falta.');
        return;
      }

      const classStudents = state.students.filter(
        (s) => s.classId === classId && isStudentEnrolledOnDate(s, state.selectedDate)
      );
      if (classStudents.length === 0) return;

      const updates = {};
      const roleLabel = getRoleLabel();
      const now = Date.now();

      classStudents.forEach((st) => {
        updates[st.id] = {
          status: 'P',
          note: '',
          cid: '',
          updatedBy: roleLabel,
          updatedAt: now,
        };
        state.attendanceMap[st.id] = updates[st.id];
      });

      if (!state.isCloudMode) {
        if (!state.localDb.attendanceByDate) state.localDb.attendanceByDate = {};
        if (!state.localDb.attendanceByDate[state.selectedDate]) state.localDb.attendanceByDate[state.selectedDate] = {};
        state.localDb.attendanceByDate[state.selectedDate] = {
          ...(state.localDb.attendanceByDate[state.selectedDate] || {}),
          ...updates,
        };
        saveLocalDatabase(state.localDb);
        renderAll();
        showToast(`Todos os ${classStudents.length} alunos marcados como Presentes!`);
        return;
      }

      if (!state.user) return;
      renderAll();

      try {
        const attendanceDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'daily_attendance', state.selectedDate);
        await setDoc(
          attendanceDocRef,
          {
            date: state.selectedDate,
            records: updates,
            lastUpdatedAt: now,
          },
          { merge: true }
        );
        showToast(`Todos os ${classStudents.length} alunos marcados como Presentes!`);
      } catch (err) {
        console.error('Erro ao marcar todos presentes:', err);
        showToast('Erro ao atualizar turma.');
      }
    }

    async function markClassAllAbsent(classId) {
      if (isWeekendISO(state.selectedDate)) {
        showToast('Sábado e domingo não têm aula: não é possível registrar presença ou falta.');
        return;
      }

      const classStudents = state.students.filter(
        (s) => s.classId === classId && isStudentEnrolledOnDate(s, state.selectedDate)
      );
      if (classStudents.length === 0) return;

      const updates = {};
      const roleLabel = getRoleLabel();
      const now = Date.now();

      classStudents.forEach((st) => {
        updates[st.id] = {
          status: 'F',
          note: '',
          cid: '',
          updatedBy: roleLabel,
          updatedAt: now,
        };
        state.attendanceMap[st.id] = updates[st.id];
      });

      if (!state.isCloudMode) {
        if (!state.localDb.attendanceByDate) state.localDb.attendanceByDate = {};
        if (!state.localDb.attendanceByDate[state.selectedDate]) state.localDb.attendanceByDate[state.selectedDate] = {};
        state.localDb.attendanceByDate[state.selectedDate] = {
          ...(state.localDb.attendanceByDate[state.selectedDate] || {}),
          ...updates,
        };
        saveLocalDatabase(state.localDb);
        renderAll();
        showToast(`Todos os ${classStudents.length} alunos marcados como Faltosos!`);
        return;
      }

      if (!state.user) return;
      renderAll();

      try {
        const attendanceDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'daily_attendance', state.selectedDate);
        await setDoc(
          attendanceDocRef,
          {
            date: state.selectedDate,
            records: updates,
            lastUpdatedAt: now,
          },
          { merge: true }
        );
        showToast(`Todos os ${classStudents.length} alunos marcados como Faltosos!`);
      } catch (err) {
        console.error('Erro ao marcar todos faltosos:', err);
        showToast('Erro ao atualizar turma.');
      }
    }

    async function persistStudentsMutation(mutatorFn, successMessage) {
      if (!state.isCloudMode) {
        const currentList = [...(state.localDb.students || [])];
        const nextList = mutatorFn(currentList);
        state.localDb.students = nextList;
        saveLocalDatabase(state.localDb);
        state.students = sortClassStudents(nextList.filter((s) => s.active !== false));
        renderAll();
        if (successMessage) showToast(successMessage);
        return;
      }

      if (!state.user) return;
      await mutatorFn(db, appId);
      if (successMessage) showToast(successMessage);
    }

    function getNextClassEndOrder(classId) {
      return state.students
        .filter((s) => s.classId === classId && s.placement === 'end')
        .reduce((max, s) => Math.max(max, Number(s.endOrder ?? s.createdAt ?? 0)), Date.now());
    }

    // =========================================================================
    // 8. CÁLCULOS E ESTATÍSTICAS
    // =========================================================================
    function getSchoolStats() {
      const enrolledStudents = state.students.filter((st) => isStudentEnrolledOnDate(st, state.selectedDate));
      let total = enrolledStudents.length;
      let present = 0;
      let absent = 0;
      let certificate = 0;
      let pending = 0;

      enrolledStudents.forEach((st) => {
        const rec = state.attendanceMap[st.id];
        if (!rec || !rec.status) pending++;
        else if (rec.status === 'P') present++;
        else if (rec.status === 'F') absent++;
        else if (rec.status === 'A') certificate++;
      });

      return { total, present, absent, certificate, pending };
    }

    function getClassStats(classId) {
      const clsStudents = state.students.filter(
        (s) => s.classId === classId && isStudentEnrolledOnDate(s, state.selectedDate)
      );
      let present = 0;
      let absent = 0;
      let certificate = 0;
      let pending = 0;

      clsStudents.forEach((st) => {
        const rec = state.attendanceMap[st.id];
        if (!rec || !rec.status) pending++;
        else if (rec.status === 'P') present++;
        else if (rec.status === 'F') absent++;
        else if (rec.status === 'A') certificate++;
      });

      let statusLabel = 'Pendente';
      if (clsStudents.length > 0 && pending === 0) statusLabel = 'Concluída';
      else if (pending < clsStudents.length) statusLabel = 'Parcial';

      return {
        total: clsStudents.length,
        present,
        absent,
        certificate,
        pending,
        isComplete: clsStudents.length > 0 && pending === 0,
        statusLabel,
      };
    }

    function getDailyAbsencesReport(filterPeriod = 'all') {
      const list = [];
      state.students.forEach((st) => {
        if (!isStudentEnrolledOnDate(st, state.selectedDate)) return;
        const rec = state.attendanceMap[st.id];
        if (rec && (rec.status === 'F' || rec.status === 'A' || rec.status === 'T')) {
          const cls = state.classesConfig.find((c) => c.id === st.classId);
          if (filterPeriod === 'all' || (cls && cls.period === filterPeriod)) {
            list.push({
              student: st,
              classInfo: cls,
              status: rec.status,
              note: rec.note || '',
              cid: rec.cid || '',
              certificateDays: rec.certificateDays || '',
              transferDate: rec.transferDate || '',
              updatedBy: rec.updatedBy || '',
            });
          }
        }
      });
      list.sort((a, b) => {
        const cA = a.classInfo?.id || '';
        const cB = b.classInfo?.id || '';
        if (cA !== cB) return cA.localeCompare(cB);
        return a.student.name.localeCompare(b.student.name, 'pt-BR');
      });
      return list;
    }

    // =========================================================================
    // 9. RENDERIZAÇÃO DA INTERFACE
    // =========================================================================
    function renderHeaderAndControls() {
      const dateInfo = formatDateDisplay(state.selectedDate);
      const isToday = state.selectedDate === state.todayDate;

      const datePickerEl = document.getElementById('date-picker');
      datePickerEl.max = state.todayDate;
      datePickerEl.value = state.selectedDate;
      document.getElementById('date-weekday-display').textContent = `${dateInfo.short} • ${dateInfo.weekday}`;

      const whoLabel = document.getElementById('current-who-label');
      if (whoLabel) {
        const op = getEffectiveOperatorName();
        whoLabel.textContent = op || 'Selecionar quem é...';
      }

      const badge = document.getElementById('date-badge');
      const btnToday = document.getElementById('btn-go-today');
      const btnNextDay = document.getElementById('btn-next-day');
      const pastBanner = document.getElementById('past-date-banner');
      const isAtOrAfterToday = state.selectedDate >= state.todayDate;

      if (btnNextDay) {
        btnNextDay.disabled = isAtOrAfterToday;
        btnNextDay.classList.toggle('opacity-30', isAtOrAfterToday);
        btnNextDay.classList.toggle('cursor-not-allowed', isAtOrAfterToday);
        btnNextDay.classList.toggle('pointer-events-none', isAtOrAfterToday);
      }

      if (isToday) {
        badge.textContent = 'Hoje';
        badge.className = 'text-[10px] uppercase tracking-wider font-bold bg-emerald-500 text-white px-2 py-0.5 rounded-md';
        btnToday.classList.add('hidden');
        pastBanner.classList.add('hidden');
      } else {
        badge.textContent = 'Anterior';
        badge.className = 'text-[10px] uppercase tracking-wider font-bold bg-amber-400 text-slate-900 px-2 py-0.5 rounded-md';
        btnToday.classList.remove('hidden');
        pastBanner.classList.remove('hidden');
        document.getElementById('past-date-text').innerHTML = `Você está visualizando/editando a chamada de uma data anterior: <strong>${dateInfo.short} (${dateInfo.weekday})</strong>. Qualquer alteração será salva neste dia.`;
      }

      document.querySelectorAll('.role-btn').forEach((btn) => {
        const role = btn.dataset.role;
        if (role === state.activeRole) {
          btn.className = 'role-btn flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition border bg-blue-900 text-white border-blue-900 shadow-xs';
        } else {
          btn.className = 'role-btn flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition border bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100';
        }
      });

      enforceUserAccessRules();
      const hasFullAccess = canManageSchoolData();
      const isRestrictedTeacher = isRestrictedTeacherUser();

      const btnManageDesktop = document.getElementById('btn-manage-desktop');
      const btnManageMobile = document.getElementById('btn-manage-mobile');
      const btnOpenCloudConnect = document.getElementById('btn-open-cloud-connect');
      if (btnOpenCloudConnect) {
        if (!hasFullAccess) {
          btnOpenCloudConnect.classList.remove('hidden');
        } else {
          btnOpenCloudConnect.classList.add('hidden');
        }
      }
      if (btnManageDesktop) {
        if (hasFullAccess) {
          btnManageDesktop.classList.remove('hidden');
          btnManageDesktop.classList.add('md:inline-flex');
        } else {
          btnManageDesktop.classList.remove('md:inline-flex');
          btnManageDesktop.classList.add('hidden');
        }
      }
      if (btnManageMobile) {
        if (hasFullAccess) {
          btnManageMobile.classList.remove('hidden');
        } else {
          btnManageMobile.classList.add('hidden');
        }
      }

      const roleBtnsContainer = document.getElementById('role-buttons-container');
      if (roleBtnsContainer) {
        roleBtnsContainer.classList.toggle('hidden', isRestrictedTeacher);
      }

      const schoolStats = getSchoolStats();
      const totalOut = schoolStats.absent + schoolStats.certificate;
      const reportBadge = document.getElementById('report-badge-count');
      if (totalOut > 0) {
        reportBadge.textContent = totalOut;
        reportBadge.classList.remove('hidden');
      } else {
        reportBadge.classList.add('hidden');
      }
    }

    function renderInspectorView() {
      const dateInfo = formatDateDisplay(state.selectedDate);
      const stats = getSchoolStats();
      const displayedClasses = state.classesConfig.filter((cls) =>
        state.periodFilter === 'all' ? true : cls.period === state.periodFilter
      );

      const cardsHTML = displayedClasses.map((cls) => {
        const st = getClassStats(cls.id);
        const isMorning = cls.period === 'Manhã';
        return `
          <button
            type="button"
            data-open-class="${cls.id}"
            class="open-class-card text-left bg-white rounded-2xl p-4 border transition-all hover:shadow-md active:scale-[0.99] flex flex-col justify-between ${
              st.isComplete ? 'border-emerald-300 ring-1 ring-emerald-100' : 'border-slate-200 hover:border-blue-400'
            }"
          >
            <div>
              <div class="flex items-center justify-between gap-2">
                <span class="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md ${
                  isMorning ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-900'
                }">
                  ${cls.period}
                </span>
                <span class="text-[11px] font-bold ${
                  st.statusLabel === 'Concluída'
                    ? 'text-emerald-600'
                    : st.statusLabel === 'Parcial'
                    ? 'text-amber-600'
                    : 'text-slate-400'
                }">
                  ${st.statusLabel}
                </span>
              </div>

              <h3 class="text-lg font-extrabold text-slate-800 mt-2">${escapeHTML(cls.name)}</h3>
              <p class="text-xs text-slate-500 truncate">${escapeHTML(cls.teacher)}</p>
            </div>

            <div class="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
              <span class="text-emerald-600" title="Presentes">P: ${st.present}</span>
              <span class="text-rose-600" title="Faltas">F: ${st.absent}</span>
              <span class="text-blue-700" title="Atestados">A: ${st.certificate}</span>
              <span class="text-slate-400 font-normal">(${st.total})</span>
            </div>
          </button>
        `;
      }).join('');

      return `
        <div class="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2.5 py-0.5 bg-blue-100 text-blue-900 text-xs font-bold rounded-full">
                Painel da Inspetoria
              </span>
              <span class="text-xs text-slate-500 font-medium">
                ${state.inspectors.map((i) => escapeHTML(i.name)).join(' • ')}
              </span>
            </div>
            <h2 class="text-lg sm:text-xl font-bold text-slate-800 mt-1">
              Acompanhamento Geral — ${dateInfo.short}
            </h2>
            <p class="text-xs sm:text-sm text-slate-500">
              Clique em qualquer sala abaixo para abrir a chamada, lançar atestados ou conferir presença.
            </p>
          </div>

          <div class="flex items-center bg-slate-100 p-1 rounded-xl self-start sm:self-center">
            <button type="button" data-filter-period="all" class="filter-period-btn px-3 py-1.5 rounded-lg text-xs font-bold transition ${state.periodFilter === 'all' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-700'}">
              Todas (10)
            </button>
            <button type="button" data-filter-period="Manhã" class="filter-period-btn px-3 py-1.5 rounded-lg text-xs font-bold transition ${state.periodFilter === 'Manhã' ? 'bg-white text-amber-700 shadow-xs' : 'text-slate-500 hover:text-slate-700'}">
              Manhã (A)
            </button>
            <button type="button" data-filter-period="Tarde" class="filter-period-btn px-3 py-1.5 rounded-lg text-xs font-bold transition ${state.periodFilter === 'Tarde' ? 'bg-white text-blue-900 shadow-xs' : 'text-slate-500 hover:text-slate-700'}">
              Tarde (B)
            </button>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
            <span class="text-slate-500 text-xs font-semibold">Total de Alunos</span>
            <p class="text-2xl sm:text-3xl font-extrabold text-slate-800 mt-1">${stats.total}</p>
            <p class="text-[11px] text-slate-400 mt-0.5">${stats.pending} não marcados</p>
          </div>

          <div class="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200 shadow-xs">
            <span class="text-emerald-700 text-xs font-semibold">Presentes</span>
            <p class="text-2xl sm:text-3xl font-extrabold text-emerald-700 mt-1">${stats.present}</p>
            <p class="text-[11px] text-emerald-600/80 mt-0.5">
              ${stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0}% da escola
            </p>
          </div>

          <div class="bg-rose-50/70 p-4 rounded-2xl border border-rose-200 shadow-xs">
            <span class="text-rose-700 text-xs font-semibold">Faltas</span>
            <p class="text-2xl sm:text-3xl font-extrabold text-rose-700 mt-1">${stats.absent}</p>
            <p class="text-[11px] text-rose-600/80 mt-0.5">Sem justificativa</p>
          </div>

          <div class="bg-blue-50/70 p-4 rounded-2xl border border-blue-200 shadow-xs">
            <span class="text-blue-900 text-xs font-semibold">Com Atestado</span>
            <p class="text-2xl sm:text-3xl font-extrabold text-blue-800 mt-1">${stats.certificate}</p>
            <p class="text-[11px] text-blue-700/80 mt-0.5">Justificados no dia</p>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          ${cardsHTML}
        </div>
      `;
    }

    function renderClassRosterHTML() {
      const activeClass = state.classesConfig.find((c) => c.id === state.selectedClassId) || state.classesConfig[0];
      if (!activeClass) return '';

      const classStudents = sortClassStudents(
        state.students.filter((s) => s.classId === activeClass.id && isStudentEnrolledOnDate(s, state.selectedDate))
      );
      const filteredStudents = classStudents.filter((s) =>
        s.name.toLowerCase().includes(state.searchStudent.toLowerCase())
      );
      const st = getClassStats(activeClass.id);

      let classSelectorBar = '';
      if (state.activeRole === 'teacher') {
        const restrictedIds = isRestrictedTeacherUser() ? getTeacherAssignedClassIds() : null;
        const availableClasses = restrictedIds
          ? state.classesConfig.filter((c) => restrictedIds.includes(c.id))
          : state.classesConfig;

        const morningBtns = availableClasses
          .filter((c) => c.period === 'Manhã')
          .map((cls) => {
            const cSt = getClassStats(cls.id);
            const active = cls.id === state.selectedClassId;
            return `
              <button type="button" data-select-class="${cls.id}" class="select-class-btn shrink-0 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition flex items-center gap-1.5 ${
                active ? 'bg-amber-500 text-white border-amber-500 shadow-xs' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-amber-50'
              }">
                <span>${escapeHTML(cls.name)}</span>
                ${cSt.isComplete ? '<span>✓</span>' : ''}
              </button>
            `;
          }).join('');

        const restrictedIdsTarde = isRestrictedTeacherUser() ? getTeacherAssignedClassIds() : null;
        const availableClassesTarde = restrictedIdsTarde
          ? state.classesConfig.filter((c) => restrictedIdsTarde.includes(c.id))
          : state.classesConfig;

        const afternoonBtns = availableClassesTarde
          .filter((c) => c.period === 'Tarde')
          .map((cls) => {
            const cSt = getClassStats(cls.id);
            const active = cls.id === state.selectedClassId;
            return `
              <button type="button" data-select-class="${cls.id}" class="select-class-btn shrink-0 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition flex items-center gap-1.5 ${
                active ? 'bg-blue-900 text-white border-blue-900 shadow-xs' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50'
              }">
                <span>${escapeHTML(cls.name)}</span>
                ${cSt.isComplete ? '<span>✓</span>' : ''}
              </button>
            `;
          }).join('');

        classSelectorBar = `
          <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold uppercase tracking-wider text-slate-400">
                Escolha a Sala (Manhã A / Tarde B)
              </span>
              ${!isRestrictedTeacherUser() ? `
                <button type="button" id="btn-back-inspector" class="text-xs font-bold text-blue-900 hover:underline">
                  Ver painel geral →
                </button>
              ` : `<span class="text-[11px] font-semibold text-slate-500">Acesso restrito à sua chamada</span>`}
            </div>
            <div class="space-y-2">
              <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                <span class="text-xs font-bold text-amber-800 bg-amber-100 px-2.5 py-1.5 rounded-lg shrink-0">Manhã:</span>
                ${morningBtns}
              </div>
              <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                <span class="text-xs font-bold text-blue-900 bg-blue-100 px-2.5 py-1.5 rounded-lg shrink-0">Tarde:</span>
                ${afternoonBtns}
              </div>
            </div>
          </div>
        `;
      }

      let peBar = '';
      if (state.activeRole === 'pe') {
        const dateInfo = formatDateDisplay(state.selectedDate);
        const isPeDay = dateInfo.dayIndex >= 1 && dateInfo.dayIndex <= 3;
        const peClasses = state.classesConfig.filter((c) => c.peTeacherId === state.selectedPeId);

        const peTeacherBtns = state.peTeachers.map((pe) => `
          <button type="button" data-select-pe="${pe.id}" class="select-pe-btn px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition text-left ${
            state.selectedPeId === pe.id
              ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
          }">
            ${escapeHTML(pe.name)}
          </button>
        `).join('');

        const peClassTabs = peClasses.length > 0
          ? peClasses.map((cls) => {
              const cSt = getClassStats(cls.id);
              const active = cls.id === state.selectedClassId;
              return `
                <button type="button" data-select-class="${cls.id}" class="select-class-btn shrink-0 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition flex items-center gap-2 ${
                  active ? 'bg-slate-800 text-white border-slate-800 shadow-xs' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }">
                  <span>${escapeHTML(cls.name)}</span>
                  ${cSt.isComplete ? '<span class="text-emerald-400">✓</span>' : ''}
                </button>
              `;
            }).join('')
          : '<span class="text-xs text-slate-500">Nenhuma turma vinculada a este professor.</span>';

        peBar = `
          <div class="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span class="px-2.5 py-0.5 bg-indigo-100 text-indigo-800 text-xs font-bold rounded-full">
                  Educação Física • Segunda a Quarta
                </span>
                <h2 class="text-lg sm:text-xl font-bold text-slate-800 mt-1">
                  Selecione o Professor(a) de Ed. Física
                </h2>
              </div>
              <div class="flex flex-col sm:flex-row gap-2">
                ${peTeacherBtns}
              </div>
            </div>

            ${!isPeDay ? `
              <div class="bg-indigo-50 border border-indigo-200 rounded-xl p-3 text-xs sm:text-sm text-indigo-950">
                <strong>Aviso de Grade:</strong> Hoje é <strong>${dateInfo.weekday}</strong>. As aulas regulares de Educação Física acontecem de <strong>Segunda a Quarta-feira</strong>, mas você pode consultar ou atualizar a chamada normalmente abaixo.
              </div>
            ` : ''}

            <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              ${peClassTabs}
            </div>
          </div>
        `;
      }

      const studentsListHTML = filteredStudents.length === 0
        ? `
          <div class="bg-white rounded-2xl p-8 text-center border border-slate-200">
            <p class="text-slate-600 font-semibold">Nenhum aluno encontrado nesta turma.</p>
            ${canManageSchoolData() ? `
              <button type="button" id="btn-empty-manage" class="mt-3 inline-flex items-center gap-2 px-4 py-2 bg-blue-900 text-white text-xs font-bold rounded-xl">
                Cadastrar Alunos Agora
              </button>
            ` : `<p class="text-xs text-slate-400 mt-2">Apenas a gestão pode cadastrar alunos.</p>`}
          </div>
        `
        : filteredStudents.map((student, index) => {
            const rec = state.attendanceMap[student.id] || {};
            const status = rec.status;
            const hasFullAccess = isFullAccessUser();
            const isEndStudent = student.placement === 'end';

            if (status === 'T') {
              const transferDateFormatted = rec.transferDate ? formatDateDisplay(rec.transferDate).short : '';
              return `
                <div class="rounded-2xl p-3.5 sm:p-4 border border-purple-200 bg-purple-50/50 transition-all shadow-xs">
                  <div class="flex items-center justify-between gap-3">
                    <div class="flex items-center gap-3 min-w-0">
                      <span class="w-7 h-7 rounded-lg bg-purple-100 text-purple-800 font-bold text-xs flex items-center justify-center shrink-0">
                        ${index + 1}
                      </span>
                      <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-2">
                          <h3 class="text-base font-bold text-slate-800 truncate">
                            ${escapeHTML(student.name)}
                          </h3>
                          <span class="text-[11px] font-extrabold bg-purple-100 text-purple-900 px-2 py-0.5 rounded-md">
                            Transferido${transferDateFormatted ? ` em ${escapeHTML(transferDateFormatted)}` : ''}
                          </span>
                        </div>
                        ${rec.updatedBy ? `<p class="text-[11px] text-slate-400 mt-0.5">Registrado por: ${escapeHTML(rec.updatedBy)}</p>` : ''}
                      </div>
                    </div>

                    ${hasFullAccess ? `
                      <button
                        type="button"
                        data-edit-transfer="${student.id}"
                        class="edit-transfer-btn shrink-0 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold bg-white hover:bg-purple-100 text-purple-900 border border-purple-300 transition active:scale-95"
                      >
                        Editar
                      </button>
                    ` : ''}
                  </div>
                </div>
              `;
            }

            let cardBg = 'border-slate-200 bg-white';
            if (status === 'P') cardBg = 'border-emerald-200 bg-emerald-50/20';
            else if (status === 'F') cardBg = 'border-rose-200 bg-rose-50/20';
            else if (status === 'A') cardBg = 'border-blue-300 bg-blue-50/25';

            return `
              <div class="rounded-2xl p-3.5 sm:p-4 border transition-all shadow-xs ${cardBg}">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div class="flex items-start gap-3">
                    <span class="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      ${index + 1}
                    </span>
                    <div>
                      <div class="flex flex-wrap items-center gap-2">
                        <h3 class="text-base font-bold text-slate-800 leading-snug">
                          ${escapeHTML(student.name)}
                        </h3>
                        
                        ${status === 'A' ? '<span class="text-[11px] font-extrabold bg-blue-100 text-blue-900 px-2 py-0.5 rounded-md">Com Atestado</span>' : ''}
                      </div>
                      ${rec.updatedBy ? `<p class="text-[11px] text-slate-400 mt-0.5">Atualizado por: ${escapeHTML(rec.updatedBy)}</p>` : ''}
                    </div>
                  </div>

                  <div class="grid grid-cols-2 ${hasFullAccess ? 'sm:flex' : 'sm:flex'} sm:items-center gap-2">
                    <button
                      type="button"
                      data-status="P"
                      data-student-id="${student.id}"
                      ${isWeekendISO(state.selectedDate) ? 'disabled' : ''}
                      class="status-btn flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition border ${
                        isWeekendISO(state.selectedDate)
                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                          : `active:scale-95 ${
                              status === 'P'
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200'
                            }`
                      }"
                    >
                      <span>Presente</span>
                    </button>

                    <button
                      type="button"
                      data-status="F"
                      data-student-id="${student.id}"
                      ${isWeekendISO(state.selectedDate) ? 'disabled' : ''}
                      class="status-btn flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition border ${
                        isWeekendISO(state.selectedDate)
                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                          : `active:scale-95 ${
                              status === 'F'
                                ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200'
                            }`
                      }"
                    >
                      <span>Falta</span>
                    </button>

                    ${hasFullAccess ? `
                      <button
                        type="button"
                        data-status="A"
                        data-student-id="${student.id}"
                        class="status-btn flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition border active:scale-95 ${
                          status === 'A'
                            ? 'bg-blue-800 text-white border-blue-800 shadow-xs'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-blue-50 hover:text-blue-800 hover:border-blue-200'
                        }"
                      >
                        <span>Atestado</span>
                      </button>

                      <button
                        type="button"
                        data-status="T"
                        data-student-id="${student.id}"
                        class="status-btn flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition border active:scale-95 bg-slate-50 text-slate-600 border-slate-200 hover:bg-purple-50 hover:text-purple-800 hover:border-purple-200"
                      >
                        <span>Transferido</span>
                      </button>
                    ` : ''}
                  </div>
                </div>

                ${status === 'A' ? `
                  <div class="mt-3 pt-2.5 border-t border-blue-200/70 flex items-center justify-between gap-2 bg-blue-50/80 px-3 py-2 rounded-xl">
                    <div class="text-xs text-blue-950">
                      <strong>Atestado:</strong>
                      <span class="font-bold text-blue-900">${Math.max(1, Number(rec.certificateDays || 1))} ${Math.max(1, Number(rec.certificateDays || 1)) === 1 ? 'dia' : 'dias'}</span>
                      ${rec.cid ? `<span class="ml-1.5 font-extrabold bg-white/80 text-blue-950 px-1.5 py-0.5 rounded border border-blue-200">CID: ${escapeHTML(rec.cid)}</span>` : ''}
                      ${rec.note ? `<span class="ml-1.5">${escapeHTML(rec.note)}</span>` : `<span class="ml-1.5 text-blue-700/70 italic">Sem observação adicional</span>`}
                    </div>
                    ${hasFullAccess ? `
                      <button
                        type="button"
                        data-edit-note="${student.id}"
                        class="edit-note-btn shrink-0 text-xs font-bold text-blue-900 hover:text-blue-950 bg-blue-200/70 px-2.5 py-1 rounded-lg"
                      >
                        Editar atestado
                      </button>
                    ` : ''}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('');

      return `
        ${classSelectorBar}
        ${peBar}

        <div class="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div class="flex items-center gap-2">
                <span class="inline-flex items-center text-xs font-bold px-2.5 py-0.5 rounded-full ${
                  activeClass.period === 'Manhã' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-900'
                }">
                  Período da ${activeClass.period}
                </span>
                <span class="text-xs text-slate-400 font-medium">
                  ${classStudents.length} alunos • ${st.pending} não marcados
                </span>
              </div>
              <h2 class="text-2xl font-extrabold text-slate-800 mt-1">
                ${escapeHTML(activeClass.name)}
              </h2>
              <p class="text-sm text-slate-500 font-medium">
                Regente: <span class="text-slate-700">${escapeHTML(activeClass.teacher)}</span>
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <div class="px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-xl text-center min-w-[72px]">
                <span class="block text-[11px] font-bold text-emerald-700">Presentes</span>
                <span class="text-lg font-extrabold text-emerald-700">${st.present}</span>
              </div>
              <div class="px-3 py-2 bg-rose-50 border border-rose-200 rounded-xl text-center min-w-[72px]">
                <span class="block text-[11px] font-bold text-rose-700">Faltas</span>
                <span class="text-lg font-extrabold text-rose-700">${st.absent}</span>
              </div>
              <div class="px-3 py-2 bg-blue-50 border border-blue-200 rounded-xl text-center min-w-[72px]">
                <span class="block text-[11px] font-bold text-blue-900">Atestados</span>
                <span class="text-lg font-extrabold text-blue-800">${st.certificate}</span>
              </div>
            </div>
          </div>

          <div class="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div class="relative flex-1">
              <input
                id="search-student-input"
                type="text"
                value="${escapeHTML(state.searchStudent)}"
                placeholder="Buscar aluno nesta sala..."
                class="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>

            <div class="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <button
                id="btn-mark-all-present"
                type="button"
                data-class-id="${activeClass.id}"
                ${isWeekendISO(state.selectedDate) ? 'disabled' : ''}
                class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs transition ${
                  isWeekendISO(state.selectedDate)
                    ? 'bg-slate-400 cursor-not-allowed opacity-70'
                    : 'bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99]'
                }"
              >
                <span>${isWeekendISO(state.selectedDate) ? 'Sem aula (Fim de semana)' : '✓ Marcar Todos Presentes'}</span>
              </button>

              <button
                id="btn-mark-all-absent"
                type="button"
                data-class-id="${activeClass.id}"
                ${isWeekendISO(state.selectedDate) ? 'disabled' : ''}
                class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs transition ${
                  isWeekendISO(state.selectedDate)
                    ? 'bg-slate-400 cursor-not-allowed opacity-70'
                    : 'bg-rose-600 hover:bg-rose-700 active:scale-[0.99]'
                }"
              >
                <span>${isWeekendISO(state.selectedDate) ? 'Sem aula (Fim de semana)' : '✕ Todos Faltaram'}</span>
              </button>
            </div>
          </div>
        </div>

        <div class="space-y-2.5">
          ${studentsListHTML}
        </div>
      `;
    }

    function renderAll() {
      renderHeaderAndControls();
      const container = document.getElementById('app-content');

      const activeElement = document.activeElement;
      const wasSearching = activeElement && activeElement.id === 'search-student-input';
      const cursorPos = wasSearching ? activeElement.selectionStart : 0;

      if (state.activeRole === 'inspector') {
        container.innerHTML = renderInspectorView();
      } else {
        container.innerHTML = renderClassRosterHTML();
      }

      if (wasSearching) {
        const newInput = document.getElementById('search-student-input');
        if (newInput) {
          newInput.focus();
          newInput.setSelectionRange(cursorPos, cursorPos);
        }
      }

      if (!document.getElementById('modal-report').classList.contains('hidden')) {
        renderReportModalContent();
      }
      if (!document.getElementById('modal-manage').classList.contains('hidden')) {
        renderManageModalContent();
      }
    }

    // =========================================================================
    // 10. LÓGICA DOS MODAIS (ATESTADO, RELATÓRIO WHATSAPP E GERENCIAMENTO)
    // =========================================================================
    function extractDaysFromNoteText(noteText) {
      const m = String(noteText || '').match(/(\d+)\s*dia/i);
      if (m && Number(m[1]) >= 1) return Math.min(90, Number(m[1]));
      return 1;
    }

    function openNoteModal(studentId) {
      const student = state.students.find((s) => s.id === studentId);
      if (!student) return;
      const rec = state.attendanceMap[studentId] || {};

      state.activeNoteStudentId = studentId;
      document.getElementById('note-student-name').textContent = student.name;
      document.getElementById('note-input').value = rec.note || '';
      const cidInput = document.getElementById('note-cid-input');
      if (cidInput) cidInput.value = rec.cid || '';
      const inferredDays = rec.certificateDays ? Math.max(1, Number(rec.certificateDays)) : extractDaysFromNoteText(rec.note);
      const daysInput = document.getElementById('note-days-input');
      if (daysInput) daysInput.value = inferredDays;

      const removeBtn = document.getElementById('btn-remove-certificate');
      if (removeBtn) {
        removeBtn.classList.toggle('hidden', rec.status !== 'A');
      }

      const modal = document.getElementById('modal-note');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      if (cidInput) cidInput.focus();
      else document.getElementById('note-input').focus();
    }

    function closeNoteModal() {
      state.activeNoteStudentId = null;
      const modal = document.getElementById('modal-note');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    async function removeStudentCertificate(studentId) {
      const rec = state.attendanceMap[studentId] || {};
      const startDate = rec.certificateStartDate || state.selectedDate;
      const certDays = Math.max(1, Number(rec.certificateDays || 1));

      const datesToClear = new Set([state.selectedDate]);
      for (let offset = 0; offset < certDays; offset++) {
        datesToClear.add(shiftDateISO(startDate, offset));
      }

      const allKnownDates = Object.keys({
        ...(state.localDb?.attendanceByDate || {}),
        ...(state.cloudAttendanceCache || {}),
      });
      allKnownDates.forEach((dKey) => {
        const dayRec =
          state.cloudAttendanceCache?.[dKey]?.[studentId] ||
          state.localDb?.attendanceByDate?.[dKey]?.[studentId];
        if (
          dayRec &&
          dayRec.status === 'A' &&
          (dayRec.certificateStartDate === startDate ||
            (dKey >= startDate && dKey <= shiftDateISO(startDate, certDays - 1)))
        ) {
          datesToClear.add(dKey);
        }
      });

      const clearedRecord = {
        status: '',
        note: '',
        cid: '',
        transferDate: '',
        certificateDays: 0,
        certificateStartDate: '',
        updatedBy: getRoleLabel(),
        updatedAt: Date.now(),
      };

      if (!state.isCloudMode) {
        if (!state.localDb.attendanceByDate) state.localDb.attendanceByDate = {};
        datesToClear.forEach((dKey) => {
          if (state.localDb.attendanceByDate[dKey]?.[studentId]?.status === 'A') {
            delete state.localDb.attendanceByDate[dKey][studentId];
          }
        });
        if (!state.localDb.attendanceByDate[state.selectedDate]) {
          state.localDb.attendanceByDate[state.selectedDate] = {};
        }
        state.localDb.attendanceByDate[state.selectedDate][studentId] = clearedRecord;
        saveLocalDatabase(state.localDb);
        subscribeToDailyAttendance(state.selectedDate);
        showToast('Atestado removido!');
        return;
      }

      if (!state.user) return;

      for (const dKey of datesToClear) {
        const currentDayRec = state.cloudAttendanceCache?.[dKey]?.[studentId];
        if (dKey === state.selectedDate || currentDayRec?.status === 'A') {
          const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'daily_attendance', dKey);
          await setDoc(
            docRef,
            {
              date: dKey,
              records: { [studentId]: clearedRecord },
              lastUpdatedAt: Date.now(),
            },
            { merge: true }
          );
        }
      }

      showToast('Atestado removido!');
    }

    function openTransferModal(studentId) {
      const student = state.students.find((s) => s.id === studentId);
      if (!student) return;
      const rec = state.attendanceMap[studentId] || {};

      state.activeTransferStudentId = studentId;
      document.getElementById('transfer-student-name').textContent = student.name;
      document.getElementById('transfer-date-input').value = rec.transferDate || state.selectedDate;

      const modal = document.getElementById('modal-transfer');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      document.getElementById('transfer-date-input').focus();
    }

    function closeTransferModal() {
      state.activeTransferStudentId = null;
      const modal = document.getElementById('modal-transfer');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function renderReportModalContent() {
      const dateInfo = formatDateDisplay(state.selectedDate);
      document.getElementById('report-modal-title').textContent = `Resumo de Faltas e Atestados — ${dateInfo.short}`;
      document.getElementById('report-modal-subtitle').textContent = `${dateInfo.weekday} • Escola Marygnez Franzolin`;

      document.querySelectorAll('.report-period-btn').forEach((btn) => {
        if (btn.dataset.period === state.periodFilter) {
          btn.className = 'report-period-btn px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-900 text-white';
        } else {
          btn.className = 'report-period-btn px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-slate-600 border border-slate-200';
        }
      });

      const list = getDailyAbsencesReport(state.periodFilter);
      const container = document.getElementById('report-list-container');

      if (list.length === 0) {
        container.innerHTML = `
          <div class="text-center py-10">
            <p class="font-bold text-slate-700">Nenhuma falta ou atestado neste filtro!</p>
            <p class="text-xs text-slate-400 mt-1">Todos os alunos avaliados estão presentes.</p>
          </div>
        `;
        return;
      }

      container.innerHTML = list.map((item) => {
        const isCert = item.status === 'A';
        const isTrans = item.status === 'T';
        const boxClass = isCert
          ? 'bg-blue-50/70 border-blue-200'
          : isTrans
          ? 'bg-purple-50/70 border-purple-200'
          : 'bg-rose-50/70 border-rose-200';
        const badgeClass = isCert
          ? 'bg-blue-800 text-white'
          : isTrans
          ? 'bg-purple-800 text-white'
          : 'bg-rose-600 text-white';
        const badgeText = isCert ? 'ATESTADO' : isTrans ? 'TRANSFERIDO' : 'FALTA';
        const transferDateTxt = item.transferDate ? formatDateDisplay(item.transferDate).short : '';
        const certMeta = isCert
          ? `${item.certificateDays ? `${item.certificateDays} ${Number(item.certificateDays) === 1 ? 'dia' : 'dias'}` : ''}${item.cid ? `${item.certificateDays ? ' • ' : ''}CID: ${item.cid}` : ''}${item.note ? `${(item.certificateDays || item.cid) ? ' • ' : ''}${item.note}` : ''}`
          : item.note;

        return `
          <div class="p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${boxClass}">
            <div>
              <div class="flex items-center gap-2">
                <span class="text-xs font-extrabold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                  ${escapeHTML(item.classInfo?.name || '')}
                </span>
                <span class="font-bold text-sm text-slate-800">${escapeHTML(item.student.name)}</span>
              </div>
              ${isTrans && transferDateTxt ? `<p class="text-xs text-purple-950 mt-1 font-medium">Data da transferência: ${escapeHTML(transferDateTxt)}</p>` : ''}
              ${certMeta ? `<p class="text-xs text-blue-950 mt-1 font-medium">${isCert ? 'Atestado: ' : 'Obs.: '}${escapeHTML(certMeta)}</p>` : ''}
              ${item.updatedBy ? `<p class="text-[11px] text-slate-500 mt-0.5">Registrado por: ${escapeHTML(item.updatedBy)}</p>` : ''}
            </div>

            <span class="self-start sm:self-center text-xs font-extrabold px-2.5 py-1 rounded-lg ${badgeClass}">
              ${badgeText}
            </span>
          </div>
        `;
      }).join('');
    }

    function copyWhatsAppSummary() {
      const dateInfo = formatDateDisplay(state.selectedDate);
      const stats = getSchoolStats();
      const list = getDailyAbsencesReport(state.periodFilter);

      const lines = [
        `📋 *CHAMADA - ESCOLA MARYGNEZ FRANZOLIN*`,
        `📅 Data: *${dateInfo.short}* (${dateInfo.weekday})`,
        ``,
        `📊 *Resumo Geral:*`,
        `✅ Presentes: ${stats.present}`,
        `❌ Faltas: ${stats.absent}`,
        `📄 Atestados: ${stats.certificate}`,
        `⏳ Não marcados: ${stats.pending}`,
        `👥 Total Matriculados: ${stats.total}`,
        ``,
      ];

      if (list.length > 0) {
        const periodLabel = state.periodFilter === 'all' ? 'Todos os Períodos' : state.periodFilter;
        lines.push(`🚨 *Alunos Ausentes / Atestados (${periodLabel}):*`);
        list.forEach((item) => {
          const tag = item.status === 'A' ? '📄 ATESTADO' : '❌ FALTA';
          const certDetails = [];
          if (item.certificateDays) certDetails.push(`${item.certificateDays} ${Number(item.certificateDays) === 1 ? 'dia' : 'dias'}`);
          if (item.cid) certDetails.push(`CID: ${item.cid}`);
          if (item.note) certDetails.push(item.note);
          const obs = certDetails.length > 0 ? ` — _${certDetails.join(' • ')}_` : '';
          lines.push(`• *${item.classInfo?.name}* - ${item.student.name}: ${tag}${obs}`);
        });
      } else {
        lines.push(`🎉 Nenhuma falta ou atestado registrado neste filtro!`);
      }

      const text = lines.join(String.fromCharCode(10));
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          showToast('Resumo copiado! Pronto para colar no WhatsApp.');
        });
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast('Resumo copiado! Pronto para colar no WhatsApp.');
      }
    }

    function renderManageModalContent() {
      document.querySelectorAll('.manage-tab-btn').forEach((btn) => {
        if (btn.dataset.manageTab === state.manageTab) {
          btn.className = 'manage-tab-btn px-4 py-2.5 text-xs sm:text-sm font-bold rounded-t-xl border-t border-x transition bg-white text-blue-900 border-slate-200 -mb-px';
        } else {
          btn.className = 'manage-tab-btn px-4 py-2.5 text-xs sm:text-sm font-bold rounded-t-xl border-t border-x transition bg-transparent text-slate-500 border-transparent hover:text-slate-700';
        }
      });

      const body = document.getElementById('manage-modal-body');

      if (state.manageTab === 'students') {
        const classStudents = sortClassStudents(
          state.students.filter((s) => s.classId === state.manageClassId)
        );
        const classTabs = state.classesConfig.map((cls) => `
          <button type="button" data-manage-class="${cls.id}" class="manage-class-btn py-2 px-2 rounded-xl text-xs font-bold border transition ${
            state.manageClassId === cls.id
              ? 'bg-blue-900 text-white border-blue-900 shadow-xs'
              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
          }">
            ${escapeHTML(cls.name)}
          </button>
        `).join('');

        const studentsRows = classStudents.length === 0
          ? '<p class="text-sm text-slate-400 text-center py-6 bg-slate-50 rounded-xl">Nenhum aluno cadastrado nesta sala.</p>'
          : `
            <div class="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              ${classStudents.map((st, idx) => `
                <div class="flex items-center justify-between px-3.5 py-2.5 bg-white hover:bg-slate-50 gap-2">
                  ${state.editingStudentId === st.id ? `
                    <form data-save-edit-student="${st.id}" class="save-edit-student-form flex-1 flex flex-wrap items-center gap-2">
                      <input type="text" value="${escapeHTML(st.name)}" class="edit-student-name-input flex-1 min-w-[160px] px-2.5 py-1 border border-blue-400 rounded-lg text-sm" required />
                      <div class="flex items-center gap-1">
                        <label class="text-[11px] font-bold text-slate-500">Entrada:</label>
                        <input type="date" value="${escapeHTML(st.enrollmentDate || '')}" title="Data de entrada do aluno" class="edit-student-date-input px-2 py-1 border border-blue-400 rounded-lg text-xs text-slate-700" />
                      </div>
                      <button type="submit" class="px-2.5 py-1 bg-emerald-600 text-white text-xs font-bold rounded-lg">Salvar</button>
                      <button type="button" id="btn-cancel-edit-student" class="px-2 py-1 text-slate-500 text-xs font-bold">Cancelar</button>
                    </form>
                  ` : `
                    <span class="text-sm font-medium text-slate-700">
                      <strong class="text-slate-400 mr-2">${idx + 1}.</strong>
                      ${escapeHTML(st.name)}
                      ${st.enrollmentDate ? `<span class="ml-1.5 text-[10px] font-bold bg-sky-100 text-sky-900 px-1.5 py-0.5 rounded">Entrada: ${escapeHTML(formatDateDisplay(st.enrollmentDate).short)}</span>` : ''}
                      ${st.placement === 'end' ? '<span class="ml-1.5 text-[10px] font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">Final</span>' : ''}
                    </span>
                    <div class="flex items-center gap-1">
                      <button type="button" data-edit-student="${st.id}" class="edit-student-btn px-2 py-1 text-xs font-bold text-blue-800 hover:bg-blue-50 rounded-lg">
                        Editar
                      </button>
                      <button type="button" data-remove-student="${st.id}" class="remove-student-btn px-2 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg">
                        Remover
                      </button>
                    </div>
                  `}
                </div>
              `).join('')}
            </div>
          `;

        const placementSelectHTML = `
          <select
            id="select-student-placement"
            class="px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-800"
          >
            <option value="alphabetical">Ordem alfabética</option>
            <option value="end">Ao final da chamada</option>
          </select>
        `;

        body.innerHTML = `
          <div>
            <label class="block text-xs font-bold text-slate-500 uppercase mb-2">
              Selecione a Turma para Gerenciar:
            </label>
            <div class="grid grid-cols-5 gap-1.5 sm:gap-2">
              ${classTabs}
            </div>
          </div>

          <div class="bg-blue-50/70 border border-blue-100 rounded-2xl p-4 space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-xs sm:text-sm font-extrabold text-blue-950">
                Adicionar Alunos no ${escapeHTML(state.classesConfig.find((c) => c.id === state.manageClassId)?.name || '')}
              </span>
              <button type="button" id="btn-toggle-bulk" class="text-xs font-bold text-blue-800 underline hover:text-blue-950">
                ${state.isBulkMode ? 'Adicionar um por um' : 'Colar lista inteira (um nome por linha)'}
              </button>
            </div>

            ${!state.isBulkMode ? `
              <form id="form-add-single-student" class="flex flex-col sm:flex-row gap-2">
                <input id="input-single-student" type="text" placeholder="Nome completo do aluno..." class="flex-1 px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-800" required />
                <div class="flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5">
                  <label for="input-single-enrollment-date" class="text-[11px] font-bold text-slate-500 whitespace-nowrap">Entrada:</label>
                  <input id="input-single-enrollment-date" type="date" title="Data de entrada (deixe vazio se entrou no início do ano)" class="bg-transparent text-xs sm:text-sm text-slate-700 focus:outline-none" />
                </div>
                ${placementSelectHTML}
                <button type="submit" class="px-4 py-2.5 bg-blue-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs shrink-0">
                  Adicionar
                </button>
              </form>
            ` : `
              <div class="space-y-2.5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <p class="text-xs text-slate-600">
                    Cole abaixo os nomes dos alunos (<strong>um nome por linha</strong>):
                  </p>
                  <div class="flex flex-wrap items-center gap-2">
                    <div class="flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5">
                      <label for="input-bulk-enrollment-date" class="text-[11px] font-bold text-slate-500 whitespace-nowrap">Entrada:</label>
                      <input id="input-bulk-enrollment-date" type="date" title="Data de entrada para todos da lista (opcional)" class="bg-transparent text-xs text-slate-700 focus:outline-none" />
                    </div>
                    ${placementSelectHTML}
                  </div>
                </div>
                <textarea id="textarea-bulk-students" rows="5" placeholder="Ana Beatriz Silva&#10;Carlos Eduardo Souza&#10;Mariana Oliveira..." class="w-full p-3 bg-white border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-800"></textarea>
                <button type="button" id="btn-import-bulk" class="w-full py-2.5 bg-blue-900 hover:bg-blue-800 text-white text-sm font-bold rounded-xl shadow-xs">
                  Importar Lista de Alunos
                </button>
              </div>
            `}
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-slate-500 uppercase">
                Alunos Cadastrados (${classStudents.length})
              </span>
              ${classStudents.length > 0 ? `
                <button type="button" id="btn-clear-class" class="text-xs font-bold text-rose-600 hover:underline">
                  Limpar lista desta turma
                </button>
              ` : ''}
            </div>
            ${studentsRows}
          </div>
        `;
      } else if (state.manageTab === 'teachers') {
        const inspectorsInputs = state.inspectors.map((insp, idx) => `
          <div>
            <label class="block text-xs font-semibold text-slate-500 mb-1">Inspetora ${idx + 1}</label>
            <input type="text" data-insp-idx="${idx}" value="${escapeHTML(insp.name)}" class="insp-name-input w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
          </div>
        `).join('');

        const peInputs = state.peTeachers.map((pe, idx) => `
          <div>
            <label class="block text-xs font-semibold text-slate-500 mb-1">Professor(a) Ed. Física ${idx + 1}</label>
            <input type="text" data-pe-idx="${idx}" value="${escapeHTML(pe.name)}" class="pe-name-input w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
          </div>
        `).join('');

        const classesInputs = state.classesConfig.map((cls, idx) => `
          <div class="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-xs font-extrabold text-slate-800">${escapeHTML(cls.name)} (${cls.period})</span>
              <select data-class-pe-idx="${idx}" class="class-pe-select text-[11px] bg-white border border-slate-200 rounded-lg px-2 py-1 text-slate-600">
                ${state.peTeachers.map((pe) => `
                  <option value="${pe.id}" ${cls.peTeacherId === pe.id ? 'selected' : ''}>
                    Ed. Fís: ${escapeHTML(pe.name)}
                  </option>
                `).join('')}
              </select>
            </div>
            <input type="text" data-class-teacher-idx="${idx}" value="${escapeHTML(cls.teacher)}" placeholder="Nome da Professora..." class="class-teacher-input w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm" />
          </div>
        `).join('');

        const leadershipInputs = state.leadership.map((lead, idx) => `
          <div>
            <label class="block text-xs font-semibold text-slate-500 mb-1">${escapeHTML(lead.roleTitle || 'Gestão')}</label>
            <input type="text" data-lead-idx="${idx}" value="${escapeHTML(lead.name)}" class="lead-name-input w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
          </div>
        `).join('');

        body.innerHTML = `
          <form id="form-save-team" class="space-y-6">
            <div class="space-y-2.5">
              <h4 class="text-xs font-extrabold uppercase tracking-wider text-blue-900">Letícia (Acesso Total) e Flora (Apenas Chamada)</h4>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${inspectorsInputs}</div>
            </div>

            <div class="space-y-2.5">
              <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-700">Professoras Regentes das 10 Salas</h4>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${classesInputs}</div>
            </div>

            <div class="space-y-2.5">
              <h4 class="text-xs font-extrabold uppercase tracking-wider text-indigo-800">Professores de Educação Física (Segunda a Quarta)</h4>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${peInputs}</div>
            </div>

            <div class="space-y-2.5">
              <h4 class="text-xs font-extrabold uppercase tracking-wider text-emerald-800">Direção, Coordenação e Secretaria (Acesso Total)</h4>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">${leadershipInputs}</div>
            </div>

            <button type="submit" class="w-full py-3 bg-blue-900 hover:bg-blue-800 text-white font-bold rounded-xl shadow-md transition">
              Salvar Nomes da Equipe Escolar
            </button>
          </form>
        `;
      } else {
        const savedCustom = loadCustomFirebaseConfig();
        const currentJsonText = savedCustom
          ? JSON.stringify(savedCustom, null, 2)
          : '';

        body.innerHTML = `
          <div class="space-y-4">
            <div class="p-4 rounded-2xl border ${
              state.isCloudMode ? 'bg-emerald-50 border-emerald-200 text-emerald-950' : 'bg-amber-50 border-amber-200 text-amber-950'
            }">
              <p class="text-xs font-extrabold uppercase tracking-wider">
                Status Atual: ${state.isCloudMode ? 'Conectado à Nuvem (Tempo Real)' : 'Modo Local (Apenas neste dispositivo)'}
              </p>
              <p class="text-xs sm:text-sm mt-1">
                ${
                  state.isCloudMode
                    ? 'A chamada e os cadastros estão sincronizados na nuvem entre celulares, tablets e computadores.'
                    : 'Para que todas as professoras, inspetoras e professores de Ed. Física vejam a chamada atualizada em tempo real na Vercel, cole abaixo o objeto <strong>firebaseConfig</strong> do seu projeto Firebase.'
                }
              </p>
            </div>

            <div>
              <label for="textarea-firebase-config" class="block text-xs font-bold text-slate-600 mb-1.5">
                Cole aqui o JSON ou objeto firebaseConfig do Firebase:
              </label>
              <textarea
                id="textarea-firebase-config"
                rows="8"
                placeholder='{&#10;  "apiKey": "AIzaSy...",&#10;  "authDomain": "escola-marygnez.firebaseapp.com",&#10;  "projectId": "escola-marygnez",&#10;  "storageBucket": "escola-marygnez.firebasestorage.app",&#10;  "messagingSenderId": "123456789",&#10;  "appId": "1:123456789:web:abcdef"&#10;}'
                class="w-full p-3 bg-slate-900 text-emerald-300 font-mono text-xs rounded-xl border border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-800"
              >${escapeHTML(currentJsonText)}</textarea>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                id="btn-clear-cloud-config"
                class="px-4 py-2.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl"
              >
                Usar Apenas Modo Local
              </button>

              <button
                type="button"
                id="btn-save-cloud-config"
                class="px-5 py-2.5 text-xs sm:text-sm font-bold bg-blue-900 hover:bg-blue-800 text-white rounded-xl shadow-xs"
              >
                Salvar e Conectar na Nuvem
              </button>
            </div>
          </div>
        `;
      }
    }

    function parseFirebaseConfigInput(rawText) {
      if (!rawText) return null;
      let cleaned = rawText.trim();
      const objMatch = cleaned.match(/\{[\s\S]*\}/);
      if (!objMatch) return null;
      cleaned = objMatch[0];

      try {
        return JSON.parse(cleaned);
      } catch (e) {
        const jsonified = cleaned
          .replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":')
          .replace(/'/g, '"')
          .replace(/,\s*([}\]])/g, '$1');
        return JSON.parse(jsonified);
      }
    }

    // =========================================================================
    // 11. EVENT LISTENERS (DELEGAÇÃO DE EVENTOS VANILLA JS)
    // =========================================================================
    document.addEventListener('click', async (e) => {
      const gateChoiceBtn = e.target.closest('.gate-who-choice-btn');
      if (gateChoiceBtn) {
        const chosenName = gateChoiceBtn.dataset.gateWhoChoice;
        document.getElementById('gate-who-custom-input').value = chosenName;
        syncPasswordFieldVisibility(chosenName, 'gate-password-box', 'gate-who-password-input');
        document.querySelectorAll('.gate-who-choice-btn').forEach((btn) => {
          const isMatch = btn.dataset.gateWhoChoice === chosenName;
          btn.className = `gate-who-choice-btn w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-between transition ${
            isMatch
              ? 'bg-blue-900 text-white border-blue-900 shadow-xs'
              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-200'
          }`;
        });
        return;
      }

      if (e.target.closest('#btn-enter-system-who')) {
        const chosenName = document.getElementById('gate-who-custom-input').value.trim();
        if (!chosenName) {
          showToast('Escolha ou digite seu nome para entrar.');
          return;
        }
        let unlockedFullAccess = false;
        if (isFullAccessCandidateName(chosenName)) {
          const passVal = document.getElementById('gate-who-password-input')?.value || '';
          if (passVal !== FULL_ACCESS_PASSWORD) {
            showToast('Senha incorreta.');
            document.getElementById('gate-who-password-input')?.focus();
            return;
          }
          unlockedFullAccess = true;
        }
        state.fullAccessUnlocked = unlockedFullAccess;
        saveOperatorName(chosenName);
        enforceUserAccessRules();
        renderEntryWhoGate();
        renderAll();
        showToast(`Bem-vindo(a), ${chosenName}!`);
        return;
      }

      if (e.target.closest('#btn-change-who')) {
        openWhoModal();
        return;
      }
      if (e.target.closest('#btn-close-who') || e.target.closest('#btn-cancel-who')) {
        closeWhoModal();
        return;
      }
      const whoChoiceBtn = e.target.closest('.who-choice-btn');
      if (whoChoiceBtn) {
        const chosenName = whoChoiceBtn.dataset.whoChoice;
        document.getElementById('who-custom-input').value = chosenName;
        syncPasswordFieldVisibility(chosenName, 'who-password-box', 'who-password-input');

        document.querySelectorAll('.who-choice-btn').forEach((btn) => {
          const isMatch = btn.dataset.whoChoice === chosenName;
          btn.className = `who-choice-btn w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-between transition ${
            isMatch
              ? 'bg-blue-900 text-white border-blue-900 shadow-xs'
              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-200'
          }`;
        });
        return;
      }
      if (e.target.closest('#btn-confirm-who')) {
        const chosenName = document.getElementById('who-custom-input').value.trim();
        if (!chosenName) {
          showToast('Selecione ou digite quem está fazendo a chamada.');
          return;
        }
        let unlockedFullAccess = false;
        if (isFullAccessCandidateName(chosenName)) {
          const passVal = document.getElementById('who-password-input')?.value || '';
          if (passVal !== FULL_ACCESS_PASSWORD) {
            showToast('Senha incorreta.');
            document.getElementById('who-password-input')?.focus();
            return;
          }
          unlockedFullAccess = true;
        }
        const pendingFn = state.pendingActionAfterWho;
        state.fullAccessUnlocked = unlockedFullAccess;
        saveOperatorName(chosenName);
        enforceUserAccessRules();
        closeWhoModal();
        renderAll();
        showToast(`Responsável confirmado: ${chosenName}`);
        if (pendingFn) {
          pendingFn();
        }
        return;
      }

      const roleBtn = e.target.closest('.role-btn');
      if (roleBtn) {
        state.activeRole = roleBtn.dataset.role;
        savePrefs();
        renderAll();
        return;
      }

      if (e.target.closest('#btn-open-month-print')) {
        openMonthPrintModal();
        return;
      }
      if (e.target.closest('#btn-close-month-print')) {
        closeMonthPrintModal();
        return;
      }
      if (e.target.closest('#btn-trigger-print-a4')) {
        const chosenClassId = document.getElementById('month-print-class-select')?.value;
        const allowedClasses = getAllowedClassesForMonthPrint();
        if (!allowedClasses.some((c) => c.id === chosenClassId)) {
          showToast('Você só pode imprimir ou baixar a chamada da sua própria turma.');
          return;
        }
        document.body.classList.add('printing-month-sheet');
        window.print();
        setTimeout(() => document.body.classList.remove('printing-month-sheet'), 500);
        return;
      }

      if (e.target.closest('#btn-prev-day')) {
        state.selectedDate = shiftDateISO(state.selectedDate, -1);
        subscribeToDailyAttendance(state.selectedDate);
        return;
      }
      if (e.target.closest('#btn-next-day')) {
        if (state.selectedDate >= state.todayDate) {
          state.selectedDate = state.todayDate;
          showToast('Você já está na data de hoje.');
          renderHeaderAndControls();
          return;
        }
        const candidateNext = shiftDateISO(state.selectedDate, 1);
        state.selectedDate = candidateNext > state.todayDate ? state.todayDate : candidateNext;
        subscribeToDailyAttendance(state.selectedDate);
        return;
      }
      if (e.target.closest('#btn-go-today') || e.target.closest('#btn-banner-today')) {
        state.selectedDate = state.todayDate;
        subscribeToDailyAttendance(state.selectedDate);
        return;
      }

      const filterPeriodBtn = e.target.closest('.filter-period-btn');
      if (filterPeriodBtn) {
        state.periodFilter = filterPeriodBtn.dataset.filterPeriod;
        renderAll();
        return;
      }

      const openClassCard = e.target.closest('.open-class-card');
      if (openClassCard) {
        state.selectedClassId = openClassCard.dataset.openClass;
        state.activeRole = 'teacher';
        savePrefs();
        renderAll();
        return;
      }

      if (e.target.closest('#btn-back-inspector')) {
        state.activeRole = 'inspector';
        savePrefs();
        renderAll();
        return;
      }

      const selectClassBtn = e.target.closest('.select-class-btn');
      if (selectClassBtn) {
        state.selectedClassId = selectClassBtn.dataset.selectClass;
        savePrefs();
        renderAll();
        return;
      }

      const selectPeBtn = e.target.closest('.select-pe-btn');
      if (selectPeBtn) {
        state.selectedPeId = selectPeBtn.dataset.selectPe;
        const firstClass = state.classesConfig.find((c) => c.peTeacherId === state.selectedPeId);
        if (firstClass) state.selectedClassId = firstClass.id;
        savePrefs();
        renderAll();
        return;
      }

      const statusBtn = e.target.closest('.status-btn');
      if (statusBtn) {
        const studentId = statusBtn.dataset.studentId;
        const status = statusBtn.dataset.status;

        if ((status === 'A' || status === 'T') && !isFullAccessUser()) {
          showToast('Apenas Letícia, Erik, Gedivaldo, Fabi e Hayuri podem registrar Atestado ou Transferido.');
          return;
        }

        ensureOperatorConfirmed(async () => {
          if (status === 'T') {
            openTransferModal(studentId);
            return;
          }
          const currentRec = state.attendanceMap[studentId] || {};
          await updateStudentAttendance(
            studentId,
            status,
            status === 'A' ? (currentRec.note || '') : '',
            '',
            status === 'A' ? (currentRec.cid || '') : ''
          );
          if (status === 'A') {
            openNoteModal(studentId);
          }
        });
        return;
      }

      const editTransferBtn = e.target.closest('.edit-transfer-btn');
      if (editTransferBtn) {
        const stId = editTransferBtn.dataset.editTransfer;
        ensureOperatorConfirmed(() => {
          openTransferModal(stId);
        });
        return;
      }

      if (e.target.closest('#btn-close-transfer') || e.target.closest('#btn-cancel-transfer')) {
        closeTransferModal();
        return;
      }

      if (e.target.closest('#btn-undo-transfer')) {
        if (state.activeTransferStudentId) {
          const stId = state.activeTransferStudentId;
          const prevRec = state.attendanceMap[stId] || {};
          const startDate = prevRec.transferDate || state.selectedDate;

          const clearedRecord = {
            status: '',
            note: '',
            cid: '',
            transferDate: '',
            updatedBy: getRoleLabel(),
            updatedAt: Date.now(),
          };

          if (!state.isCloudMode) {
            if (!state.localDb.attendanceByDate) state.localDb.attendanceByDate = {};
            Object.keys(state.localDb.attendanceByDate).forEach((dKey) => {
              if (dKey >= startDate && state.localDb.attendanceByDate[dKey]?.[stId]?.status === 'T') {
                delete state.localDb.attendanceByDate[dKey][stId];
              }
            });
            if (!state.localDb.attendanceByDate[state.selectedDate]) {
              state.localDb.attendanceByDate[state.selectedDate] = {};
            }
            state.localDb.attendanceByDate[state.selectedDate][stId] = clearedRecord;
            saveLocalDatabase(state.localDb);
            subscribeToDailyAttendance(state.selectedDate);
          } else if (state.user) {
            const datesToClean = Object.keys(state.cloudAttendanceCache || {}).filter(
              (dKey) => dKey >= startDate && state.cloudAttendanceCache[dKey]?.[stId]?.status === 'T'
            );
            if (!datesToClean.includes(state.selectedDate)) {
              datesToClean.push(state.selectedDate);
            }
            for (const dKey of datesToClean) {
              const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'daily_attendance', dKey);
              await setDoc(
                docRef,
                {
                  date: dKey,
                  records: { [stId]: clearedRecord },
                  lastUpdatedAt: Date.now(),
                },
                { merge: true }
              );
            }
          }

          showToast('Marcação de transferido removida!');
        }
        closeTransferModal();
        return;
      }

      if (e.target.closest('#btn-save-transfer')) {
        if (state.activeTransferStudentId) {
          const transferDateVal = document.getElementById('transfer-date-input').value || state.selectedDate;
          await updateStudentAttendance(state.activeTransferStudentId, 'T', '', transferDateVal, '');
          showToast('Transferência registrada com a data informada!');
        }
        closeTransferModal();
        return;
      }

      const editNoteBtn = e.target.closest('.edit-note-btn');
      if (editNoteBtn) {
        const stId = editNoteBtn.dataset.editNote;
        ensureOperatorConfirmed(() => {
          openNoteModal(stId);
        });
        return;
      }

      if (e.target.closest('#btn-remove-certificate')) {
        if (state.activeNoteStudentId) {
          const stId = state.activeNoteStudentId;
          ensureOperatorConfirmed(async () => {
            await removeStudentCertificate(stId);
            closeNoteModal();
          });
        }
        return;
      }

      const markAllBtn = e.target.closest('#btn-mark-all-present');
      if (markAllBtn) {
        const classId = markAllBtn.dataset.classId;
        ensureOperatorConfirmed(async () => {
          await markClassAllPresent(classId);
        });
        return;
      }

      const markAllAbsentBtn = e.target.closest('#btn-mark-all-absent');
      if (markAllAbsentBtn) {
        const classId = markAllAbsentBtn.dataset.classId;
        ensureOperatorConfirmed(async () => {
          await markClassAllAbsent(classId);
        });
        return;
      }

      if (e.target.closest('#btn-close-note') || e.target.closest('#btn-cancel-note')) {
        closeNoteModal();
        return;
      }
      const presetNoteBtn = e.target.closest('.preset-note-btn');
      if (presetNoteBtn) {
        const txt = presetNoteBtn.textContent.trim();
        document.getElementById('note-input').value = txt;
        const daysInput = document.getElementById('note-days-input');
        if (daysInput) {
          daysInput.value = extractDaysFromNoteText(txt);
        }
        return;
      }
      if (e.target.closest('#btn-save-note')) {
        if (state.activeNoteStudentId) {
          const stId = state.activeNoteStudentId;
          const noteVal = document.getElementById('note-input').value.trim();
          const cidVal = (document.getElementById('note-cid-input')?.value || '').trim().toUpperCase();
          const daysInputEl = document.getElementById('note-days-input');
          const rawDays = Number(daysInputEl?.value);
          if (!Number.isInteger(rawDays) || rawDays < 1 || rawDays > 90) {
            showToast('Informe a quantidade de dias de atestado (obrigatório: 1 a 90 dias).');
            if (daysInputEl) daysInputEl.focus();
            return;
          }
          const daysVal = rawDays;
          const startDate = state.selectedDate;
          const roleLabel = getRoleLabel();
          const now = Date.now();

          for (let offset = 0; offset < daysVal; offset++) {
            const targetDate = shiftDateISO(startDate, offset);
            const certRecord = {
              status: 'A',
              note: noteVal,
              cid: cidVal,
              transferDate: '',
              certificateDays: daysVal,
              certificateStartDate: startDate,
              updatedBy: roleLabel,
              updatedAt: now,
            };

            if (!state.isCloudMode) {
              if (!state.localDb.attendanceByDate) state.localDb.attendanceByDate = {};
              if (!state.localDb.attendanceByDate[targetDate]) state.localDb.attendanceByDate[targetDate] = {};
              state.localDb.attendanceByDate[targetDate][stId] = certRecord;
            } else if (state.user) {
              const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'daily_attendance', targetDate);
              await setDoc(
                docRef,
                {
                  date: targetDate,
                  records: { [stId]: certRecord },
                  lastUpdatedAt: now,
                },
                { merge: true }
              );
            }
          }

          if (!state.isCloudMode) {
            saveLocalDatabase(state.localDb);
            subscribeToDailyAttendance(state.selectedDate);
          }

          const endDateFormatted = formatDateDisplay(shiftDateISO(startDate, daysVal - 1)).short;
          const startDateFormatted = formatDateDisplay(startDate).short;
          showToast(
            daysVal === 1
              ? `Atestado salvo para 1 dia${cidVal ? ` (CID ${cidVal})` : ''}!`
              : `Atestado de ${daysVal} dias salvo (${startDateFormatted} a ${endDateFormatted})${cidVal ? ` • CID ${cidVal}` : ''}!`
          );
        }
        closeNoteModal();
        return;
      }

      if (e.target.closest('#btn-open-cloud-connect')) {
        const modal = document.getElementById('modal-cloud-connect');
        const statusBox = document.getElementById('direct-cloud-status-box');
        const textarea = document.getElementById('textarea-direct-firebase-config');
        const savedCustom = loadCustomFirebaseConfig();

        if (statusBox) {
          statusBox.className = `p-3.5 rounded-xl border text-xs sm:text-sm ${
            state.isCloudMode
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-amber-50 border-amber-200 text-amber-950'
          }`;
          statusBox.innerHTML = state.isCloudMode
            ? '<strong>Status:</strong> Conectado à nuvem em tempo real.'
            : '<strong>Status:</strong> Modo local neste dispositivo. Informe os dados da nuvem para sincronizar.';
        }
        if (textarea) {
          textarea.value = savedCustom ? JSON.stringify(savedCustom, null, 2) : '';
        }
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        return;
      }

      if (e.target.closest('#btn-close-cloud-connect')) {
        const modal = document.getElementById('modal-cloud-connect');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        return;
      }

      if (e.target.closest('#btn-direct-save-cloud')) {
        const rawText = document.getElementById('textarea-direct-firebase-config').value;
        try {
          const parsedCfg = parseFirebaseConfigInput(rawText);
          if (!parsedCfg || !parsedCfg.apiKey || !parsedCfg.projectId) {
            showToast('Configuração inválida. Verifique apiKey e projectId.');
            return;
          }
          localStorage.setItem(CUSTOM_CONFIG_STORAGE_KEY, JSON.stringify(parsedCfg));
          showToast('Conectando na nuvem...');
          setTimeout(() => window.location.reload(), 600);
        } catch (err) {
          console.error(err);
          showToast('Erro ao ler a configuração da nuvem.');
        }
        return;
      }

      if (e.target.closest('#btn-direct-clear-cloud')) {
        localStorage.removeItem(CUSTOM_CONFIG_STORAGE_KEY);
        showToast('Voltando para o modo local...');
        setTimeout(() => window.location.reload(), 600);
        return;
      }

      if (e.target.closest('#btn-open-report')) {
        const modal = document.getElementById('modal-report');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        renderReportModalContent();
        return;
      }
      if (e.target.closest('#btn-close-report')) {
        const modal = document.getElementById('modal-report');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        return;
      }
      const reportPeriodBtn = e.target.closest('.report-period-btn');
      if (reportPeriodBtn) {
        state.periodFilter = reportPeriodBtn.dataset.period;
        renderReportModalContent();
        return;
      }
      if (e.target.closest('#btn-copy-whatsapp')) {
        copyWhatsAppSummary();
        return;
      }

      if (e.target.closest('#btn-manage-desktop') || e.target.closest('#btn-manage-mobile') || e.target.closest('#btn-empty-manage')) {
        if (!canManageSchoolData()) {
          showToast('Acesso restrito: apenas Letícia, Erik, Gedivaldo, Fabi e Hayuri podem alterar cadastros e configurações.');
          return;
        }
        const modal = document.getElementById('modal-manage');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        renderManageModalContent();
        return;
      }
      if (e.target.closest('#btn-close-manage')) {
        const modal = document.getElementById('modal-manage');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        return;
      }
      const manageTabBtn = e.target.closest('.manage-tab-btn');
      if (manageTabBtn) {
        state.manageTab = manageTabBtn.dataset.manageTab;
        renderManageModalContent();
        return;
      }
      const manageClassBtn = e.target.closest('.manage-class-btn');
      if (manageClassBtn) {
        state.manageClassId = manageClassBtn.dataset.manageClass;
        state.editingStudentId = null;
        renderManageModalContent();
        return;
      }
      if (e.target.closest('#btn-toggle-bulk')) {
        state.isBulkMode = !state.isBulkMode;
        renderManageModalContent();
        return;
      }
      if (e.target.closest('#btn-import-bulk')) {
        const textarea = document.getElementById('textarea-bulk-students');
        const lines = textarea.value.split(String.fromCharCode(10)).map((l) => l.trim()).filter((l) => l.length > 0);
        if (lines.length === 0) return;

        const placement = document.getElementById('select-student-placement')?.value || 'alphabetical';
        const enrollmentDate = document.getElementById('input-bulk-enrollment-date')?.value || '';
        const baseEndOrder = getNextClassEndOrder(state.manageClassId);
        const now = Date.now();

        try {
          await persistStudentsMutation((target) => {
            const createdStudents = lines.map((name, idx) => ({
              id: `${state.manageClassId}_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
              name,
              classId: state.manageClassId,
              enrollmentDate,
              placement,
              endOrder: placement === 'end' ? baseEndOrder + idx + 1 : null,
              active: true,
              createdAt: now + idx,
            }));

            if (Array.isArray(target)) {
              return [...target, ...createdStudents];
            }
            const batch = writeBatch(target);
            createdStudents.forEach((st) => {
              const stRef = doc(db, 'artifacts', appId, 'public', 'data', 'students', st.id);
              batch.set(stRef, st);
            });
            return batch.commit();
          }, `${lines.length} alunos importados (${placement === 'end' ? 'ao final da chamada' : 'em ordem alfabética'})!`);
          state.isBulkMode = false;
        } catch (err) {
          console.error(err);
          showToast('Erro ao importar lista.');
        }
        return;
      }
      if (e.target.closest('#btn-clear-class')) {
        const classStudents = state.students.filter((s) => s.classId === state.manageClassId);
        if (classStudents.length === 0) return;
        try {
          await persistStudentsMutation((target) => {
            if (Array.isArray(target)) {
              return target.map((s) => s.classId === state.manageClassId ? { ...s, active: false } : s);
            }
            const batch = writeBatch(target);
            classStudents.forEach((st) => {
              const stRef = doc(db, 'artifacts', appId, 'public', 'data', 'students', st.id);
              batch.set(stRef, { active: false }, { merge: true });
            });
            return batch.commit();
          }, 'Lista da turma limpa! Pronto para cadastrar os alunos reais.');
        } catch (err) {
          console.error(err);
          showToast('Erro ao limpar turma.');
        }
        return;
      }
      const editStBtn = e.target.closest('.edit-student-btn');
      if (editStBtn) {
        state.editingStudentId = editStBtn.dataset.editStudent;
        renderManageModalContent();
        return;
      }
      if (e.target.closest('#btn-cancel-edit-student')) {
        state.editingStudentId = null;
        renderManageModalContent();
        return;
      }
      const removeStBtn = e.target.closest('.remove-student-btn');
      if (removeStBtn) {
        const stId = removeStBtn.dataset.removeStudent;
        try {
          await persistStudentsMutation((target) => {
            if (Array.isArray(target)) {
              return target.map((s) => s.id === stId ? { ...s, active: false } : s);
            }
            const stRef = doc(db, 'artifacts', appId, 'public', 'data', 'students', stId);
            return setDoc(stRef, { active: false }, { merge: true });
          }, 'Aluno removido da lista.');
        } catch (err) {
          console.error(err);
          showToast('Erro ao remover aluno.');
        }
        return;
      }

      if (e.target.closest('#btn-save-cloud-config')) {
        const rawText = document.getElementById('textarea-firebase-config').value;
        try {
          const parsedCfg = parseFirebaseConfigInput(rawText);
          if (!parsedCfg || !parsedCfg.apiKey || !parsedCfg.projectId) {
            showToast('Configuração inválida. Verifique apiKey e projectId.');
            return;
          }
          localStorage.setItem(CUSTOM_CONFIG_STORAGE_KEY, JSON.stringify(parsedCfg));
          showToast('Configuração salva! Reconectando...');
          setTimeout(() => window.location.reload(), 600);
        } catch (err) {
          console.error(err);
          showToast('Erro ao ler o firebaseConfig. Confira as aspas e chaves.');
        }
        return;
      }

      if (e.target.closest('#btn-clear-cloud-config')) {
        localStorage.removeItem(CUSTOM_CONFIG_STORAGE_KEY);
        showToast('Voltando para o modo local...');
        setTimeout(() => window.location.reload(), 600);
        return;
      }
    });

    document.addEventListener('change', (e) => {
      if (e.target.id === 'date-picker' && e.target.value) {
        if (e.target.value > state.todayDate) {
          e.target.value = state.todayDate;
          state.selectedDate = state.todayDate;
          showToast('Não é permitido avançar para datas futuras.');
          subscribeToDailyAttendance(state.selectedDate);
          return;
        }
        state.selectedDate = e.target.value;
        subscribeToDailyAttendance(state.selectedDate);
      }
      if (e.target.id === 'month-print-class-select' || e.target.id === 'month-print-month-input') {
        renderMonthPrintPreview();
      }
    });

    document.addEventListener('input', (e) => {
      if (e.target.id === 'search-student-input') {
        state.searchStudent = e.target.value;
        renderAll();
      } else if (e.target.id === 'gate-who-custom-input') {
        syncPasswordFieldVisibility(e.target.value, 'gate-password-box', 'gate-who-password-input');
      } else if (e.target.id === 'who-custom-input') {
        syncPasswordFieldVisibility(e.target.value, 'who-password-box', 'who-password-input');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && document.activeElement) {
        if (document.activeElement.id === 'who-custom-input') {
          e.preventDefault();
          document.getElementById('btn-confirm-who').click();
        } else if (document.activeElement.id === 'gate-who-custom-input') {
          e.preventDefault();
          document.getElementById('btn-enter-system-who').click();
        }
      }
    });

    document.addEventListener('submit', async (e) => {
      if (e.target.id === 'form-add-single-student') {
        e.preventDefault();
        const input = document.getElementById('input-single-student');
        const name = input.value.trim();
        if (!name) return;

        const placement = document.getElementById('select-student-placement')?.value || 'alphabetical';
        const dateInput = document.getElementById('input-single-enrollment-date');
        const enrollmentDate = dateInput?.value || '';
        const now = Date.now();
        const newStudent = {
          id: `${state.manageClassId}_${now}_${Math.random().toString(36).slice(2, 6)}`,
          name,
          classId: state.manageClassId,
          enrollmentDate,
          placement,
          endOrder: placement === 'end' ? getNextClassEndOrder(state.manageClassId) + 1 : null,
          active: true,
          createdAt: now,
        };

        try {
          await persistStudentsMutation((target) => {
            if (Array.isArray(target)) {
              return [...target, newStudent];
            }
            const stRef = doc(db, 'artifacts', appId, 'public', 'data', 'students', newStudent.id);
            return setDoc(stRef, newStudent);
          }, `Aluno(a) "${name}" adicionado(a) (${placement === 'end' ? 'ao final da chamada' : 'em ordem alfabética'})!`);
          input.value = '';
          if (dateInput) dateInput.value = '';
        } catch (err) {
          console.error(err);
          showToast('Erro ao adicionar aluno.');
        }
        return;
      }

      if (e.target.classList.contains('save-edit-student-form')) {
        e.preventDefault();
        const stId = e.target.dataset.saveEditStudent;
        const newName = e.target.querySelector('.edit-student-name-input').value.trim();
        const newEnrollmentDate = e.target.querySelector('.edit-student-date-input')?.value || '';
        if (!newName) return;

        try {
          await persistStudentsMutation((target) => {
            if (Array.isArray(target)) {
              return target.map((s) => s.id === stId ? { ...s, name: newName, enrollmentDate: newEnrollmentDate } : s);
            }
            const stRef = doc(db, 'artifacts', appId, 'public', 'data', 'students', stId);
            return setDoc(stRef, { name: newName, enrollmentDate: newEnrollmentDate }, { merge: true });
          }, 'Dados do aluno atualizados!');
          state.editingStudentId = null;
        } catch (err) {
          console.error(err);
          showToast('Erro ao atualizar nome.');
        }
        return;
      }

      if (e.target.id === 'form-save-team') {
        e.preventDefault();
        const newInspectors = [...state.inspectors];
        document.querySelectorAll('.insp-name-input').forEach((inp) => {
          const idx = Number(inp.dataset.inspIdx);
          newInspectors[idx] = { ...newInspectors[idx], name: inp.value.trim() || newInspectors[idx].name };
        });

        const newPeTeachers = [...state.peTeachers];
        document.querySelectorAll('.pe-name-input').forEach((inp) => {
          const idx = Number(inp.dataset.peIdx);
          newPeTeachers[idx] = { ...newPeTeachers[idx], name: inp.value.trim() || newPeTeachers[idx].name };
        });

        const newClasses = [...state.classesConfig];
        document.querySelectorAll('.class-teacher-input').forEach((inp) => {
          const idx = Number(inp.dataset.classTeacherIdx);
          newClasses[idx] = { ...newClasses[idx], teacher: inp.value.trim() || newClasses[idx].teacher };
        });
        document.querySelectorAll('.class-pe-select').forEach((sel) => {
          const idx = Number(sel.dataset.classPeIdx);
          newClasses[idx] = { ...newClasses[idx], peTeacherId: sel.value };
        });

        const newLeadership = [...state.leadership];
        document.querySelectorAll('.lead-name-input').forEach((inp) => {
          const idx = Number(inp.dataset.leadIdx);
          newLeadership[idx] = { ...newLeadership[idx], name: inp.value.trim() || newLeadership[idx].name };
        });

        state.inspectors = newInspectors;
        state.peTeachers = newPeTeachers;
        state.classesConfig = newClasses;
        state.leadership = newLeadership;

        if (!state.isCloudMode) {
          state.localDb.inspectors = newInspectors;
          state.localDb.peTeachers = newPeTeachers;
          state.localDb.classes = newClasses;
          state.localDb.leadership = newLeadership;
          saveLocalDatabase(state.localDb);
          const modal = document.getElementById('modal-manage');
          modal.classList.add('hidden');
          modal.classList.remove('flex');
          renderAll();
          showToast('Nomes da equipe escolar salvos!');
          return;
        }

        if (!state.user) return;
        try {
          const configDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'school_settings', 'main');
          await setDoc(
            configDocRef,
            {
              inspectors: newInspectors,
              peTeachers: newPeTeachers,
              classes: newClasses,
              leadership: newLeadership,
              updatedAt: Date.now(),
            },
            { merge: true }
          );
          const modal = document.getElementById('modal-manage');
          modal.classList.add('hidden');
          modal.classList.remove('flex');
          showToast('Nomes da equipe escolar salvos com sucesso!');
        } catch (err) {
          console.error(err);
          showToast('Erro ao salvar equipe.');
        }
      }
    });

    // =========================================================================
    // 12. VERIFICAÇÃO AUTOMÁTICA DE VIRADA DE DIA E AUTENTICAÇÃO INICIAL
    // =========================================================================
    setInterval(() => {
      const currentToday = getTodayLocalISO();
      if (currentToday !== state.todayDate) {
        const wasOnToday = state.selectedDate === state.todayDate;
        state.todayDate = currentToday;
        if (state.selectedDate > currentToday) {
          state.selectedDate = currentToday;
          subscribeToDailyAttendance(state.selectedDate);
        } else if (wasOnToday) {
          state.selectedDate = currentToday;
          subscribeToDailyAttendance(state.selectedDate);
        } else {
          renderHeaderAndControls();
        }
      }
    }, 60000);

    function hideLoadingScreen() {
      const el = document.getElementById('loading-screen');
      if (el) el.classList.add('hidden');
    }

    function fallbackToLocalMode(reasonMsg) {
      console.warn('Modo nuvem indisponível, ativando modo local:', reasonMsg);
      state.isCloudMode = false;
      setSyncStatus(false);
      hideLoadingScreen();
      subscribeToDailyAttendance(state.selectedDate);
      if (reasonMsg) showToast(reasonMsg);
    }

    async function bootstrap() {
      const safetyTimer = setTimeout(() => {
        const loader = document.getElementById('loading-screen');
        if (loader && !loader.classList.contains('hidden')) {
          fallbackToLocalMode('Conexão lenta com a nuvem: aberto em modo local.');
        }
      }, 4500);

      renderEntryWhoGate();
      if (!state.isCloudMode || !auth || !db) {
        clearTimeout(safetyTimer);
        fallbackToLocalMode('');
        renderEntryWhoGate();
        return;
      }

      onAuthStateChanged(auth, (user) => {
        if (user && !state.user) {
          clearTimeout(safetyTimer);
          state.user = user;
          initFirestoreListeners();
        }
      });

      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        clearTimeout(safetyTimer);
        console.error('Erro na autenticação Firebase:', err);
        fallbackToLocalMode('Auth do Firebase desativado ou bloqueado: usando modo local.');
      }
    }

    bootstrap();
