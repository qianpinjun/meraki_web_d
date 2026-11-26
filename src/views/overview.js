// Overview — Hero Pulse Banner (with 7-Day Workload Bars), Tactile Course Strip, Due List, Score Meters & Activity Timeline

import { h, icon } from '../utils/dom.js';
import {
  classColor, computeClassGrade, gpaPoints, formatPct, letterGrade,
  gradeTone, daysUntil, relativeDueLabel, formatShortDate, localDateStr,
} from '../utils/math.js';
import {
  store, setRoute, classById, submissionForAssignment, gradeForAssignment, unreadMessageCount, isDemo,
} from '../store/state.js';

export function renderOverview({ onOpenAssignment, onOpenClass }) {
  const firstName = store.student?.first_name || 'Student';
  const todayStr = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const term = store.classes[0]?.term || 'Current Term';

  const classMetrics = store.classes.map((cls, idx) => {
    const classGrades = store.grades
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
    const calc = computeClassGrade(cls, classGrades);
    return { cls, idx, color: classColor(cls, idx), ...calc };
  });

  const gradedClasses = classMetrics.filter((m) => m.pct != null);
  const avgPct = gradedClasses.length
    ? gradedClasses.reduce((s, m) => s + m.pct, 0) / gradedClasses.length
    : null;
  const gpaList = gradedClasses.map((m) => gpaPoints(m.pct)).filter((x) => x != null);
  const gpa = gpaList.length ? gpaList.reduce((a, b) => a + b, 0) / gpaList.length : null;

  const upcoming = store.assignments
    .filter((a) => {
      const grade = gradeForAssignment(a.id);
      if (grade && grade.points_earned != null) return false;
      const sub = submissionForAssignment(a.id);
      if (sub && ['submitted', 'collected', 'returned'].includes(sub.status)) return false;
      const d = daysUntil(a.due_date);
      if (d == null) return false;
      if (d < 0 && a.submission_mode !== 'online') return false;
      return d >= -7 && d <= 10;
    })
    .sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''));

  const totalAtt = store.attendance.length;
  const presentCount = store.attendance.filter((a) => a.status === 'present').length;
  const attRate = totalAtt ? (presentCount / totalAtt) * 100 : null;
  const unread = unreadMessageCount();

  // Compute 7-day workload spark-bars (assignments + quizzes + calendar events per day)
  const next7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const key = localDateStr(d);
    const label = d.toLocaleDateString(undefined, { weekday: 'narrow' });
    const count =
      store.assignments.filter((a) => a.due_date?.slice(0, 10) === key).length +
      store.assessments.filter((q) => q.due_at?.slice(0, 10) === key).length +
      store.calendar_events.filter((e) => e.event_date?.slice(0, 10) === key).length;
    return { key, label, count, isToday: i === 0 };
  });
  const maxDayCount = Math.max(1, ...next7.map((d) => d.count));

  const feedItems = store.activity_feed.length
    ? store.activity_feed
    : store.announcements.map((a) => ({
        title: a.title,
        className: a.audience || 'School',
        body: a.body,
        at: a.created_at,
      }));

  return h('div', {}, [
    // 1. Tactile Hero Pulse Banner
    h('section', { class: 'pulse-banner' }, [
      h('div', { class: 'pulse-left' }, [
        h('div', {}, [
          h('div', { class: 'pulse-kicker' }, [
            h('span', { class: 'pulse-live-dot' }),
            h('span', { text: `${todayStr} · ${term}${isDemo() ? ' · Offline Preview' : ''}` }),
          ]),
          h('h1', { class: 'pulse-heading', style: { marginTop: '6px' } }, [
            'Welcome back, ',
            h('span', { class: 'sensitive', text: firstName }),
          ]),
        ]),

        h('div', { class: 'pulse-metrics-row' }, [
          h('div', { class: 'pulse-metric sensitive', onClick: () => setRoute('grades') }, [
            h('span', { text: 'Weighted Avg' }),
            h('strong', { text: avgPct != null ? `${formatPct(avgPct, 1)} (${letterGrade(avgPct)})` : '—' }),
          ]),
          h('div', { class: 'pulse-metric sensitive', onClick: () => setRoute('grades') }, [
            h('span', { text: 'GPA' }),
            h('strong', { text: gpa != null ? gpa.toFixed(2) : '—' }),
          ]),
          h('div', { class: 'pulse-metric', onClick: () => setRoute('assignments') }, [
            h('span', { text: 'Due Soon' }),
            h('strong', { text: String(upcoming.length) }),
          ]),
          h('div', { class: 'pulse-metric', onClick: () => setRoute('messages') }, [
            h('span', { text: 'Unread' }),
            h('strong', { text: String(unread) }),
          ]),
          h('div', { class: 'pulse-metric sensitive', onClick: () => setRoute('attendance') }, [
            h('span', { text: 'Attendance' }),
            h('strong', { text: attRate != null ? `${Math.round(attRate)}%` : '—' }),
          ]),
        ]),
      ]),

      h('div', { class: 'pulse-right' }, [
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [
          h('span', { style: { fontSize: '12px', fontWeight: 650 }, text: '7-Day Workload' }),
          h('button', { class: 'btn btn-ghost btn-sm', text: 'Calendar →', onClick: () => setRoute('calendar') }),
        ]),
        h('div', { class: 'week-bars' }, next7.map((d) =>
          h('div', { class: 'week-bar-col', title: `${d.key}: ${d.count} item${d.count === 1 ? '' : 's'}` }, [
            h('div', {
              class: `week-bar-fill${d.count > 0 ? ' has-work' : ''}${d.isToday ? ' today-bar' : ''}`,
              style: { height: d.count > 0 ? `${Math.max(22, (d.count / maxDayCount) * 100)}%` : '8px' },
            }),
            h('span', { class: 'week-bar-lbl', style: d.isToday ? { color: 'var(--accent)', fontWeight: 700 } : {}, text: d.label }),
          ])
        )),
      ]),
    ]),

    // 2. Tactile Course Strip
    classMetrics.length > 0
      ? h('section', { class: 'course-strip' }, classMetrics.map((m) =>
          h('button', {
            class: 'course-mini',
            onClick: () => onOpenClass(m.cls),
          }, [
            h('div', { class: 'course-mini-top' }, [
              h('span', { class: 'mono', style: { fontSize: '10.5px', color: 'var(--text-muted)' }, text: `P${m.cls.period}` }),
              h('span', { class: 'dot', style: { background: m.color, width: '8px', height: '8px' } }),
            ]),
            h('div', { class: 'course-mini-name', text: m.cls.name }),
            h('div', { class: 'progress-track', style: { height: '4px' } }, [
              h('div', { class: 'progress-fill', style: { width: `${Math.min(100, m.pct ?? 0)}%`, background: m.color } }),
            ]),
            h('div', { class: 'course-mini-grade sensitive' }, [
              h('span', { class: 'mono', style: { fontSize: '12px', color: 'var(--text-secondary)' }, text: formatPct(m.pct, 1) }),
              h('strong', { style: { fontSize: '14px', color: 'var(--text-primary)' }, text: m.letter }),
            ]),
          ])
        ))
      : null,

    // 3. Main Asymmetric Desk
    h('div', { class: 'bento-main' }, [
      // Left: Due & In Progress
      h('div', { class: 'card' }, [
        h('div', { class: 'card-head' }, [
          h('div', { class: 'card-title' }, [icon('tasks', 15), 'Due & In Progress']),
          h('div', { style: { display: 'flex', gap: '6px' } }, [
            h('button', { class: 'btn btn-ghost btn-sm', text: 'What-If', onClick: () => setRoute('grades') }),
            h('button', { class: 'btn btn-ghost btn-sm', text: 'View all →', onClick: () => setRoute('assignments') }),
          ]),
        ]),
        upcoming.length === 0
          ? h('div', { class: 'empty-state', style: { padding: '26px 12px' } }, [
              h('strong', { text: 'All caught up' }),
              'Nothing due in the next 10 days.',
            ])
          : h('div', { class: 'list-stack' }, upcoming.slice(0, 7).map((asg) => {
              const cls = classById(asg.class_id);
              const sub = submissionForAssignment(asg.id);
              const diff = daysUntil(asg.due_date);
              const tone = diff != null && diff < 0 ? 'pill-red' : diff <= 1 ? 'pill-amber' : 'pill-accent';
              return h('div', { class: 'list-row clickable', onClick: () => onOpenAssignment(asg) }, [
                h('div', { class: 'row-main' }, [
                  h('div', { class: 'row-title' }, [
                    h('span', { class: 'dot', style: { background: classColor(cls) } }),
                    h('span', { text: asg.title }),
                    sub?.status === 'draft' ? h('span', { class: 'pill pill-violet', text: 'Draft' }) : null,
                  ]),
                  h('div', { class: 'row-sub', text: `${cls?.name || 'Class'} · ${asg.category} · ${asg.points_possible} pts` }),
                ]),
                h('div', { class: 'row-right' }, [
                  h('span', { class: `pill mono ${tone}`, text: relativeDueLabel(asg.due_date) }),
                ]),
              ]);
            })),
      ]),

      // Right: Recent Grades with Visual Meters + Activity Timeline
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } }, [
        h('div', { class: 'card' }, [
          h('div', { class: 'card-head' }, [
            h('div', { class: 'card-title' }, [icon('chart', 15), 'Recent Grades']),
            h('button', { class: 'btn btn-ghost btn-sm', text: 'Gradebook →', onClick: () => setRoute('grades') }),
          ]),
          store.grades.length === 0
            ? h('div', { class: 'empty-state', style: { padding: '22px 10px' }, text: 'No released grades yet.' })
            : h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, store.grades.slice(0, 4).map((g) => {
                const asg = store.assignments.find((a) => a.id === g.assignment_id);
                const cls = classById(g.assignments?.class_id || asg?.class_id);
                const possible = g.assignments?.points_possible ?? asg?.points_possible ?? 0;
                const pct = possible > 0 && g.points_earned != null ? (g.points_earned / possible) * 100 : 0;
                const color = classColor(cls);
                return h('div', {
                  style: { cursor: asg ? 'pointer' : 'default' },
                  onClick: () => asg && onOpenAssignment(asg),
                }, [
                  h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', marginBottom: '5px' } }, [
                    h('span', { style: { fontWeight: 600, fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, text: g.assignments?.title || asg?.title || 'Assignment' }),
                    h('span', { class: `pill mono sensitive ${gradeTone(pct)}`, text: `${g.points_earned ?? '—'}/${possible}` }),
                  ]),
                  h('div', { class: 'progress-track', style: { height: '5px', marginBottom: '4px' } }, [
                    h('div', { class: 'progress-fill', style: { width: `${Math.min(100, pct)}%`, background: color } }),
                  ]),
                  h('div', { class: 'row-sub', text: `${cls?.name || ''}${g.comment ? ' · ' + g.comment : ''}` }),
                ]);
              })),
        ]),

        h('div', { class: 'card' }, [
          h('div', { class: 'card-head' }, [
            h('div', { class: 'card-title' }, [icon('megaphone', 15), 'Activity Timeline']),
          ]),
          feedItems.length === 0
            ? h('div', { class: 'empty-state', style: { padding: '18px 8px' }, text: 'No recent activity.' })
            : h('div', { class: 'timeline' }, feedItems.slice(0, 4).map((item) =>
                h('div', { class: 'timeline-item' }, [
                  h('div', { style: { fontWeight: 600, fontSize: '13px' }, text: item.title }),
                  h('div', { class: 'row-sub', text: [item.className, item.subtitle, formatShortDate(item.at)].filter(Boolean).join(' · ') }),
                  item.body ? h('div', { style: { fontSize: '12px', color: 'var(--text-secondary)', marginTop: '3px' }, text: item.body }) : null,
                ])
              )),
        ]),
      ]),
    ]),
  ]);
}
