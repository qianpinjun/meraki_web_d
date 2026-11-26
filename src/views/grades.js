// Grades, SVG Trend Analytics, Report Cards & Interactive What-If Grade Simulator

import { h, clear, icon } from '../utils/dom.js';
import {
  classColor, parseClassWeights, computeClassGrade, gpaPoints, formatPct, letterGrade, gradeTone, formatShortDate,
} from '../utils/math.js';
import { store, emit, classById } from '../store/state.js';
import { openModal, toast } from './palette.js';

function renderTrendChart(grades) {
  const scored = [...grades]
    .filter((g) => g.points_earned != null && (g.assignments?.points_possible || 0) > 0)
    .reverse();

  if (scored.length < 2) {
    return h('div', { class: 'row-sub', text: 'At least 2 graded assignments needed for a score trend.' });
  }

  const w = 520;
  const ht = 128;
  const padX = 16;
  const padY = 18;
  const pts = scored.map((g, i) => {
    const pct = Math.min(105, Math.max(0, (g.points_earned / g.assignments.points_possible) * 100));
    const x = padX + (i / (scored.length - 1)) * (w - padX * 2);
    const y = ht - padY - ((pct - 50) / 55) * (ht - padY * 2);
    return { x, y: Math.min(ht - padY, Math.max(padY, y)), pct, title: g.assignments.title };
  });

  const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} ${ht - padY} L ${pts[0].x.toFixed(1)} ${ht - padY} Z`;

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${ht}`);
  svg.style.width = '100%';
  svg.style.height = '132px';

  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  const grad = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
  grad.setAttribute('id', 'gradeTrendGrad');
  grad.setAttribute('x1', '0'); grad.setAttribute('y1', '0');
  grad.setAttribute('x2', '0'); grad.setAttribute('y2', '1');
  const s1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
  s1.setAttribute('offset', '0%'); s1.setAttribute('stop-color', 'var(--accent)'); s1.setAttribute('stop-opacity', '0.26');
  const s2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
  s2.setAttribute('offset', '100%'); s2.setAttribute('stop-color', 'var(--accent)'); s2.setAttribute('stop-opacity', '0.0');
  grad.append(s1, s2);
  defs.appendChild(grad);
  svg.appendChild(defs);

  // Reference 90% guide line
  const y90 = ht - padY - ((90 - 50) / 55) * (ht - padY * 2);
  const guide = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  guide.setAttribute('x1', String(padX)); guide.setAttribute('x2', String(w - padX));
  guide.setAttribute('y1', String(y90)); guide.setAttribute('y2', String(y90));
  guide.setAttribute('stroke', 'var(--border-strong)');
  guide.setAttribute('stroke-dasharray', '4 4');
  svg.appendChild(guide);

  const area = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  area.setAttribute('d', areaD);
  area.setAttribute('fill', 'url(#gradeTrendGrad)');
  svg.appendChild(area);

  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  line.setAttribute('d', lineD);
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', 'var(--accent)');
  line.setAttribute('stroke-width', '2.4');
  line.setAttribute('stroke-linecap', 'round');
  line.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(line);

  for (const p of pts) {
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', p.x.toFixed(1));
    circle.setAttribute('cy', p.y.toFixed(1));
    circle.setAttribute('r', '4');
    circle.setAttribute('fill', 'var(--bg-surface)');
    circle.setAttribute('stroke', 'var(--accent)');
    circle.setAttribute('stroke-width', '2.2');
    const titleEl = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    titleEl.textContent = `${p.title}: ${p.pct.toFixed(1)}%`;
    circle.appendChild(titleEl);
    svg.appendChild(circle);
  }

  return svg;
}

