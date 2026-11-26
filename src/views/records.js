// School Life & Records Views — Attendance, Check-ins, Portfolio (with Undo),
// Files, Announcements, Discussions, and Behavior / Detentions

import { h, clear, icon } from '../utils/dom.js';
import {
  classColor, formatShortDate, formatDateTime, formatBytes, relativeDueLabel,
} from '../utils/math.js';
import {
  store, classById, personName, createCheckin, addPortfolioItem, removePortfolioItem, downloadFile,
} from '../store/state.js';
import { openModal, toast } from './palette.js';

/* ==================== 1. Attendance ==================== */

export function renderAttendance() {
  const total = store.attendance.length;
  const present = store.attendance.filter((a) => a.status === 'present').length;
  const tardy = store.attendance.filter((a) => a.status === 'tardy').length;
  const absent = store.attendance.filter((a) => a.status === 'absent').length;
  const pPct = total ? (present / total) * 100 : 0;
  const tPct = total ? (tardy / total) * 100 : 0;
  const aPct = total ? (absent / total) * 100 : 0;

  const toneFor = (st) => (st === 'present' ? 'pill-green' : st === 'tardy' ? 'pill-amber' : 'pill-red');

  return h('div', {}, [
    h('div', { class: 'page-head' }, [
      h('div', {}, [
        h('h1', { text: 'Attendance' }),
        h('p', { text: `${total} recorded class meetings` }),
      ]),
    ]),

    h('div', { class: 'card', style: { marginBottom: '16px' } }, [
      h('div', { class: 'card-head' }, [
        h('span', { class: 'card-title', text: 'Summary' }),
        h('span', { class: 'mono sensitive', style: { fontSize: '12.5px' }, text: `${Math.round(pPct)}% present` }),
      ]),
      h('div', { class: 'weight-bar', style: { height: '6px', marginBottom: '12px' } }, [
        h('div', { style: { width: `${pPct}%`, background: 'var(--green)' } }),
        h('div', { style: { width: `${tPct}%`, background: 'var(--amber)' } }),
        h('div', { style: { width: `${aPct}%`, background: 'var(--red)' } }),
      ]),
      h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap' } }, [
        h('span', { class: 'pill pill-green', text: `Present ${present}` }),
        h('span', { class: 'pill pill-amber', text: `Tardy ${tardy}` }),
        h('span', { class: 'pill pill-red', text: `Absent ${absent}` }),
      ]),
    ]),

    h('div', { class: 'card', style: { padding: '6px 10px' } }, [
      store.attendance.length === 0
        ? h('div', { class: 'empty-state', text: 'No attendance entries.' })
        : h('div', { class: 'list-stack' }, store.attendance.map((row) => {
            const cls = classById(row.class_id);
            return h('div', { class: 'list-row' }, [
              h('div', { class: 'row-main' }, [
                h('div', { class: 'row-title' }, [
                  h('span', { class: 'dot', style: { background: classColor(cls) } }),
                  h('span', { text: cls?.name || 'Class' }),
                ]),
                h('div', { class: 'row-sub', text: `${formatShortDate(row.date)}${row.note ? ' · ' + row.note : ''}` }),
              ]),
              h('span', { class: `pill ${toneFor(row.status)}`, style: { textTransform: 'capitalize' }, text: row.status }),
            ]);
          })),
    ]),
  ]);
}

/* ==================== 2. Wellbeing Check-ins (Typographic Scale) ==================== */

const MOODS = [
  { value: 1, label: 'Rough', color: '#d03434' },
  { value: 2, label: 'Low', color: '#c96f0a' },
  { value: 3, label: 'Steady', color: '#0b7a94' },
  { value: 4, label: 'Good', color: '#2563eb' },
  { value: 5, label: 'Great', color: '#12805c' },
];

