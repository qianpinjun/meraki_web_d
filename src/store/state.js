// Central Reactive Application Store — handles Live Supabase + Offline Demo Mode seamlessly

import * as api from '../api/client.js';
import { createDemoSnapshot } from '../api/demo.js';
import { localDateStr } from '../utils/math.js';

const PREFS_KEY = 'meraki_atelier.prefs';
const REMINDERS_KEY = 'meraki_atelier.reminders';
const DRAFTS_KEY = 'meraki_atelier.drafts';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

const initialPrefs = {
  theme: window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  accent: 'vermilion',
  privacyBlur: false,
  invisibleLogin: false,
  ...readJson(PREFS_KEY, {}),
};

export const store = {
  session: api.getSession(),
  route: 'overview',
  loading: false,
  lastSyncedAt: null,
  errors: [],
  checkinsUnavailable: false,
  checkinsSource: 'rest',
  checkinsFeedFailed: false,
  checkinsFeedError: null,

  // Preferences
  prefs: initialPrefs,

  // Domain Data
  student: null,
  classes: [],
  assignments: [],
  grades: [],
  assessments: [],
  assessment_submissions: [],
  assignment_submissions: [],
  discussions: [],
  report_cards: [],
  enrollments: [],
  attendance: [],
  calendar_events: [],
  announcements: [],
  behavior_notes: [],
  detentions: [],
  checkins: [],
  file_uploads: [],
  messages: [],
  portfolio_items: [],
  message_contacts: [],
  message_participant_names: [],
  activity_feed: [],
  login_events: [],

  // Local-only workspace enhancements
  reminders: readJson(REMINDERS_KEY, []),
  localDrafts: readJson(DRAFTS_KEY, {}),
  whatIfOverrides: {},       // { [assignmentId]: number }
  whatIfAdded: [],           // [{ id, class_id, title, category, points_earned, points_possible }]
  selectedThreadId: null,

  // Lazy caches
  annotationsCache: {},
  rubricCache: {},
  quizAnswersCache: {},
  _demo: null,
};

const listeners = new Set();
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emit() {
  for (const fn of listeners) fn(store);
}

export function applyPrefs() {
  document.documentElement.setAttribute('data-theme', store.prefs.theme || 'light');
  document.documentElement.setAttribute('data-accent', store.prefs.accent || 'vermilion');
  document.body.classList.toggle('privacy-blur', !!store.prefs.privacyBlur);
  writeJson(PREFS_KEY, store.prefs);
}

export function setPref(key, value) {
  store.prefs = { ...store.prefs, [key]: value };
  applyPrefs();
  emit();
}

export function setRoute(route) {
  if (store.route === route) return;
  store.route = route;
  if (window.location.hash !== `#/${route}`) {
    window.history.replaceState(null, '', `#/${route}`);
  }
  emit();
}

/* ==================== Helpers & Derived Lookups ==================== */

export function isDemo() {
  return store.session?.mode === 'demo';
}

export function classById(id) {
  return store.classes.find((c) => c.id === id) || null;
}

export function submissionForAssignment(assignmentId) {
  return store.assignment_submissions.find((s) => s.assignment_id === assignmentId) || null;
}

export function gradeForAssignment(assignmentId) {
  return store.grades.find((g) => g.assignment_id === assignmentId) || null;
}

export function unreadMessageCount() {
  const uid = store.session?.user_id;
  if (!uid) return 0;
  return store.messages.filter((m) => m.recipient_id === uid && !m.read).length;
}

export function personName(userId) {
  if (!userId) return 'Unknown';
  if (userId === store.session?.user_id && store.student) {
    return `${store.student.first_name} ${store.student.last_name}`.trim();
  }
  const fromRpc = store.message_participant_names.find((p) => p.id === userId);
  if (fromRpc?.full_name) return fromRpc.full_name;
  const fromContact = store.message_contacts.find((c) => c.id === userId);
  if (fromContact?.full_name) return fromContact.full_name;
  const fromClass = store.classes.find((c) => c.teacher_id === userId);
  if (fromClass?.teacher_name) return fromClass.teacher_name;
  return `User ${String(userId).slice(0, 6)}`;
}

