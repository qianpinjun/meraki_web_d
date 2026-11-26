// Classes Grid + Slide-Over Class Hub (Roster, Category Weights, Assignments, Class Files)

import { h, icon } from '../utils/dom.js';
import { classColor, computeClassGrade, formatPct, gradeTone, relativeDueLabel, formatBytes } from '../utils/math.js';
import { store, downloadFile } from '../store/state.js';
import { openDrawer, toast } from './palette.js';

const WEIGHT_COLORS = ['#2b4c7e', '#2d6a4f', '#6b4e71', '#9a5b13', '#1d5d6e', '#8c3b4a'];

export function openClassDrawer(cls, { onOpenAssignment } = {}) {
  const idx = store.classes.findIndex((c) => c.id === cls.id);
  const color = classColor(cls, idx);
  const classAssignments = store.assignments.filter((a) => a.class_id === cls.id);
  const classFiles = store.file_uploads.filter((f) => f.class_id === cls.id);
  const roster = store.enrollments.filter((e) => e.class_id === cls.id && e.students);

  const scoredItems = store.grades
    .filter((g) => (g.assignments?.class_id || store.assignments.find((a) => a.id === g.assignment_id)?.class_id) === cls.id)
    .map((g) => {
      const asg = store.assignments.find((a) => a.id === g.assignment_id);
      return {
        id: g.assignment_id,
        category: asg?.category || 'other',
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
            h('div', { style: { fontSize: '12px', color: 'var(--text-muted)' }, text: 'Current Weighted Grade' }),
            h('div', { class: 'serif sensitive', style: { fontSize: '34px', lineHeight: '1.1' }, text: `${formatPct(standing.pct, 1)} (${standing.letter})` }),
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

      // Assignments in this class
      h('div', {}, [
        h('div', { class: 'card-head' }, [
          h('div', { class: 'card-title', text: `Assignments (${classAssignments.length})` }),
        ]),
        classAssignments.length === 0
          ? h('div', { class: 'row-sub', text: 'No published assignments yet.' })
          : h('div', { class: 'list-stack' }, classAssignments.map((a) =>
              h('div', {
                class: 'list-row clickable',
                onClick: () => {
                  close();
                  onOpenAssignment?.(a);
                },
              }, [
                h('div', { class: 'row-main' }, [
                  h('div', { class: 'row-title', text: a.title }),
                  h('div', { class: 'row-sub', text: `${a.category} · ${a.points_possible} pts` }),
                ]),
                h('span', { class: 'pill', text: relativeDueLabel(a.due_date) }),
              ])
            )),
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
        h('p', { text: `${store.classes.length} enrolled sections · Click any course for weights, files, and roster` }),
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
                category: asg?.category || 'other',
                points_earned: g.points_earned,
                points_possible: g.assignments?.points_possible ?? asg?.points_possible ?? 0,
              };
            });
          const standing = computeClassGrade(cls, scored);
          const weights = cls.weights ? Object.entries(cls.weights) : [];
          const asgCount = store.assignments.filter((a) => a.class_id === cls.id).length;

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

            weights.length
              ? h('div', {}, [
                  h('div', { class: 'weight-bar', style: { marginBottom: '8px' } }, weights.map(([, pct], i) =>
                    h('div', { style: { width: `${pct}%`, background: WEIGHT_COLORS[i % WEIGHT_COLORS.length], opacity: 0.85 } })
                  )),
                  h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '11.5px', color: 'var(--text-secondary)' } }, weights.map(([k, pct], i) =>
                    h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px', textTransform: 'capitalize' } }, [
                      h('span', { class: 'dot', style: { background: WEIGHT_COLORS[i % WEIGHT_COLORS.length] } }),
                      `${k} ${pct}%`,
                    ])
                  )),
                ])
              : null,

            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid var(--border-subtle)', fontSize: '12px', color: 'var(--text-muted)' } }, [
              h('span', { text: `${asgCount} assignment${asgCount === 1 ? '' : 's'} · ${cls.term}` }),
              h('span', { style: { color: 'var(--accent)', fontWeight: 600 }, text: 'Open hub →' }),
            ]),
          ]);
        })),
  ]);
}