export function renderCheckins() {
  let pickedMood = 4;
  let busy = false;

  const root = h('div', {});
  const noteInput = h('textarea', {
    class: 'textarea',
    style: { minHeight: '76px' },
    placeholder: 'Optional note for today…',
  });

  function render() {
    clear(root);

    root.appendChild(
      h('div', { class: 'page-head' }, [
        h('div', {}, [
          h('h1', { text: 'Check-ins' }),
          h('p', { text: 'Daily 1–5 wellbeing log recorded on your local calendar date.' }),
        ]),
        store.checkinsSource === 'serverFn'
          ? h('span', { class: 'pill', text: 'Server-function feed' })
          : null,
      ])
    );

    if (store.checkinsUnavailable) {
      root.appendChild(
        h('div', { class: 'callout warn', style: { marginBottom: '16px' } }, [
          icon('alert', 15),
          h('div', {}, [
            h('strong', { text: 'Check-ins read returned HTTP 403 from Meraki.' }),
            h('div', { text: 'Known backend regression on /rest/v1/checkins. Submitting a new check-in may still work.' }),
          ]),
        ])
      );
    } else if (store.checkinsFeedFailed && !store.checkins.some((c) => c.responses?.length > 0)) {
      root.appendChild(
        h('div', { class: 'callout info', style: { marginBottom: '16px', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' } }, [
          h('div', { style: { display: 'flex', gap: '9px', alignItems: 'flex-start', flex: '1', minWidth: '240px' } }, [
            icon('alert', 15),
            h('div', {}, [
              h('strong', { text: 'Teacher replies are only available on meraki-education.app.' }),
              h('div', { text: `Meraki restricts its check-in replies server function from third-party origins (${store.checkinsFeedError || 'CORS / build hash'}).` }),
            ]),
          ]),
          h('a', {
            class: 'btn btn-sm',
            href: 'https://meraki-education.app/wellbeing',
            target: '_blank',
            rel: 'noopener noreferrer',
          }, [icon('external', 13), 'Open on Meraki']),
        ])
      );
    }

    root.appendChild(
      h('div', { class: 'bento-main' }, [
        h('div', { class: 'card' }, [
          h('div', { class: 'card-head' }, [h('span', { class: 'card-title', text: 'Log today’s check-in' })]),
          h('div', { class: 'mood-grid', style: { marginBottom: '14px' } }, MOODS.map((m) =>
            h('button', {
              type: 'button',
              class: `mood-btn${pickedMood === m.value ? ' active' : ''}`,
              style: { '--mood-color': m.color },
              onClick: () => { pickedMood = m.value; render(); },
            }, [
              h('span', { class: 'mood-pip' }),
              h('span', { class: 'mood-num', text: String(m.value) }),
              h('span', { style: { fontSize: '11.5px', color: 'var(--text-secondary)', fontWeight: 600 }, text: m.label }),
            ])
          )),
          h('div', { class: 'field' }, [noteInput]),
          h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, [
            h('button', {
              class: 'btn btn-primary',
              disabled: busy,
              text: busy ? 'Saving…' : 'Save check-in',
              onClick: async () => {
                if (busy) return;
                busy = true;
                render();
                try {
                  await createCheckin({ mood: pickedMood, note: noteInput.value.trim() });
                  noteInput.value = '';
                  toast('Check-in recorded', { type: 'success' });
                } catch (err) {
                  toast(err.message || 'Check-in failed', { type: 'error' });
                } finally {
                  busy = false;
                  render();
                }
              },
            }),
          ]),
        ]),

        h('div', { class: 'card' }, [
          h('div', { class: 'card-head' }, [h('span', { class: 'card-title', text: `History (${store.checkins.length})` })]),
          store.checkins.length === 0
            ? h('div', { class: 'empty-state', style: { padding: '24px 8px' }, text: 'No check-ins recorded.' })
            : h('div', { class: 'list-stack' }, store.checkins.map((c) => {
                const m = MOODS.find((x) => x.value === Number(c.mood)) || MOODS[2];
                const responses = Array.isArray(c.responses) ? c.responses : [];
                return h('div', { class: 'list-row', style: { alignItems: 'flex-start' } }, [
                  h('span', { class: 'pill mono', style: { marginTop: '2px' }, text: `${c.mood}/5` }),
                  h('div', { class: 'row-main' }, [
                    h('div', { class: 'row-title' }, [
                      h('span', { text: m.label }),
                      h('span', { class: 'row-sub', text: formatShortDate(c.date) }),
                      responses.length > 0
                        ? h('span', { class: 'pill pill-accent', text: `${responses.length} ${responses.length === 1 ? 'reply' : 'replies'}` })
                        : null,
                    ]),
                    c.note ? h('div', { class: 'row-sub sensitive', style: { marginTop: '3px', color: 'var(--text-primary)' }, text: c.note }) : null,
                    responses.length > 0
                      ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' } }, responses.map((r) => {
                          const who = r.author || (r.author_id ? personName(r.author_id) : 'Teacher');
                          return h('div', {
                            style: {
                              padding: '10px 12px',
                              borderRadius: 'var(--r-sm)',
                              background: 'var(--bg-subtle)',
                              borderLeft: '3px solid var(--accent)',
                            },
                          }, [
                            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '4px' } }, [
                              h('strong', { class: 'sensitive', style: { fontSize: '12px', color: 'var(--accent)' }, text: who }),
                              r.created_at ? h('span', { class: 'mono', style: { fontSize: '10.5px', color: 'var(--text-muted)' }, text: formatDateTime(r.created_at) }) : null,
                            ]),
                            h('div', { class: 'sensitive', style: { fontSize: '12.5px', color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }, text: r.body }),
                          ]);
                        }))
                      : null,
                  ]),
                ]);
              })),
        ]),
      ])
    );
  }

  render();
  return root;
}

