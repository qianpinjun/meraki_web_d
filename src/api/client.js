// Meraki API Client — Supabase GoTrue + PostgREST + Storage + TanStack Start Server Functions
// Built cleanly against MERAKI_API.md (Revision 2 + Nov 12 additions)

import { encodeServerFnPayload, decodeServerFnResponse } from './seroval.js';

export const SUPABASE_URL = 'https://qjzryyxpbofeesmtdpvi.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_A46q6yNO7bKHJO4WqrqCkQ_4K8nO2TY';
export const APP_URL = 'https://meraki-education.app';

export const SERVER_FNS = {
  activityFeed: '5be8a2da4b23158c74ac7dace718c1a9991a24c1596ce3152d5fc329da82d0f1',
  assessmentQuestions: '7cb06537c536f77255905af66a89d7c4dfa691e83a9096078709110c3a571da9',
  submitAssessment: '7d62ba3d6bcbca16b644ea201e5915ef5652106aac524f5331494e48dd9657cf',
  notifyMessage: 'b6d92294f634873df182796b77a7b3ee247ce7573b4b9c02e05d0ef5f5b82216',
  checkinsFeed: '79f987dd61a5621d2c55dae2a3eb8e075bcacc69e7b5a4806fd8f320bae6880f',
  newBackupCodes: '150abfdca47bba770803ae0bcb1f61aca8464c1e4743453d586fdb2b6e6571dc',
  backupCodesLeft: '35e495c29243781cb277b265b35ceebd34c15fac35cf13d0b52cafde85236890',
  clearBackupCodes: 'f91c892b3eaed6ce1c573baf261e553d9bafd69c4f9eb6e7ead9d9091635dd82',
};

const SESSION_KEY = 'meraki_atelier.session';
const FETCH_TIMEOUT_MS = 20000;
const DEGRADED_PAGE_LIMIT = 20;

export class StatementTimeoutError extends Error {}
export class TransientError extends Error {
  constructor(msg, status) {
    super(msg);
    this.status = status;
  }
}

function readStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

let session = readStoredSession();
let inFlightRefresh = null;

function saveSession(next) {
  session = next;
  try {
    if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function getSession() {
  return session;
}

export function normalizeLoginEmail(input) {
  const trimmed = String(input || '').trim();
  return trimmed.includes('@') ? trimmed : `${trimmed}@meraki.local`;
}

function computeExpiry(tokenObj) {
  if (typeof tokenObj.expires_at === 'number') return tokenObj.expires_at;
  if (typeof tokenObj.expires_in === 'number') return Math.floor(Date.now() / 1000) + tokenObj.expires_in;
  return null;
}

async function fetchWithTimeout(url, init = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function isRetryable(err) {
  if (err instanceof TransientError) return true;
  if (err?.name === 'AbortError') return true;
  if (err instanceof TypeError) return true;
  return false;
}

async function withRetry(fn) {
  const delays = [500, 1500];
  let lastErr;
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isRetryable(err) || attempt === delays.length) throw err;
      await new Promise((r) => setTimeout(r, delays[attempt]));
    }
  }
  throw lastErr;
}

/* ==================== Auth & MFA ==================== */

export async function login(identifier, password, { invisible = false } = {}) {
  const email = normalizeLoginEmail(identifier);
  const resp = await fetchWithTimeout(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY },
    body: JSON.stringify({ email, password, gotrue_meta_security: {} }),
  });
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    let msg = `Sign-in failed (${resp.status})`;
    try {
      const j = JSON.parse(txt);
      msg = j.error_description || j.msg || j.message || msg;
    } catch {}
    throw new Error(msg);
  }
  const data = await resp.json();
  if (!data.access_token || !data.refresh_token) throw new Error('Missing tokens in sign-in response');

  const totp = (data.user?.factors || []).find((f) => f.factor_type === 'totp' && f.status === 'verified');
  if (totp) {
    return { mfaRequired: true, pending: { factorId: totp.id, tokens: data, email, invisible } };
  }
  return activateSession(data, email, invisible);
}

export function activateSession(tokenData, email, invisible = false) {
  const next = {
    mode: 'live',
    access_token: tokenData.access_token,
    refresh_token: tokenData.refresh_token,
    expires_at: computeExpiry(tokenData),
    user_id: tokenData.user?.id || '',
    email,
    invisible: !!invisible,
  };
  saveSession(next);
  if (next.user_id && !invisible) {
    insertRow('login_events', { user_id: next.user_id }).catch(() => {});
  }
  return next;
}

export async function verifyMfaLogin(pending, code) {
  const tokens = await challengeAndVerify(pending.factorId, code, pending.tokens.access_token);
  return activateSession(tokens, pending.email, pending.invisible);
}

