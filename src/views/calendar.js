// Interactive Month Calendar + Day Inspector + Local Personal Reminders

import { h, clear, icon } from '../utils/dom.js';
import { localDateStr, formatShortDate } from '../utils/math.js';
import { store, classById, addLocalReminder, deleteLocalReminder } from '../store/state.js';
import { openModal, toast } from './palette.js';

function dateKeyOf(str) {
  if (!str) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? null : localDateStr(d);
}

export function renderCalendar({ onOpenAssignment }) {
  const now = new Date();
  let viewYear = now.getFullYear();
  let viewMonth = now.getMonth();
  let selectedDay = localDateStr(now);

  function buildEventsMap() {
    const map = new Map();
    const push = (key, item) => {
      if (!key) return;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    };

    for (const ev of store.calendar_events) {
      push(dateKeyOf(ev.event_date), {
        kind: 'event',
        title: ev.title,
        sub: [ev.start_time?.slice(0, 5), ev.location].filter(Boolean).join(' · ') || ev.category,
        desc: ev.description,
        tone: 'pill-violet',
      });
    }
    for (const a of store.assignments) {
      push(dateKeyOf(a.due_date), {
        kind: 'assignment',
        title: a.title,
        sub: `${classById(a.class_id)?.name || 'Class'} · ${a.points_possible} pts`,
        tone: 'pill-accent',
        assignment: a,
      });
    }
    for (const q of store.assessments) {
      push(dateKeyOf(q.due_at), {
        kind: 'quiz',
        title: q.title,
        sub: `${q.classes?.name || classById(q.class_id)?.name || 'Quiz'} · ${q.time_limit_minutes || '—'} min`,
        tone: 'pill-amber',
      });
    }
    for (const d of store.discussions) {
      push(dateKeyOf(d.due_at || d.due_date), {
        kind: 'discussion',
        title: d.title,
        sub: d.classes?.name || classById(d.class_id)?.name || 'Discussion',
        tone: 'pill-cyan',
      });
    }
    for (const r of store.reminders) {
      push(dateKeyOf(r.date), {
        kind: 'reminder',
        id: r.id,
        title: r.title,
        sub: r.note || 'Personal reminder (local only)',
        tone: 'pill-green',
      });
    }
    return map;
  }

  function openReminderModal(defaultDate) {
    const titleIn = h('input', { class: 'input', placeholder: 'e.g. Study related rates with Maya', required: true });
    const dateIn = h('input', { class: 'input', type: 'date', value: defaultDate || selectedDay, required: true });
    const noteIn = h('input', { class: 'input', placeholder: 'Optional note…' });

    openModal({
      title: 'Add Personal Reminder',
      subtitle: 'Stored strictly in your browser localStorage — never uploaded to the school calendar.',
      content: (close) =>
        h('form', {
          onSubmit: (e) => {
            e.preventDefault();
            if (!titleIn.value.trim()) return;
            addLocalReminder({ title: titleIn.value.trim(), date: dateIn.value, note: noteIn.value.trim() });
            close();
            toast('Personal reminder added', { type: 'success' });
          },
        }, [
          h('div', { class: 'field' }, [h('label', { text: 'Reminder' }), titleIn]),
          h('div', { class: 'field' }, [h('label', { text: 'Date' }), dateIn]),
          h('div', { class: 'field' }, [h('label', { text: 'Note (optional)' }), noteIn]),
          h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' } }, [
            h('button', { type: 'button', class: 'btn', text: 'Cancel', onClick: close }),
            h('button', { type: 'submit', class: 'btn btn-primary', text: 'Save Reminder' }),
          ]),
        ]),
    });
  }

  const root = h('div', {});

  function render() {
    clear(root);
    const eventsMap = buildEventsMap();
    const monthDate = new Date(viewYear, viewMonth, 1);
    const monthLabel = monthDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const firstDow = monthDate.getDay();
    const startCell = new Date(viewYear, viewMonth, 1 - firstDow);
    const todayKey = localDateStr(new Date());

    const grid = h('div', { class: 'cal-grid' });
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach((d) =>
      grid.appendChild(h('div', { class: 'cal-dow', text: d }))
    );

    for (let i = 0; i < 42; i++) {
      const cellDate = new Date(startCell.getFullYear(), startCell.getMonth(), startCell.getDate() + i);
      const key = localDateStr(cellDate);
      const isOther = cellDate.getMonth() !== viewMonth;
      const isToday = key === todayKey;
      const isSelected = key === selectedDay;
      const items = eventsMap.get(key) || [];

      grid.appendChild(
        h('div', {
          class: `cal-cell${isOther ? ' other-month' : ''}${isToday ? ' today' : ''}${isSelected ? ' selected' : ''}`,
          onClick: () => {
            selectedDay = key;
            render();
          },
        }, [
          h('div', { class: 'cal-day-num', text: String(cellDate.getDate()) }),
          ...items.slice(0, 3).map((it) =>
            h('div', { class: `cal-chip ${it.tone}`, text: it.title })
          ),
          items.length > 3 ? h('div', { style: { fontSize: '10.5px', color: 'var(--text-muted)' }, text: `+${items.length - 3} more` }) : null,
        ])
      );
    }

    const dayItems = eventsMap.get(selectedDay) || [];

    root.appendChild(
      h('div', { class: 'page-head' }, [
        h('div', {}, [
          h('h1', { text: 'Calendar' }),
          h('p', { text: 'School events, due dates, quizzes, discussions, and your private local reminders.' }),
        ]),
        h('div', { class: 'page-actions' }, [
          h('button', {
            class: 'btn',
            onClick: () => {
              const d = new Date(viewYear, viewMonth - 1, 1);
              viewYear = d.getFullYear(); viewMonth = d.getMonth();
              render();
            },
          }, icon('chevronLeft', 15)),
          h('button', {
            class: 'btn',
            text: monthLabel,
            onClick: () => {
              const t = new Date();
              viewYear = t.getFullYear(); viewMonth = t.getMonth(); selectedDay = localDateStr(t);
              render();
            },
          }),
          h('button', {
            class: 'btn',
            onClick: () => {
              const d = new Date(viewYear, viewMonth + 1, 1);
              viewYear = d.getFullYear(); viewMonth = d.getMonth();
              render();
            },
          }, icon('chevronRight', 15)),
          h('button', { class: 'btn btn-primary', onClick: () => openReminderModal(selectedDay) }, [icon('plus', 15), 'Add Reminder']),
        ]),
      ])
    );

    root.appendChild(
      h('div', { class: 'bento-main' }, [
        grid,
        h('div', { class: 'card' }, [
          h('div', { class: 'card-head' }, [
            h('div', { class: 'card-title' }, [icon('calendar', 15), formatShortDate(selectedDay)]),
            h('button', { class: 'btn btn-sm', onClick: () => openReminderModal(selectedDay) }, [icon('plus', 13), 'Remind']),
          ]),
          dayItems.length === 0
            ? h('div', { class: 'empty-state', style: { padding: '28px 12px' } }, [
                h('strong', { text: 'Nothing scheduled' }),
                'Add a personal reminder or click another date.',
              ])
            : h('div', { class: 'list-stack' }, dayItems.map((it) =>
                h('div', {
                  class: `list-row${it.assignment ? ' clickable' : ''}`,
                  onClick: () => it.assignment && onOpenAssignment(it.assignment),
                }, [
                  h('div', { class: 'row-main' }, [
                    h('div', { class: 'row-title' }, [
                      h('span', { class: `pill ${it.tone}`, text: it.kind }),
                      h('span', { text: it.title }),
                    ]),
                    h('div', { class: 'row-sub', text: it.sub }),
                    it.desc ? h('div', { style: { fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px' }, text: it.desc }) : null,
                  ]),
                  it.kind === 'reminder'
                    ? h('button', {
                        class: 'btn btn-ghost btn-sm',
                        onClick: (e) => {
                          e.stopPropagation();
                          deleteLocalReminder(it.id);
                          toast('Reminder removed', { type: 'info' });
                        },
                      }, icon('trash', 14))
                    : null,
                ])
              )),
        ]),
      ])
    );
  }

  render();
  return root;
}
