// Toast Notifications, Slide-Over Drawer, Modal Dialog & ⌘K Command Palette

import { h, clear, icon } from '../utils/dom.js';
import { fuzzyMatch } from '../utils/math.js';
import { store, setRoute, setPref, hydrateAll, classById } from '../store/state.js';

/* ==================== Toasts ==================== */

export function toast(message, { type = 'info', actionLabel, onAction, duration = 4200 } = {}) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = h('div', { class: `toast ${type}` }, [
    h('span', { text: message }),
    actionLabel
      ? h('button', {
          class: 'btn btn-sm btn-primary',
          text: actionLabel,
          onClick: () => {
            el.remove();
            onAction?.();
          },
        })
      : h('button', {
          class: 'btn-ghost btn-icon',
          style: { width: '24px', height: '24px' },
          'aria-label': 'Dismiss',
          onClick: () => el.remove(),
        }, icon('x', 13)),
  ]);
  root.appendChild(el);
  setTimeout(() => el.remove(), duration);
}

/* ==================== Slide-Over Drawer ==================== */

export function closeDrawer() {
  const root = document.getElementById('drawer-root');
  if (root) clear(root);
}

export function openDrawer({ title, subtitle, badge, renderBody }) {
  const root = document.getElementById('drawer-root');
  if (!root) return;
  clear(root);

  const panel = h('div', { class: 'drawer-panel', onClick: (e) => e.stopPropagation() }, [
    h('div', { class: 'drawer-header' }, [
      h('div', { style: { minWidth: 0 } }, [
        badge ? h('div', { style: { marginBottom: '6px' } }, badge) : null,
        h('h3', { text: title }),
        subtitle ? h('div', { class: 'row-sub', text: subtitle }) : null,
      ]),
      h('button', { class: 'btn btn-ghost btn-icon', 'aria-label': 'Close', onClick: closeDrawer }, icon('x', 18)),
    ]),
    h('div', { class: 'drawer-body' }, typeof renderBody === 'function' ? renderBody(closeDrawer) : renderBody),
  ]);

  const backdrop = h('div', { class: 'drawer-backdrop', onClick: closeDrawer }, panel);
  root.appendChild(backdrop);
}

/* ==================== Modal ==================== */

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (root) clear(root);
}

export function openModal({ title, subtitle, content }) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  clear(root);

  const card = h('div', { class: 'modal-card', onClick: (e) => e.stopPropagation() }, [
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '16px' } }, [
      h('div', {}, [
        h('h3', { style: { margin: 0, fontSize: '18px', fontWeight: '650' }, text: title }),
        subtitle ? h('div', { class: 'row-sub', text: subtitle }) : null,
      ]),
      h('button', { class: 'btn btn-ghost btn-icon', onClick: closeModal }, icon('x', 16)),
    ]),
    typeof content === 'function' ? content(closeModal) : content,
  ]);

  root.appendChild(h('div', { class: 'modal-backdrop', onClick: closeModal }, card));
}

/* ==================== ⌘K Command Palette ==================== */

let paletteOpen = false;

export function closePalette() {
  paletteOpen = false;
  const root = document.getElementById('palette-root');
  if (root) clear(root);
}