export async function signOut() {
  const token = session?.access_token;
  saveSession(null);
  if (!token) return;
  try {
    await fetchWithTimeout(`${SUPABASE_URL}/auth/v1/logout?scope=global`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
    });
  } catch {
    // Local session is already cleared
  }
}

function withRefreshLock(task) {
  if (globalThis.navigator?.locks?.request) {
    return navigator.locks.request('meraki_atelier.refresh', task);
  }
  return task();
}

async function performRefresh(staleAccessToken) {
  const stored = readStoredSession();
  if (stored && stored.refresh_token !== session?.refresh_token && stored.access_token !== staleAccessToken) {
    session = stored;
    return session.access_token;
  }
  const resp = await fetchWithTimeout(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY },
    body: JSON.stringify({ refresh_token: session.refresh_token }),
  });
  if (!resp.ok) {
    if (resp.status === 429 || resp.status >= 500) {
      throw new TransientError(`Auth refresh temporarily unavailable (${resp.status})`, resp.status);
    }
    throw new Error(`Session expired (${resp.status})`);
  }
  const data = await resp.json();
  saveSession({
    ...session,
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: computeExpiry(data),
  });
  return session.access_token;
}

export async function ensureFreshToken(staleAccessToken) {
  if (!session) throw new Error('Not signed in');
  if (session.access_token !== staleAccessToken) return session.access_token;
  if (!inFlightRefresh) {
    inFlightRefresh = withRefreshLock(() => performRefresh(staleAccessToken)).finally(() => {
      inFlightRefresh = null;
    });
  }
  return inFlightRefresh;
}

export async function refreshSessionIfDue(marginSec = 300) {
  if (!session?.expires_at || session.mode !== 'live') return false;
  if (session.expires_at * 1000 - Date.now() > marginSec * 1000) return false;
  await ensureFreshToken(session.access_token);
  return true;
}

async function authedRequest(url, init = {}, extraHeaders = {}) {
  if (!session) throw new Error('Not signed in');
  const send = (token) =>
    fetchWithTimeout(url, {
      ...init,
      headers: { ...(init.headers || {}), ...extraHeaders, Authorization: `Bearer ${token}` },
    });
  let resp = await send(session.access_token);
  if (resp.status === 401) {
    const fresh = await ensureFreshToken(session.access_token);
    resp = await send(fresh);
  }
  return resp;
}

function supabaseFetch(path, init = {}) {
  return authedRequest(`${SUPABASE_URL}${path}`, init, { apikey: SUPABASE_ANON_KEY });
}

/* ==================== MFA Factors ==================== */

