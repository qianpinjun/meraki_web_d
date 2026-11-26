// Classes Grid + Slide-Over Class Hub (Roster, Category Weights/Points, Assignments, Class Files)

import { h, icon } from '../utils/dom.js';
import {
  classColor, parseClassWeights, computeClassGrade, formatPct, gradeTone,
  relativeDueLabel, formatShortDate, formatBytes,
} from '../utils/math.js';
import { store, gradeForAssignment, submissionForAssignment, downloadFile } from '../store/state.js';
import { openDrawer, toast } from './palette.js';

const WEIGHT_COLORS = ['#2563eb', '#12805c', '#6148c7', '#c96f0a', '#0b7a94', '#c23b5a'];

export function openClassDrawer(cls, { onOpenAssignment } = {}) {
  const idx = store.classes.findIndex((c) => c.id === cls.id);
  const color = classColor(cls, idx);
  const classAssignments = [...store.assignments]
    .filter((a) => a.class_id === cls.id)
    .sort((a, b) => (b.due_date || '').localeCompare(a.due_date || ''));
  const classFiles = store.file_uploads.filter((f) => f.class_id === cls.id);
  const roster = store.enrollments.filter((e) => e.class_id === cls.id && e.students);

  const scoredItems = store.grades
    .filter((g) => (g.assignments?.class_id || store.assignments.find((a) => a.id === g.assignment_id)?.class_id) === cls.id)
    .map((g) => {
      const asg = store.assignments.find((a) => a.id === g.assignment_id);
      return {
        id: g.assignment_id,
        category: asg?.category || 'Other',
        points_earned: g.points_earned,
        points_possible: g.assignments?.points_possible ?? asg?.points_possible ?? 0,
      };
    });
  const standing = computeClassGrade(cls, scoredItems);

  openDrawer({
    title: cls.name,
    subtitle: `Period ${cls.period} · Room ${cls.room || '—'} · ${cls.teacher_name} · ${cls.term}`,
    badge: h('span', { class: 'pill', style: { background: `${color}1f`, color }, text: cls.subject || 'Course' }),
    renderBody: (close) => [
      // Standing summary
      h('div', { class: 'card', style: { padding: '16px', background: 'var(--bg-subtle)' } }, [
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' } }, [
          h('div', {}, [
            h('div', { style: { fontSize: '12px', color: 'var(--text-muted)' }, text: standing.mode === 'weighted' ? 'Weighted Grade' : 'Total Points Grade' }),
            h('div', { class: 'serif sensitive', style: { fontSize: '32px', lineHeight: '1.1' }, text: `${formatPct(standing.pct, 1)} (${standing.letter})` }),
          ]),
          h('span', { class: `pill ${gradeTone(standing.pct)}`, text: `${scoredItems.length} graded` }),
        ]),
        standing.categories.length
          ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '7px' } }, standing.categories.map((cat, i) =>
              h('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' } }, [
                h('span', { style: { display: 'flex', alignItems: 'center', gap: '7px', textTransform: 'capitalize' } }, [
                  h('span', { class: 'dot', style: { background: WEIGHT_COLORS[i % WEIGHT_COLORS.length] } }),
                  `${cat.name}${cat.weight != null ? ` (${cat.weight}%)` : ''}`,
                ]),
                h('span', { class: 'mono sensitive', text: cat.pct != null ? `${formatPct(cat.pct, 1)} · ${cat.earned}/${cat.possible}` : 'No scores' }),
              ])
            ))
          : null,
      ]),

      // Assignments in this class (newest first, accurate status/grade pills — no bogus overdue labels!)
      h('div', {}, [
        h('div', { class: 'card-head' }, [
          h('div', { class: 'card-title', text: `Assignments (${classAssignments.length})` }),
        ]),
        classAssignments.length === 0
          ? h('div', { class: 'row-sub', text: 'No published assignments yet.' })
          : h('div', { class: 'list-stack' }, classAssignments.map((a) => {
              const grade = gradeForAssignment(a.id);
              const sub = submissionForAssignment(a.id);
              let rightBadge;
              if (grade && grade.points_earned != null) {
                const pct = a.points_possible > 0 ? (grade.points_earned / a.points_possible) * 100 : null;
                rightBadge = h('span', { class: `pill mono sensitive ${gradeTone(pct)}`, text: `${grade.points_earned}/${a.points_possible}` });
              } else if (sub && ['submitted', 'collected', 'returned'].includes(sub.status)) {
                rightBadge = h('span', { class: 'pill pill-accent', text: sub.status === 'returned' ? 'Returned' : 'Submitted' });
              } else if (sub?.status === 'draft') {
                rightBadge = h('span', { class: 'pill pill-violet', text: 'Draft' });
              } else {
                rightBadge = h('span', { class: 'pill mono', text: relativeDueLabel(a.due_date, { showOverdue: false }) });
              }

              return h('div', {
                class: 'list-row clickable',
                onClick: () => {
                  close();
                  onOpenAssignment?.(a);
                },
              }, [
                h('div', { class: 'row-main' }, [
                  h('div', { class: 'row-title', text: a.title }),
                  h('div', { class: 'row-sub', text: `${a.category} · ${a.points_possible} pts · ${formatShortDate(a.due_date)}` }),
                ]),
                rightBadge,
              ]);
            })),
      ]),

      // Class Files
      classFiles.length
        ? h('div', {}, [
            h('div', { class: 'card-head' }, [h('div', { class: 'card-title', text: `Files & Handouts (${classFiles.length})` })]),
            h('div', { class: 'list-stack' }, classFiles.map((f) =>
              h('div', { class: 'list-row' }, [
                h('div', { class: 'row-main' }, [
                  h('div', { class: 'row-title', text: f.title || f.file_name }),
                  h('div', { class: 'row-sub', text: `${f.file_name} · ${formatBytes(f.size_bytes)}` }),
                ]),
                h('button', {
                  class: 'btn btn-sm',
                  onClick: () => downloadFile(f).catch((e) => toast(e.message, { type: 'error' })),
                }, [icon('download', 13), 'Download']),
              ])
            )),
          ])
        : null,

      // Roster
      roster.length
        ? h('div', {}, [
            h('div', { class: 'card-head' }, [h('div', { class: 'card-title', text: `Class Roster (${roster.length})` })]),
            h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '7px' } }, roster.map((r) =>
              h('span', { class: 'pill sensitive', text: `${r.students.first_name} ${r.students.last_name}` })
            )),
          ])
        : null,
    ],
  });
}