/* ==================== Session Lifecycle ==================== */

export function enterDemoMode() {
  const snap = createDemoSnapshot();
  Object.assign(store, snap, {
    loading: false,
    errors: [],
    checkinsUnavailable: false,
    checkinsSource: 'demo',
    lastSyncedAt: new Date().toISOString(),
    annotationsCache: {},
    rubricCache: {},
    quizAnswersCache: {},
    whatIfOverrides: {},
    whatIfAdded: [],
  });
  setRoute('overview');
  emit();
}

export async function loginLive(identifier, password, invisible) {
  const res = await api.login(identifier, password, { invisible });
  if (res.mfaRequired) return res;
  store.session = res;
  store._demo = null;
  setRoute('overview');
  emit();
  await hydrateAll();
  return res;
}

export async function verifyMfaLive(pending, code) {
  const sess = await api.verifyMfaLogin(pending, code);
  store.session = sess;
  store._demo = null;
  setRoute('overview');
  emit();
  await hydrateAll();
  return sess;
}

export async function signOutAll() {
  if (!isDemo()) {
    await api.signOut();
  }
  store.session = null;
  store.student = null;
  store.classes = [];
  store.assignments = [];
  store.grades = [];
  store.assessments = [];
  store.assessment_submissions = [];
  store.assignment_submissions = [];
  store.discussions = [];
  store.report_cards = [];
  store.enrollments = [];
  store.attendance = [];
  store.calendar_events = [];
  store.announcements = [];
  store.behavior_notes = [];
  store.detentions = [];
  store.checkins = [];
  store.file_uploads = [];
  store.messages = [];
  store.portfolio_items = [];
  store.message_contacts = [];
  store.message_participant_names = [];
  store.activity_feed = [];
  store.login_events = [];
  store._demo = null;
  store.errors = [];
  store.whatIfOverrides = {};
  store.whatIfAdded = [];
  emit();
}

/* ==================== Live Data Hydration (MERAKI_API.md §1.6–§1.7) ==================== */

