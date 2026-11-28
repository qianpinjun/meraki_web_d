// Meraki Atelier — Main Application Shell, Router, Shortcuts & Live Token Keeper

import { h, clear, icon } from './utils/dom.js';
import { initials, classColor, computeClassGrade } from './utils/math.js';
import {
  store, subscribe, applyPrefs, setPref, setRoute, hydrateAll, signOutAll,
  unreadMessageCount, isDemo,
} from './store/state.js';
import { refreshSessionIfDue } from './api/client.js';

import { renderLogin } from './views/login.js';
import { renderOverview } from './views/overview.js';
import { renderClasses, openClassDrawer } from './views/classes.js';
import { renderAssignments, openAssignmentDrawer } from './views/assignments.js';
import { renderGrades } from './views/grades.js';
import { renderQuizzes } from './views/quizzes.js';
import { renderCalendar } from './views/calendar.js';
import { renderMessages } from './views/messages.js';
import {
  renderAttendance, renderCheckins, renderPortfolio, renderFiles,
  renderAnnouncements, renderDiscussions, renderBehavior,
} from './views/records.js';
import { renderSettings } from './views/settings.js';
import { renderSurvival, toggleBossMode } from './views/survival.js';
import { openPalette, closeDrawer, closeModal, closePalette, toast } from './views/palette.js';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { id: 'overview', label: 'Overview', icon: 'home' },
      { id: 'classes', label: 'Classes', icon: 'book' },
      { id: 'assignments', label: 'Assignments', icon: 'tasks' },
      { id: 'grades', label: 'Grades & What-If', icon: 'chart' },
      { id: 'quizzes', label: 'Quizzes', icon: 'quiz' },
    ],
  },
  {
    label: 'Schedule & Social',
    items: [
      { id: 'calendar', label: 'Calendar', icon: 'calendar' },
      { id: 'messages', label: 'Messages', icon: 'mail', badge: () => unreadMessageCount() },
      { id: 'announcements', label: 'Announcements', icon: 'megaphone' },
      { id: 'discussions', label: 'Discussions', icon: 'chat' },
    ],
  },
  {
    label: 'My Record',
    items: [
      { id: 'attendance', label: 'Attendance', icon: 'clock' },
      { id: 'checkins', label: 'Wellbeing', icon: 'heart' },
      { id: 'portfolio', label: 'Portfolio', icon: 'briefcase' },
      { id: 'files', label: 'Files', icon: 'folder' },
      { id: 'behavior', label: 'My Record', icon: 'shield', badge: () => store.behavior_notes.filter((b) => b.kind === 'strike').length, badgeTone: 'danger' },
    ],
  },
  {
    label: 'System',
    items: [
      { id: 'survival', label: 'Survival Lab', icon: 'sparkles' },
      { id: 'settings', label: 'Settings & MFA', icon: 'settings' },
    ],
  },
];

const ROUTE_TITLES = Object.fromEntries(NAV_GROUPS.flatMap((g) => g.items.map((it) => [it.id, it.label])));

let mobileRailOpen = false;
const appRoot = document.getElementById('app');

const viewCallbacks = {
  onOpenAssignment: (asg) => openAssignmentDrawer(asg),
  onOpenClass: (cls) => openClassDrawer(cls, { onOpenAssignment: (asg) => openAssignmentDrawer(asg) }),
};

function renderActiveView() {
  switch (store.route) {
    case 'classes': return renderClasses(viewCallbacks);
    case 'assignments': return renderAssignments();
    case 'grades': return renderGrades(viewCallbacks);
    case 'quizzes': return renderQuizzes();
    case 'calendar': return renderCalendar(viewCallbacks);
    case 'messages': return renderMessages();
    case 'announcements': return renderAnnouncements();
    case 'discussions': return renderDiscussions();
    case 'attendance': return renderAttendance();
    case 'checkins': return renderCheckins();
    case 'portfolio': return renderPortfolio();
    case 'files': return renderFiles();
    case 'behavior': return renderBehavior();
    case 'survival': return renderSurvival();
    case 'settings': return renderSettings();
    case 'overview':
    default:
      return renderOverview(viewCallbacks);
  }
}

