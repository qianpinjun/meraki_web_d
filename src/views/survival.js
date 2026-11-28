// Student Survival Lab — 100% Original & Local
// 1. Minimum Effort Final-Exam Calculator (uses real class weights + comedic verdicts)
// 2. Teacher Extension Excuse Generator (4-level Chaos Dial, pre-filled with real classes & teachers)
// 3. "Dodge the Due Dates" Playable Canvas Mini-Game (uses your actual assignment titles!)
// 4. Instant Boss Key (Ctrl+Shift+B) — Fake Macroeconomic Spreadsheet Disguise

import { h, clear, icon } from '../utils/dom.js';
import { computeClassGrade, parseClassWeights, classColor, formatPct } from '../utils/math.js';
import { store, classById } from '../store/state.js';
import { toast } from './palette.js';

const HIGHSCORE_KEY = 'meraki.dodge_highscore';

/* ==================== 1. Boss Key Fake Spreadsheet Overlay ==================== */

let bossActive = false;

export function toggleBossMode(force) {
  bossActive = typeof force === 'boolean' ? force : !bossActive;
  const existing = document.getElementById('boss-overlay');
  if (!bossActive) {
    existing?.remove();
    return;
  }
  if (existing) return;

  const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
  const rows = [
    ['Fiscal Metric', 'Q1 Actual', 'Q2 Actual', 'Q3 Forecast', 'Q4 Target', 'YoY Delta', 'Variance'],
    ['Gross Yield Index', '142.80', '148.12', '151.90', '156.00', '+9.2%', '0.014'],
    ['Marginal Utility Ratio', '0.842', '0.859', '0.871', '0.890', '+5.7%', '0.008'],
    ['Capital Retention', '91.4%', '92.1%', '92.8%', '93.5%', '+2.1%', '-0.003'],
    ['Operating Elasticity', '1.214', '1.198', '1.230', '1.250', '+3.0%', '0.019'],
    ['Amortized Baseline', '48,210', '49,890', '51,420', '53,100', '+10.1%', '0.022'],
    ['Weighted Liquidity', '2.44x', '2.51x', '2.49x', '2.60x', '+6.5%', '0.011'],
    ['Structural Reserve', '18.2%', '18.9%', '19.4%', '20.0%', '+1.8%', '0.005'],
    ['Net Realized Output', '884.50', '912.30', '934.10', '960.00', '+8.5%', '0.017'],
    ['Covariance Factor', '0.0412', '0.0398', '0.0385', '0.0370', '-10.2%', '-0.004'],
    ['Composite Summary', '=SUM(B2:B10)', '=SUM(C2:C10)', '=SUM(D2:D10)', '=SUM(E2:E10)', '+5.9%', 'OK'],
  ];

  const overlay = h('div', {
    id: 'boss-overlay',
    class: 'boss-overlay',
    onClick: () => {},
  }, [
    h('div', { class: 'boss-ribbon' }, [
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '14px' } }, [
        h('strong', { text: 'Sheet1 — Q4_Macroeconomic_Variance_Model.xlsx' }),
        h('span', { style: { opacity: 0.8, fontSize: '11.5px' }, text: 'AutoSave: On' }),
      ]),
      h('button', {
        class: 'boss-exit-btn',
        text: 'Press Esc or Ctrl+Shift+B to return',
        onClick: () => toggleBossMode(false),
      }),
    ]),
    h('div', { class: 'boss-formula' }, [
      h('span', { class: 'boss-cell-ref', text: 'D11' }),
      h('span', { class: 'mono', text: '=ROUND(SUM(D2:D10)*1.042 - STDEV.P(B2:B10), 2)' }),
    ]),
    h('div', { class: 'boss-sheet-wrap' }, [
      h('table', { class: 'boss-table' }, [
        h('thead', {}, h('tr', {}, [
          h('th', { class: 'boss-row-hdr', text: '' }),
          ...cols.map((c) => h('th', { text: c })),
        ])),
        h('tbody', {}, [
          ...rows.map((r, rIdx) =>
            h('tr', {}, [
              h('td', { class: 'boss-row-hdr', text: String(rIdx + 1) }),
              ...r.map((val, cIdx) =>
                h('td', {
                  class: `${rIdx === 0 ? 'boss-bold' : ''} ${rIdx === 10 && cIdx === 3 ? 'boss-active-cell' : ''}`,
                  text: val,
                })
              ),
            ])
          ),
          ...Array.from({ length: 14 }, (_, k) =>
            h('tr', {}, [
              h('td', { class: 'boss-row-hdr', text: String(rows.length + k + 1) }),
              ...cols.map(() => h('td', { text: '' })),
            ])
          ),
        ]),
      ]),
    ]),
  ]);

  document.body.appendChild(overlay);
}