async function authFactorPost(path, body, overrideToken) {
  const init = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
  const resp = overrideToken
    ? await fetchWithTimeout(`${SUPABASE_URL}/auth/v1${path}`, {
        ...init,
        headers: { ...init.headers, apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${overrideToken}` },
      })
    : await supabaseFetch(`/auth/v1${path}`, init);
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(resp.status === 400 || resp.status === 422 ? 'Invalid or expired 6-digit code.' : `MFA request failed (${resp.status}): ${txt.slice(0, 140)}`);
  }
  return resp.json();
}

async function challengeAndVerify(factorId, code, overrideToken) {
  const ch = await authFactorPost(`/factors/${factorId}/challenge`, { factorId }, overrideToken);
  return authFactorPost(`/factors/${factorId}/verify`, { challenge_id: ch.id, code: String(code).trim() }, overrideToken);
}

export async function getAuthUser() {
  const resp = await supabaseFetch('/auth/v1/user');
  if (!resp.ok) throw new Error(`GET /auth/v1/user failed (${resp.status})`);
  return resp.json();
}

export async function getAuthenticator() {
  const u = await getAuthUser();
  const f = (u.factors || []).find((x) => x.factor_type === 'totp' && x.status === 'verified');
  return f ? { id: f.id, createdAt: f.created_at } : null;
}

export async function startMfaEnrollment() {
  const u = await getAuthUser();
  for (const f of u.factors || []) {
    if (f.status !== 'verified') {
      await supabaseFetch(`/auth/v1/factors/${f.id}`, { method: 'DELETE' }).catch(() => {});
    }
  }
  const resp = await supabaseFetch('/auth/v1/factors', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      friendly_name: `Authenticator ${new Date().toISOString().slice(0, 10)}`,
      factor_type: 'totp',
      issuer: 'Meraki Education',
    }),
  });
  if (!resp.ok) throw new Error(`Enrollment failed (${resp.status})`);
  const data = await resp.json();
  return { id: data.id, qrSvg: data.totp.qr_code, secret: data.totp.secret };
}

export async function confirmMfaEnrollment(factorId, code) {
  const v = await challengeAndVerify(factorId, code);
  saveSession({
    ...session,
    access_token: v.access_token,
    refresh_token: v.refresh_token,
    expires_at: computeExpiry(v),
  });
}

export async function disableMfaAuthenticator(factorId, code) {
  const v = await challengeAndVerify(factorId, code);
  saveSession({
    ...session,
    access_token: v.access_token,
    refresh_token: v.refresh_token,
    expires_at: computeExpiry(v),
  });
  const resp = await supabaseFetch(`/auth/v1/factors/${factorId}`, { method: 'DELETE' });
  if (!resp.ok) throw new Error(`Could not remove authenticator (${resp.status})`);
  await callServerFn(SERVER_FNS.clearBackupCodes, undefined).catch(() => {});
  await ensureFreshToken(session.access_token);
}

/* ==================== PostgREST Reads & Writes ==================== */

async function checkTableResp(table, resp) {
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    const msg = `GET ${table} failed (${resp.status}): ${txt.slice(0, 180)}`;
    if (resp.status === 500 && txt.includes('57014')) throw new StatementTimeoutError(msg);
    if (resp.status === 502 || resp.status === 503 || resp.status === 504) throw new TransientError(msg, resp.status);
    const err = new Error(msg);
    err.status = resp.status;
    throw err;
  }
  return resp;
}

export function getTable(table, query) {
  return withRetry(async () => {
    const resp = await checkTableResp(table, await supabaseFetch(`/rest/v1/${table}?${query}`));
    return resp.json();
  });
}

function parseContentRangeTotal(header) {
  const m = /\/(\d+)$/.exec(header || '');
  return m ? Number(m[1]) : null;
}

/**
 * Paged read with automatic Postgres 57014 statement-timeout degradation ladder (§1.7)
 */
export async function getTablePage(table, query, { limit = 69, offset = 0 } = {}) {
  const steps = [
    { count: true, limit },
    { count: false, limit },
    { count: false, limit: Math.min(limit, DEGRADED_PAGE_LIMIT) },
  ];
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    try {
      return await withRetry(async () => {
        const init = step.count ? { headers: { Prefer: 'count=exact' } } : {};
        const resp = await checkTableResp(
          table,
          await supabaseFetch(`/rest/v1/${table}?${query}&limit=${step.limit}&offset=${offset}`, init)
        );
        return {
          rows: await resp.json(),
          total: parseContentRangeTotal(resp.headers.get('content-range')),
          limit: step.limit,
        };
      });
    } catch (err) {
      if (!(err instanceof StatementTimeoutError) || i === steps.length - 1) throw err;
    }
  }
}

export async function insertRow(table, body, { returnId = false } = {}) {
  const resp = await supabaseFetch(`/rest/v1/${table}${returnId ? '?select=id' : ''}`, {
    method: 'POST',
    headers: returnId
      ? { 'Content-Type': 'application/json', Prefer: 'return=representation', Accept: 'application/vnd.pgrst.object+json' }
      : { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(body),
  });
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`POST ${table} failed (${resp.status}): ${txt.slice(0, 160)}`);
  }
  return returnId ? (await resp.json()).id : undefined;
}

export async function updateRow(table, id, body, extraFilter = '') {
  const q = `id=eq.${encodeURIComponent(id)}${extraFilter ? '&' + extraFilter : ''}&select=id`;
  const resp = await supabaseFetch(`/rest/v1/${table}?${q}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify(body),
  });
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`PATCH ${table} failed (${resp.status}): ${txt.slice(0, 160)}`);
  }
  const rows = await resp.json();
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error(`Update blocked by row-level security or state lock on ${table}`);
  }
  return rows[0];
}

export async function deleteRow(table, id) {
  const resp = await supabaseFetch(`/rest/v1/${table}?id=eq.${encodeURIComponent(id)}&select=id`, {
    method: 'DELETE',
    headers: { Prefer: 'return=representation' },
  });
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`DELETE ${table} failed (${resp.status}): ${txt.slice(0, 160)}`);
  }
  const rows = await resp.json();
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error(`Delete blocked by row-level security on ${table}`);
  }
}

export async function callRpc(name, body = {}) {
  return withRetry(async () => {
    const resp = await supabaseFetch(`/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      if (resp.status >= 502 && resp.status <= 504) throw new TransientError(txt, resp.status);
      throw new Error(`RPC ${name} failed (${resp.status})`);
    }
    return resp.json();
  });
}

/* ==================== Storage API (§7) ==================== */

export async function getSignedFileUrl(storagePath, expiresIn = 3600) {
  const resp = await supabaseFetch(`/storage/v1/object/sign/school-files/${storagePath}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn }),
  });
  if (!resp.ok) throw new Error(`Could not sign download URL (${resp.status})`);
  const data = await resp.json();
  if (!data.signedURL) throw new Error('Missing signedURL');
  return `${SUPABASE_URL}/storage/v1${data.signedURL}`;
}