export async function hydrateAll() {
  if (!store.session) return;
  if (isDemo()) {
    store.lastSyncedAt = new Date().toISOString();
    emit();
    return;
  }

  store.loading = true;
  store.errors = [];
  store.checkinsUnavailable = false;
  emit();

  const uid = store.session.user_id;

  const capture = async (label, promise, fallback) => {
    try {
      return await promise;
    } catch (err) {
      store.errors.push({ label, message: err.message || String(err), status: err.status || null });
      return fallback;
    }
  };

  try {
    // 1. Resolve student row FIRST so every personal read carries student_id (§1.6)
    const students = await capture(
      'student profile',
      api.getTable('students', `select=id,first_name,last_name,grade_level&or=(user_id.eq.${encodeURIComponent(uid)},guardian_user_id.eq.${encodeURIComponent(uid)})`),
      []
    );
    store.student = students[0] || null;
    const sid = store.student?.id;

    // 2. Light tables + RPCs + Server Functions in parallel
    const lightWork = Promise.all([
      capture('classes', api.getTable('classes', 'select=id,name,subject,period,room,term,teacher_id,teacher_name,weights,grade_level,timezone&order=period.asc'), []),
      capture('assignments', api.getTable('assignments', 'select=id,title,category,due_date,points_possible,description,submission_mode,rubric_id,created_at,class_id&status=eq.published&order=due_date.asc'), []),
      capture('assessments', api.getTable('assessments', 'select=id,title,kind,instructions,due_at,available_from,closes_at,time_limit_minutes,published,grammar_check_enabled,assignment_id,class_id,classes(name)&order=due_at.desc&limit=69'), []),
      capture('discussions', api.getTable('discussions', 'select=id,title,prompt,due_date,due_at,required_replies,graded,points_possible,closed,assignment_id,class_id,classes(name),created_at&order=created_at.desc&limit=69'), []),
      capture('report cards', api.getTable('report_cards', 'select=id,class_id,term,grade_pct,letter,comment,published,updated_at&order=updated_at.desc'), []),
      capture('enrollments', api.getTable('enrollments', 'select=id,student_id,class_id,students(id,first_name,last_name,grade_level,student_number)&order=class_id.asc'), []),
      capture('calendar', api.getTable('calendar_events', 'select=id,title,description,event_date,start_time,end_time,location,category,color,audience,audiences,class_id,class_ids,grade_level&order=event_date.asc&limit=69'), []),
      capture('announcements', api.getTable('announcements', 'select=id,title,body,created_at,audience,author_id&order=created_at.desc&limit=69'), []),
      capture('behavior notes', api.getTable('behavior_notes', 'select=id,kind,reason,notes,date,scored_zero,assignment_id,assignments(title),students(first_name,last_name)&order=date.desc&limit=69'), []),
      capture('detentions', api.getTable('detentions', 'select=id,reason,strike_count,scheduled_date,status,notes,created_at,students(first_name,last_name,guardian_email)&order=scheduled_date.desc'), []),
      capture('files', api.getTable('file_uploads', 'select=id,title,file_name,mime_type,size_bytes,storage_path,audience,created_at,uploaded_by,class_id,classes(name)&order=created_at.desc&limit=69'), []),
      capture('messages', api.getTable('messages', 'select=id,subject,body,created_at,read,read_at,sender_id,recipient_id&order=created_at.desc&limit=150'), []),
      capture('portfolio', api.getTable('portfolio_items', 'select=id,title,description,link,kind,created_at&order=created_at.desc'), []),
      api.callRpc('message_contacts').catch(() => []),
      api.callRpc('message_participant_names').catch(() => []),
      api.callServerFnGet(api.SERVER_FNS.activityFeed).catch(() => []),
      api.getTable('login_events', `select=id,signed_in_at&user_id=eq.${encodeURIComponent(uid)}&order=signed_in_at.desc&limit=100`).catch(() => []),
    ]);

    // 3. Heavy paged tables sequentially alongside light tables to avoid Postgres 57014 contention (§1.7)
    const heavyWork = (async () => {
      const sidFilter = sid ? `&student_id=eq.${encodeURIComponent(sid)}` : '';
      const gradesPage = await capture(
        'grades',
        api.getTablePage('grades', `select=id,points_earned,comment,updated_at,assignment_id,assignments(title,points_possible,due_date,class_id)&order=updated_at.desc${sidFilter}&is_draft=eq.false`, { limit: 100 }),
        { rows: [] }
      );
      const subsPage = await capture(
        'submissions',
        api.getTablePage('assignment_submissions', `select=id,assignment_id,submitted_at,status,body,teacher_note,file_upload_id,is_late,file_uploads(id,file_name,storage_path)&order=submitted_at.desc${sidFilter}`, { limit: 100 }),
        { rows: [] }
      );
      const attPage = await capture(
        'attendance',
        api.getTablePage('attendance', `select=id,date,status,note,class_id&order=date.desc${sidFilter}`, { limit: 100 }),
        { rows: [] }
      );
      const quizSubPage = await capture(
        'quiz submissions',
        api.getTablePage('assessment_submissions', 'select=id,assessment_id,auto_score,manual_score,total_points,status,submitted_at,is_late,late_accepted,assessments(title,class_id,time_limit_minutes)&order=submitted_at.desc', { limit: 69 }),
        { rows: [] }
      );
      return { gradesPage, subsPage, attPage, quizSubPage };
    })();

    // 4. Check-ins: fetch BOTH §8.7 server function (includes teacher responses[]) AND REST table, then merge
    const normalizeResponse = (r) => {
      if (typeof r === 'string') return { id: null, author: null, author_id: null, body: r, created_at: null };
      if (!r || typeof r !== 'object') return null;
      const body = r.body ?? r.message ?? r.note ?? r.response ?? r.text ?? r.content ?? '';
      if (!String(body).trim()) return null;
      return {
        id: r.id ?? null,
        author: r.authorName ?? r.teacherName ?? r.staffName ?? r.senderName ?? r.responderName ?? r.author_name ?? r.teacher_name ?? r.staff_name ?? null,
        author_id: r.authorId ?? r.author_id ?? r.teacherId ?? r.teacher_id ?? r.staffId ?? r.staff_id ?? r.createdBy ?? r.created_by ?? r.userId ?? r.user_id ?? null,
        body: String(body),
        created_at: r.createdAt ?? r.created_at ?? r.sentAt ?? r.sent_at ?? r.updatedAt ?? r.updated_at ?? null,
      };
    };

    const checkinsWork = (async () => {
      store.checkinsFeedFailed = false;
      store.checkinsFeedError = null;
      const [feedRes, restRes] = await Promise.allSettled([
        api.callServerFnGet(api.SERVER_FNS.checkinsFeed, { teacherMode: false }),
        api.getTable('checkins', 'select=*&order=date.desc&limit=69'),
      ]);

      const byId = new Map();
      let gotFeed = false;
      let gotRest = false;

      if (feedRes.status === 'fulfilled') {
        const list = Array.isArray(feedRes.value)
          ? feedRes.value
          : (Array.isArray(feedRes.value?.checkins) ? feedRes.value.checkins : null);
        if (list) {
          gotFeed = true;
          for (const c of list) {
            const rawResps = Array.isArray(c.responses) ? c.responses : (c.response ? [c.response] : []);
            byId.set(c.id, {
              id: c.id,
              mood: c.mood,
              note: c.note,
              date: c.date,
              created_at: c.createdAt || c.created_at,
              responses: rawResps.map(normalizeResponse).filter(Boolean),
            });
          }
        }
      } else {
        store.checkinsFeedFailed = true;
        store.checkinsFeedError = feedRes.reason?.message || 'Blocked by browser CORS or changed build hash';
      }

      if (restRes.status === 'fulfilled' && Array.isArray(restRes.value)) {
        gotRest = true;
        for (const c of restRes.value) {
          const inlineResps = [];
          if (Array.isArray(c.responses)) inlineResps.push(...c.responses);
          if (c.response) inlineResps.push(c.response);
          if (c.teacher_response) inlineResps.push({ body: c.teacher_response, author: c.responded_by_name, author_id: c.responded_by, created_at: c.responded_at });
          if (byId.has(c.id)) {
            const existing = byId.get(c.id);
            if (existing.responses.length === 0 && inlineResps.length > 0) {
              existing.responses = inlineResps.map(normalizeResponse).filter(Boolean);
            }
            continue;
          }
          byId.set(c.id, {
            id: c.id,
            mood: c.mood,
            note: c.note,
            date: c.date,
            created_at: c.created_at,
            responses: inlineResps.map(normalizeResponse).filter(Boolean),
          });
        }
      }

      // If serverFn didn't provide responses (e.g. CORS or build hash change), try direct REST tables silently
      const hasAnyResponses = [...byId.values()].some((c) => c.responses.length > 0);
      if (byId.size > 0 && !hasAnyResponses) {
        const extraTables = [
          api.getTable('checkin_responses', 'select=*&order=created_at.asc'),
          api.getTable('checkin_replies', 'select=*&order=created_at.asc'),
        ];
        const extraResults = await Promise.allSettled(extraTables);
        for (const res of extraResults) {
          if (res.status === 'fulfilled' && Array.isArray(res.value)) {
            for (const row of res.value) {
              const cid = row.checkin_id ?? row.checkinId;
              const target = cid ? byId.get(cid) : null;
              const norm = normalizeResponse(row);
              if (target && norm) target.responses.push(norm);
            }
          }
        }
      }

      if (gotFeed) {
        store.checkinsSource = 'serverFn';
      } else if (gotRest) {
        store.checkinsSource = 'rest';
      } else {
        const err = restRes.status === 'rejected' ? restRes.reason : feedRes.reason;
        if (err?.status === 403) {
          store.checkinsUnavailable = true;
        } else if (err) {
          store.errors.push({ label: 'check-ins', message: err.message });
        }
        return [];
      }

      return [...byId.values()].sort((a, b) => String(b.date || b.created_at || '').localeCompare(String(a.date || a.created_at || '')));
    })();

    const [light, heavy, checkins] = await Promise.all([lightWork, heavyWork, checkinsWork]);

    const [
      classes, assignments, assessments, discussions, report_cards, enrollments,
      calendar_events, announcements, behavior_notes, detentions, file_uploads,
      messages, portfolio_items, message_contacts, message_participant_names,
      activity_feed, login_events,
    ] = light;

    store.classes = classes;
    store.assignments = assignments;
    // Client-side filter unpublished assessments & report cards (§3.4, §3.12)
    store.assessments = assessments.filter((a) => a.published !== false);
    store.discussions = discussions;
    store.report_cards = report_cards.filter((r) => r.published !== false);
    store.enrollments = enrollments;
    store.calendar_events = calendar_events;
    store.announcements = announcements;
    store.behavior_notes = behavior_notes;
    store.detentions = detentions;
    store.file_uploads = file_uploads;
    store.messages = messages;
    store.portfolio_items = portfolio_items;
    store.message_contacts = Array.isArray(message_contacts) ? message_contacts : [];
    store.message_participant_names = Array.isArray(message_participant_names) ? message_participant_names : [];
    store.activity_feed = Array.isArray(activity_feed) ? activity_feed : [];
    store.login_events = Array.isArray(login_events) ? login_events : [];

    store.grades = heavy.gradesPage.rows || [];
    store.assignment_submissions = heavy.subsPage.rows || [];
    store.attendance = heavy.attPage.rows || [];
    store.assessment_submissions = heavy.quizSubPage.rows || [];
    store.checkins = checkins;
    store.lastSyncedAt = new Date().toISOString();
  } finally {
    store.loading = false;
    emit();
  }
}