export function renderClasses({ onOpenAssignment }) {
  return h('div', {}, [
    h('div', { class: 'page-head' }, [
      h('div', {}, [
        h('h1', { text: 'Classes' }),
        h('p', { text: `${store.classes.length} enrolled sections · Click any course for grades, files, and roster` }),
      ]),
    ]),
    store.classes.length === 0
      ? h('div', { class: 'card empty-state' }, [h('strong', { text: 'No classes found' }), 'Enrolled classes will appear here once synced.'])
      : h('div', { class: 'grid-3' }, store.classes.map((cls, idx) => {
          const color = classColor(cls, idx);
          const scored = store.grades
            .filter((g) => (g.assignments?.class_id || store.assignments.find((a) => a.id === g.assignment_id)?.class_id) === cls.id)
            .map((g) => {
              const asg = store.assignments.find((a) => a.id === g.assignment_id);
              return {
                id: g.assignment_id,
                category: asg?.category || 'Other',
                points_earned: g.points_earned,
                points_possible: g.assignments?.points_possible ?? asg?.points_possible ?? 0,
              };
            });
          const standing = computeClassGrade(cls, scored);
          const parsedWeights = parseClassWeights(cls.weights);
          const asgCount = store.assignments.filter((a) => a.class_id === cls.id).length;

          // Build clean grading breakdown section (weighted vs total-points unweighted)
          let breakdownEl = null;
          if (parsedWeights.mode === 'weighted' && parsedWeights.entries.length > 0) {
            breakdownEl = h('div', {}, [
              h('div', { class: 'weight-bar', style: { marginBottom: '8px' } }, parsedWeights.entries.map((e, i) =>
                h('div', { style: { width: `${e.weight}%`, background: WEIGHT_COLORS[i % WEIGHT_COLORS.length], opacity: 0.9 } })
              )),
              h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '11.5px', color: 'var(--text-secondary)' } }, parsedWeights.entries.map((e, i) =>
                h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px', textTransform: 'capitalize' } }, [
                  h('span', { class: 'dot', style: { background: WEIGHT_COLORS[i % WEIGHT_COLORS.length] } }),
                  `${e.name} ${e.weight}%`,
                ])
              )),
            ]);
          } else {
            const catLabels = parsedWeights.categoryNames.length > 0
              ? parsedWeights.categoryNames
              : standing.categories.map((c) => c.name);
            breakdownEl = h('div', {}, [
              h('div', { class: 'progress-track', style: { height: '5px', marginBottom: '8px' } }, [
                h('div', { class: 'progress-fill', style: { width: `${Math.min(100, standing.pct ?? 0)}%`, background: color } }),
              ]),
              h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' } }, [
                h('span', { class: 'pill', text: 'Total Points' }),
                ...catLabels.slice(0, 4).map((name) => h('span', { class: 'pill', style: { textTransform: 'capitalize' }, text: name })),
                catLabels.length > 4 ? h('span', { class: 'row-sub', text: `+${catLabels.length - 4}` }) : null,
              ]),
            ]);
          }

          return h('div', {
            class: 'card card-interactive class-card',
            onClick: () => openClassDrawer(cls, { onOpenAssignment }),
          }, [
            h('div', { class: 'class-stripe', style: { background: color } }),
            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', marginTop: '4px' } }, [
              h('div', {}, [
                h('span', { class: 'pill', style: { background: `${color}1a`, color, marginBottom: '8px' }, text: `Period ${cls.period} · ${cls.subject || 'Course'}` }),
                h('div', { style: { fontSize: '17px', fontWeight: 650, letterSpacing: '-0.015em' }, text: cls.name }),
                h('div', { class: 'row-sub', text: `${cls.teacher_name} · Room ${cls.room || '—'}` }),
              ]),
              h('div', { class: 'sensitive', style: { textAlign: 'right' } }, [
                h('div', { class: 'serif', style: { fontSize: '30px', lineHeight: 1 }, text: standing.letter }),
                h('div', { class: 'mono', style: { fontSize: '12px', color: 'var(--text-secondary)' }, text: formatPct(standing.pct, 1) }),
              ]),
            ]),

            breakdownEl,

            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid var(--border-subtle)', fontSize: '12px', color: 'var(--text-muted)' } }, [
              h('span', { text: `${asgCount} assignment${asgCount === 1 ? '' : 's'} · ${cls.term}` }),
              h('span', { style: { color: 'var(--accent)', fontWeight: 600 }, text: 'Open hub →' }),
            ]),
          ]);
        })),
  ]);
}