export function openPalette({ onOpenAssignment, onOpenClass } = {}) {
  const root = document.getElementById('palette-root');
  if (!root || !store.session) return;
  if (paletteOpen) {
    closePalette();
    return;
  }
  paletteOpen = true;
  clear(root);

  const navTargets = [
    { group: 'Navigate', label: 'Overview Dashboard', hint: 'Home', run: () => setRoute('overview') },
    { group: 'Navigate', label: 'Classes & Roster', hint: 'Courses', run: () => setRoute('classes') },
    { group: 'Navigate', label: 'Assignments & Turn-In', hint: 'Work', run: () => setRoute('assignments') },
    { group: 'Navigate', label: 'Grades & What-If Calculator', hint: 'Analytics', run: () => setRoute('grades') },
    { group: 'Navigate', label: 'Quizzes & Assessments', hint: 'Tests', run: () => setRoute('quizzes') },
    { group: 'Navigate', label: 'Calendar & Reminders', hint: 'Schedule', run: () => setRoute('calendar') },
    { group: 'Navigate', label: 'Messages Inbox', hint: 'Chat', run: () => setRoute('messages') },
    { group: 'Navigate', label: 'Announcements', hint: 'News', run: () => setRoute('announcements') },
    { group: 'Navigate', label: 'Discussions', hint: 'Prompts', run: () => setRoute('discussions') },
    { group: 'Navigate', label: 'Attendance Record', hint: 'Daily', run: () => setRoute('attendance') },
    { group: 'Navigate', label: 'Wellbeing Check-ins', hint: 'Mood', run: () => setRoute('checkins') },
    { group: 'Navigate', label: 'Portfolio', hint: 'Artifacts', run: () => setRoute('portfolio') },
    { group: 'Navigate', label: 'Files & Handouts', hint: 'Storage', run: () => setRoute('files') },
    { group: 'Navigate', label: 'My Record (Behavior & Detentions)', hint: 'Record', run: () => setRoute('behavior') },
    { group: 'Navigate', label: 'Survival Lab (Min-Effort, Excuses & Dodge Game)', hint: 'Fun', run: () => setRoute('survival') },
    { group: 'Navigate', label: 'Settings, MFA & Privacy', hint: 'System', run: () => setRoute('settings') },
    {
      group: 'Actions',
      label: `Switch to ${store.prefs.theme === 'dark' ? 'Light' : 'Dark'} Theme`,
      hint: 'Appearance',
      run: () => setPref('theme', store.prefs.theme === 'dark' ? 'light' : 'dark'),
    },
    {
      group: 'Actions',
      label: `${store.prefs.privacyBlur ? 'Disable' : 'Enable'} Privacy Blur`,
      hint: 'Hide grades',
      run: () => setPref('privacyBlur', !store.prefs.privacyBlur),
    },
    {
      group: 'Actions',
      label: 'Refresh All Data',
      hint: 'Sync',
      run: () => hydrateAll().then(() => toast('Workspace refreshed', { type: 'success' })),
    },
  ];

  const dynamicItems = [
    ...store.classes.map((c) => ({
      group: 'Classes',
      label: c.name,
      hint: `P${c.period} · ${c.teacher_name}`,
      run: () => {
        setRoute('classes');
        onOpenClass?.(c);
      },
    })),
    ...store.assignments.map((a) => ({
      group: 'Assignments',
      label: a.title,
      hint: classById(a.class_id)?.name || '',
      run: () => {
        setRoute('assignments');
        onOpenAssignment?.(a);
      },
    })),
  ];

  const allItems = [...navTargets, ...dynamicItems];
  let query = '';
  let activeIdx = 0;

  const listEl = h('div', { class: 'palette-list' });
  const input = h('input', {
    class: 'palette-input',
    placeholder: 'Jump to a class, assignment, view, or action...',
    autocomplete: 'off',
  });

  function renderResults() {
    clear(listEl);
    const filtered = allItems.filter((it) => fuzzyMatch(query, `${it.label} ${it.hint} ${it.group}`)).slice(0, 14);
    if (activeIdx >= filtered.length) activeIdx = 0;
    if (filtered.length === 0) {
      listEl.appendChild(h('div', { class: 'empty-state', style: { padding: '24px' }, text: 'No matching items.' }));
      return;
    }
    filtered.forEach((it, idx) => {
      listEl.appendChild(
        h('button', {
          class: `palette-item${idx === activeIdx ? ' active' : ''}`,
          onClick: () => {
            closePalette();
            it.run();
          },
          onMouseenter: () => {
            activeIdx = idx;
          },
        }, [
          h('span', { text: it.label }),
          h('span', { class: 'pill', text: `${it.group}${it.hint ? ' · ' + it.hint : ''}` }),
        ])
      );
    });
  }

  input.addEventListener('input', (e) => {
    query = e.target.value;
    activeIdx = 0;
    renderResults();
  });

  input.addEventListener('keydown', (e) => {
    const buttons = listEl.querySelectorAll('.palette-item');
    if (e.key === 'Escape') {
      closePalette();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIdx = buttons.length ? (activeIdx + 1) % buttons.length : 0;
      renderResults();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIdx = buttons.length ? (activeIdx - 1 + buttons.length) % buttons.length : 0;
      renderResults();
    } else if (e.key === 'Enter' && buttons[activeIdx]) {
      e.preventDefault();
      buttons[activeIdx].click();
    }
  });

  const box = h('div', { class: 'palette-box', onClick: (e) => e.stopPropagation() }, [
    h('div', { class: 'palette-input-wrap' }, [
      icon('search', 17),
      input,
      h('kbd', { class: 'pill mono', text: 'ESC' }),
    ]),
    listEl,
  ]);

  root.appendChild(h('div', { class: 'modal-backdrop', onClick: closePalette }, box));
  renderResults();
  requestAnimationFrame(() => input.focus());
}