export async function uploadSchoolFile(assignmentId, studentId, file) {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80) || 'file';
  const storagePath = `assignments/${assignmentId}/${studentId}/${Date.now()}-${safeName}`;
  const form = new FormData();
  form.append('cacheControl', '3600');
  form.append('', file);
  const resp = await supabaseFetch(`/storage/v1/object/school-files/${storagePath}`, {
    method: 'POST',
    headers: { 'x-upsert': 'false' },
    body: form,
  });
  if (!resp.ok) throw new Error(`File upload failed (${resp.status})`);
  return { storagePath, safeName };
}

/* ==================== TanStack Start Server Functions (§8) ==================== */

async function parseServerFnPayload(resp) {
  const raw = await resp.json();
  if (raw && typeof raw === 'object') {
    if (typeof raw.t === 'number') return decodeServerFnResponse(raw);
    if (raw.t && typeof raw.t === 'object' && typeof raw.t.t === 'number') return decodeServerFnResponse(raw.t);
    if ('result' in raw || 'error' in raw) return { result: raw.result, error: raw.error };
  }
  return { result: raw, error: null };
}

export async function callServerFn(id, data) {
  const init = data === undefined
    ? { method: 'POST', headers: { Accept: 'application/json', 'x-tsr-serverfn': 'true' } }
    : {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'x-tsr-serverfn': 'true' },
        body: JSON.stringify(encodeServerFnPayload(data)),
      };
  const resp = await authedRequest(`${APP_URL}/_serverFn/${id}`, init);
  if (!resp.ok) throw new Error(`Server function unavailable (${resp.status})`);
  const { result, error } = await parseServerFnPayload(resp);
  if (error != null) {
    throw new Error(typeof error === 'object' ? error.message || JSON.stringify(error) : String(error));
  }
  return result;
}

export async function callServerFnGet(id, data) {
  const qs = data !== undefined ? `?payload=${encodeURIComponent(JSON.stringify(encodeServerFnPayload(data)))}` : '';
  const resp = await authedRequest(`${APP_URL}/_serverFn/${id}${qs}`, {
    method: 'GET',
    headers: { Accept: 'application/json', 'x-tsr-serverfn': 'true' },
  });
  if (!resp.ok) throw new Error(`Server function unavailable (${resp.status})`);
  const { result, error } = await parseServerFnPayload(resp);
  if (error != null) {
    throw new Error(typeof error === 'object' ? error.message || JSON.stringify(error) : String(error));
  }
  return result;
}

/* ==================== High-Level Domain Helpers ==================== */

export async function fetchRubricScoring(rubricId, assignmentId) {
  const [rubrics, scores] = await Promise.all([
    getTable('rubrics', `select=id,title,description,criteria,total_points&id=eq.${encodeURIComponent(rubricId)}`),
    getTable('rubric_scores', `select=selections,comment,points_earned&assignment_id=eq.${encodeURIComponent(assignmentId)}&limit=1`),
  ]);
  return { rubric: rubrics[0] || null, score: scores[0] || null };
}

export async function fetchSubmissionAnnotations(submissionId) {
  return getTable(
    'submission_annotations',
    `select=id,mark_code,mark_symbol,mark_label,excerpt,start_offset,end_offset,comment,created_at&submission_id=eq.${encodeURIComponent(submissionId)}&order=start_offset.asc.nullslast`
  );
}

export async function fetchAssessmentQuestions(assessmentId) {
  const res = await callServerFn(SERVER_FNS.assessmentQuestions, { assessmentId });
  return Array.isArray(res?.questions) ? res.questions : [];
}

export async function submitAssessmentAnswers(assessmentId, answers) {
  return callServerFn(SERVER_FNS.submitAssessment, {
    assessmentId,
    answers: answers.map(({ questionId, choice }) => ({ questionId, response: { choice } })),
  });
}

export async function fetchAssessmentAnswers(submissionId) {
  return getTable(
    'assessment_answers',
    `select=id,question_id,response,is_correct,points_awarded,feedback,created_at&submission_id=eq.${encodeURIComponent(submissionId)}&order=created_at.asc`
  );
}

export async function notifyMessageRecipient(messageId) {
  const res = await callServerFn(SERVER_FNS.notifyMessage, { message_id: messageId });
  return res?.sent === true;
}