function renderApp() {
  clear(appRoot);

  if (!store.session) {
    appRoot.appendChild(renderLogin());
    return;
  }

  const fullName = store.student
    ? `${store.student.first_name} ${store.student.last_name}`.trim()
    : store.session.email;

  const rail = h('aside', { class: `rail${mobileRailOpen ? ' open' : ''}` }, [
    h('div', { class: 'rail-brand' }, [
      h('div', { class: 'brand-lockup' }, [
        h('div', { class: 'brand-mark', text: 'M' }),
        h('div', { class: 'brand-text' }, [
          h('span', { class: 'brand-name', text: 'Meraki' }),
          h('span', { class: 'brand-sub', text: isDemo() ? 'sample' : (store.classes[0]?.term || '') }),
        ]),
      ]),
      mobileRailOpen
        ? h('button', { class: 'btn btn-ghost btn-icon', onClick: () => { mobileRailOpen = false; renderApp(); } }, icon('x', 16))
        : null,
    ]),

    h('nav', { class: 'rail-nav', 'aria-label': 'Primary' }, NAV_GROUPS.map((group) =>
      h('div', {}, [
        h('div', { class: 'nav-group-label', text: group.label }),
        h('div', { class: 'nav-list' }, group.items.map((item) => {
          const count = item.badge ? item.badge() : 0;
          return h('button', {
            class: `nav-item${store.route === item.id ? ' active' : ''}`,
            onClick: () => {
              mobileRailOpen = false;
              setRoute(item.id);
            },
          }, [
            icon(item.icon, 16),
            h('span', { text: item.label }),
            count > 0 ? h('span', { class: `nav-badge ${item.badgeTone || ''}`, text: String(count) }) : null,
          ]);
        })),
      ])
    )),

    store.classes.length > 0
      ? h('div', { class: 'rail-courses' }, [
          h('div', { class: 'nav-group-label', text: 'Courses' }),
          ...store.classes.map((cls, idx) => {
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
            const calc = computeClassGrade(cls, scored);
            return h('button', {
              class: 'rail-course-btn',
              onClick: () => {
                mobileRailOpen = false;
                viewCallbacks.onOpenClass(cls);
              },
            }, [
              h('span', { class: 'dot', style: { background: classColor(cls, idx) } }),
              h('span', { class: 'rail-course-name', text: cls.name }),
              h('span', { class: 'mono sensitive', style: { fontSize: '11px', color: 'var(--text-muted)' }, text: calc.letter }),
            ]);
          }),
        ])
      : null,

    h('div', { class: 'rail-footer' }, [
      h('div', { class: 'profile-chip' }, [
        h('div', { class: 'avatar', text: initials(fullName) }),
        h('div', { class: 'profile-meta' }, [
          h('div', { class: 'profile-name sensitive', text: fullName }),
          h('div', { class: 'profile-sub sensitive', text: store.student?.grade_level ? `Grade ${store.student.grade_level} · ${store.session.email}` : store.session.email }),
        ]),
        h('button', {
          class: 'btn btn-ghost btn-icon',
          title: isDemo() ? 'Exit Demo' : 'Global Sign-Out',
          onClick: async () => {
            await signOutAll();
            toast('Signed out', { type: 'info' });
          },
        }, icon('logout', 15)),
      ]),
    ]),
  ]);

  const topbar = h('header', { class: 'topbar' }, [
    h('div', { class: 'topbar-left' }, [
      h('button', {
        class: 'mobile-menu-btn',
        'aria-label': 'Toggle navigation',
        onClick: () => { mobileRailOpen = !mobileRailOpen; renderApp(); },
      }, icon('menu', 18)),
      h('span', { class: 'topbar-title', text: ROUTE_TITLES[store.route] || 'Overview' }),
      isDemo() ? h('span', { class: 'pill pill-violet', text: 'Demo' }) : null,
      store.loading ? h('span', { class: 'pill pill-accent', text: 'Syncing…' }) : null,
    ]),

    h('button', {
      class: 'cmd-trigger',
      onClick: () => openPalette(viewCallbacks),
    }, [
      icon('search', 14),
      h('span', { text: 'Search classes, work, actions…' }),
      h('kbd', { text: '⌘K' }),
    ]),

    h('div', { class: 'topbar-right' }, [
      h('button', {
        class: `btn btn-icon ${store.prefs.privacyBlur ? 'btn-primary' : ''}`,
        title: store.prefs.privacyBlur ? 'Disable Privacy Blur' : 'Enable Privacy Blur',
        onClick: () => setPref('privacyBlur', !store.prefs.privacyBlur),
      }, icon(store.prefs.privacyBlur ? 'eyeOff' : 'eye', 16)),

      h('button', {
        class: 'btn btn-icon',
        title: `Switch to ${store.prefs.theme === 'dark' ? 'Light' : 'Dark'} mode`,
        onClick: () => setPref('theme', store.prefs.theme === 'dark' ? 'light' : 'dark'),
      }, icon(store.prefs.theme === 'dark' ? 'sun' : 'moon', 16)),

      h('button', {
        class: 'btn btn-icon',
        title: 'Refresh data',
        disabled: store.loading,
        onClick: () => hydrateAll().then(() => toast('Data refreshed', { type: 'success' })),
      }, icon('refresh', 15)),
    ]),
  ]);

  const errorBanner = store.errors.length > 0
    ? h('div', { class: 'callout warn', style: { marginBottom: '16px' } }, [
        icon('alert', 16),
        h('div', {}, [
          h('strong', { text: `${store.errors.length} section${store.errors.length === 1 ? '' : 's'} had trouble loading` }),
          h('div', { style: { fontSize: '12px', marginTop: '2px' }, text: store.errors.map((e) => `${e.label}: ${e.message}`).join(' · ') }),
        ]),
      ])
    : null;

  const mainCol = h('div', { class: 'main-col' }, [
    topbar,
    h('main', { class: 'content' }, [errorBanner, renderActiveView()]),
  ]);

  const shell = h('div', { class: 'shell' }, [
    mobileRailOpen
      ? h('div', { class: 'rail-mobile-backdrop', onClick: () => { mobileRailOpen = false; renderApp(); } })
      : null,
    rail,
    mainCol,
  ]);

  appRoot.appendChild(shell);
}

/* ==================== Keyboard Shortcuts & Hash Routing ==================== */

function syncRouteFromHash() {
  const hashRoute = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  if (hashRoute && ROUTE_TITLES[hashRoute]) {
    store.route = hashRoute;
  }
}

window.addEventListener('hashchange', () => {
  syncRouteFromHash();
  renderApp();
});

window.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'b') {
    e.preventDefault();
    toggleBossMode();
  } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openPalette(viewCallbacks);
  } else if (e.key === 'Escape') {
    toggleBossMode(false);
    closePalette();
    closeModal();
    closeDrawer();
  }
});

// Proactive session refresh every 2 minutes + on tab focus (Live Mode only)
setInterval(() => refreshSessionIfDue(300).catch(() => {}), 120000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshSessionIfDue(300).catch(() => {});
});

/* ==================== Bootstrap ==================== */

applyPrefs();
syncRouteFromHash();
subscribe(renderApp);
renderApp();

if (store.session && !isDemo()) {
  hydrateAll();
}