/* ==================== Mutations & Lazy Loaders ==================== */

export function saveLocalDraft(assignmentId, body) {
  const key = `${store.session?.user_id || 'anon'}:${assignmentId}`;
  if (!body) delete store.localDrafts[key];
  else store.localDrafts[key] = { body, savedAt: new Date().toISOString() };
  writeJson(DRAFTS_KEY, store.localDrafts);
}

export function getLocalDraft(assignmentId) {
  const key = `${store.session?.user_id || 'anon'}:${assignmentId}`;
  return store.localDrafts[key] || null;
}

export async function submitAssignment(assignment, { body, file, status = 'submitted' }) {
  const existing = submissionForAssignment(assignment.id);
  const nextStatus = existing?.status === 'returned' ? 'returned' : status;

  if (isDemo()) {
    let fileMeta = existing?.file_uploads || null;
    let fileUploadId = existing?.file_upload_id || null;
    if (file) {
      fileUploadId = `file-${Date.now()}`;
      fileMeta = { id: fileUploadId, file_name: file.name, storage_path: `assignments/${assignment.id}/demo/${file.name}` };
      store.file_uploads.unshift({
        id: fileUploadId,
        title: `${assignment.title} — submission`,
        file_name: file.name,
        mime_type: file.type || 'application/octet-stream',
        size_bytes: file.size || 1024,
        storage_path: fileMeta.storage_path,
        audience: 'teachers',
        created_at: new Date().toISOString(),
        uploaded_by: store.session.user_id,
        class_id: assignment.class_id,
        classes: { name: classById(assignment.class_id)?.name || '' },
      });
    }
    if (existing) {
      existing.body = body || null;
      existing.file_upload_id = fileUploadId;
      existing.file_uploads = fileMeta;
      existing.status = nextStatus;
      existing.submitted_at = new Date().toISOString();
    } else {
      store.assignment_submissions.unshift({
        id: `sub-${Date.now()}`,
        assignment_id: assignment.id,
        student_id: store.student.id,
        body: body || null,
        file_upload_id: fileUploadId,
        file_uploads: fileMeta,
        status: nextStatus,
        submitted_at: new Date().toISOString(),
        teacher_note: null,
        is_late: false,
      });
    }
    if (nextStatus === 'submitted') saveLocalDraft(assignment.id, '');
    emit();
    return;
  }

  // Live API flow (§7.3 -> §6.1 -> §3.7)
  let fileUploadId = existing?.file_upload_id || null;
  if (file) {
    const { storagePath } = await api.uploadSchoolFile(assignment.id, store.student.id, file);
    fileUploadId = await api.insertRow(
      'file_uploads',
      {
        class_id: assignment.class_id,
        student_id: store.student.id,
        audience: 'teachers',
        title: `${assignment.title} — submission`,
        storage_path: storagePath,
        file_name: file.name.slice(0, 200),
        mime_type: file.type || null,
        size_bytes: file.size,
        uploaded_by: store.session.user_id,
      },
      { returnId: true }
    );
  }

  if (existing) {
    const extra = nextStatus === 'draft' ? `student_id=eq.${encodeURIComponent(store.student.id)}&status=eq.draft` : '';
    await api.updateRow(
      'assignment_submissions',
      existing.id,
      { body: body || null, file_upload_id: fileUploadId, status: nextStatus, submitted_at: new Date().toISOString() },
      extra
    );
  } else {
    await api.insertRow(
      'assignment_submissions',
      {
        assignment_id: assignment.id,
        student_id: store.student.id,
        body: body || null,
        file_upload_id: fileUploadId,
        status: nextStatus,
      },
      { returnId: true }
    );
  }
  if (nextStatus === 'submitted') saveLocalDraft(assignment.id, '');
  await hydrateAll();
}