export function renderGrades({ onOpenAssignment }) {
  let activeTab = 'gradebook'; // 'gradebook' | 'report_cards'

  const hasWhatIf = Object.keys(store.whatIfOverrides).length > 0 || store.whatIfAdded.length > 0;

  // Build real vs simulated class metrics
  const rowsByClass = store.classes.map((cls, idx) => {
    const realItems = store.grades
      .filter((g) => (g.assignments?.class_id || store.assignments.find((a) => a.id === g.assignment_id)?.class_id) === cls.id)
      .map((g) => {
        const asg = store.assignments.find((a) => a.id === g.assignment_id);
        return {
          id: g.assignment_id,
          gradeRow: g,
          asg,
          title: g.assignments?.title || asg?.title || 'Assignment',
          category: asg?.category || 'other',
          points_earned: g.points_earned,
          points_possible: g.assignments?.points_possible ?? asg?.points_possible ?? 0,
          updated_at: g.updated_at,
          isHypothetical: false,
        };
      });

    const simItems = [
      ...realItems.map((it) => ({
        ...it,
        points_earned: it.id in store.whatIfOverrides ? store.whatIfOverrides[it.id] : it.points_earned,
        isOverridden: it.id in store.whatIfOverrides,
      })),
      ...store.whatIfAdded.filter((x) => x.class_id === cls.id).map((x) => ({ ...x, isHypothetical: true })),
    ];

    const realCalc = computeClassGrade(cls, realItems);
    const simCalc = computeClassGrade(cls, simItems);
    return { cls, idx, color: classColor(cls, idx), realCalc, simCalc, simItems };
  });

  const realGpas = rowsByClass.map((r) => gpaPoints(r.realCalc.pct)).filter((x) => x != null);
  const simGpas = rowsByClass.map((r) => gpaPoints(r.simCalc.pct)).filter((x) => x != null);
  const realGpa = realGpas.length ? realGpas.reduce((a, b) => a + b, 0) / realGpas.length : null;
  const simGpa = simGpas.length ? simGpas.reduce((a, b) => a + b, 0) / simGpas.length : null;

  function openAddHypotheticalModal() {
    if (store.classes.length === 0) return;
    let selectedClassId = store.classes[0].id;
    const titleIn = h('input', { class: 'input', placeholder: 'e.g. Final Exam or Next Quiz', required: true });
    const catSelect = h('select', { class: 'select' });
    const earnedIn = h('input', { class: 'input mono', type: 'number', step: '0.5', value: '95', required: true });
    const possibleIn = h('input', { class: 'input mono', type: 'number', step: '0.5', value: '100', required: true });

    function populateCats() {
      clear(catSelect);
      const cls = classById(selectedClassId);
      const parsed = parseClassWeights(cls?.weights);
      const fromAsgs = [...new Set(store.assignments.filter((a) => a.class_id === selectedClassId && a.category).map((a) => a.category))];
      const cats = parsed.categoryNames.length ? parsed.categoryNames : (fromAsgs.length ? fromAsgs : ['Homework', 'Quizzes', 'Tests']);
      cats.forEach((c) => catSelect.appendChild(h('option', { value: c, text: c })));
    }
    populateCats();

    const clsSelect = h('select', {
      class: 'select',
      onChange: (e) => {
        selectedClassId = e.target.value;
        populateCats();
      },
    }, store.classes.map((c) => h('option', { value: c.id, text: c.name })));

    openModal({
      title: 'Add What-If Score',
      subtitle: 'Simulate how a future assignment affects your weighted average & GPA. Stays strictly local.',
      content: (close) =>
        h('form', {
          onSubmit: (e) => {
            e.preventDefault();
            store.whatIfAdded.push({
              id: `whatif-${Date.now()}`,
              class_id: selectedClassId,
              title: titleIn.value.trim() || 'Hypothetical Assignment',
              category: catSelect.value,
              points_earned: Number(earnedIn.value),
              points_possible: Math.max(1, Number(possibleIn.value)),
            });
            close();
            emit();
            toast('What-If score added to simulation', { type: 'info' });
          },
        }, [
          h('div', { class: 'field' }, [h('label', { text: 'Class' }), clsSelect]),
          h('div', { class: 'field' }, [h('label', { text: 'Title' }), titleIn]),
          h('div', { class: 'field' }, [h('label', { text: 'Weight category' }), catSelect]),
          h('div', { class: 'grid-2' }, [
            h('div', { class: 'field' }, [h('label', { text: 'Points earned' }), earnedIn]),
            h('div', { class: 'field' }, [h('label', { text: 'Points possible' }), possibleIn]),
          ]),
          h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' } }, [
            h('button', { type: 'button', class: 'btn', text: 'Cancel', onClick: close }),
            h('button', { type: 'submit', class: 'btn btn-primary', text: 'Simulate Score' }),
          ]),
        ]),
    });
  }

  const root = h('div', {});

  function renderBody() {
    clear(root);

    root.appendChild(
      h('div', { class: 'page-head' }, [
        h('div', {}, [
          h('h1', { text: 'Grades & What-If' }),
          h('p', { text: 'Edit any score inline or add hypothetical exams to model weighted category impact.' }),
        ]),
        h('div', { class: 'page-actions' }, [
          hasWhatIf
            ? h('button', {
                class: 'btn btn-danger',
                onClick: () => {
                  store.whatIfOverrides = {};
                  store.whatIfAdded = [];
                  emit();
                },
              }, 'Reset What-If')
            : null,
          h('button', { class: 'btn btn-primary', onClick: openAddHypotheticalModal }, [icon('plus', 15), 'Add What-If Score']),
        ]),
      ])
    );

    // Top Summary + SVG Trend Card
    root.appendChild(
      h('div', { class: 'bento-main', style: { marginBottom: '18px' } }, [
        h('div', { class: 'card' }, [
          h('div', { class: 'card-head' }, [
            h('div', { class: 'card-title' }, [icon('chart', 15), 'Recent Score Trajectory']),
            h('span', { class: 'pill', text: 'Dashed line = 90%' }),
          ]),
          h('div', { class: 'sensitive' }, [renderTrendChart(store.grades)]),
        ]),
        h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', justifyContent: 'space-between' } }, [
          h('div', { class: 'card-head' }, [
            h('div', { class: 'card-title', text: hasWhatIf ? 'Simulated GPA' : 'Unweighted GPA' }),
            hasWhatIf ? h('span', { class: 'pill pill-violet', text: 'What-If Active' }) : null,
          ]),
          h('div', { class: 'sensitive' }, [
            h('div', { class: 'serif tabular', style: { fontSize: '46px', lineHeight: '1.05' }, text: simGpa != null ? simGpa.toFixed(2) : '—' }),
            hasWhatIf && realGpa != null && simGpa != null
              ? h('div', { class: 'row-sub', style: { marginTop: '6px' } }, [
                  `Actual: ${realGpa.toFixed(2)} · Delta: `,
                  h('strong', {
                    style: { color: simGpa >= realGpa ? 'var(--green)' : 'var(--red)' },
                    text: `${simGpa >= realGpa ? '+' : ''}${(simGpa - realGpa).toFixed(2)}`,
                  }),
                ])
              : h('div', { class: 'row-sub', text: `Calculated across ${realGpas.length} graded classes` }),
          ]),
        ]),
      ])
    );

    // Tab switcher: Gradebook vs Report Cards
    root.appendChild(
      h('div', { class: 'filter-bar' }, [
        h('div', { class: 'segmented' }, [
          h('button', {
            class: `seg-btn${activeTab === 'gradebook' ? ' active' : ''}`,
            text: 'Weighted Gradebook & What-If',
            onClick: () => { activeTab = 'gradebook'; renderBody(); },
          }),
          h('button', {
            class: `seg-btn${activeTab === 'report_cards' ? ' active' : ''}`,
            text: `Report Cards (${store.report_cards.length})`,
            onClick: () => { activeTab = 'report_cards'; renderBody(); },
          }),
        ]),
      ])
    );

    if (activeTab === 'report_cards') {
      root.appendChild(
        store.report_cards.length === 0
          ? h('div', { class: 'card empty-state' }, [h('strong', { text: 'No published report cards' }), 'Term grades will appear here when published.'])
          : h('div', { class: 'grid-2' }, store.report_cards.map((rc) => {
              const cls = classById(rc.class_id);
              return h('div', { class: 'card' }, [
                h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' } }, [
                  h('div', {}, [
                    h('span', { class: 'pill', text: rc.term }),
                    h('div', { style: { fontSize: '16px', fontWeight: 650, marginTop: '6px' }, text: cls?.name || 'Course' }),
                  ]),
                  h('div', { class: 'sensitive', style: { textAlign: 'right' } }, [
                    h('div', { class: 'serif', style: { fontSize: '32px', lineHeight: 1 }, text: rc.letter || letterGrade(rc.grade_pct) }),
                    h('div', { class: 'mono', style: { fontSize: '12px', color: 'var(--text-secondary)' }, text: formatPct(rc.grade_pct, 1) }),
                  ]),
                ]),
                rc.comment ? h('p', { style: { margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }, text: rc.comment }) : null,
              ]);
            }))
      );
      return;
    }

    // Per-class gradebook cards with inline What-If editing
    const stack = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } }, rowsByClass.map((row) => {
      const delta = row.simCalc.pct != null && row.realCalc.pct != null ? row.simCalc.pct - row.realCalc.pct : 0;
      const showDelta = Math.abs(delta) >= 0.05;

      return h('div', { class: 'card' }, [
        h('div', { class: 'card-head' }, [
          h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' } }, [
            h('span', { class: 'dot', style: { background: row.color, width: '9px', height: '9px' } }),
            h('strong', { style: { fontSize: '15.5px' }, text: row.cls.name }),
            h('span', { class: 'row-sub', text: row.cls.teacher_name }),
          ]),
          h('div', { class: 'sensitive', style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
            showDelta
              ? h('span', {
                  class: `pill mono ${delta > 0 ? 'pill-green' : 'pill-red'}`,
                  text: `${delta > 0 ? '+' : ''}${delta.toFixed(1)}%`,
                })
              : null,
            h('span', { class: 'mono', style: { fontWeight: 650, fontSize: '15px' }, text: formatPct(row.simCalc.pct, 1) }),
            h('span', { class: `pill ${gradeTone(row.simCalc.pct)}`, text: row.simCalc.letter }),
          ]),
        ]),

        // Category pills
        row.simCalc.categories.length
          ? h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' } }, row.simCalc.categories.map((cat) =>
              h('span', {
                class: 'pill sensitive',
                style: { textTransform: 'capitalize' },
                text: `${cat.name}${cat.weight != null ? ` (${cat.weight}%)` : ''}: ${cat.pct != null ? formatPct(cat.pct, 0) : '—'}`,
              })
            ))
          : null,

        row.simItems.length === 0
          ? h('div', { class: 'row-sub', text: 'No graded scores in this class yet.' })
          : h('div', { class: 'table-wrap' }, [
              h('table', { class: 'data-table' }, [
                h('thead', {}, h('tr', {}, [
                  h('th', { text: 'Assignment' }),
                  h('th', { text: 'Category' }),
                  h('th', { text: 'Score (Editable for What-If)' }),
                  h('th', { text: 'Percent' }),
                  h('th', { text: '' }),
                ])),
                h('tbody', {}, row.simItems.map((it) => {
                  const pct = it.points_possible > 0 && it.points_earned != null ? (it.points_earned / it.points_possible) * 100 : null;
                  const scoreInput = h('input', {
                    class: 'input mono sensitive',
                    type: 'number',
                    step: '0.5',
                    value: it.points_earned ?? '',
                    style: {
                      width: '74px',
                      padding: '4px 8px',
                      height: '30px',
                      borderColor: it.isOverridden || it.isHypothetical ? 'var(--violet)' : undefined,
                    },
                    onChange: (e) => {
                      const val = Number(e.target.value);
                      if (!Number.isFinite(val)) return;
                      if (it.isHypothetical) {
                        const target = store.whatIfAdded.find((x) => x.id === it.id);
                        if (target) target.points_earned = val;
                      } else {
                        store.whatIfOverrides[it.id] = val;
                      }
                      emit();
                    },
                  });

                  return h('tr', {}, [
                    h('td', {}, [
                      h('div', {
                        style: { fontWeight: 550, cursor: it.asg ? 'pointer' : 'default' },
                        onClick: () => it.asg && onOpenAssignment(it.asg),
                      }, [
                        it.title,
                        it.isHypothetical ? h('span', { class: 'pill pill-violet', style: { marginLeft: '6px' }, text: 'What-If' }) : null,
                        it.isOverridden ? h('span', { class: 'pill pill-violet', style: { marginLeft: '6px' }, text: 'Edited' }) : null,
                      ]),
                      it.gradeRow?.comment ? h('div', { class: 'row-sub', text: it.gradeRow.comment }) : null,
                    ]),
                    h('td', { style: { textTransform: 'capitalize', color: 'var(--text-secondary)' }, text: it.category }),
                    h('td', {}, [
                      h('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } }, [
                        scoreInput,
                        h('span', { class: 'mono', style: { color: 'var(--text-muted)' }, text: `/ ${it.points_possible}` }),
                      ]),
                    ]),
                    h('td', {}, h('span', { class: `pill mono sensitive ${gradeTone(pct)}`, text: formatPct(pct, 1) })),
                    h('td', { style: { textAlign: 'right' } }, [
                      it.isHypothetical
                        ? h('button', {
                            class: 'btn btn-ghost btn-sm',
                            onClick: () => {
                              store.whatIfAdded = store.whatIfAdded.filter((x) => x.id !== it.id);
                              emit();
                            },
                          }, icon('trash', 13))
                        : it.isOverridden
                          ? h('button', {
                              class: 'btn btn-ghost btn-sm',
                              text: 'Reset',
                              onClick: () => {
                                delete store.whatIfOverrides[it.id];
                                emit();
                              },
                            })
                          : h('span', { class: 'row-sub', text: formatShortDate(it.updated_at) }),
                    ]),
                  ]);
                })),
              ]),
            ]),
      ]);
    }));

    root.appendChild(stack);
  }

  renderBody();
  return root;
}
