import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot,
  collection,
  writeBatch,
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
  const byId = new Map();
  (list || []).forEach((item) => {
    if (item && item.id) {
      byId.set(item.id, item);
    }
  });

  const byClassAndName = new Map();
  [...byId.values()].forEach((item) => {
    const key = `${item.classId || ''}::${String(item.name || '').trim().toLowerCase()}`;
    const existing = byClassAndName.get(key);
    if (!existing) {
      byClassAndName.set(key, item);
    } else if (item.status === 'R' && existing.status !== 'R') {
      byClassAndName.set(key, item);
    } else if (existing.status === 'R' && item.status !== 'R') {
      // Mantém o que está marcado como Remanejado (R)
    } else if ((item.updatedAt || item.reallocatedAt || 0) > (existing.updatedAt || existing.reallocatedAt || 0)) {
      byClassAndName.set(key, item);
    }
  });

  return [...byClassAndName.values()].sort((a, b) => {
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

function isStudentReallocatedInPlace(student) {
  return Boolean(student && student.status === 'R');
}

function isStudentReallocatedInPlaceOnDate(student, dateISO) {
  if (!student || student.status !== 'R') return false;
  if (!dateISO || !student.reallocatedDate) return true;
  return dateISO >= student.reallocatedDate;
}

function getStudentReallocationInfo(student) {
  if (!student || !student.reallocatedDate || !student.reallocatedFromClassId) {
    return null;
  }
  return {
    reallocatedDate: student.reallocatedDate,
    fromClassId: student.reallocatedFromClassId,
    toClassId: student.classId,
  };
}

function isStudentActiveInClassOnDate(student, classId, dateISO) {
  if (!student || student.active === false) return false;
  if (!isStudentEnrolledOnDate(student, dateISO)) return false;

  const rel = getStudentReallocationInfo(student);
  if (!rel || !dateISO) {
    return student.classId === classId;
  }

  if (dateISO < rel.reallocatedDate) {
    return classId === rel.fromClassId;
  }

  return classId === rel.toClassId;
}

function isStudentReallocatedFromClassOnDate(student, classId, dateISO) {
  const rel = getStudentReallocationInfo(student);
  if (!rel || !dateISO) return false;
  return classId === rel.fromClassId && dateISO >= rel.reallocatedDate && rel.toClassId !== rel.fromClassId;
}

function getStudentsForClassRosterOnDate(classId, dateISO) {
  return sortClassStudents(
    state.students.filter((s) => {
      if (s && s.status === 'R') {
        return s.active !== false && s.classId === classId && isStudentEnrolledOnDate(s, dateISO);
      }
      return (
        isStudentActiveInClassOnDate(s, classId, dateISO) ||
        isStudentReallocatedFromClassOnDate(s, classId, dateISO)
      );
    })
  );
}

// =========================================================================
// 3. ESTADO GLOBAL DA APLICAÇÃO E FALLBACK LOCAL
// =========================================================================

function getNonClassDayInfo(dateISO) {
  if (!dateISO) return null;
  const cal = state.schoolCalendar || { holidays: [], vacations: [] };

  const matchedVacation = (cal.vacations || []).find(
    (v) => v && v.startDate && v.endDate && dateISO >= v.startDate && dateISO <= v.endDate
  );
  if (matchedVacation) {
    return {
      type: 'vacation',
      label: matchedVacation.name || 'Período de Férias',
    };
  }

  const matchedHoliday = (cal.holidays || []).find(
    (h) => h && h.date === dateISO
  );
  if (matchedHoliday) {
    return {
      type: 'holiday',
      label: matchedHoliday.name || 'Feriado / Dia sem aula',
    };
  }

  return null;
}

function isNonClassDayISO(dateISO) {
  return isWeekendISO(dateISO) || Boolean(getNonClassDayInfo(dateISO));
}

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

function getStudentTransferInfo(studentId, allDatesMap) {
  const studentObj = state.students.find((s) => s.id === studentId);
  if (studentObj && studentObj.transferDate) {
    return {
      status: 'T',
      transferDate: studentObj.transferDate,
      updatedBy: studentObj.transferredBy || '',
    };
  }

  const map = allDatesMap || getAllKnownAttendanceByDate();
  const sortedDates = Object.keys(map).sort();
  let latestTransfer = null;

  for (const dKey of sortedDates) {
    const rec = map[dKey]?.[studentId];
    if (!rec || !rec.status) continue;
    if (rec.status === 'T') {
      latestTransfer = {
        ...rec,
        status: 'T',
        transferDate: rec.transferDate || dKey,
        recordedDate: dKey,
      };
    } else if (rec.status === 'P' || rec.status === 'F' || rec.status === 'A') {
      const tDate = latestTransfer?.transferDate;
      if (!tDate || dKey < tDate) {
        latestTransfer = null;
      }
    }
  }
  return latestTransfer;
}

function isStudentTransferredOnDate(studentId, dateISO, allDatesMap) {
  const tInfo = getStudentTransferInfo(studentId, allDatesMap);
  if (!tInfo || !tInfo.transferDate) return false;
  return dateISO >= tInfo.transferDate;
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
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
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

  const monthFirstDayISO = `${year}-${String(monthIdx0 + 1).padStart(2, '0')}-01`;
  const monthLastDayISO = `${year}-${String(monthIdx0 + 1).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
  const classStudents = sortClassStudents(
    state.students.filter((s) => {
      if (s.classId !== cls.id) return false;
      if (s.status === 'R') {
        return isStudentEnrolledOnDate(s, monthLastDayISO);
      }
      if (s.active === false) return false;
      return isStudentEnrolledOnDate(s, monthLastDayISO);
    })
  );

  const allDatesMap = getAllKnownAttendanceByDate();

  // Coleta feriados e períodos de férias que tocam o mês selecionado
  const monthCalendarNotes = [];
  const cal = state.schoolCalendar || { holidays: [], vacations: [] };

  (cal.holidays || []).forEach((h) => {
    if (h && h.date && h.date >= monthFirstDayISO && h.date <= monthLastDayISO) {
      monthCalendarNotes.push(
        `<li><strong>Feriado / Dia sem aula (${escapeHTML(formatDateDisplay(h.date).short)}):</strong> ${escapeHTML(h.name || 'Feriado')}</li>`
      );
    }
  });

  (cal.vacations || []).forEach((v) => {
    if (v && v.startDate && v.endDate && v.startDate <= monthLastDayISO && v.endDate >= monthFirstDayISO) {
      const startFmt = formatDateDisplay(v.startDate).short;
      const endFmt = formatDateDisplay(v.endDate).short;
      monthCalendarNotes.push(
        `<li><strong>Férias / Recesso (${escapeHTML(startFmt)} a ${escapeHTML(endFmt)}):</strong> ${escapeHTML(v.name || 'Férias')}</li>`
      );
    }
  });

  const dayHeaders = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const dateISO = `${year}-${String(monthIdx0 + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dObj = new Date(year, monthIdx0, day);
    const dow = dObj.getDay();
    const isWknd = dow === 0 || dow === 6;
    const nonClassInfo = getNonClassDayInfo(dateISO);
    const isOffDay = isWknd || Boolean(nonClassInfo);
    const dowLetters = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    const headerTitle = nonClassInfo ? ` title="${escapeHTML(nonClassInfo.label)}"` : '';

    dayHeaders.push(`
      <th class="${isOffDay ? 'print-weekend-col' : ''}"${headerTitle} style="min-width:22px;">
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
    const crossMonthCertNotes = new Set();
    const certGroups = new Map();
    const relInfo = getStudentReallocationInfo(st);

    const dayCells = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const dateISO = `${year}-${String(monthIdx0 + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dObj = new Date(year, monthIdx0, day);
      const dow = dObj.getDay();
      const isWknd = dow === 0 || dow === 6;
      const nonClassInfo = getNonClassDayInfo(dateISO);
      const rec = allDatesMap[dateISO]?.[st.id] || {};

      if (rec.status === 'A') {
        const certDays = Math.max(1, Number(rec.certificateDays || 1));
        const startDate = rec.certificateStartDate || dateISO;
        const endDate = shiftDateISO(startDate, certDays - 1);
        const cidClean = String(rec.cid || '').trim();
        const noteClean = String(rec.note || '').trim();

        const groupKey = `${startDate}||${certDays}||${cidClean}||${noteClean}`;
        if (!certGroups.has(groupKey)) {
          certGroups.set(groupKey, {
            days: [],
            certDays,
            startDate,
            endDate,
            cid: cidClean,
            note: noteClean,
          });
        }

        const dayStr = `${String(day).padStart(2, '0')}/${String(monthIdx0 + 1).padStart(2, '0')}`;
        const offLabel = nonClassInfo ? nonClassInfo.label : (isWknd ? 'fim de semana' : '');
        certGroups.get(groupKey).days.push(offLabel ? `${dayStr} (${offLabel})` : dayStr);
      }

      if (isWknd || nonClassInfo) {
        const offTitle = nonClassInfo ? ` title="${escapeHTML(nonClassInfo.label)}"` : '';
        dayCells.push(`<td class="print-weekend-col"${offTitle}>-</td>`);
        continue;
      }

      if (!isStudentEnrolledOnDate(st, dateISO)) {
        dayCells.push(`<td class="print-weekend-col" title="Ainda não matriculado">-</td>`);
        continue;
      }

      if (st.status === 'R' && (!st.reallocatedDate || dateISO >= st.reallocatedDate)) {
        dayCells.push(`<td title="Remanejado (sem frequência)">R</td>`);
        continue;
      }

      if (relInfo && cls.id === relInfo.fromClassId && dateISO >= relInfo.reallocatedDate) {
        dayCells.push(`<td>R</td>`);
        continue;
      }

      const transferInfo = getStudentTransferInfo(st.id, allDatesMap);
      const isTransferredDay = Boolean(transferInfo && transferInfo.transferDate && dateISO >= transferInfo.transferDate);
      let symbol = '';
      if (isTransferredDay || rec.status === 'T') {
        symbol = 'T';
      } else if (rec.status === 'R') {
        symbol = 'R';
      } else if (rec.status === 'P') {
        symbol = 'C';
        totalC++;
      } else if (rec.status === 'F') {
        symbol = 'F';
        totalF++;
      } else if (rec.status === 'A') {
        symbol = 'F';
        totalF++;
      }

      dayCells.push(`<td>${symbol}</td>`);
    }

    certGroups.forEach((grp) => {
      const daysStr = grp.days.join(', ');
      const metaParts = [];
      if (grp.cid) metaParts.push(`CID: ${grp.cid}`);
      if (grp.note) metaParts.push(grp.note);
      if (grp.startDate < monthFirstDayISO || grp.endDate > monthLastDayISO) {
        metaParts.push(
          `atestado de ${grp.certDays} ${grp.certDays === 1 ? 'dia' : 'dias'} (${formatDateDisplay(grp.startDate).short} a ${formatDateDisplay(grp.endDate).short})`
        );
      }
      const detailsStr = metaParts.length > 0 ? ` — ${metaParts.join(' • ')}` : '';

      certificateNotes.push(
        `<li><strong>${escapeHTML(st.name)}:</strong> ${grp.days.length} ${grp.days.length === 1 ? 'dia' : 'dias'} de atestado no mês (${escapeHTML(daysStr)})${escapeHTML(detailsStr)}</li>`
      );
    });

    const totalRecorded = totalC + totalF;
    const attendancePct = totalRecorded > 0
      ? `${Math.round((totalC / totalRecorded) * 100)}%`
      : '-';

    const isDateInSelectedMonth = (dateISO) => {
      if (!dateISO) return false;
      return dateISO >= monthFirstDayISO && dateISO <= monthLastDayISO;
    };

    const tInfoForRow = getStudentTransferInfo(st.id, allDatesMap);
    if (tInfoForRow && tInfoForRow.transferDate && isDateInSelectedMonth(tInfoForRow.transferDate)) {
      const tDateFormatted = formatDateDisplay(tInfoForRow.transferDate).short;
      certificateNotes.push(
        `<li><strong>${escapeHTML(st.name)}:</strong> Transferido(a) a partir de ${escapeHTML(tDateFormatted)} (marcado como <strong>T</strong>)</li>`
      );
    }

    if (st.status === 'R' && isDateInSelectedMonth(st.reallocatedDate)) {
      const rDateFormatted = formatDateDisplay(st.reallocatedDate).short;
      certificateNotes.push(
        `<li><strong>${escapeHTML(st.name)}:</strong> Remanejado(a) a partir de ${escapeHTML(rDateFormatted)} — mantido na turma sem lançamento de presença/falta (marcado como <strong>R</strong>)</li>`
      );
    } else if (relInfo && isDateInSelectedMonth(relInfo.reallocatedDate)) {
      const rDateFormatted = formatDateDisplay(relInfo.reallocatedDate).short;
      const fromClsName = state.classesConfig.find((c) => c.id === relInfo.fromClassId)?.name || relInfo.fromClassId;
      const toClsName = state.classesConfig.find((c) => c.id === relInfo.toClassId)?.name || relInfo.toClassId;
      certificateNotes.push(
        `<li><strong>${escapeHTML(st.name)}:</strong> Remanejado(a) em ${escapeHTML(rDateFormatted)} (${escapeHTML(fromClsName)} → ${escapeHTML(toClsName)}, marcado como <strong>R</strong> na turma de origem)</li>`
      );
    }

    const laudoCellText = st.medicalReport && String(st.medicalReport).trim()
      ? String(st.medicalReport).trim()
      : '-';

    return `
      <tr>
        <td>${idx + 1}</td>
        <td class="col-student">${escapeHTML(st.name)}</td>
        <td class="col-laudo" style="text-align:left; padding:2px 4px; white-space:nowrap;">${escapeHTML(laudoCellText)}</td>
        ${dayCells.join('')}
        <td><strong>${totalC}</strong></td>
        <td><strong>${totalF}</strong></td>
        <td><strong>${attendancePct}</strong></td>
      </tr>
    `;
  }).join('');

  const allFooterItems = [...monthCalendarNotes, ...certificateNotes];

  const certificateFooterHTML = `
    <div style="margin-top: 12px; border: 1px solid #000; padding: 8px 10px; background: #fff;">
      <div style="font-size: 10px; font-weight: 800; text-transform: uppercase; margin-bottom: 4px;">
        Anotações de Férias, Feriados, Atestados Médicos, Transferências e Remanejamentos
      </div>
      ${
        allFooterItems.length > 0
          ? `<ul style="margin: 0; padding-left: 16px; font-size: 10px; line-height: 1.45;">${allFooterItems.join('')}</ul>`
          : `<div style="font-size: 10px;">Nenhum feriado, período de férias, atestado, transferência ou remanejamento registrado neste mês para esta turma.</div>`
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
          <div><strong>Legenda:</strong> C = Compareceu &nbsp;|&nbsp; F = Falta &nbsp;|&nbsp; T = Transferido &nbsp;|&nbsp; R = Remanejado</div>
          <div style="margin-top:2px;">Sábados, domingos, férias e feriados sem aula (-)</div>
        </div>
      </div>

      <table class="print-month-table" style="width:100%; border-collapse:collapse; font-size:9px; color:#000;">
        <thead>
          <tr>
            <th style="border:1px solid #000; padding:3px; width:24px;">Nº</th>
            <th class="col-student" style="border:1px solid #000; padding:3px 5px; text-align:left;">Aluno(a)</th>
           <th class="col-laudo" title="Laudo / Deficiência / Transtorno" style="border:1px solid #000; padding:3px 4px; text-align:center; width:34px; font-size:13px;">♿</th>
            ${dayHeaders.join('')}
            <th style="border:1px solid #000; padding:3px; min-width:22px;">C</th>
            <th style="border:1px solid #000; padding:3px; min-width:22px;">F</th>
            <th style="border:1px solid #000; padding:3px; min-width:30px;">% Pres.</th>
          </tr>
        </thead>
        <tbody>
          ${studentRows || `<tr><td colspan="${daysInMonth + 6}" style="border:1px solid #000; padding:10px; text-align:center;">Nenhum aluno cadastrado nesta turma.</td></tr>`}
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
  .print-month-table th.col-laudo {
    text-align: center;
    padding-left: 4px;
    padding-right: 4px;
    white-space: nowrap;
  }
  .print-month-table td.col-laudo {
    text-align: left;
    padding-left: 4px;
    padding-right: 4px;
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
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...parsed,
        schoolCalendar: parsed.schoolCalendar || {
          holidays: [],
          vacations: [],
        },
      };
    }
  } catch (e) {}
  return {
    classes: [...DEFAULT_CLASSES],
    peTeachers: [...DEFAULT_PE_TEACHERS],
    inspectors: [...DEFAULT_INSPECTORS],
    leadership: [...DEFAULT_LEADERSHIP],
    students: buildDefaultStudentsList(),
    attendanceByDate: {},
    schoolCalendar: {
      holidays: [],
      vacations: [],
    },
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
  schoolCalendar: initialLocalDb.schoolCalendar || {
    holidays: [],
    vacations: [],
  },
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
  transferringStudentId: null,
  reallocatingStudentId: null,
  editingHolidayIdx: null,
  editingVacationIdx: null,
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
  return matched;
}

function getPeTeacherAssignedIds() {
  const n = normalizePersonName(state.operatorName || getEffectiveOperatorName());
  if (!n) return [];
  return (state.peTeachers || [])
    .filter((pe) => {
      const pName = normalizePersonName(pe.name);
      return pName && (n === pName || n.includes(pName) || pName.includes(n));
    })
    .map((pe) => pe.id);
}

function isRestrictedTeacherUser() {
  if (isFullAccessUser() || isFloraUser()) return false;
  return getTeacherAssignedClassIds().length > 0;
}

function isRestrictedPeUser() {
  if (isFullAccessUser() || isFloraUser() || isRestrictedTeacherUser()) return false;
  return getPeTeacherAssignedIds().length > 0;
}

function enforceUserAccessRules() {
  if (isFullAccessUser() || isFloraUser()) return;
  const assignedIds = getTeacherAssignedClassIds();
  if (assignedIds.length > 0) {
    state.activeRole = 'teacher';
    if (!assignedIds.includes(state.selectedClassId)) {
      state.selectedClassId = assignedIds[0];
    }
    return;
  }
  const peIds = getPeTeacherAssignedIds();
  if (peIds.length > 0) {
    state.activeRole = 'pe';
    if (!peIds.includes(state.selectedPeId)) {
      state.selectedPeId = peIds[0];
    }
    const peClasses = state.classesConfig.filter((c) => c.peTeacherId === state.selectedPeId);
    if (peClasses.length > 0 && !peClasses.some((c) => c.id === state.selectedClassId)) {
      state.selectedClassId = peClasses[0].id;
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
    if (st.transferDate && dateISO >= st.transferDate) {
      merged[st.id] = {
        ...(merged[st.id] || {}),
        status: 'T',
        transferDate: st.transferDate,
        updatedBy: st.transferredBy || merged[st.id]?.updatedBy || '',
        inheritedFromPreviousDay: true,
      };
      return;
    }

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
        if (data.schoolCalendar) {
          state.schoolCalendar = {
            holidays: Array.isArray(data.schoolCalendar.holidays) ? data.schoolCalendar.holidays : [],
            vacations: Array.isArray(data.schoolCalendar.vacations) ? data.schoolCalendar.vacations : [],
          };
        }
        renderAll();
      } else {
        try {
          await setDoc(configDocRef, {
            classes: DEFAULT_CLASSES,
            peTeachers: DEFAULT_PE_TEACHERS,
            inspectors: DEFAULT_INSPECTORS,
            schoolCalendar: state.schoolCalendar || { holidays: [], vacations: [] },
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
          if (data.active !== false || data.status === 'R') {
            loaded.push({ id: docSnap.id, ...data });
          }
        });
        state.students = sortClassStudents(loaded);
      }

      const rawDay =
        (state.cloudAttendanceCache && state.cloudAttendanceCache[state.selectedDate]) ||
        (state.localDb.attendanceByDate && state.localDb.attendanceByDate[state.selectedDate]) ||
        {};
      state.attendanceMap = buildEffectiveAttendanceMap(state.selectedDate, rawDay);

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
  if (isNonClassDayISO(state.selectedDate) && (status === 'P' || status === 'F' || status === 'A')) {
    const nonClassInfo = getNonClassDayInfo(state.selectedDate);
    if (nonClassInfo) {
      showToast(`${nonClassInfo.label}: dia sem aula, não é possível lançar frequência.`);
    } else {
      showToast('Sábado e domingo não têm aula: não é possível registrar presença ou falta.');
    }
    return;
  }

  const studentObj = state.students.find((s) => s.id === studentId);
  if ((status === 'P' || status === 'F' || status === 'A') && isStudentReallocatedInPlaceOnDate(studentObj, state.selectedDate)) {
    const rFmt = studentObj?.reallocatedDate ? formatDateDisplay(studentObj.reallocatedDate).short : '';
    showToast(`Aluno remanejado${rFmt ? ` em ${rFmt}` : ''}: permanece na lista, mas não é possível lançar presença ou falta.`);
    return;
  }

  if ((status === 'P' || status === 'F' || status === 'A') && isStudentTransferredOnDate(studentId, state.selectedDate)) {
    const tInfo = getStudentTransferInfo(studentId);
    const tFmt = tInfo?.transferDate ? formatDateDisplay(tInfo.transferDate).short : '';
    showToast(`Aluno transferido${tFmt ? ` em ${tFmt}` : ''}: não é possível lançar presença ou falta nesta data.`);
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

async function setStudentTransferStatus(studentId, transferDateVal) {
  const student = state.students.find((s) => s.id === studentId);
  if (!student) return;
  const finalDate = transferDateVal || state.selectedDate;
  const roleLabel = getRoleLabel();
  const now = Date.now();

  await persistStudentsMutation((target) => {
    const patch = {
      transferDate: finalDate,
      transferredBy: roleLabel,
      transferredAt: now,
    };
    if (Array.isArray(target)) {
      return target.map((s) => (s.id === studentId ? { ...s, ...patch } : s));
    }
    const stRef = doc(db, 'artifacts', appId, 'public', 'data', 'students', studentId);
    return setDoc(stRef, patch, { merge: true });
  });

  const transferRecord = {
    status: 'T',
    note: '',
    cid: '',
    transferDate: finalDate,
    updatedBy: roleLabel,
    updatedAt: now,
  };

  if (!state.isCloudMode) {
    if (!state.localDb.attendanceByDate) state.localDb.attendanceByDate = {};
    if (!state.localDb.attendanceByDate[finalDate]) state.localDb.attendanceByDate[finalDate] = {};
    state.localDb.attendanceByDate[finalDate][studentId] = transferRecord;
    saveLocalDatabase(state.localDb);
    subscribeToDailyAttendance(state.selectedDate);
  } else if (state.user) {
    const attendanceDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'daily_attendance', finalDate);
    await setDoc(
      attendanceDocRef,
      {
        date: finalDate,
        records: { [studentId]: transferRecord },
        lastUpdatedAt: now,
      },
      { merge: true }
    );
  }

  showToast(`Transferência de "${student.name}" registrada a partir de ${formatDateDisplay(finalDate).short}!`);
}

async function clearStudentTransferStatus(studentId) {
  const student = state.students.find((s) => s.id === studentId);
  const tInfo = getStudentTransferInfo(studentId);
  const startDate = tInfo?.transferDate || state.selectedDate;
  const roleLabel = getRoleLabel();
  const now = Date.now();

  await persistStudentsMutation((target) => {
    const patch = {
      transferDate: '',
      transferredBy: '',
      transferredAt: null,
    };
    if (Array.isArray(target)) {
      return target.map((s) => (s.id === studentId ? { ...s, ...patch } : s));
    }
    const stRef = doc(db, 'artifacts', appId, 'public', 'data', 'students', studentId);
    return setDoc(stRef, patch, { merge: true });
  });

  const clearedRecord = {
    status: '',
    note: '',
    cid: '',
    transferDate: '',
    updatedBy: roleLabel,
    updatedAt: now,
  };

  if (!state.isCloudMode) {
    if (!state.localDb.attendanceByDate) state.localDb.attendanceByDate = {};
    Object.keys(state.localDb.attendanceByDate).forEach((dKey) => {
      if (dKey >= startDate && state.localDb.attendanceByDate[dKey]?.[studentId]?.status === 'T') {
        delete state.localDb.attendanceByDate[dKey][studentId];
      }
    });
    saveLocalDatabase(state.localDb);
    subscribeToDailyAttendance(state.selectedDate);
  } else if (state.user) {
    const datesToClean = Object.keys(state.cloudAttendanceCache || {}).filter(
      (dKey) => dKey >= startDate && state.cloudAttendanceCache[dKey]?.[studentId]?.status === 'T'
    );
    if (!datesToClean.includes(startDate)) {
      datesToClean.push(startDate);
    }
    for (const dKey of datesToClean) {
      const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'daily_attendance', dKey);
      await setDoc(
        docRef,
        {
          date: dKey,
          records: { [studentId]: clearedRecord },
          lastUpdatedAt: now,
        },
        { merge: true }
      );
    }
  }

  if (student) {
    showToast(`Transferência de "${student.name}" removida!`);
  }
}

async function reallocateStudentToClass(studentId, targetClassId, reallocatedDateVal) {
  const student = state.students.find((s) => s.id === studentId);
  if (!student) return;
  if (!targetClassId || targetClassId === student.classId) {
    showToast('Selecione uma turma diferente da atual para remanejar.');
    return;
  }

  const effectiveDate = reallocatedDateVal || state.selectedDate;
  const originClassId = student.reallocatedFromClassId || student.classId;
  const roleLabel = getRoleLabel();
  const now = Date.now();

  const patch =
    targetClassId === originClassId
      ? {
          classId: originClassId,
          reallocatedFromClassId: '',
          reallocatedDate: '',
          reallocatedBy: '',
          reallocatedAt: null,
        }
      : {
          classId: targetClassId,
          reallocatedFromClassId: originClassId,
          reallocatedDate: effectiveDate,
          reallocatedBy: roleLabel,
          reallocatedAt: now,
        };

  await persistStudentsMutation((target) => {
    if (Array.isArray(target)) {
      return target.map((s) => (s.id === studentId ? { ...s, ...patch } : s));
    }
    const stRef = doc(db, 'artifacts', appId, 'public', 'data', 'students', studentId);
    return setDoc(stRef, patch, { merge: true });
  });

  const targetClsName = state.classesConfig.find((c) => c.id === targetClassId)?.name || targetClassId;
  showToast(`Aluno(a) "${student.name}" remanejado(a) para ${targetClsName} em ${formatDateDisplay(effectiveDate).short}!`);
}

async function undoStudentReallocation(studentId) {
  const student = state.students.find((s) => s.id === studentId);
  if (!student || !student.reallocatedFromClassId) return;

  const originalClassId = student.reallocatedFromClassId;
  const patch = {
    classId: originalClassId,
    reallocatedFromClassId: '',
    reallocatedDate: '',
    reallocatedBy: '',
    reallocatedAt: null,
  };

  await persistStudentsMutation((target) => {
    if (Array.isArray(target)) {
      return target.map((s) => (s.id === studentId ? { ...s, ...patch } : s));
    }
    const stRef = doc(db, 'artifacts', appId, 'public', 'data', 'students', studentId);
    return setDoc(stRef, patch, { merge: true });
  });

  const origClsName = state.classesConfig.find((c) => c.id === originalClassId)?.name || originalClassId;
  showToast(`Remanejamento desfeito: "${student.name}" voltou para ${origClsName}.`);
}

async function markClassAllPresent(classId) {
  if (isNonClassDayISO(state.selectedDate)) {
    const nonClassInfo = getNonClassDayInfo(state.selectedDate);
    if (nonClassInfo) {
      showToast(`${nonClassInfo.label}: dia sem aula, não é possível lançar frequência.`);
    } else {
      showToast('Sábado e domingo não têm aula: não é possível registrar presença ou falta.');
    }
    return;
  }

  const classStudents = state.students.filter((s) =>
    isStudentActiveInClassOnDate(s, classId, state.selectedDate)
  );
  if (classStudents.length === 0) return;

  const updates = {};
  const roleLabel = getRoleLabel();
  const now = Date.now();

  classStudents.forEach((st) => {
    if (isStudentTransferredOnDate(st.id, state.selectedDate) || isStudentReallocatedInPlaceOnDate(st, state.selectedDate)) {
      return;
    }
    updates[st.id] = {
      status: 'P',
      note: '',
      cid: '',
      updatedBy: roleLabel,
      updatedAt: now,
    };
    state.attendanceMap[st.id] = updates[st.id];
  });
  if (Object.keys(updates).length === 0) {
    showToast('Todos os alunos ativos desta turma constam como transferidos ou remanejados nesta data.');
    return;
  }

  if (!state.isCloudMode) {
    if (!state.localDb.attendanceByDate) state.localDb.attendanceByDate = {};
    if (!state.localDb.attendanceByDate[state.selectedDate]) state.localDb.attendanceByDate[state.selectedDate] = {};
    state.localDb.attendanceByDate[state.selectedDate] = {
      ...(state.localDb.attendanceByDate[state.selectedDate] || {}),
      ...updates,
    };
    saveLocalDatabase(state.localDb);
    renderAll();
    showToast(`Todos os ${Object.keys(updates).length} alunos marcados como Presentes!`);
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
    showToast(`Todos os ${Object.keys(updates).length} alunos marcados como Presentes!`);
  } catch (err) {
    console.error('Erro ao marcar todos presentes:', err);
    showToast('Erro ao atualizar turma.');
  }
}

async function markClassAllAbsent(classId) {
  if (isNonClassDayISO(state.selectedDate)) {
    const nonClassInfo = getNonClassDayInfo(state.selectedDate);
    if (nonClassInfo) {
      showToast(`${nonClassInfo.label}: dia sem aula, não é possível lançar frequência.`);
    } else {
      showToast('Sábado e domingo não têm aula: não é possível registrar presença ou falta.');
    }
    return;
  }

  const classStudents = state.students.filter((s) =>
    isStudentActiveInClassOnDate(s, classId, state.selectedDate)
  );
  if (classStudents.length === 0) return;

  const updates = {};
  const roleLabel = getRoleLabel();
  const now = Date.now();

  classStudents.forEach((st) => {
    if (isStudentTransferredOnDate(st.id, state.selectedDate) || isStudentReallocatedInPlaceOnDate(st, state.selectedDate)) {
      return;
    }
    updates[st.id] = {
      status: 'F',
      note: '',
      cid: '',
      updatedBy: roleLabel,
      updatedAt: now,
    };
    state.attendanceMap[st.id] = updates[st.id];
  });
  if (Object.keys(updates).length === 0) {
    showToast('Todos os alunos ativos desta turma constam como transferidos ou remanejados nesta data.');
    return;
  }

  if (!state.isCloudMode) {
    if (!state.localDb.attendanceByDate) state.localDb.attendanceByDate = {};
    if (!state.localDb.attendanceByDate[state.selectedDate]) state.localDb.attendanceByDate[state.selectedDate] = {};
    state.localDb.attendanceByDate[state.selectedDate] = {
      ...(state.localDb.attendanceByDate[state.selectedDate] || {}),
      ...updates,
    };
    saveLocalDatabase(state.localDb);
    renderAll();
    showToast(`Todos os ${Object.keys(updates).length} alunos marcados como Faltosos!`);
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
    showToast(`Todos os ${Object.keys(updates).length} alunos marcados como Faltosos!`);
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
    state.students = sortClassStudents(nextList.filter((s) => s.active !== false || s.status === 'R'));
    const rawDay =
      (state.localDb.attendanceByDate && state.localDb.attendanceByDate[state.selectedDate]) || {};
    state.attendanceMap = buildEffectiveAttendanceMap(state.selectedDate, rawDay);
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
function isStudentExcludedFromActiveCountOnDate(student, dateISO) {
  if (!student || student.active === false) return true;
  if (!isStudentEnrolledOnDate(student, dateISO)) return true;
  if (isStudentTransferredOnDate(student.id, dateISO)) return true;
  if (isStudentReallocatedInPlaceOnDate(student, dateISO)) return true;

  const relInfo = getStudentReallocationInfo(student);
  if (relInfo && dateISO && dateISO >= relInfo.reallocatedDate && relInfo.toClassId !== relInfo.fromClassId) {
    return true;
  }

  const rec = state.attendanceMap?.[student.id];
  if (rec && (rec.status === 'T' || rec.status === 'R')) {
    return true;
  }

  return false;
}

function getEffectiveReportPeriodFilter(requestedPeriod = 'all') {
  if (isRestrictedTeacherUser()) {
    const assignedIds = getTeacherAssignedClassIds();
    const assignedClasses = state.classesConfig.filter((c) => assignedIds.includes(c.id));
    const periods = [...new Set(assignedClasses.map((c) => c.period).filter(Boolean))];
    if (periods.length === 1) {
      return periods[0];
    }
  }
  return requestedPeriod;
}

function getAllowedReportClassIds(filterPeriod = 'all') {
  const effectivePeriod = getEffectiveReportPeriodFilter(filterPeriod);
  let allowed = state.classesConfig.filter((c) =>
    effectivePeriod === 'all' ? true : c.period === effectivePeriod
  );

  if (isRestrictedTeacherUser()) {
    const assignedIds = new Set(getTeacherAssignedClassIds());
    allowed = allowed.filter((c) => assignedIds.has(c.id));
  }

  return new Set(allowed.map((c) => c.id));
}

function getSchoolStats(periodFilter = 'all') {
  const allowedClassIds = getAllowedReportClassIds(periodFilter);

  let total = 0;
  let present = 0;
  let absent = 0;
  let certificate = 0;
  let pending = 0;

  state.students.forEach((st) => {
    if (!allowedClassIds.has(st.classId)) return;
    if (isStudentExcludedFromActiveCountOnDate(st, state.selectedDate)) return;

    total++;
    const rec = state.attendanceMap[st.id];
    if (!rec || !rec.status) pending++;
    else if (rec.status === 'P') present++;
    else if (rec.status === 'F') absent++;
    else if (rec.status === 'A') certificate++;
  });

  return { total, present, absent, certificate, pending };
}

function getClassStats(classId) {
  const clsStudents = state.students.filter((s) =>
    isStudentActiveInClassOnDate(s, classId, state.selectedDate)
  );
  let activeTotal = 0;
  let present = 0;
  let absent = 0;
  let certificate = 0;
  let pending = 0;

  clsStudents.forEach((st) => {
    if (isStudentTransferredOnDate(st.id, state.selectedDate)) return;
    if (isStudentReallocatedInPlaceOnDate(st, state.selectedDate)) return;
    activeTotal++;
    const rec = state.attendanceMap[st.id];
    if (!rec || !rec.status) pending++;
    else if (rec.status === 'P') present++;
    else if (rec.status === 'F') absent++;
    else if (rec.status === 'A') certificate++;
  });

  let statusLabel = 'Pendente';
  if (activeTotal > 0 && pending === 0) statusLabel = 'Concluída';
  else if (pending < activeTotal) statusLabel = 'Parcial';

  return {
    total: activeTotal,
    present,
    absent,
    certificate,
    pending,
    isComplete: activeTotal > 0 && pending === 0,
    statusLabel,
  };
}

function isTransferredOnSelectedDate(student, rec) {
  const tInfo = getStudentTransferInfo(student.id);
  const transferDate = student.transferDate || rec?.transferDate || tInfo?.transferDate || '';
  if (!transferDate) {
    return rec?.status === 'T';
  }
  return transferDate === state.selectedDate;
}

function isReallocatedOnSelectedDate(student, rec) {
  const relInfo = getStudentReallocationInfo(student);
  const reallocDate = student.reallocatedDate || relInfo?.reallocatedDate || '';
  if (reallocDate) {
    return reallocDate === state.selectedDate;
  }
  return rec?.status === 'R';
}

function getDailyAbsencesReport(filterPeriod = 'all') {
  const allowedClassIds = getAllowedReportClassIds(filterPeriod);
  const list = [];

  state.students.forEach((st) => {
    if (!isStudentEnrolledOnDate(st, state.selectedDate)) return;
    const rec = state.attendanceMap[st.id];
    const relInfo = getStudentReallocationInfo(st);
    const tInfo = getStudentTransferInfo(st.id);
    const transferDate = st.transferDate || rec?.transferDate || tInfo?.transferDate || '';

    const isTransferredToday = isTransferredOnSelectedDate(st, rec);
    const isReallocatedToday = isReallocatedOnSelectedDate(st, rec);

    // Ignora transferidos ou remanejados em outros dias
    if ((rec?.status === 'T' || Boolean(transferDate)) && !isTransferredToday) {
      return;
    }
    if ((rec?.status === 'R' || st.status === 'R' || Boolean(relInfo)) && !isReallocatedToday) {
      return;
    }

    if (isTransferredToday) {
      if (!allowedClassIds.has(st.classId)) return;
      const cls = state.classesConfig.find((c) => c.id === st.classId);
      list.push({
        student: st,
        classInfo: cls,
        status: 'T',
        note: '',
        cid: '',
        certificateDays: '',
        transferDate,
        reallocatedInfo: relInfo,
        updatedBy: st.transferredBy || rec?.updatedBy || '',
      });
      return;
    }

    if (isReallocatedToday) {
      const targetClassId = relInfo?.toClassId || st.classId;
      if (!allowedClassIds.has(targetClassId)) return;
      const cls = state.classesConfig.find((c) => c.id === targetClassId);
      list.push({
        student: st,
        classInfo: cls,
        status: 'R',
        note: '',
        cid: '',
        certificateDays: '',
        transferDate: '',
        reallocatedInfo: relInfo,
        updatedBy: st.reallocatedBy || rec?.updatedBy || '',
      });
      return;
    }

    if (rec && (rec.status === 'F' || rec.status === 'A')) {
      if (!allowedClassIds.has(st.classId)) return;
      const cls = state.classesConfig.find((c) => c.id === st.classId);
      list.push({
        student: st,
        classInfo: cls,
        status: rec.status,
        note: rec.note || '',
        cid: rec.cid || '',
        certificateDays: rec.certificateDays || '',
        transferDate: '',
        reallocatedInfo: relInfo,
        updatedBy: rec.updatedBy || '',
      });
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

function applyButtonRestriction(btn, { remove = false, disable = true } = {}) {
  if (!btn) return;
  if (remove) {
    btn.remove();
    return;
  }
  if (disable) {
    btn.disabled = true;
    btn.setAttribute('aria-disabled', 'true');
    btn.setAttribute('inert', '');
    btn.tabIndex = -1;
    btn.classList.add('hidden', 'pointer-events-none', 'opacity-40', 'cursor-not-allowed');
  } else {
    btn.disabled = false;
    btn.removeAttribute('aria-disabled');
    btn.removeAttribute('inert');
    btn.tabIndex = 0;
    btn.classList.remove('pointer-events-none', 'opacity-40', 'cursor-not-allowed');
  }
}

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
  const hideRoleButtons = isRestrictedTeacherUser() || isRestrictedPeUser();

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
    roleBtnsContainer.classList.toggle('hidden', hideRoleButtons);
    roleBtnsContainer.querySelectorAll('.role-btn').forEach((btn) => {
      const r = btn.dataset.role;
      const blockedForTeacher = isRestrictedTeacherUser() && r !== 'teacher';
      const blockedForPe = isRestrictedPeUser() && r !== 'pe';
      if (blockedForTeacher || blockedForPe) {
        applyButtonRestriction(btn, { remove: false, disable: true });
      } else {
        applyButtonRestriction(btn, { remove: false, disable: false });
      }
    });
  }

  const schoolStats = getSchoolStats('all');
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
  const stats = getSchoolStats(state.periodFilter);
  const displayedClasses = state.classesConfig.filter((cls) =>
    state.periodFilter === 'all' ? true : cls.period === state.periodFilter
  );

  const periodScopeLabel = state.periodFilter === 'all'
    ? 'da escola'
    : state.periodFilter === 'Manhã'
    ? 'da manhã'
    : 'da tarde';

  const periodHeadingSuffix = state.periodFilter === 'all'
    ? 'Geral'
    : state.periodFilter === 'Manhã'
    ? 'Manhã (A)'
    : 'Tarde (B)';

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
          Acompanhamento ${periodHeadingSuffix} — ${dateInfo.short}
        </h2>
        <p class="text-xs sm:text-sm text-slate-500">
          Clique em qualquer sala abaixo para abrir a chamada, lançar atestados ou conferir presença.
        </p>
      </div>

      <div class="flex items-center bg-slate-100 p-1 rounded-xl self-start sm:self-center">
        <button type="button" data-filter-period="all" class="filter-period-btn px-3 py-1.5 rounded-lg text-xs font-bold transition ${state.periodFilter === 'all' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-700'}">
          Todas (${state.classesConfig.length})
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
        <span class="text-slate-500 text-xs font-semibold">Total de Alunos (${escapeHTML(periodHeadingSuffix)})</span>
        <p class="text-2xl sm:text-3xl font-extrabold text-slate-800 mt-1">${stats.total}</p>
        <p class="text-[11px] text-slate-400 mt-0.5">${stats.pending} não marcados</p>
      </div>

      <div class="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200 shadow-xs">
        <span class="text-emerald-700 text-xs font-semibold">Presentes (${escapeHTML(periodHeadingSuffix)})</span>
        <p class="text-2xl sm:text-3xl font-extrabold text-emerald-700 mt-1">${stats.present}</p>
        <p class="text-[11px] text-emerald-600/80 mt-0.5">
          ${stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0}% ${escapeHTML(periodScopeLabel)}
        </p>
      </div>

      <div class="bg-rose-50/70 p-4 rounded-2xl border border-rose-200 shadow-xs">
        <span class="text-rose-700 text-xs font-semibold">Faltas (${escapeHTML(periodHeadingSuffix)})</span>
        <p class="text-2xl sm:text-3xl font-extrabold text-rose-700 mt-1">${stats.absent}</p>
        <p class="text-[11px] text-rose-600/80 mt-0.5">Sem justificativa</p>
      </div>

      <div class="bg-blue-50/70 p-4 rounded-2xl border border-blue-200 shadow-xs">
        <span class="text-blue-900 text-xs font-semibold">Com Atestado (${escapeHTML(periodHeadingSuffix)})</span>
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

  const classStudents = getStudentsForClassRosterOnDate(activeClass.id, state.selectedDate);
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

    const afternoonBtns = availableClasses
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
          ${morningBtns ? `
            <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <span class="text-xs font-bold text-amber-800 bg-amber-100 px-2.5 py-1.5 rounded-lg shrink-0">Manhã:</span>
              ${morningBtns}
            </div>
          ` : ''}
          ${afternoonBtns ? `
            <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <span class="text-xs font-bold text-blue-900 bg-blue-100 px-2.5 py-1.5 rounded-lg shrink-0">Tarde:</span>
              ${afternoonBtns}
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  let peBar = '';
  if (state.activeRole === 'pe') {
    const dateInfo = formatDateDisplay(state.selectedDate);
    const isPeDay = dateInfo.dayIndex >= 1 && dateInfo.dayIndex <= 3;
    const peClasses = state.classesConfig.filter((c) => c.peTeacherId === state.selectedPeId);
    const restrictedPeIds = isRestrictedPeUser() ? getPeTeacherAssignedIds() : null;
    const availablePeTeachers = restrictedPeIds
      ? state.peTeachers.filter((pe) => restrictedPeIds.includes(pe.id))
      : state.peTeachers;

    const peTeacherBtns = availablePeTeachers.map((pe) => `
      <button type="button" data-select-pe="${pe.id}" class="select-pe-btn px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition text-left ${
        state.selectedPeId === pe.id
          ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
      }">
        ${escapeHTML(pe.name)}
      </button>
    `).join('');

    const peMorningTabs = peClasses
      .filter((c) => c.period === 'Manhã')
      .map((cls) => {
        const cSt = getClassStats(cls.id);
        const active = cls.id === state.selectedClassId;
        return `
          <button type="button" data-select-class="${cls.id}" class="select-class-btn shrink-0 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition flex items-center gap-2 ${
            active ? 'bg-amber-500 text-white border-amber-500 shadow-xs' : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50'
          }">
            <span>${escapeHTML(cls.name)}</span>
            ${cSt.isComplete ? '<span class="text-emerald-200">✓</span>' : ''}
          </button>
        `;
      }).join('');

    const peAfternoonTabs = peClasses
      .filter((c) => c.period === 'Tarde')
      .map((cls) => {
        const cSt = getClassStats(cls.id);
        const active = cls.id === state.selectedClassId;
        return `
          <button type="button" data-select-class="${cls.id}" class="select-class-btn shrink-0 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition flex items-center gap-2 ${
            active ? 'bg-blue-900 text-white border-blue-900 shadow-xs' : 'bg-white text-slate-700 border-slate-200 hover:bg-blue-50'
          }">
            <span>${escapeHTML(cls.name)}</span>
            ${cSt.isComplete ? '<span class="text-emerald-300">✓</span>' : ''}
          </button>
        `;
      }).join('');

    const peClassTabs = peClasses.length > 0
      ? `
        <div class="space-y-2.5">
          ${peMorningTabs ? `
            <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <span class="text-xs font-bold text-amber-800 bg-amber-100 px-2.5 py-1.5 rounded-lg shrink-0">Manhã:</span>
              ${peMorningTabs}
            </div>
          ` : ''}
          ${peAfternoonTabs ? `
            <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <span class="text-xs font-bold text-blue-900 bg-blue-100 px-2.5 py-1.5 rounded-lg shrink-0">Tarde:</span>
              ${peAfternoonTabs}
            </div>
          ` : ''}
        </div>
      `
      : '<span class="text-xs text-slate-500">Nenhuma turma vinculada a este professor.</span>';

    peBar = `
      <div class="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span class="px-2.5 py-0.5 bg-indigo-100 text-indigo-800 text-xs font-bold rounded-full">
              Educação Física • Segunda a Quarta
            </span>
            <h2 class="text-lg sm:text-xl font-bold text-slate-800 mt-1">
              ${isRestrictedPeUser() ? 'Suas Turmas de Ed. Física' : 'Selecione o Professor(a) de Ed. Física'}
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
        const relInfo = getStudentReallocationInfo(student);
        const isReallocatedInPlace = isStudentReallocatedInPlaceOnDate(student, state.selectedDate);
        const movedOutOfThisClass = isStudentReallocatedFromClassOnDate(student, activeClass.id, state.selectedDate);
        const arrivedInThisClass = Boolean(
          relInfo &&
          student.classId === activeClass.id &&
          state.selectedDate >= relInfo.reallocatedDate
        );

        if (isReallocatedInPlace) {
          const rDateFmt = student.reallocatedDate ? formatDateDisplay(student.reallocatedDate).short : '';
          return `
            <div class="rounded-2xl p-3.5 sm:p-4 border border-amber-200 bg-amber-50/50 transition-all shadow-xs">
              <div class="flex items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  <span class="w-7 h-7 rounded-lg bg-amber-100 text-amber-900 font-extrabold text-xs flex items-center justify-center shrink-0">
                    ${index + 1}
                  </span>
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <h3 class="text-base font-bold text-slate-800 truncate">
                        ${escapeHTML(student.name)}
                      </h3>
                      <span class="text-[11px] font-extrabold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md">
                        Remanejado${rDateFmt ? ` • desde ${escapeHTML(rDateFmt)}` : ''}
                      </span>
                    </div>
                    ${student.reallocatedBy ? `<p class="text-[11px] text-slate-400 mt-0.5">Registrado por: ${escapeHTML(student.reallocatedBy)}</p>` : ''}
                  </div>
                </div>

                ${hasFullAccess ? `
                  <button
                    type="button"
                    data-open-manage-student="${student.id}"
                    class="open-manage-student-btn shrink-0 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 transition active:scale-95"
                  >
                    Gerenciar
                  </button>
                ` : ''}
              </div>
            </div>
          `;
        }

        if (movedOutOfThisClass) {
          const toClsName = state.classesConfig.find((c) => c.id === relInfo.toClassId)?.name || relInfo.toClassId;
          const rDateFmt = formatDateDisplay(relInfo.reallocatedDate).short;
          return `
            <div class="rounded-2xl p-3.5 sm:p-4 border border-amber-200 bg-amber-50/50 transition-all shadow-xs">
              <div class="flex items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  <span class="w-7 h-7 rounded-lg bg-amber-100 text-amber-900 font-bold text-xs flex items-center justify-center shrink-0">
                    ${index + 1}
                  </span>
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <h3 class="text-base font-bold text-slate-800 truncate">
                        ${escapeHTML(student.name)}
                      </h3>
                      <span class="text-[11px] font-extrabold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md">
                        Remanejado(a) para ${escapeHTML(toClsName)} em ${escapeHTML(rDateFmt)}
                      </span>
                    </div>
                    ${student.reallocatedBy ? `<p class="text-[11px] text-slate-400 mt-0.5">Registrado por: ${escapeHTML(student.reallocatedBy)}</p>` : ''}
                  </div>
                </div>

                ${hasFullAccess ? `
                  <button
                    type="button"
                    data-open-manage-student="${student.id}"
                    class="open-manage-student-btn shrink-0 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 transition active:scale-95"
                  >
                    Gerenciar
                  </button>
                ` : ''}
              </div>
            </div>
          `;
        }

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
                    data-open-manage-student="${student.id}"
                    class="open-manage-student-btn shrink-0 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold bg-white hover:bg-purple-100 text-purple-900 border border-purple-300 transition active:scale-95"
                  >
                    Gerenciar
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

        const fromClsName = arrivedInThisClass
          ? (state.classesConfig.find((c) => c.id === relInfo.fromClassId)?.name || relInfo.fromClassId)
          : '';

        const isBlockedDayOrTransfer = isNonClassDayISO(state.selectedDate) || isStudentTransferredOnDate(student.id, state.selectedDate);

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
                    ${arrivedInThisClass ? `<span class="text-[11px] font-extrabold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md">Remanejado (veio do ${escapeHTML(fromClsName)})</span>` : ''}
                    ${status === 'A' ? '<span class="text-[11px] font-extrabold bg-blue-100 text-blue-900 px-2 py-0.5 rounded-md">Com Atestado</span>' : ''}
                  </div>
                  ${rec.updatedBy ? `<p class="text-[11px] text-slate-400 mt-0.5">Atualizado por: ${escapeHTML(rec.updatedBy)}</p>` : ''}
                </div>
              </div>

              <div class="grid grid-cols-2 sm:flex sm:items-center gap-2">
                <button
                  type="button"
                  data-status="P"
                  data-student-id="${student.id}"
                  ${isBlockedDayOrTransfer ? 'disabled' : ''}
                  class="status-btn flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition border ${
                    isBlockedDayOrTransfer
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
                  ${isBlockedDayOrTransfer ? 'disabled' : ''}
                  class="status-btn flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition border ${
                    isBlockedDayOrTransfer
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
                    class="status-btn col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition border active:scale-95 ${
                      status === 'A'
                        ? 'bg-blue-800 text-white border-blue-800 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-blue-50 hover:text-blue-800 hover:border-blue-200'
                    }"
                  >
                    <span>Atestado</span>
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

  const nonClassInfo = getNonClassDayInfo(state.selectedDate);
  const nonClassBtnLabel = nonClassInfo
    ? `Sem aula (${nonClassInfo.label})`
    : 'Sem aula (Fim de semana)';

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
              ${st.total} alunos ativos • ${st.pending} não marcados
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
            ${isNonClassDayISO(state.selectedDate) ? 'disabled' : ''}
            class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs transition ${
              isNonClassDayISO(state.selectedDate)
                ? 'bg-slate-400 cursor-not-allowed opacity-70'
                : 'bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99]'
            }"
          >
            <span>${isNonClassDayISO(state.selectedDate) ? nonClassBtnLabel : '✓ Todos Presentes'}</span>
          </button>

          <button
            id="btn-mark-all-absent"
            type="button"
            data-class-id="${activeClass.id}"
            ${isNonClassDayISO(state.selectedDate) ? 'disabled' : ''}
            class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs transition ${
              isNonClassDayISO(state.selectedDate)
                ? 'bg-slate-400 cursor-not-allowed opacity-70'
                : 'bg-rose-600 hover:bg-rose-700 active:scale-[0.99]'
            }"
          >
            <span>${isNonClassDayISO(state.selectedDate) ? nonClassBtnLabel : '✕ Todos Faltaram'}</span>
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
  const tInfo = getStudentTransferInfo(studentId);

  state.activeTransferStudentId = studentId;
  document.getElementById('transfer-student-name').textContent = student.name;
  document.getElementById('transfer-date-input').value = tInfo?.transferDate || state.selectedDate;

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
  const effectivePeriod = getEffectiveReportPeriodFilter(state.periodFilter);
  const isTeacherScoped = isRestrictedTeacherUser();
  const dateInfo = formatDateDisplay(state.selectedDate);

  document.getElementById('report-modal-title').textContent = isTeacherScoped
    ? `Resumo da Minha Sala — ${dateInfo.short}`
    : `Resumo de Faltas e Atestados — ${dateInfo.short}`;

  const teacherClassesLabel = isTeacherScoped
    ? state.classesConfig
        .filter((c) => getTeacherAssignedClassIds().includes(c.id))
        .map((c) => c.name)
        .join(', ')
    : '';

  document.getElementById('report-modal-subtitle').textContent = isTeacherScoped
    ? `${teacherClassesLabel} • ${dateInfo.weekday} • Escola Marygnez Franzolin`
    : `${dateInfo.weekday} • Escola Marygnez Franzolin`;

  document.querySelectorAll('.report-period-btn').forEach((btn) => {
    const btnPeriod = btn.dataset.period;
    const isBlockedForTeacher = isTeacherScoped && btnPeriod !== effectivePeriod;
    btn.classList.toggle('hidden', isBlockedForTeacher);

    if (btnPeriod === effectivePeriod) {
      btn.className = 'report-period-btn px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-900 text-white';
    } else {
      btn.className = 'report-period-btn px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-slate-600 border border-slate-200';
    }
  });

  const list = getDailyAbsencesReport(effectivePeriod);
  const container = document.getElementById('report-list-container');

  if (list.length === 0) {
    container.innerHTML = `
      <div class="text-center py-10">
        <p class="font-bold text-slate-700">Nenhuma falta, atestado ou movimentação do dia neste filtro!</p>
        <p class="text-xs text-slate-400 mt-1">Todos os alunos avaliados estão presentes.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = list.map((item) => {
    const isCert = item.status === 'A';
    const isTrans = item.status === 'T';
    const isRealloc = item.status === 'R';
    const boxClass = isCert
      ? 'bg-blue-50/70 border-blue-200'
      : isTrans
      ? 'bg-purple-50/70 border-purple-200'
      : isRealloc
      ? 'bg-amber-50/70 border-amber-200'
      : 'bg-rose-50/70 border-rose-200';
    const badgeClass = isCert
      ? 'bg-blue-800 text-white'
      : isTrans
      ? 'bg-purple-800 text-white'
      : isRealloc
      ? 'bg-amber-600 text-white'
      : 'bg-rose-600 text-white';
    const badgeText = isCert ? 'ATESTADO' : isTrans ? 'TRANSFERIDO' : isRealloc ? 'REMANEJADO' : 'FALTA';
    const transferDateTxt = item.transferDate ? formatDateDisplay(item.transferDate).short : '';
    const reallocFromTxt = item.reallocatedInfo
      ? (state.classesConfig.find((c) => c.id === item.reallocatedInfo.fromClassId)?.name || item.reallocatedInfo.fromClassId)
      : '';
    const reallocToTxt = item.reallocatedInfo
      ? (state.classesConfig.find((c) => c.id === item.reallocatedInfo.toClassId)?.name || item.reallocatedInfo.toClassId)
      : '';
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
          ${isRealloc && reallocFromTxt && reallocToTxt ? `<p class="text-xs text-amber-950 mt-1 font-medium">Troca de sala na escola: ${escapeHTML(reallocFromTxt)} → ${escapeHTML(reallocToTxt)}</p>` : ''}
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
  const effectivePeriod = getEffectiveReportPeriodFilter(state.periodFilter);
  const isTeacherScoped = isRestrictedTeacherUser();
  const dateInfo = formatDateDisplay(state.selectedDate);
  const stats = getSchoolStats(effectivePeriod);
  const list = getDailyAbsencesReport(effectivePeriod);

  const scopeTitle = isTeacherScoped
    ? state.classesConfig
        .filter((c) => getTeacherAssignedClassIds().includes(c.id))
        .map((c) => c.name)
        .join(', ')
    : 'ESCOLA MARYGNEZ FRANZOLIN';

  const summaryHeading = isTeacherScoped ? '*Resumo da Sala:*' : '*Resumo Geral:*';

  const lines = [
    `📋 *CHAMADA - ${scopeTitle}*`,
    `📅 Data: *${dateInfo.short}* (${dateInfo.weekday})`,
    ``,
    summaryHeading,
    `✅ Presentes: ${stats.present}`,
    `❌ Faltas: ${stats.absent}`,
    `📄 Atestados: ${stats.certificate}`,
    `⏳ Não marcados: ${stats.pending}`,
    `👥 Total Matriculados: ${stats.total}`,
    ``,
  ];

  if (list.length > 0) {
    const periodLabel = isTeacherScoped
      ? scopeTitle
      : effectivePeriod === 'all'
      ? 'Todos os Períodos'
      : effectivePeriod;

    lines.push(`🚨 *Ocorrências / Ausências (${periodLabel}):*`);
    list.forEach((item) => {
      if (item.status === 'R') {
        const fromName = state.classesConfig.find((c) => c.id === item.reallocatedInfo?.fromClassId)?.name || '';
        const toName = state.classesConfig.find((c) => c.id === item.reallocatedInfo?.toClassId)?.name || '';
        const routeSuffix = fromName && toName ? ` (${fromName} → ${toName})` : '';
        lines.push(`• *${item.classInfo?.name}* - ${item.student.name}: 🔄 REMANEJADO${routeSuffix}`);
        return;
      }
      if (item.status === 'T') {
        const tFmt = item.transferDate ? ` em ${formatDateDisplay(item.transferDate).short}` : '';
        lines.push(`• *${item.classInfo?.name}* - ${item.student.name}: 📤 TRANSFERIDO${tFmt}`);
        return;
      }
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
          ${classStudents.map((st, idx) => {
            const tInfo = getStudentTransferInfo(st.id);
            const isTransferred = Boolean(tInfo && tInfo.transferDate);
            const relInfo = getStudentReallocationInfo(st);
            const fromCls = relInfo
              ? state.classesConfig.find((c) => c.id === relInfo.fromClassId)
              : null;

            if (state.editingStudentId === st.id) {
              const canEditReport = isFullAccessUser();
              return `
                <div class="px-3.5 py-2.5 bg-blue-50/40">
                  <form data-save-edit-student="${st.id}" class="save-edit-student-form flex-1 flex flex-wrap items-center gap-2">
                    <input type="text" value="${escapeHTML(st.name)}" class="edit-student-name-input flex-1 min-w-[160px] px-2.5 py-1.5 bg-white border border-blue-400 rounded-lg text-sm" required />
                    <div class="flex items-center gap-1 bg-white px-2 py-1 border border-blue-400 rounded-lg">
                      <label class="text-[11px] font-bold text-slate-500">Entrada:</label>
                      <input type="date" value="${escapeHTML(st.enrollmentDate || '')}" title="Data de entrada do aluno" class="edit-student-date-input text-xs text-slate-700 focus:outline-none" />
                    </div>
                    ${canEditReport ? `
                      <input
                        type="text"
                        value="${escapeHTML(st.medicalReport || '')}"
                        placeholder="Laudo / deficiência / transtorno (ex.: TEA, TDAH, Def. Intelectual)"
                        class="edit-student-report-input flex-1 min-w-[200px] px-2.5 py-1.5 bg-white border border-indigo-400 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                      />
                    ` : ''}
                    <button type="submit" class="px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-lg">Salvar</button>
                    <button type="button" id="btn-cancel-edit-student" class="px-2.5 py-1.5 text-slate-500 text-xs font-bold">Cancelar</button>
                  </form>
                </div>
              `;
            }

            if (state.reallocatingStudentId === st.id) {
              const hasReallocMark = st.status === 'R' || Boolean(relInfo);
              return `
                <div class="px-3.5 py-3 bg-amber-50/70 space-y-2">
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-extrabold text-amber-950">
                      Marcar como Remanejado (continua na lista sem presença/falta e gera <strong>R</strong> no A4): <strong>${escapeHTML(st.name)}</strong>
                    </span>
                    <button type="button" id="btn-cancel-reallocate-student" class="text-xs font-bold text-slate-500 hover:text-slate-700">Fechar</button>
                  </div>
                  <form data-save-reallocate-student="${st.id}" class="save-reallocate-student-form flex flex-wrap items-center gap-2">
                    <div class="flex items-center gap-1.5 bg-white border border-amber-300 rounded-lg px-2.5 py-1.5">
                      <label class="text-[11px] font-bold text-slate-600">A partir de:</label>
                      <input type="date" value="${escapeHTML(st.reallocatedDate || relInfo?.reallocatedDate || state.selectedDate)}" class="reallocate-date-input text-xs text-slate-700 focus:outline-none" required />
                    </div>
                    <button type="submit" class="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg">
                      Confirmar Remanejado (R)
                    </button>
                    ${hasReallocMark ? `
                      <button type="button" data-undo-reallocate-student="${st.id}" class="undo-reallocate-student-btn px-2.5 py-1.5 bg-white border border-rose-300 text-rose-700 text-xs font-bold rounded-lg hover:bg-rose-50">
                        Remover Remanejado
                      </button>
                    ` : ''}
                  </form>
                </div>
              `;
            }

            if (state.transferringStudentId === st.id) {
              return `
                <div class="px-3.5 py-3 bg-purple-50/70 space-y-2">
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-extrabold text-purple-950">
                      Transferência de escola: <strong>${escapeHTML(st.name)}</strong>
                    </span>
                    <button type="button" id="btn-cancel-manage-transfer" class="text-xs font-bold text-slate-500 hover:text-slate-700">Fechar</button>
                  </div>
                  <form data-save-manage-transfer="${st.id}" class="save-manage-transfer-form flex flex-wrap items-center gap-2">
                    <div class="flex items-center gap-1.5 bg-white border border-purple-300 rounded-lg px-2.5 py-1.5">
                      <label class="text-[11px] font-bold text-slate-600">Data da transferência:</label>
                      <input type="date" value="${escapeHTML(tInfo?.transferDate || state.selectedDate)}" class="manage-transfer-date-input text-xs text-slate-700 focus:outline-none" required />
                    </div>
                    <button type="submit" class="px-3 py-1.5 bg-purple-800 hover:bg-purple-900 text-white text-xs font-bold rounded-lg">
                      Salvar Transferência
                    </button>
                    ${isTransferred ? `
                      <button type="button" data-undo-manage-transfer="${st.id}" class="undo-manage-transfer-btn px-2.5 py-1.5 bg-white border border-rose-300 text-rose-700 text-xs font-bold rounded-lg hover:bg-rose-50">
                        Desfazer Transferido
                      </button>
                    ` : ''}
                  </form>
                </div>
              `;
            }

            return `
              <div class="flex flex-col sm:flex-row sm:items-center justify-between px-3.5 py-2.5 bg-white hover:bg-slate-50 gap-2">
                <div class="text-sm font-medium text-slate-700 flex flex-wrap items-center gap-1.5">
                  <span><strong class="text-slate-400 mr-1">${idx + 1}.</strong>${escapeHTML(st.name)}</span>
                  ${st.enrollmentDate ? `<span class="text-[10px] font-bold bg-sky-100 text-sky-900 px-1.5 py-0.5 rounded">Entrada: ${escapeHTML(formatDateDisplay(st.enrollmentDate).short)}</span>` : ''}
                  ${st.medicalReport ? `<span class="text-[10px] font-bold bg-indigo-100 text-indigo-900 px-1.5 py-0.5 rounded">Laudo: ${escapeHTML(st.medicalReport)}</span>` : ''}
                  ${st.placement === 'end' ? '<span class="text-[10px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">Final</span>' : ''}
                  ${st.status === 'R' ? `<span class="text-[10px] font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">Remanejado (R)${st.reallocatedDate ? ` • ${escapeHTML(formatDateDisplay(st.reallocatedDate).short)}` : ''}</span>` : (relInfo ? `<span class="text-[10px] font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">Remanejado${fromCls ? ` (do ${escapeHTML(fromCls.name)})` : ''} • ${escapeHTML(formatDateDisplay(relInfo.reallocatedDate).short)}</span>` : '')}
                  ${isTransferred ? `<span class="text-[10px] font-bold bg-purple-100 text-purple-900 px-1.5 py-0.5 rounded">Transferido • ${escapeHTML(formatDateDisplay(tInfo.transferDate).short)}</span>` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-1 shrink-0">
                  <button type="button" data-reallocate-student="${st.id}" class="reallocate-student-btn px-2 py-1 text-xs font-bold text-amber-800 hover:bg-amber-50 border border-amber-200 rounded-lg">
                    Remanejar
                  </button>
                  <button type="button" data-transfer-student="${st.id}" class="transfer-student-btn px-2 py-1 text-xs font-bold text-purple-800 hover:bg-purple-50 border border-purple-200 rounded-lg">
                    ${isTransferred ? 'Transferência' : 'Transferir'}
                  </button>
                  <button type="button" data-edit-student="${st.id}" class="edit-student-btn px-2 py-1 text-xs font-bold text-blue-800 hover:bg-blue-50 rounded-lg">
                    Editar
                  </button>
                  <button type="button" data-remove-student="${st.id}" class="remove-student-btn px-2 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg">
                    Remover
                  </button>
                </div>
              </div>
            `;
          }).join('')}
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
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-bold text-slate-500 uppercase">
            Alunos Cadastrados (${classStudents.length})
          </span>
          <span class="text-[11px] text-slate-500">
            <strong>Remanejar:</strong> mantém na lista sem P/F e marca R no A4 &nbsp;•&nbsp; <strong>Transferir:</strong> saiu da escola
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
} else if (state.manageTab === 'calendar') {
    const cal = state.schoolCalendar || { holidays: [], vacations: [] };
    const holidaysList = [...(cal.holidays || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const vacationsList = [...(cal.vacations || [])].sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));

    body.innerHTML = `
      <div class="space-y-6">
        <div class="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 space-y-3">
          <h4 class="text-xs sm:text-sm font-extrabold text-amber-950 uppercase tracking-wider">
            Adicionar Feriado ou Dia Sem Aula
          </h4>
          <form id="form-add-holiday" class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              id="input-holiday-date"
              type="date"
              required
              class="px-3 py-2.5 bg-white border border-amber-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
            <input
              id="input-holiday-name"
              type="text"
              placeholder="Ex.: Feriado Municipal, Ponto Facultativo..."
              required
              class="sm:col-span-2 px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
            <button
              type="submit"
              class="sm:col-span-3 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs transition"
            >
              Salvar Feriado
            </button>
          </form>
        </div>

        <div class="space-y-2">
          <h5 class="text-xs font-extrabold uppercase tracking-wider text-slate-600">
            Feriados Cadastrados (${holidaysList.length})
          </h5>
          ${
            holidaysList.length === 0
              ? '<p class="text-xs text-slate-400 bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">Nenhum feriado cadastrado ainda.</p>'
              : `
                <div class="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
                  ${holidaysList.map((h, idx) => {
                    if (state.editingHolidayIdx === idx) {
                      return `
                        <div class="px-3.5 py-2.5 bg-amber-50/60">
                          <form data-save-edit-holiday="${idx}" class="save-edit-holiday-form flex flex-wrap items-center gap-2">
                            <input
                              type="date"
                              value="${escapeHTML(h.date || '')}"
                              required
                              class="edit-holiday-date-input px-2.5 py-1.5 bg-white border border-amber-400 rounded-lg text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-600"
                            />
                            <input
                              type="text"
                              value="${escapeHTML(h.name || '')}"
                              required
                              class="edit-holiday-name-input flex-1 min-w-[160px] px-2.5 py-1.5 bg-white border border-amber-400 rounded-lg text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-600"
                            />
                            <button type="submit" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg">
                              Salvar
                            </button>
                            <button type="button" id="btn-cancel-edit-holiday" class="px-2.5 py-1.5 text-slate-500 hover:text-slate-700 text-xs font-bold">
                              Cancelar
                            </button>
                          </form>
                        </div>
                      `;
                    }

                    return `
                      <div class="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm">
                        <div class="min-w-0">
                          <strong class="text-slate-800">${escapeHTML(formatDateDisplay(h.date).short)}</strong>
                          <span class="text-slate-600 ml-2">${escapeHTML(h.name)}</span>
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                          <button type="button" data-edit-holiday-idx="${idx}" class="edit-holiday-btn text-xs font-bold text-blue-800 hover:bg-blue-50 px-2.5 py-1 rounded-lg">
                            Editar
                          </button>
                          <button type="button" data-remove-holiday-idx="${idx}" class="remove-holiday-btn text-xs font-bold text-rose-600 hover:bg-rose-50 px-2.5 py-1 rounded-lg">
                            Remover
                          </button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              `
          }
        </div>

        <div class="bg-blue-50/80 border border-blue-200 rounded-2xl p-4 space-y-3">
          <h4 class="text-xs sm:text-sm font-extrabold text-blue-950 uppercase tracking-wider">
            Adicionar Período de Férias / Recesso Escolar
          </h4>
          <form id="form-add-vacation" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label for="input-vacation-start" class="block text-[11px] font-bold text-slate-600 mb-1">Início das férias</label>
              <input
                id="input-vacation-start"
                type="date"
                required
                class="w-full px-3 py-2.5 bg-white border border-blue-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>
            <div>
              <label for="input-vacation-end" class="block text-[11px] font-bold text-slate-600 mb-1">Fim das férias</label>
              <input
                id="input-vacation-end"
                type="date"
                required
                class="w-full px-3 py-2.5 bg-white border border-blue-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>
            <div class="sm:col-span-2">
              <label for="input-vacation-name" class="block text-[11px] font-bold text-slate-600 mb-1">Descrição</label>
              <input
                id="input-vacation-name"
                type="text"
                placeholder="Ex.: Férias de Julho, Recesso Escolar..."
                required
                class="w-full px-3.5 py-2.5 bg-white border border-blue-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>
            <button
              type="submit"
              class="sm:col-span-2 py-2.5 bg-blue-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs transition"
            >
              Salvar Período de Férias
            </button>
          </form>
        </div>

        <div class="space-y-2">
          <h5 class="text-xs font-extrabold uppercase tracking-wider text-slate-600">
            Períodos de Férias Cadastrados (${vacationsList.length})
          </h5>
          ${
            vacationsList.length === 0
              ? '<p class="text-xs text-slate-400 bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">Nenhum período de férias cadastrado ainda.</p>'
              : `
                <div class="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
                  ${vacationsList.map((v, idx) => {
                    if (state.editingVacationIdx === idx) {
                      return `
                        <div class="px-3.5 py-3 bg-blue-50/60">
                          <form data-save-edit-vacation="${idx}" class="save-edit-vacation-form space-y-2">
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <label class="block text-[10px] font-bold text-slate-500 mb-0.5">Início</label>
                                <input
                                  type="date"
                                  value="${escapeHTML(v.startDate || '')}"
                                  required
                                  class="edit-vacation-start-input w-full px-2.5 py-1.5 bg-white border border-blue-400 rounded-lg text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-800"
                                />
                              </div>
                              <div>
                                <label class="block text-[10px] font-bold text-slate-500 mb-0.5">Fim</label>
                                <input
                                  type="date"
                                  value="${escapeHTML(v.endDate || '')}"
                                  required
                                  class="edit-vacation-end-input w-full px-2.5 py-1.5 bg-white border border-blue-400 rounded-lg text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-800"
                                />
                              </div>
                            </div>
                            <input
                              type="text"
                              value="${escapeHTML(v.name || '')}"
                              required
                              class="edit-vacation-name-input w-full px-2.5 py-1.5 bg-white border border-blue-400 rounded-lg text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-800"
                            />
                            <div class="flex items-center justify-end gap-2">
                              <button type="button" id="btn-cancel-edit-vacation" class="px-2.5 py-1.5 text-slate-500 hover:text-slate-700 text-xs font-bold">
                                Cancelar
                              </button>
                              <button type="submit" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg">
                                Salvar
                              </button>
                            </div>
                          </form>
                        </div>
                      `;
                    }

                    return `
                      <div class="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm">
                        <div class="min-w-0">
                          <strong class="text-slate-800">${escapeHTML(v.name)}</strong>
                          <span class="text-xs text-slate-600 ml-2">(${escapeHTML(formatDateDisplay(v.startDate).short)} até ${escapeHTML(formatDateDisplay(v.endDate).short)})</span>
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                          <button type="button" data-edit-vacation-idx="${idx}" class="edit-vacation-btn text-xs font-bold text-blue-800 hover:bg-blue-50 px-2.5 py-1 rounded-lg">
                            Editar
                          </button>
                          <button type="button" data-remove-vacation-idx="${idx}" class="remove-vacation-btn text-xs font-bold text-rose-600 hover:bg-rose-50 px-2.5 py-1 rounded-lg">
                            Remover
                          </button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              `
          }
        </div>
      </div>
    `;
} else {
    try {
      const savedCustom = loadCustomFirebaseConfig();
      const currentJsonText = savedCustom
        ? JSON.stringify(savedCustom, null, 2)
        : '';

      body.innerHTML = `
        <div class="space-y-4">
          <div class="p-4 rounded-2xl border ${
            state.isCloudMode
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-amber-50 border-amber-200 text-amber-950'
          }">
            <p class="text-xs font-extrabold uppercase tracking-wider">
              Estado Atual: ${state.isCloudMode ? 'Ligado à Nuvem (Tempo Real)' : 'Modo Local (Apenas neste dispositivo)'}
            </p>
            <p class="text-xs sm:text-sm mt-1">
              ${
                state.isCloudMode
                  ? 'A chamada e os registos estão sincronizados na nuvem entre telemóveis, tablets e computadores.'
                  : 'Para sincronizar em tempo real, cole abaixo o objeto <strong>firebaseConfig</strong> do seu projeto Firebase.'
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
              placeholder='{\n  "apiKey": "AIzaSy...",\n  "authDomain": "projeto.firebaseapp.com",\n  "projectId": "projeto",\n  "storageBucket": "projeto.firebasestorage.app",\n  "messagingSenderId": "123456789",\n  "appId": "1:123456789:web:abcdef"\n}'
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
              Guardar e Ligar à Nuvem
            </button>
          </div>
        </div>
      `;
    } catch (err) {
      console.error('Erro ao abrir separador Nuvem/Firebase:', err);
      body.innerHTML = `
        <div class="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs sm:text-sm">
          Não foi possível carregar o separador Nuvem/Firebase.
        </div>
      `;
    }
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
async function saveSchoolCalendar(nextCalendar) {
  const cleanCalendar = {
    holidays: Array.isArray(nextCalendar?.holidays) ? nextCalendar.holidays : [],
    vacations: Array.isArray(nextCalendar?.vacations) ? nextCalendar.vacations : [],
  };
  state.schoolCalendar = cleanCalendar;

  if (!state.isCloudMode) {
    state.localDb.schoolCalendar = cleanCalendar;
    saveLocalDatabase(state.localDb);
    renderAll();
    renderManageModalContent();
    showToast('Calendário escolar salvo!');
    return;
  }

  if (!state.user) return;
  const configDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'school_settings', 'main');
  await setDoc(configDocRef, { schoolCalendar: cleanCalendar, updatedAt: Date.now() }, { merge: true });
  renderAll();
  renderManageModalContent();
  showToast('Calendário escolar sincronizado na nuvem!');
}

document.addEventListener('click', async (e) => {
  const removeHolidayBtn = e.target.closest('.remove-holiday-btn');
  if (removeHolidayBtn) {
    const idx = Number(removeHolidayBtn.dataset.removeHolidayIdx);
    const current = state.schoolCalendar || { holidays: [], vacations: [] };
    const sorted = [...(current.holidays || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    sorted.splice(idx, 1);
    await saveSchoolCalendar({ ...current, holidays: sorted });
    return;
  }
  const togglePassBtn = e.target.closest('.toggle-password-btn');
  if (togglePassBtn) {
    const inputId = togglePassBtn.dataset.togglePassword;
    const passInput = document.getElementById(inputId);
    if (passInput) {
      const revealing = passInput.type === 'password';
      passInput.type = revealing ? 'text' : 'password';
      togglePassBtn.querySelector('.eye-open')?.classList.toggle('hidden', revealing);
      togglePassBtn.querySelector('.eye-closed')?.classList.toggle('hidden', !revealing);
      passInput.focus();
    }
    return;
  }
  const removeVacationBtn = e.target.closest('.remove-vacation-btn');
  if (removeVacationBtn) {
    const idx = Number(removeVacationBtn.dataset.removeVacationIdx);
    const current = state.schoolCalendar || { holidays: [], vacations: [] };
    const sorted = [...(current.vacations || [])].sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));
    sorted.splice(idx, 1);
    await saveSchoolCalendar({ ...current, vacations: sorted });
    return;
  }
  const editHolidayBtn = e.target.closest('.edit-holiday-btn');
  if (editHolidayBtn) {
    state.editingHolidayIdx = Number(editHolidayBtn.dataset.editHolidayIdx);
    state.editingVacationIdx = null;
    renderManageModalContent();
    return;
  }

  if (e.target.closest('#btn-cancel-edit-holiday')) {
    state.editingHolidayIdx = null;
    renderManageModalContent();
    return;
  }

  const editVacationBtn = e.target.closest('.edit-vacation-btn');
  if (editVacationBtn) {
    state.editingVacationIdx = Number(editVacationBtn.dataset.editVacationIdx);
    state.editingHolidayIdx = null;
    renderManageModalContent();
    return;
  }

  if (e.target.closest('#btn-cancel-edit-vacation')) {
    state.editingVacationIdx = null;
    renderManageModalContent();
    return;
  }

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
    const targetRole = roleBtn.dataset.role;
    if (
      roleBtn.disabled ||
      roleBtn.getAttribute('aria-disabled') === 'true' ||
      (isRestrictedTeacherUser() && targetRole !== 'teacher') ||
      (isRestrictedPeUser() && targetRole !== 'pe')
    ) {
      return;
    }
    state.activeRole = targetRole;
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

    if (status === 'A' && !isFullAccessUser()) {
      showToast('Apenas Letícia, Erik, Gedivaldo, Fabi e Hayuri podem registrar Atestado.');
      return;
    }

    ensureOperatorConfirmed(async () => {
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

  const openManageStudentBtn = e.target.closest('.open-manage-student-btn');
  if (openManageStudentBtn) {
    if (!canManageSchoolData()) {
      showToast('Acesso restrito à gestão.');
      return;
    }
    const stId = openManageStudentBtn.dataset.openManageStudent;
    const stObj = state.students.find((s) => s.id === stId);
    state.manageTab = 'students';
    if (stObj) state.manageClassId = stObj.classId;
    state.editingStudentId = null;
    state.transferringStudentId = null;
    state.reallocatingStudentId = null;
    const modal = document.getElementById('modal-manage');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    renderManageModalContent();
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
      await clearStudentTransferStatus(state.activeTransferStudentId);
    }
    closeTransferModal();
    return;
  }

  if (e.target.closest('#btn-save-transfer')) {
    if (state.activeTransferStudentId) {
      const transferDateVal = document.getElementById('transfer-date-input').value || state.selectedDate;
      await setStudentTransferStatus(state.activeTransferStudentId, transferDateVal);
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
    state.editingStudentId = null;
    state.transferringStudentId = null;
    state.reallocatingStudentId = null;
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
    state.transferringStudentId = null;
    state.reallocatingStudentId = null;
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
    state.transferringStudentId = null;
    state.reallocatingStudentId = null;
    renderManageModalContent();
    return;
  }
  if (e.target.closest('#btn-cancel-edit-student')) {
    state.editingStudentId = null;
    renderManageModalContent();
    return;
  }

  const reallocateStBtn = e.target.closest('.reallocate-student-btn');
  if (reallocateStBtn) {
    state.reallocatingStudentId = reallocateStBtn.dataset.reallocateStudent;
    state.editingStudentId = null;
    state.transferringStudentId = null;
    renderManageModalContent();
    return;
  }
  if (e.target.closest('#btn-cancel-reallocate-student')) {
    state.reallocatingStudentId = null;
    renderManageModalContent();
    return;
  }
  const undoReallocBtn = e.target.closest('.undo-reallocate-student-btn');
  if (undoReallocBtn) {
    const stId = undoReallocBtn.dataset.undoReallocateStudent;
    const stObj = state.students.find((s) => s.id === stId);
    if (stObj && stObj.status === 'R') {
      await persistStudentsMutation((target) => {
        const patch = {
          status: '',
          reallocatedDate: '',
          reallocatedBy: '',
          reallocatedAt: null,
        };
        if (Array.isArray(target)) {
          return target.map((s) => (s.id === stId ? { ...s, ...patch } : s));
        }
        const stRef = doc(db, 'artifacts', appId, 'public', 'data', 'students', stId);
        return setDoc(stRef, patch, { merge: true });
      }, `Marcação de Remanejado removida para "${stObj.name}".`);
    } else {
      await undoStudentReallocation(stId);
    }
    state.reallocatingStudentId = null;
    renderManageModalContent();
    return;
  }

  const transferStBtn = e.target.closest('.transfer-student-btn');
  if (transferStBtn) {
    state.transferringStudentId = transferStBtn.dataset.transferStudent;
    state.editingStudentId = null;
    state.reallocatingStudentId = null;
    renderManageModalContent();
    return;
  }
  if (e.target.closest('#btn-cancel-manage-transfer')) {
    state.transferringStudentId = null;
    renderManageModalContent();
    return;
  }
  const undoManageTransferBtn = e.target.closest('.undo-manage-transfer-btn');
  if (undoManageTransferBtn) {
    const stId = undoManageTransferBtn.dataset.undoManageTransfer;
    await clearStudentTransferStatus(stId);
    state.transferringStudentId = null;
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
    const activeId = document.activeElement.id;
    if (activeId === 'who-custom-input' || activeId === 'who-password-input') {
      e.preventDefault();
      document.getElementById('btn-confirm-who').click();
    } else if (activeId === 'gate-who-custom-input' || activeId === 'gate-who-password-input') {
      e.preventDefault();
      document.getElementById('btn-enter-system-who').click();
    }
  }
});

document.addEventListener('submit', async (e) => {
  if (e.target.id === 'form-add-holiday') {
    e.preventDefault();
    const dateVal = document.getElementById('input-holiday-date').value;
    const nameVal = document.getElementById('input-holiday-name').value.trim();
    if (!dateVal || !nameVal) return;
    const current = state.schoolCalendar || { holidays: [], vacations: [] };
    await saveSchoolCalendar({
      ...current,
      holidays: [...(current.holidays || []), { date: dateVal, name: nameVal }],
    });
    return;
  }

  if (e.target.id === 'form-add-vacation') {
    e.preventDefault();
    const startVal = document.getElementById('input-vacation-start').value;
    const endVal = document.getElementById('input-vacation-end').value;
    const nameVal = document.getElementById('input-vacation-name').value.trim();
    if (!startVal || !endVal || !nameVal) return;
    if (endVal < startVal) {
      showToast('A data final das férias não pode ser anterior à data inicial.');
      return;
    }
    const current = state.schoolCalendar || { holidays: [], vacations: [] };
    await saveSchoolCalendar({
      ...current,
      vacations: [...(current.vacations || []), { startDate: startVal, endDate: endVal, name: nameVal }],
    });
    return;
  }

  const editHolidayForm = e.target.closest('.save-edit-holiday-form');
  if (editHolidayForm) {
    e.preventDefault();
    const idx = Number(editHolidayForm.dataset.saveEditHoliday);
    const dateVal = editHolidayForm.querySelector('.edit-holiday-date-input')?.value || '';
    const nameVal = (editHolidayForm.querySelector('.edit-holiday-name-input')?.value || '').trim();
    if (!dateVal || !nameVal) return;

    const current = state.schoolCalendar || { holidays: [], vacations: [] };
    const sorted = [...(current.holidays || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    if (!sorted[idx]) return;
    sorted[idx] = { ...sorted[idx], date: dateVal, name: nameVal };

    state.editingHolidayIdx = null;
    await saveSchoolCalendar({ ...current, holidays: sorted });
    return;
  }

  const editVacationForm = e.target.closest('.save-edit-vacation-form');
  if (editVacationForm) {
    e.preventDefault();
    const idx = Number(editVacationForm.dataset.saveEditVacation);
    const startVal = editVacationForm.querySelector('.edit-vacation-start-input')?.value || '';
    const endVal = editVacationForm.querySelector('.edit-vacation-end-input')?.value || '';
    const nameVal = (editVacationForm.querySelector('.edit-vacation-name-input')?.value || '').trim();
    if (!startVal || !endVal || !nameVal) return;
    if (endVal < startVal) {
      showToast('A data final das férias não pode ser anterior à data inicial.');
      return;
    }

    const current = state.schoolCalendar || { holidays: [], vacations: [] };
    const sorted = [...(current.vacations || [])].sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));
    if (!sorted[idx]) return;
    sorted[idx] = { ...sorted[idx], startDate: startVal, endDate: endVal, name: nameVal };

    state.editingVacationIdx = null;
    await saveSchoolCalendar({ ...current, vacations: sorted });
    return;
  }

  if (e.target.id === 'form-add-single-student') {
    e.preventDefault();
    const input = document.getElementById('input-single-student');
    const name = input.value.trim();
    if (!name) return;
    const placement = document.getElementById('select-student-placement')?.value || 'alphabetical';
    const enrollmentDate = document.getElementById('input-single-enrollment-date')?.value || '';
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
      }, `"${name}" adicionado (${placement === 'end' ? 'ao final da chamada' : 'em ordem alfabética'})!`);
      input.value = '';
      const dateInput = document.getElementById('input-single-enrollment-date');
      if (dateInput) dateInput.value = '';
      input.focus();
    } catch (err) {
      console.error(err);
      showToast('Erro ao adicionar aluno.');
    }
  }

  const editForm = e.target.closest('.save-edit-student-form');
  if (editForm) {
    e.preventDefault();
    const stId = editForm.dataset.saveEditStudent;
    const existingStudent = state.students.find((s) => s.id === stId);
    const newName = editForm.querySelector('.edit-student-name-input').value.trim();
    const newEnrollmentDate = editForm.querySelector('.edit-student-date-input')?.value || '';
    const reportInput = editForm.querySelector('.edit-student-report-input');
    const newMedicalReport = isFullAccessUser() && reportInput
      ? reportInput.value.trim()
      : (existingStudent?.medicalReport || '');
    if (!newName) return;
    try {
      await persistStudentsMutation((target) => {
        const patch = {
          name: newName,
          enrollmentDate: newEnrollmentDate,
          medicalReport: newMedicalReport,
        };
        if (Array.isArray(target)) {
          return target.map((s) => (s.id === stId ? { ...s, ...patch } : s));
        }
        const stRef = doc(db, 'artifacts', appId, 'public', 'data', 'students', stId);
        return setDoc(stRef, patch, { merge: true });
      }, 'Cadastro do aluno atualizado!');
      state.editingStudentId = null;
      renderManageModalContent();
    } catch (err) {
      console.error(err);
      showToast('Erro ao editar aluno.');
    }
  }

  const reallocateForm = e.target.closest('.save-reallocate-student-form');
  if (reallocateForm) {
    e.preventDefault();
    const stId = reallocateForm.dataset.saveReallocateStudent;
    const reallocatedDateVal = reallocateForm.querySelector('.reallocate-date-input')?.value || state.selectedDate;
    const stObj = state.students.find((s) => s.id === stId);
    if (!stObj) return;
    const roleLabel = getRoleLabel();
    const now = Date.now();
    await persistStudentsMutation((target) => {
      const patch = {
        status: 'R',
        reallocatedDate: reallocatedDateVal,
        reallocatedBy: roleLabel,
        reallocatedAt: now,
      };
      if (Array.isArray(target)) {
        return target.map((s) => (s.id === stId ? { ...s, ...patch } : s));
      }
      const stRef = doc(db, 'artifacts', appId, 'public', 'data', 'students', stId);
      return setDoc(stRef, patch, { merge: true });
    }, `"${stObj.name}" marcado como Remanejado (R) a partir de ${formatDateDisplay(reallocatedDateVal).short}.`);
    state.reallocatingStudentId = null;
    renderManageModalContent();
  }

  const manageTransferForm = e.target.closest('.save-manage-transfer-form');
  if (manageTransferForm) {
    e.preventDefault();
    const stId = manageTransferForm.dataset.saveManageTransfer;
    const transferDateVal = manageTransferForm.querySelector('.manage-transfer-date-input')?.value || state.selectedDate;
    await setStudentTransferStatus(stId, transferDateVal);
    state.transferringStudentId = null;
    renderManageModalContent();
  }

  if (e.target.id === 'form-save-team') {
    e.preventDefault();

    const updatedInspectors = state.inspectors.map((insp, idx) => {
      const el = document.querySelector(`.insp-name-input[data-insp-idx="${idx}"]`);
      return { ...insp, name: el ? el.value.trim() || insp.name : insp.name };
    });

    const updatedPeTeachers = state.peTeachers.map((pe, idx) => {
      const el = document.querySelector(`.pe-name-input[data-pe-idx="${idx}"]`);
      return { ...pe, name: el ? el.value.trim() || pe.name : pe.name };
    });

    const updatedClasses = state.classesConfig.map((cls, idx) => {
      const teacherEl = document.querySelector(`.class-teacher-input[data-class-teacher-idx="${idx}"]`);
      const peSelectEl = document.querySelector(`.class-pe-select[data-class-pe-idx="${idx}"]`);
      return {
        ...cls,
        teacher: teacherEl ? teacherEl.value.trim() || cls.teacher : cls.teacher,
        peTeacherId: peSelectEl ? peSelectEl.value : cls.peTeacherId,
      };
    });

    const updatedLeadership = state.leadership.map((lead, idx) => {
      const el = document.querySelector(`.lead-name-input[data-lead-idx="${idx}"]`);
      return { ...lead, name: el ? el.value.trim() || lead.name : lead.name };
    });

    state.inspectors = updatedInspectors;
    state.peTeachers = updatedPeTeachers;
    state.classesConfig = updatedClasses;
    state.leadership = updatedLeadership;

    if (!state.isCloudMode) {
      state.localDb.inspectors = updatedInspectors;
      state.localDb.peTeachers = updatedPeTeachers;
      state.localDb.classes = updatedClasses;
      state.localDb.leadership = updatedLeadership;
      saveLocalDatabase(state.localDb);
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
          inspectors: updatedInspectors,
          peTeachers: updatedPeTeachers,
          classes: updatedClasses,
          leadership: updatedLeadership,
          schoolCalendar: state.schoolCalendar || { holidays: [], vacations: [] },
          updatedAt: Date.now(),
        },
        { merge: true }
      );
      showToast('Nomes da equipe escolar salvos na nuvem!');
    } catch (err) {
      console.error(err);
      showToast('Erro ao salvar equipe.');
    }
  }
});

// =========================================================================
// 12. INICIALIZAÇÃO DO APLICATIVO E AUTENTICAÇÃO
// =========================================================================
function hideLoadingScreen() {
  const loadingScreen = document.getElementById('loading-screen');
  if (loadingScreen) loadingScreen.classList.add('hidden');
}

function bootstrapApp() {
  renderAll();
  renderEntryWhoGate();

  if (!state.isCloudMode || !auth) {
    hideLoadingScreen();
    subscribeToDailyAttendance(state.selectedDate);
    return;
  }

  onAuthStateChanged(auth, (user) => {
    if (user) {
      state.user = user;
      initFirestoreListeners();
    } else {
      hideLoadingScreen();
    }
  });

  (async () => {
    try {
      if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
        await signInWithCustomToken(auth, __initial_auth_token);
      } else {
        await signInAnonymously(auth);
      }
    } catch (err) {
      console.error('Erro na autenticação anônima:', err);
      hideLoadingScreen();
      state.isCloudMode = false;
      setSyncStatus(false);
      subscribeToDailyAttendance(state.selectedDate);
    }
  })();

  setTimeout(() => {
    hideLoadingScreen();
  }, 1500);
}

bootstrapApp();