export async function loadAnnotations(submissionId) {
  if (store.annotationsCache[submissionId]) return store.annotationsCache[submissionId];
  if (isDemo()) {
    const rows = store._demo.annotationsBySubmission[submissionId] || [];
    store.annotationsCache[submissionId] = rows;
    return rows;
  }
  const rows = await api.fetchSubmissionAnnotations(submissionId);
  store.annotationsCache[submissionId] = rows;
  return rows;
}

export async function loadRubric(assignment) {
  if (!assignment.rubric_id) return null;
  if (store.rubricCache[assignment.id]) return store.rubricCache[assignment.id];
  if (isDemo()) {
    const res = store._demo.rubricsByAssignment[assignment.id] || null;
    store.rubricCache[assignment.id] = res;
    return res;
  }
  const res = await api.fetchRubricScoring(assignment.rubric_id, assignment.id);
  store.rubricCache[assignment.id] = res;
  return res;
}

export async function loadQuizQuestions(assessmentId) {
  if (isDemo()) {
    return (store._demo.quizQuestionsByAssessment[assessmentId] || []).map(({ correctIndex, ...q }) => q);
  }
  return api.fetchAssessmentQuestions(assessmentId);
}

export async function submitQuiz(assessment, answers) {
  if (isDemo()) {
    const qs = store._demo.quizQuestionsByAssessment[assessment.id] || [];
    let autoScore = 0;
    let totalPoints = 0;
    const recorded = qs.map((q, idx) => {
      totalPoints += q.points;
      const ans = answers.find((a) => a.questionId === q.id);
      const isCorrect = ans != null && ans.choice === q.correctIndex;
      const pts = isCorrect ? q.points : 0;
      autoScore += pts;
      return {
        id: `aa-${Date.now()}-${idx}`,
        question_id: q.id,
        response: { choice: ans?.choice ?? null },
        is_correct: isCorrect,
        points_awarded: pts,
        feedback: isCorrect ? 'Correct!' : `Correct choice: ${q.options[q.correctIndex]}`,
        created_at: new Date().toISOString(),
      };
    });
    const subId = `asub-${Date.now()}`;
    store.assessment_submissions.unshift({
      id: subId,
      assessment_id: assessment.id,
      auto_score: autoScore,
      manual_score: null,
      total_points: totalPoints,
      status: 'graded',
      submitted_at: new Date().toISOString(),
      is_late: false,
      late_accepted: false,
      assessments: { title: assessment.title, class_id: assessment.class_id, time_limit_minutes: assessment.time_limit_minutes },
    });
    store._demo.assessmentAnswersBySub[subId] = recorded;
    emit();
    return { submissionId: subId, autoScore, totalPoints, needsReview: false };
  }

  const res = await api.submitAssessmentAnswers(assessment.id, answers);
  await hydrateAll();
  return res;
}