/* ==================== 3. Portfolio ==================== */

export function renderPortfolio() {
  function openAddModal() {
    const titleIn = h('input', { class: 'input', placeholder: 'Title (at least 2 characters)', minlength: '2', required: true });
    const descIn = h('textarea', { class: 'textarea', placeholder: 'Short description' });
    const linkIn = h('input', { class: 'input', type: 'url', placeholder: 'https://… (optional)' });

    openModal({
      title: 'Add portfolio item',
      subtitle: 'Inserted as kind: artifact.',
      content: (close) =>
        h('form', {
          onSubmit: async (e) => {
            e.preventDefault();
            const title = titleIn.value.trim();
            if (title.length < 2) {
              toast('Title must be at least 2 characters', { type: 'warn' });
              return;
            }
            try {
              await addPortfolioItem({ title, description: descIn.value.trim(), link: linkIn.value.trim() });
              close();
              toast('Added to portfolio', { type: 'success' });
            } catch (err) {
              toast(err.message || 'Could not add item', { type: 'error' });
            }
          },
        }, [
          h('div', { class: 'field' }, [h('label', { text: 'Title' }), titleIn]),
          h('div', { class: 'field' }, [h('label', { text: 'Description' }), descIn]),
          h('div', { class: 'field' }, [h('label', { text: 'Link (optional)' }), linkIn]),
          h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '8px' } }, [
            h('button', { type: 'button', class: 'btn', text: 'Cancel', onClick: close }),
            h('button', { type: 'submit', class: 'btn btn-primary', text: 'Add' }),
          ]),
        ]),
    });
  }

  return h('div', {}, [
    h('div', { class: 'page-head' }, [
      h('div', {}, [
        h('h1', { text: 'Portfolio' }),
        h('p', { text: 'Student artifacts and staff-added evidence.' }),
      ]),
      h('div', { class: 'page-actions' }, [
        h('button', { class: 'btn btn-sm btn-primary', onClick: openAddModal }, [icon('plus', 14), 'Add item']),
      ]),
    ]),

    store.portfolio_items.length === 0
      ? h('div', { class: 'card empty-state', text: 'No portfolio items yet.' })
      : h('div', { class: 'grid-3' }, store.portfolio_items.map((item) =>
          h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, [
            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [
              h('span', { class: 'pill', text: item.kind === 'evidence' ? 'Staff evidence' : 'Artifact' }),
              h('span', { class: 'mono', style: { fontSize: '11px', color: 'var(--text-muted)' }, text: formatShortDate(item.created_at) }),
            ]),
            h('div', { style: { fontSize: '14.5px', fontWeight: 600 }, text: item.title }),
            item.description ? h('p', { style: { margin: 0, fontSize: '12.5px', color: 'var(--text-secondary)' }, text: item.description }) : null,
            h('div', { style: { marginTop: 'auto', paddingTop: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-subtle)' } }, [
              item.link
                ? h('a', { href: item.link, target: '_blank', rel: 'noopener noreferrer', style: { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px' } }, [
                    icon('external', 12), 'Link',
                  ])
                : h('span', { style: { fontSize: '11.5px', color: 'var(--text-muted)' }, text: '—' }),
              item.kind !== 'evidence'
                ? h('button', {
                    class: 'btn btn-ghost btn-sm',
                    onClick: async () => {
                      const backup = { ...item };
                      try {
                        await removePortfolioItem(item);
                        toast(`Removed “${backup.title}”`, {
                          type: 'info',
                          actionLabel: 'Undo',
                          duration: 6000,
                          onAction: () =>
                            addPortfolioItem({ title: backup.title, description: backup.description || '', link: backup.link || '' })
                              .then(() => toast('Restored', { type: 'success' }))
                              .catch((e) => toast(e.message, { type: 'error' })),
                        });
                      } catch (err) {
                        toast(err.message || 'Delete failed', { type: 'error' });
                      }
                    },
                  }, icon('trash', 13))
                : null,
            ]),
          ])
        )),
  ]);
}

