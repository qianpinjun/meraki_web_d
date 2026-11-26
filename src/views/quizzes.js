// Quizzes & Assessments — List, Interactive Timed Quiz Runner & Graded Answer Review

import { h, clear, icon } from '../utils/dom.js';
import { classColor, formatDateTime, formatPct, gradeTone } from '../utils/math.js';
import {
  store, classById, loadQuizQuestions, submitQuiz, loadAssessmentAnswers,
} from '../store/state.js';
import { openDrawer, toast } from './palette.js';

function openQuizRunner(assessment) {
  const cls = classById(assessment.class_id);
  const bodyWrap = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } }, [
    h('div', { class: 'callout info', text: 'Fetching questions via Meraki server function…' }),
  ]);

  let timerHandle = null;
  const selections = {};

  openDrawer({
    title: assessment.title,
    subtitle: `${cls?.name || assessment.classes?.name || 'Quiz'} · ${assessment.time_limit_minutes ? `${assessment.time_limit_minutes} min limit` : 'Untimed'}`,
    badge: h('span', { class: 'pill pill-accent', text: 'Quiz Runner' }),
    renderBody: (close) => {
      const cleanup = () => { if (timerHandle) clearInterval(timerHandle); };

      loadQuizQuestions(assessment.id)
        .then((questions) => {
          clear(bodyWrap);
          if (!questions.length) {
            bodyWrap.appendChild(h('div', { class: 'empty-state', text: 'No questions returned for this assessment.' }));
            return;
          }

          // Live countdown timer if timed
          if (assessment.time_limit_minutes) {
            let remainingSec = assessment.time_limit_minutes * 60;
            const clockEl = h('span', { class: 'pill pill-amber mono', text: `${assessment.time_limit_minutes}:00` });
            timerHandle = setInterval(() => {
              remainingSec = Math.max(0, remainingSec - 1);
              const m = Math.floor(remainingSec / 60);
              const s = String(remainingSec % 60).padStart(2, '0');
              clockEl.textContent = `${m}:${s}`;
              if (remainingSec === 0) cleanup();
            }, 1000);
            bodyWrap.appendChild(
              h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [
                h('span', { class: 'row-sub', text: assessment.instructions || 'Answer all questions below.' }),
                clockEl,
              ])
            );
          }

          const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
          const qCards = questions.map((q, idx) => {
            const optsWrap = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' } });
            function renderOpts() {
              clear(optsWrap);
              (q.options || []).forEach((optText, oIdx) => {
                optsWrap.appendChild(
                  h('button', {
                    type: 'button',
                    class: `quiz-option${selections[q.id] === oIdx ? ' selected' : ''}`,
                    onClick: () => {
                      selections[q.id] = oIdx;
                      renderOpts();
                    },
                  }, [
                    h('span', { class: 'quiz-letter', text: LETTERS[oIdx] || String(oIdx + 1) }),
                    h('span', { text: optText }),
                  ])
                );
              });
            }
            renderOpts();
            return h('div', { class: 'card', style: { padding: '16px' } }, [
              h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '4px' } }, [
                h('span', { class: 'pill', text: `Question ${q.position ?? idx + 1}` }),
                h('span', { class: 'mono', style: { fontSize: '12px', color: 'var(--text-muted)' }, text: `${q.points ?? 1} pt${q.points === 1 ? '' : 's'}` }),
              ]),
              h('div', { style: { fontSize: '14.5px', fontWeight: 550, marginTop: '6px' }, text: q.prompt }),
              optsWrap,
            ]);
          });

          qCards.forEach((c) => bodyWrap.appendChild(c));

          const submitBtn = h('button', {
            class: 'btn btn-primary btn-block',
            text: 'Submit Assessment for Grading',
            onClick: async () => {
              const payload = Object.entries(selections).map(([questionId, choice]) => ({ questionId, choice }));
              if (payload.length === 0) {
                toast('Select at least one answer before submitting', { type: 'warn' });
                return;
              }
              submitBtn.disabled = true;
              submitBtn.textContent = 'Grading…';
              try {
                const res = await submitQuiz(assessment, payload);
                cleanup();
                close();
                toast(
                  `Submitted! Auto-score: ${res.autoScore ?? '—'} / ${res.totalPoints ?? '—'}`,
                  { type: 'success', duration: 5500 }
                );
              } catch (err) {
                toast(err.message || 'Quiz submission failed', { type: 'error' });
                submitBtn.disabled = false;
                submitBtn.textContent = 'Submit Assessment for Grading';
              }
            },
          });

          bodyWrap.appendChild(submitBtn);
        })
        .catch((err) => {
          clear(bodyWrap);
          bodyWrap.appendChild(h('div', { class: 'callout warn', text: `Could not load quiz questions: ${err.message}` }));
        });

      return bodyWrap;
    },
  });
}