export async function loadAssessmentAnswers(submissionId) {
  if (store.quizAnswersCache[submissionId]) return store.quizAnswersCache[submissionId];
  if (isDemo()) {
    const rows = store._demo.assessmentAnswersBySub[submissionId] || [];
    store.quizAnswersCache[submissionId] = rows;
    return rows;
  }
  const rows = await api.fetchAssessmentAnswers(submissionId);
  store.quizAnswersCache[submissionId] = rows;
  return rows;
}

export async function sendMessage({ recipientId, subject, body, notify = true }) {
  if (isDemo()) {
    store.messages.unshift({
      id: `msg-${Date.now()}`,
      sender_id: store.session.user_id,
      recipient_id: recipientId,
      subject: subject || '(No subject)',
      body,
      read: false,
      read_at: null,
      created_at: new Date().toISOString(),
    });
    emit();
    return { notified: notify };
  }
  const msgId = await api.insertRow(
    'messages',
    { sender_id: store.session.user_id, recipient_id: recipientId, subject, body },
    { returnId: true }
  );
  let notified = false;
  if (notify && msgId) {
    notified = await api.notifyMessageRecipient(msgId).catch(() => false);
  }
  await hydrateAll();
  return { notified };
}

export async function markMessagesRead(messageIds) {
  if (!messageIds.length) return;
  for (const m of store.messages) {
    if (messageIds.includes(m.id)) {
      m.read = true;
      m.read_at = new Date().toISOString();
    }
  }
  emit();
  if (isDemo()) return;
  await Promise.allSettled(messageIds.map((id) => api.updateRow('messages', id, { read: true })));
}