/* ==================== 4. Files ==================== */

export function renderFiles() {
  let q = '';
  let classFilter = 'all';

  const root = h('div', {});
  const listCard = h('div', { class: 'card', style: { padding: '6px 10px' } });

  function renderList() {
    clear(listCard);
    const items = store.file_uploads.filter((f) => {
      if (classFilter !== 'all' && f.class_id !== classFilter) return false;
      if (q && !`${f.title} ${f.file_name} ${f.classes?.name || ''}`.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
    if (items.length === 0) {
      listCard.appendChild(h('div', { class: 'empty-state', text: 'No matching files.' }));
      return;
    }
    listCard.appendChild(
      h('div', { class: 'list-stack' }, items.map((f) =>
        h('div', { class: 'list-row' }, [
          h('div', { class: 'row-main' }, [
            h('div', { class: 'row-title' }, [
              h('span', { text: f.title || f.file_name }),
              h('span', { class: 'pill', text: f.audience || 'file' }),
            ]),
            h('div', { class: 'row-sub' }, [
              h('span', { text: f.classes?.name || classById(f.class_id)?.name || 'Class' }),
              h('span', { text: '·' }),
              h('span', { class: 'mono', text: f.file_name }),
              f.size_bytes ? h('span', { text: `· ${formatBytes(f.size_bytes)}` }) : null,
              h('span', { text: `· ${formatShortDate(f.created_at)}` }),
            ]),
          ]),
          h('button', {
            class: 'btn btn-sm',
            onClick: () => downloadFile(f).catch((e) => toast(e.message, { type: 'error' })),
          }, [icon('download', 13), 'Download']),
        ])
      ))
    );
  }

  root.appendChild(
    h('div', { class: 'page-head' }, [
      h('div', {}, [
        h('h1', { text: 'Files' }),
        h('p', { text: 'Handouts and submitted attachments from school-files.' }),
      ]),
    ])
  );
  root.appendChild(
    h('div', { class: 'filter-bar' }, [
      h('select', {
        class: 'select',
        style: { width: 'auto', minWidth: '180px', height: '32px', padding: '0 10px' },
        onChange: (e) => { classFilter = e.target.value; renderList(); },
      }, [
        h('option', { value: 'all', text: 'All classes' }),
        ...store.classes.map((c) => h('option', { value: c.id, text: c.name })),
      ]),
      h('input', {
        class: 'input',
        style: { width: '220px', height: '32px', padding: '0 10px' },
        placeholder: 'Filter files…',
        onInput: (e) => { q = e.target.value; renderList(); },
      }),
    ])
  );
  root.appendChild(listCard);
  renderList();
  return root;
}

/* ==================== 5. Announcements ==================== */

export function renderAnnouncements() {
  return h('div', {}, [
    h('div', { class: 'page-head' }, [
      h('div', {}, [
        h('h1', { text: 'Announcements' }),
        h('p', { text: 'School and class notices.' }),
      ]),
    ]),
    store.announcements.length === 0
      ? h('div', { class: 'card empty-state', text: 'No announcements.' })
      : h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } }, store.announcements.map((a) =>
          h('div', { class: 'card' }, [
            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '4px' } }, [
              h('span', { class: 'pill', text: a.audience || 'everyone' }),
              h('span', { class: 'row-sub', text: `${personName(a.author_id)} · ${formatDateTime(a.created_at)}` }),
            ]),
            h('h3', { style: { margin: '4px 0 6px', fontSize: '15px', fontWeight: 600 }, text: a.title }),
            h('p', { style: { margin: 0, fontSize: '13px', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }, text: a.body }),
          ])
        )),
  ]);
}