/* ==================== 2. Minimum Effort Final Calculator ==================== */

function computeMinScoreNeeded(cls, existingItems, targetPct, category, examPoints) {
  const testAt = (score) => {
    const res = computeClassGrade(cls, [
      ...existingItems,
      { id: '__min_test__', category, points_earned: score, points_possible: examPoints },
    ]);
    return res.pct ?? 0;
  };
  const at0 = testAt(0);
  const atMax = testAt(examPoints);
  if (Math.abs(atMax - at0) < 1e-6) return null;
  // Grade is linear in the new item's score within its category
  const neededScore = ((targetPct - at0) / (atMax - at0)) * examPoints;
  return { neededScore, neededPct: (neededScore / examPoints) * 100 };
}

function effortVerdict(neededPct) {
  if (neededPct <= 0) return { tag: 'Nap Mode', tone: 'pill-green', text: 'Literally spell your name right (optional) and hand in a blank sheet. Math says you already cleared this bar.' };
  if (neededPct <= 45) return { tag: 'Autopilot', tone: 'pill-green', text: 'Show up with a pulse, pick C when in doubt, and stroll out early.' };
  if (neededPct <= 75) return { tag: 'Skim Notes', tone: 'pill-accent', text: 'One solid review session + decent sleep should comfortably get you there.' };
  if (neededPct <= 92) return { tag: 'Lock In', tone: 'pill-amber', text: 'Phone in another room. Flashcards out. Actually read the rubric this time.' };
  if (neededPct <= 100) return { tag: 'Monastery Arc', tone: 'pill-amber', text: 'Near-perfection required. Become one with the textbook and pray for partial credit.' };
  return { tag: 'Physics-Defying', tone: 'pill-red', text: 'Mathematically impossible without extra credit, a benevolent curve, or inventing a time machine.' };
}

/* ==================== 3. Chaos Extension Excuse Generator ==================== */

const EXCUSE_TIERS = [
  {
    level: 1,
    name: 'Suspiciously Responsible',
    build: ({ teacher, asg, cls }) =>
      `Hi ${teacher},\n\nI’ve completed most of "${asg}" for ${cls}, but I want to double-check my final section so I’m turning in my best work rather than rushing it. Would it be alright if I submitted it by tomorrow morning?\n\nThank you for understanding!`,
  },
  {
    level: 2,
    name: 'Classic Tech Tragedy',
    build: ({ teacher, asg, cls }) =>
      `Dear ${teacher},\n\nMy laptop chose the exact moment I clicked export on "${asg}" (${cls}) to install a 47-minute "critical security update" and then forgot how Wi-Fi works. I have the draft recovered now — could I have a brief 24-hour extension to finish formatting it?\n\nBest regards`,
  },
  {
    level: 3,
    name: 'Mild Existential Detour',
    build: ({ teacher, asg, cls }) =>
      `Dear ${teacher},\n\nWhile working on "${asg}" for ${cls}, I accidentally fell down a 3-hour research rabbit hole trying to verify one tiny footnote and now know far too much about 17th-century typography and not enough about my own conclusion paragraph. May I humbly request one extra evening to bring my essay back to this century?\n\nSincerely`,
  },
  {
    level: 4,
    name: 'Full Sci-Fi Opera (DO NOT SEND)',
    build: ({ teacher, asg, cls }) =>
      `Dear ${teacher},\n\nI regret to inform you that "${asg}" for ${cls} was temporarily confiscated by a localized gravitational anomaly in my bedroom (and/or my cat sitting squarely on Ctrl+A → Backspace). Scientists are still investigating. Granting a 24-hour extension will help stabilize the space-time continuum and my GPA.\n\nRespectfully,\nA survivor of this week`,
  },
];