export async function createCheckin({ mood, note }) {
  const today = localDateStr();
  if (isDemo()) {
    store.checkins.unshift({
      id: `chk-${Date.now()}`,
      student_id: store.student.id,
      mood,
      note: note || null,
      date: today,
      created_at: new Date().toISOString(),
    });
    emit();
    return;
  }
  await api.insertRow('checkins', { student_id: store.student.id, mood, note: note || null, date: today });
  await hydrateAll();
}

export async function addPortfolioItem({ title, description, link }) {
  if (isDemo()) {
    const item = {
      id: `port-${Date.now()}`,
      student_id: store.student.id,
      title,
      description: description || null,
      link: link || null,
      kind: 'artifact',
      created_at: new Date().toISOString(),
      added_by: store.session.user_id,
    };
    store.portfolio_items.unshift(item);
    emit();
    return item;
  }
  await api.insertRow('portfolio_items', {
    student_id: store.student.id,
    title,
    description: description || null,
    link: link || null,
    kind: 'artifact',
    added_by: store.session.user_id,
  });
  await hydrateAll();
}

export async function removePortfolioItem(item) {
  store.portfolio_items = store.portfolio_items.filter((x) => x.id !== item.id);
  emit();
  if (isDemo()) return;
  await api.deleteRow('portfolio_items', item.id);
}

export async function downloadFile(fileRow) {
  if (isDemo()) {
    const blob = new Blob(
      [`Meraki Atelier Demo File\nTitle: ${fileRow.title}\nFile: ${fileRow.file_name}\nPath: ${fileRow.storage_path}\n`],
      { type: 'text/plain' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileRow.file_name.replace(/\.[^.]+$/, '.txt');
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const signed = await api.getSignedFileUrl(fileRow.storage_path);
  window.open(signed, '_blank', 'noopener');
}

export function addLocalReminder({ title, date, note }) {
  store.reminders.push({ id: `rem-${Date.now()}`, title, date, note: note || '' });
  writeJson(REMINDERS_KEY, store.reminders);
  emit();
}

export function deleteLocalReminder(id) {
  store.reminders = store.reminders.filter((r) => r.id !== id);
  writeJson(REMINDERS_KEY, store.reminders);
  emit();
}