/* ==================== 6. Discussions ==================== */

export function renderDiscussions() {
  return h('div', {}, [
    h('div', { class: 'page-head' }, [
      h('div', {}, [
        h('h1', { text: 'Discussions' }),
        h('p', { text: 'Read-only class discussion prompts.' }),
      ]),
    ]),
    store.discussions.length === 0
      ? h('div', { class: 'card empty-state', text: 'No discussions.' })
      : h('div', { class: 'grid-2' }, store.discussions.map((d) => {
          const cls = classById(d.class_id);
          return h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, [
            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [
              h('span', { class: 'pill', text: d.classes?.name || cls?.name || 'Class' }),
              h('span', { class: `pill ${d.closed ? '' : 'pill-green'}`, text: d.closed ? 'Closed' : 'Open' }),
            ]),
            h('div', { style: { fontSize: '14.5px', fontWeight: 600 }, text: d.title }),
            h('p', { style: { margin: 0, fontSize: '12.5px', color: 'var(--text-secondary)' }, text: d.prompt }),
            h('div', { class: 'row-sub', style: { marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)' } }, [
              h('span', { text: relativeDueLabel(d.due_at || d.due_date) }),
              d.required_replies ? h('span', { text: `· ${d.required_replies} replies` }) : null,
              d.graded && d.points_possible ? h('span', { text: `· ${d.points_possible} pts` }) : null,
            ]),
          ]);
        })),
  ]);
}

/* ==================== 7. My Record ==================== */

export function renderBehavior() {
  const strikes = store.behavior_notes.filter((b) => b.kind === 'strike').length;

  return h('div', {}, [
    h('div', { class: 'page-head' }, [
      h('div', {}, [
        h('h1', { text: 'Record' }),
        h('p', { text: 'Behavior notes and detentions on file.' }),
      ]),
      h('span', { class: `pill ${strikes > 0 ? 'pill-red' : 'pill-green'}`, text: strikes > 0 ? `${strikes} strike${strikes === 1 ? '' : 's'}` : 'No strikes' }),
    ]),

    h('div', { class: 'grid-2' }, [
      h('div', { class: 'card' }, [
        h('div', { class: 'card-head' }, [h('span', { class: 'card-title', text: `Behavior notes (${store.behavior_notes.length})` })]),
        store.behavior_notes.length === 0
          ? h('div', { class: 'empty-state', style: { padding: '22px 8px' }, text: 'No behavior notes.' })
          : h('div', { class: 'list-stack' }, store.behavior_notes.map((b) =>
              h('div', { class: 'list-row' }, [
                h('div', { class: 'row-main' }, [
                  h('div', { class: 'row-title' }, [
                    h('span', { class: `pill ${b.kind === 'strike' ? 'pill-red' : ''}`, text: b.kind }),
                    h('span', { text: b.reason || (b.kind === 'strike' ? 'Automated notice' : 'Note') }),
                  ]),
                  b.notes ? h('div', { class: 'row-sub sensitive', style: { marginTop: '3px' }, text: b.notes }) : null,
                  h('div', { class: 'row-sub', text: formatShortDate(b.date) }),
                ]),
              ])
            )),
      ]),

      h('div', { class: 'card' }, [
        h('div', { class: 'card-head' }, [h('span', { class: 'card-title', text: `Detentions (${store.detentions.length})` })]),
        store.detentions.length === 0
          ? h('div', { class: 'empty-state', style: { padding: '22px 8px' }, text: 'No detentions.' })
          : h('div', { class: 'list-stack' }, store.detentions.map((d) =>
              h('div', { class: 'list-row' }, [
                h('div', { class: 'row-main' }, [
                  h('div', { class: 'row-title' }, [
                    h('span', { text: d.reason }),
                    h('span', { class: 'pill pill-amber', text: d.status }),
                  ]),
                  h('div', { class: 'row-sub', text: `${formatShortDate(d.scheduled_date)} · ${d.strike_count} strikes` }),
                  d.notes ? h('div', { class: 'row-sub', text: d.notes }) : null,
                ]),
              ])
            )),
      ]),
    ]),
  ]);
}