/* ==================== 4. Playable "Dodge the Due Dates" Canvas Game ==================== */

function buildDodgeGame() {
  let highScore = Number(localStorage.getItem(HIGHSCORE_KEY) || 0);
  const canvas = h('canvas', { width: '520', height: '270', class: 'arcade-canvas' });
  const scoreEl = h('span', { class: 'pill mono', text: 'Score: 0' });
  const bestEl = h('span', { class: 'pill pill-accent mono', text: `Best: ${highScore}` });
  const statusEl = h('span', { class: 'row-sub', text: 'Move with ← → / A D or mouse · Dodge falling assignments, catch +5 Extra Credit!' });
  const startBtn = h('button', { class: 'btn btn-primary btn-sm', text: 'Play' });

  const labels = store.assignments.length
    ? store.assignments.map((a) => a.title.slice(0, 18))
    : ['Pop Quiz', 'Essay Draft', 'Lab Report', 'Problem Set', 'Unit Exam'];

  let raf = null;
  let running = false;
  let playerX = 260;
  let keys = { left: false, right: false };
  let items = [];
  let score = 0;
  let frame = 0;
  let slowTimer = 0;

  const ctx = canvas.getContext('2d');

  function getThemeColors() {
    const s = getComputedStyle(document.documentElement);
    return {
      bg: s.getPropertyValue('--bg-subtle').trim() || '#181a20',
      text: s.getPropertyValue('--text-primary').trim() || '#f4f3ef',
      muted: s.getPropertyValue('--text-muted').trim() || '#848791',
      accent: s.getPropertyValue('--accent').trim() || '#e04f2e',
      green: s.getPropertyValue('--green').trim() || '#12805c',
      red: s.getPropertyValue('--red').trim() || '#d03434',
      cyan: s.getPropertyValue('--cyan').trim() || '#0b7a94',
    };
  }

  function drawIdle(msg = 'Press Play to dodge your syllabus') {
    const c = getThemeColors();
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = c.text;
    ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(msg, canvas.width / 2, canvas.height / 2 - 6);
    ctx.fillStyle = c.muted;
    ctx.font = '12px "JetBrains Mono", monospace';
    ctx.fillText('← → / Mouse to dodge · Catch +5 Extra Credit & Coffee', canvas.width / 2, canvas.height / 2 + 18);
  }

  function spawnItem() {
    const roll = Math.random();
    if (roll < 0.16) {
      return { kind: 'bonus', label: '+5 Extra Credit', x: 30 + Math.random() * 460, y: -18, w: 96, h: 22, vy: 2.1 + Math.random() * 0.9 };
    }
    if (roll < 0.24) {
      return { kind: 'coffee', label: 'Coffee (Slow)', x: 30 + Math.random() * 460, y: -18, w: 88, h: 22, vy: 2.2 };
    }
    const label = labels[Math.floor(Math.random() * labels.length)];
    const w = Math.min(136, Math.max(72, label.length * 6.8 + 18));
    return { kind: 'hazard', label, x: w / 2 + Math.random() * (520 - w), y: -20, w, h: 24, vy: 2.2 + Math.min(3.5, score / 140) + Math.random() * 1.1 };
  }

  function stopGame(gameOverMsg) {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    if (score > highScore) {
      highScore = score;
      localStorage.setItem(HIGHSCORE_KEY, String(highScore));
      bestEl.textContent = `Best: ${highScore}`;
      toast(`New Dodge High Score: ${highScore}!`, { type: 'success' });
    }
    startBtn.textContent = 'Play Again';
    drawIdle(gameOverMsg);
  }

  function tick() {
    if (!running || !document.body.contains(canvas)) {
      running = false;
      return;
    }
    frame++;
    if (slowTimer > 0) slowTimer--;
    const speedMult = slowTimer > 0 ? 0.5 : 1;

    if (keys.left) playerX -= 5.8;
    if (keys.right) playerX += 5.8;
    playerX = Math.max(20, Math.min(500, playerX));

    const spawnEvery = Math.max(20, 44 - Math.floor(score / 30));
    if (frame % spawnEvery === 0) items.push(spawnItem());

    if (frame % 12 === 0) {
      score += 1;
      scoreEl.textContent = `Score: ${score}`;
    }

    const c = getThemeColors();
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle slow-mo tint
    if (slowTimer > 0) {
      ctx.fillStyle = `${c.cyan}18`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Player capsule
    const py = 240;
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.roundRect(playerX - 18, py - 10, 36, 20, 7);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('YOU', playerX, py + 3.5);

    // Update & draw falling items
    const nextItems = [];
    for (const it of items) {
      it.y += it.vy * speedMult;
      const hitX = Math.abs(it.x - playerX) < it.w / 2 + 14;
      const hitY = Math.abs(it.y - py) < it.h / 2 + 8;

      if (hitX && hitY) {
        if (it.kind === 'bonus') {
          score += 25;
          scoreEl.textContent = `Score: ${score}`;
          continue;
        }
        if (it.kind === 'coffee') {
          slowTimer = 180;
          continue;
        }
        stopGame(`Buried by "${it.label}" · Final Score: ${score}`);
        return;
      }

      if (it.y < 290) {
        nextItems.push(it);
        ctx.fillStyle = it.kind === 'bonus' ? c.green : it.kind === 'coffee' ? c.cyan : c.red;
        ctx.beginPath();
        ctx.roundRect(it.x - it.w / 2, it.y - it.h / 2, it.w, it.h, 6);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(it.label, it.x, it.y + 3.5);
      }
    }
    items = nextItems;
    raf = requestAnimationFrame(tick);
  }

  function startGame() {
    items = [];
    score = 0;
    frame = 0;
    slowTimer = 0;
    playerX = 260;
    running = true;
    scoreEl.textContent = 'Score: 0';
    startBtn.textContent = 'Restart';
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  }

  startBtn.addEventListener('click', startGame);

  canvas.addEventListener('mousemove', (e) => {
    if (!running) return;
    const rect = canvas.getBoundingClientRect();
    playerX = ((e.clientX - rect.left) / rect.width) * canvas.width;
  });

  canvas.addEventListener('touchmove', (e) => {
    if (!running || !e.touches[0]) return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    playerX = ((e.touches[0].clientX - rect.left) / rect.width) * canvas.width;
  }, { passive: false });

  const onKey = (down) => (e) => {
    if (!running) return;
    if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keys.left = down;
    if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keys.right = down;
  };
  window.addEventListener('keydown', onKey(true));
  window.addEventListener('keyup', onKey(false));

  setTimeout(() => drawIdle(), 30);

  return h('div', { class: 'card' }, [
    h('div', { class: 'card-head' }, [
      h('div', { class: 'card-title' }, [icon('sparkles', 15), 'Dodge the Due Dates']),
      h('div', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, [scoreEl, bestEl, startBtn]),
    ]),
    canvas,
    h('div', { style: { marginTop: '8px' } }, [statusEl]),
  ]);
}

/* ==================== Main Survival Lab View ==================== */

export function renderSurvival() {
  const classes = store.classes;
  let selectedClassId = classes[0]?.id || '';
  let targetPct = 90;
  let examPoints = 100;
  let selectedCat = '';

  let excuseAsgId = store.assignments[0]?.id || '';
  let chaosLevel = 2;

  const minOutWrap = h('div', {});
  const excuseOutEl = h('pre', { class: 'excuse-box' });
  const chaosBadge = h('span', { class: 'pill pill-accent' });

  const catSelect = h('select', { class: 'select', onChange: (e) => { selectedCat = e.target.value; updateMinCalc(); } });

  function populateCatsForClass(cid) {
    clear(catSelect);
    const cls = classById(cid);
    const parsed = parseClassWeights(cls?.weights);
    const fromAsgs = [...new Set(store.assignments.filter((a) => a.class_id === cid && a.category).map((a) => a.category))];
    const cats = parsed.categoryNames.length ? parsed.categoryNames : (fromAsgs.length ? fromAsgs : ['Exams', 'Homework', 'Quizzes']);
    selectedCat = cats[0] || 'Exams';
    cats.forEach((c) => catSelect.appendChild(h('option', { value: c, text: c })));
  }

  function updateMinCalc() {
    clear(minOutWrap);
    const cls = classById(selectedClassId);
    if (!cls) {
      minOutWrap.appendChild(h('div', { class: 'row-sub', text: 'Sign in or open Demo Mode to calculate from your real classes.' }));
      return;
    }
    const existing = store.grades
      .filter((g) => (g.assignments?.class_id || store.assignments.find((a) => a.id === g.assignment_id)?.class_id) === cls.id)
      .map((g) => {
        const a = store.assignments.find((x) => x.id === g.assignment_id);
        return {
          id: g.assignment_id,
          category: a?.category || 'Other',
          points_earned: g.points_earned,
          points_possible: g.assignments?.points_possible ?? a?.points_possible ?? 0,
        };
      });

    const cur = computeClassGrade(cls, existing);
    const calc = computeMinScoreNeeded(cls, existing, targetPct, selectedCat, Math.max(1, examPoints));
    if (!calc) {
      minOutWrap.appendChild(h('div', { class: 'callout', text: 'Need at least one graded item or a non-zero category weight to calculate.' }));
      return;
    }
    const v = effortVerdict(calc.neededPct);
    minOutWrap.appendChild(
      h('div', { class: 'card', style: { background: 'var(--bg-subtle)', padding: '14px 16px' } }, [
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '10px', marginBottom: '6px' } }, [
          h('div', {}, [
            h('div', { style: { fontSize: '11.5px', color: 'var(--text-muted)' }, text: `Currently ${formatPct(cur.pct, 1)} → Target ${targetPct}%` }),
            h('div', { class: 'serif sensitive', style: { fontSize: '30px', lineHeight: '1.1' }, text: `${calc.neededPct.toFixed(1)}% (${calc.neededScore.toFixed(1)}/${examPoints})` }),
          ]),
          h('span', { class: `pill ${v.tone}`, text: v.tag }),
        ]),
        h('div', { style: { fontSize: '12.5px', color: 'var(--text-secondary)' }, text: v.text }),
      ])
    );
  }

  function updateExcuse() {
    const tier = EXCUSE_TIERS[chaosLevel - 1] || EXCUSE_TIERS[1];
    chaosBadge.textContent = `Level ${tier.level}: ${tier.name}`;
    const asg = store.assignments.find((a) => a.id === excuseAsgId);
    const cls = asg ? classById(asg.class_id) : classes[0];
    excuseOutEl.textContent = tier.build({
      teacher: cls?.teacher_name || 'Professor',
      asg: asg?.title || 'this week’s assignment',
      cls: cls?.name || 'class',
    });
  }

  populateCatsForClass(selectedClassId);
  updateMinCalc();
  updateExcuse();

  return h('div', {}, [
    h('div', { class: 'page-head' }, [
      h('div', {}, [
        h('h1', { text: 'Survival Lab' }),
        h('p', { text: '100% local student utilities: Minimum-Effort math, Chaos Excuse writer, Dodge the Due Dates & Boss Key.' }),
      ]),
      h('div', { class: 'page-actions' }, [
        h('button', {
          class: 'btn btn-primary',
          onClick: () => toggleBossMode(true),
        }, [icon('shield', 14), 'Boss Key (Ctrl+Shift+B)']),
      ]),
    ]),

    h('div', { class: 'grid-2', style: { marginBottom: '16px' } }, [
      // Card 1: Minimum Effort Final Calculator
      h('div', { class: 'card' }, [
        h('div', { class: 'card-head' }, [
          h('div', { class: 'card-title' }, [icon('chart', 15), 'Minimum Effort Calculator']),
          h('span', { class: 'pill', text: 'Uses real weights' }),
        ]),
        h('div', { class: 'field' }, [
          h('label', { text: 'Class' }),
          h('select', {
            class: 'select',
            onChange: (e) => {
              selectedClassId = e.target.value;
              populateCatsForClass(selectedClassId);
              updateMinCalc();
            },
          }, classes.map((c) => h('option', { value: c.id, text: c.name }))),
        ]),
        h('div', { class: 'grid-3', style: { gap: '8px', marginBottom: '12px' } }, [
          h('div', { class: 'field', style: { marginBottom: 0 } }, [
            h('label', { text: 'Category' }),
            catSelect,
          ]),
          h('div', { class: 'field', style: { marginBottom: 0 } }, [
            h('label', { text: 'Target %' }),
            h('input', {
              class: 'input mono',
              type: 'number',
              value: String(targetPct),
              min: '50',
              max: '100',
              onInput: (e) => { targetPct = Number(e.target.value) || 90; updateMinCalc(); },
            }),
          ]),
          h('div', { class: 'field', style: { marginBottom: 0 } }, [
            h('label', { text: 'Exam Pts' }),
            h('input', {
              class: 'input mono',
              type: 'number',
              value: String(examPoints),
              min: '1',
              onInput: (e) => { examPoints = Math.max(1, Number(e.target.value) || 100); updateMinCalc(); },
            }),
          ]),
        ]),
        minOutWrap,
      ]),

      // Card 2: Extension Excuse Generator
      h('div', { class: 'card' }, [
        h('div', { class: 'card-head' }, [
          h('div', { class: 'card-title' }, [icon('mail', 15), 'Extension Excuse Generator']),
          chaosBadge,
        ]),
        h('div', { class: 'field' }, [
          h('label', { text: 'Target assignment' }),
          h('select', {
            class: 'select',
            onChange: (e) => { excuseAsgId = e.target.value; updateExcuse(); },
          }, store.assignments.slice(0, 20).map((a) =>
            h('option', { value: a.id, text: `${a.title} (${classById(a.class_id)?.teacher_name || 'Teacher'})` })
          )),
        ]),
        h('div', { class: 'field' }, [
          h('label', { text: 'Chaos level (1 = Angelic · 4 = Sci-Fi Opera)' }),
          h('input', {
            type: 'range',
            min: '1',
            max: '4',
            step: '1',
            value: String(chaosLevel),
            style: { width: '100%', accentColor: 'var(--accent)' },
            onInput: (e) => { chaosLevel = Number(e.target.value); updateExcuse(); },
          }),
        ]),
        excuseOutEl,
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', gap: '8px' } }, [
          h('span', { style: { fontSize: '11px', color: 'var(--text-muted)' }, text: 'For comedy only — sends nothing automatically.' }),
          h('button', {
            class: 'btn btn-sm',
            text: 'Copy Draft',
            onClick: () => {
              navigator.clipboard?.writeText(excuseOutEl.textContent)
                .then(() => toast('Excuse copied to clipboard', { type: 'info' }))
                .catch(() => toast('Could not copy', { type: 'warn' }));
            },
          }),
        ]),
      ]),
    ]),

    // Card 3: Playable Dodge the Due Dates Mini-Game
    buildDodgeGame(),
  ]);
}
