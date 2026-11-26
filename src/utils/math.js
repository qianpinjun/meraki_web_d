// Weighted gradebook engine, GPA, date formatting, colors, and fuzzy matching

const SUBJECT_COLORS = [
  '#2563eb', // cobalt
  '#12805c', // emerald
  '#6148c7', // iris
  '#c96f0a', // amber
  '#0b7a94', // teal
  '#c23b5a', // crimson rose
  '#e04f2e', // vermilion
  '#3f7a44', // forest
];

export function classColor(cls, index = 0) {
  if (!cls) return SUBJECT_COLORS[0];
  const key = (cls.subject || cls.name || '').toLowerCase();
  if (key.includes('math') || key.includes('calc') || key.includes('alg')) return '#2563eb';
  if (key.includes('phys') || key.includes('chem') || key.includes('bio') || key.includes('sci')) return '#0b7a94';
  if (key.includes('eng') || key.includes('lit') || key.includes('writ')) return '#6148c7';
  if (key.includes('hist') || key.includes('econ') || key.includes('gov')) return '#c96f0a';
  if (key.includes('comp') || key.includes('cs') || key.includes('tech')) return '#12805c';
  if (key.includes('art') || key.includes('music') || key.includes('french') || key.includes('span')) return '#c23b5a';
  return SUBJECT_COLORS[index % SUBJECT_COLORS.length];
}

export function letterGrade(pct) {
  if (pct == null || Number.isNaN(pct)) return '—';
  if (pct >= 93) return 'A';
  if (pct >= 90) return 'A-';
  if (pct >= 87) return 'B+';
  if (pct >= 83) return 'B';
  if (pct >= 80) return 'B-';
  if (pct >= 77) return 'C+';
  if (pct >= 73) return 'C';
  if (pct >= 70) return 'C-';
  if (pct >= 67) return 'D+';
  if (pct >= 63) return 'D';
  if (pct >= 60) return 'D-';
  return 'F';
}

export function gpaPoints(pct) {
  if (pct == null || Number.isNaN(pct)) return null;
  if (pct >= 93) return 4.0;
  if (pct >= 90) return 3.7;
  if (pct >= 87) return 3.3;
  if (pct >= 83) return 3.0;
  if (pct >= 80) return 2.7;
  if (pct >= 77) return 2.3;
  if (pct >= 73) return 2.0;
  if (pct >= 70) return 1.7;
  if (pct >= 67) return 1.3;
  if (pct >= 63) return 1.0;
  if (pct >= 60) return 0.7;
  return 0.0;
}

export function gradeTone(pct) {
  if (pct == null) return '';
  if (pct >= 90) return 'pill-green';
  if (pct >= 80) return 'pill-accent';
  if (pct >= 70) return 'pill-amber';
  return 'pill-red';
}

/**
 * Computes a class's weighted average from scored items + optional what-if overrides/additions.
 * items: [{ id, category, points_earned, points_possible }]
 */
export function computeClassGrade(cls, items) {
  const scored = items.filter(
    (it) => it.points_earned != null && Number.isFinite(Number(it.points_earned)) && Number(it.points_possible) > 0
  );
  if (scored.length === 0) {
    return { pct: null, letter: '—', categories: [], earnedTotal: 0, possibleTotal: 0 };
  }

  const weights = cls?.weights && typeof cls.weights === 'object' ? cls.weights : null;
  const byCat = new Map();
  for (const it of scored) {
    const cat = (it.category || 'other').toLowerCase();
    const bucket = byCat.get(cat) || { earned: 0, possible: 0, count: 0 };
    bucket.earned += Number(it.points_earned);
    bucket.possible += Number(it.points_possible);
    bucket.count += 1;
    byCat.set(cat, bucket);
  }

  const earnedTotal = scored.reduce((s, it) => s + Number(it.points_earned), 0);
  const possibleTotal = scored.reduce((s, it) => s + Number(it.points_possible), 0);

  if (!weights || Object.keys(weights).length === 0) {
    const pct = possibleTotal > 0 ? (earnedTotal / possibleTotal) * 100 : null;
    const categories = [...byCat.entries()].map(([name, b]) => ({
      name,
      weight: null,
      earned: b.earned,
      possible: b.possible,
      count: b.count,
      pct: b.possible > 0 ? (b.earned / b.possible) * 100 : null,
    }));
    return { pct, letter: letterGrade(pct), categories, earnedTotal, possibleTotal };
  }

  const normWeights = new Map();
  for (const [k, v] of Object.entries(weights)) {
    normWeights.set(k.toLowerCase(), Number(v) || 0);
  }

  let weightedSum = 0;
  let activeWeight = 0;
  const seenCats = new Set([...normWeights.keys(), ...byCat.keys()]);
  const categories = [];

  for (const cat of seenCats) {
    const w = normWeights.get(cat) ?? 0;
    const b = byCat.get(cat) || { earned: 0, possible: 0, count: 0 };
    const catPct = b.possible > 0 ? (b.earned / b.possible) * 100 : null;
    if (catPct != null && w > 0) {
      weightedSum += catPct * w;
      activeWeight += w;
    }
    categories.push({ name: cat, weight: w, earned: b.earned, possible: b.possible, count: b.count, pct: catPct });
  }

  const pct = activeWeight > 0 ? weightedSum / activeWeight : (possibleTotal > 0 ? (earnedTotal / possibleTotal) * 100 : null);
  return { pct, letter: letterGrade(pct), categories, earnedTotal, possibleTotal };
}

export function formatPct(pct, digits = 1) {
  if (pct == null || Number.isNaN(pct)) return '—';
  return `${pct.toFixed(digits)}%`;
}

export function localDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateOnly(str) {
  if (!str) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatShortDate(str) {
  const d = parseDateOnly(str);
  if (!d) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatDateTime(str) {
  const d = parseDateOnly(str);
  if (!d) return '—';
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function daysUntil(str) {
  const d = parseDateOnly(str);
  if (!d) return null;
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((target - startToday) / 86400000);
}

export function relativeDueLabel(str) {
  const diff = daysUntil(str);
  if (diff == null) return 'No due date';
  if (diff < -1) return `${Math.abs(diff)}d overdue`;
  if (diff === -1) return 'Yesterday';
  if (diff === 0) return 'Due today';
  if (diff === 1) return 'Due tomorrow';
  if (diff <= 7) return `In ${diff} days`;
  return formatShortDate(str);
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function greetingForHour(hour = new Date().getHours()) {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function fuzzyMatch(query, text) {
  if (!query) return true;
  const q = query.toLowerCase().trim();
  const t = String(text || '').toLowerCase();
  if (t.includes(q)) return true;
  let qi = 0;
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) qi++;
  }
  return qi === q.length;
}