function openQuizReviewDrawer(assessment, sub) {
  const pct = sub.total_points > 0 ? (((sub.auto_score ?? 0) + (sub.manual_score ?? 0)) / sub.total_points) * 100 : null;
  const slot = h('div', { class: 'row-sub', text: 'Loading graded answers…' });

  openDrawer({
    title: assessment?.title || sub.assessments?.title || 'Graded Quiz',
    subtitle: `Submitted ${formatDateTime(sub.submitted_at)}`,
    badge: h('span', { class: `pill ${gradeTone(pct)}`, text: `${(sub.auto_score ?? 0) + (sub.manual_score ?? 0)} / ${sub.total_points} (${formatPct(pct, 0)})` }),
    renderBody: () => slot,
  });

  loadAssessmentAnswers(sub.id)
    .then((answers) => {
      clear(slot);
      if (!answers.length) {
        slot.appendChild(h('div', { class: 'empty-state', text: 'No individual answer rows recorded.' }));
        return;
      }
      const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
      slot.appendChild(
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } }, answers.map((a, i) =>
          h('div', { class: 'card', style: { padding: '14px' } }, [
            h('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: '6px' } }, [
              h('strong', { text: `Question ${i + 1}` }),
              h('span', {
                class: `pill ${a.is_correct ? 'pill-green' : 'pill-red'}`,
                text: `${a.is_correct ? 'Correct' : 'Incorrect'} · ${a.points_awarded ?? 0} pts`,
              }),
            ]),
            h('div', { class: 'row-sub', text: `Your choice: ${a.response?.choice != null ? LETTERS[a.response.choice] || a.response.choice : 'Unanswered'}` }),
            a.feedback ? h('div', { style: { marginTop: '6px', fontSize: '12.5px', color: 'var(--text-secondary)' }, text: a.feedback }) : null,
          ])
        ))
      );
    })
    .catch((err) => {
      clear(slot);
      slot.appendChild(h('div', { class: 'callout warn', text: err.message }));
    });
}

export function renderQuizzes() {
  return h('div', {}, [
    h('div', { class: 'page-head' }, [
      h('div', {}, [
        h('h1', { text: 'Quizzes & Assessments' }),
        h('p', { text: 'Take open assessments in the built-in runner or review your graded attempts.' }),
      ]),
    ]),

    store.assessments.length === 0
      ? h('div', { class: 'card empty-state' }, [h('strong', { text: 'No published quizzes' }), 'Published assessments from your classes will appear here.'])
      : h('div', { class: 'grid-2' }, store.assessments.map((q) => {
          const cls = classById(q.class_id);
          const sub = store.assessment_submissions.find((s) => s.assessment_id === q.id);
          const score = sub ? (sub.auto_score ?? 0) + (sub.manual_score ?? 0) : null;
          const pct = sub && sub.total_points > 0 ? (score / sub.total_points) * 100 : null;

          return h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, [
            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' } }, [
              h('div', {}, [
                h('div', { style: { display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '6px' } }, [
                  h('span', { class: 'dot', style: { background: classColor(cls) } }),
                  h('span', { class: 'row-sub', text: cls?.name || q.classes?.name || 'Class' }),
                ]),
                h('div', { style: { fontSize: '16.5px', fontWeight: 650 }, text: q.title }),
              ]),
              sub
                ? h('span', { class: `pill mono sensitive ${gradeTone(pct)}`, text: `${score}/${sub.total_points}` })
                : h('span', { class: 'pill pill-accent', text: 'Open' }),
            ]),
            h('p', { style: { margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }, text: q.instructions || 'No instructions.' }),
            h('div', { class: 'row-sub' }, [
              h('span', { text: q.time_limit_minutes ? `${q.time_limit_minutes} min` : 'Untimed' }),
              h('span', { text: '·' }),
              h('span', { text: `Due ${formatDateTime(q.due_at)}` }),
            ]),
            h('div', { style: { marginTop: 'auto', paddingTop: '8px', display: 'flex', justifyContent: 'flex-end' } }, [
              sub
                ? h('button', { class: 'btn', onClick: () => openQuizReviewDrawer(q, sub) }, [icon('eye', 14), 'Review Attempt'])
                : h('button', { class: 'btn btn-primary', onClick: () => openQuizRunner(q) }, [icon('quiz', 14), 'Start Quiz']),
            ]),
          ]);
        })),
  ]);
}
