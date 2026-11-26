// Assignments Workspace + Slide-Over Detail Drawer (Turn-In Composer, Auto-Drafts, Inline Annotations & Rubric Breakdown)

import { h, clear, icon } from '../utils/dom.js';
import {
  classColor, gradeTone, formatPct, relativeDueLabel, formatShortDate, formatDateTime, daysUntil,
} from '../utils/math.js';
import {
  store, classById, submissionForAssignment, gradeForAssignment,
  getLocalDraft, saveLocalDraft, submitAssignment, loadAnnotations, loadRubric, downloadFile,
} from '../store/state.js';
import { openDrawer, toast } from './palette.js';

function statusOf(asg) {
  const grade = gradeForAssignment(asg.id);
  const sub = submissionForAssignment(asg.id);
  if (grade && grade.points_earned != null) return { key: 'graded', label: 'Graded', tone: 'pill-green' };
  if (sub?.status === 'returned') return { key: 'returned', label: 'Returned', tone: 'pill-green' };
  if (sub?.status === 'submitted' || sub?.status === 'collected') return { key: 'submitted', label: 'Submitted', tone: 'pill-accent' };
  if (sub?.status === 'draft' || getLocalDraft(asg.id)) return { key: 'draft', label: 'Draft', tone: 'pill-violet' };
  const diff = daysUntil(asg.due_date);
  if (diff != null && diff < 0) {
    if (asg.submission_mode === 'online') return { key: 'missing', label: 'Unsubmitted', tone: 'pill-red' };
    return { key: 'past', label: asg.submission_mode === 'collected' ? 'Collected' : 'Past', tone: '' };
  }
  return { key: 'todo', label: 'To Do', tone: 'pill-amber' };
}

function renderAnnotatedText(body, annotations) {
  const container = h('div', { class: 'annotated-body' });
  if (!body) return container;
  if (!annotations || annotations.length === 0) {
    container.textContent = body;
    return container;
  }

  // Resolve spans by offset first, fallback to excerpt search (§3.8)
  const ranges = [];
  for (const ann of annotations) {
    let start = ann.start_offset;
    let end = ann.end_offset;
    if (start == null || end == null || body.slice(start, end) !== ann.excerpt) {
      const idx = ann.excerpt ? body.indexOf(ann.excerpt) : -1;
      if (idx >= 0) {
        start = idx;
        end = idx + ann.excerpt.length;
      } else {
        continue;
      }
    }
    ranges.push({ start, end, ann });
  }
  ranges.sort((a, b) => a.start - b.start);

  let cursor = 0;
  for (const { start, end, ann } of ranges) {
    if (start < cursor) continue;
    if (start > cursor) container.appendChild(document.createTextNode(body.slice(cursor, start)));
    const mark = h('span', { class: 'ann-mark', title: `${ann.mark_label || ann.mark_code}: ${ann.comment || ''}` }, [
      body.slice(start, end),
      h('span', { class: 'ann-glyph', text: ann.mark_symbol || ann.mark_code || '!' }),
    ]);
    container.appendChild(mark);
    cursor = end;
  }
  if (cursor < body.length) container.appendChild(document.createTextNode(body.slice(cursor)));
  return container;
}

function renderRubricSection(loaded) {
  if (!loaded || !loaded.rubric || !loaded.score) return null;
  const { rubric, score } = loaded;
  const selections = score.selections || {};
  const criteria = Array.isArray(rubric.criteria) ? rubric.criteria : [];
  if (criteria.length === 0) return null;

  return h('div', { class: 'card', style: { padding: '16px' } }, [
    h('div', { class: 'card-head' }, [
      h('div', { class: 'card-title', text: rubric.title || 'Rubric Breakdown' }),
      h('span', { class: 'pill pill-green mono sensitive', text: `${score.points_earned ?? '—'} / ${rubric.total_points}` }),
    ]),
    h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, criteria.map((c) => {
      const picked = Number(selections[c.id]);
      const weight = Number(c.weight) || 1;
      const top = (c.levels || []).reduce((m, l) => Math.max(m, Number(l.maxPoints ?? l.points ?? 0)), 0);
      const earned = Number.isFinite(picked) ? picked * weight : null;
      const possible = top * weight;
      const pct = earned != null && possible > 0 ? (earned / possible) * 100 : 0;
      const matched = (c.levels || []).find((l) => picked >= Number(l.points) && picked <= Number(l.maxPoints ?? l.points));
      return h('div', {}, [
        h('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px' } }, [
          h('strong', { text: c.title }),
          h('span', { class: 'mono sensitive', text: earned != null ? `${earned}/${possible}` : '—' }),
        ]),
        h('div', { class: 'progress-track', style: { marginBottom: '4px' } }, [
          h('div', { class: 'progress-fill', style: { width: `${Math.min(100, pct)}%` } }),
        ]),
        matched
          ? h('div', { class: 'row-sub' }, [
              h('span', { class: `pill ${gradeTone(pct)}`, text: matched.label }),
              matched.descriptor ? h('span', { text: matched.descriptor }) : null,
            ])
          : null,
      ]);
    })),
    score.comment ? h('div', { class: 'callout info', style: { marginTop: '12px' }, text: score.comment }) : null,
  ]);
}

export function openAssignmentDrawer(asg) {
  const cls = classById(asg.class_id);
  const sub = submissionForAssignment(asg.id);
  const grade = gradeForAssignment(asg.id);
  const st = statusOf(asg);
  const localDraft = getLocalDraft(asg.id);
  const isReturned = sub?.status === 'returned';

  let selectedFile = null;
  let busy = false;

  const annotationsSlot = h('div', {});
  const rubricSlot = h('div', {});

  const textarea = h('textarea', {
    class: 'textarea',
    placeholder: 'Write your response here — automatically saved locally as you type…',
    value: localDraft?.body ?? sub?.body ?? '',
    disabled: isReturned,
  });

  const draftHint = h('div', {
    style: { fontSize: '11.5px', color: 'var(--text-muted)' },
    text: localDraft ? `Local draft saved ${formatDateTime(localDraft.savedAt)}` : 'Drafts auto-save locally in your browser',
  });

  textarea.addEventListener('input', () => {
    saveLocalDraft(asg.id, textarea.value);
    draftHint.textContent = 'Local draft saved just now';
  });

  const fileLabel = h('div', {
    style: { fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '6px' },
    text: sub?.file_uploads ? `Current file: ${sub.file_uploads.file_name}` : 'Drop a file here or click to attach (PDF, DOCX, ZIP, image)',
  });

  const fileInput = h('input', { type: 'file', style: { display: 'none' } });
  fileInput.addEventListener('change', () => {
    selectedFile = fileInput.files?.[0] || null;
    fileLabel.textContent = selectedFile ? `Ready to upload: ${selectedFile.name}` : fileLabel.textContent;
  });

  const dropzone = h('div', {
    class: 'dropzone',
    onClick: () => !isReturned && fileInput.click(),
    onDragover: (e) => { e.preventDefault(); dropzone.classList.add('dragover'); },
    onDragleave: () => dropzone.classList.remove('dragover'),
    onDrop: (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      if (isReturned) return;
      selectedFile = e.dataTransfer?.files?.[0] || null;
      if (selectedFile) fileLabel.textContent = `Ready to upload: ${selectedFile.name}`;
    },
  }, [icon('upload', 18), fileLabel, fileInput]);

  openDrawer({
    title: asg.title,
    subtitle: `${cls?.name || 'Class'} · ${asg.category} · ${asg.points_possible} pts · Due ${formatShortDate(asg.due_date)}`,
    badge: h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } }, [
      h('span', { class: `pill ${st.tone}`, text: st.label }),
      h('span', { class: 'pill', text: asg.submission_mode || 'online' }),
      sub?.is_late ? h('span', { class: 'pill pill-red', text: 'Late' }) : null,
    ]),
    renderBody: (close) => {
      const sections = [];

      // Grade summary card if graded
      if (grade) {
        const pct = asg.points_possible > 0 && grade.points_earned != null ? (grade.points_earned / asg.points_possible) * 100 : null;
        sections.push(
          h('div', { class: 'card', style: { padding: '16px', background: 'var(--bg-subtle)' } }, [
            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [
              h('div', {}, [
                h('div', { style: { fontSize: '12px', color: 'var(--text-muted)' }, text: 'Grade Received' }),
                h('div', { class: 'serif sensitive', style: { fontSize: '32px', lineHeight: '1.1' }, text: `${grade.points_earned ?? '—'} / ${asg.points_possible} (${formatPct(pct, 1)})` }),
              ]),
              h('span', { class: `pill ${gradeTone(pct)}`, text: formatShortDate(grade.updated_at) }),
            ]),
            grade.comment ? h('div', { style: { marginTop: '10px', fontSize: '13px', color: 'var(--text-secondary)' }, text: `Teacher comment: “${grade.comment}”` }) : null,
          ])
        );
      }

      // Instructions
      sections.push(
        h('div', {}, [
          h('div', { class: 'card-title', style: { marginBottom: '6px' }, text: 'Instructions' }),
          h('div', { style: { fontSize: '13.5px', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }, text: asg.description || 'No description provided.' }),
        ])
      );

      // Async rubric & inline annotations slots
      sections.push(rubricSlot);
      sections.push(annotationsSlot);

      // Submission composer (for online assignments)
      if (asg.submission_mode === 'online' || sub) {
        const submitBtn = h('button', {
          class: 'btn btn-primary',
          disabled: isReturned,
          onClick: async () => {
            if (busy || isReturned) return;
            busy = true;
            submitBtn.disabled = true;
            submitBtn.textContent = 'Submitting…';
            try {
              await submitAssignment(asg, { body: textarea.value.trim(), file: selectedFile, status: 'submitted' });
              toast('Assignment turned in!', { type: 'success' });
              close();
            } catch (err) {
              toast(err.message || 'Submission failed', { type: 'error' });
              busy = false;
              submitBtn.disabled = false;
              submitBtn.textContent = sub ? 'Resubmit Work' : 'Turn In';
            }
          },
          text: sub?.status === 'submitted' ? 'Resubmit Work' : 'Turn In',
        });

        const draftBtn = h('button', {
          class: 'btn',
          disabled: isReturned,
          onClick: async () => {
            if (busy || isReturned) return;
            busy = true;
            draftBtn.disabled = true;
            try {
              await submitAssignment(asg, { body: textarea.value.trim(), file: selectedFile, status: 'draft' });
              toast('Cloud draft saved to Meraki', { type: 'info' });
              close();
            } catch (err) {
              toast(err.message || 'Could not sync draft', { type: 'error' });
              busy = false;
              draftBtn.disabled = false;
            }
          },
          text: 'Save Cloud Draft',
        });

        sections.push(
          h('div', { class: 'card', style: { padding: '16px' } }, [
            h('div', { class: 'card-head' }, [
              h('div', { class: 'card-title' }, [icon('upload', 15), isReturned ? 'Returned Submission (Locked)' : 'Your Submission']),
              sub?.file_uploads
                ? h('button', {
                    class: 'btn btn-sm',
                    onClick: () => downloadFile(sub.file_uploads).catch((e) => toast(e.message, { type: 'error' })),
                  }, [icon('download', 13), sub.file_uploads.file_name])
                : null,
            ]),
            isReturned
              ? h('div', { class: 'callout info', style: { marginBottom: '12px' }, text: 'This submission was returned by your teacher and is locked from edits.' })
              : null,
            sub?.teacher_note ? h('div', { class: 'callout', style: { marginBottom: '12px' }, text: `Teacher note: ${sub.teacher_note}` }) : null,
            h('div', { class: 'field' }, [textarea, draftHint]),
            !isReturned ? h('div', { class: 'field' }, [dropzone]) : null,
            !isReturned
              ? h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' } }, [draftBtn, submitBtn])
              : null,
          ])
        );
      }

      return sections;
    },
  });

  // Lazy-load inline teacher annotations
  if (sub?.id) {
    loadAnnotations(sub.id).then((anns) => {
      if (!anns || anns.length === 0) return;
      clear(annotationsSlot);
      annotationsSlot.appendChild(
        h('div', { class: 'card', style: { padding: '16px' } }, [
          h('div', { class: 'card-head' }, [
            h('div', { class: 'card-title' }, [`Inline marks (${anns.length})`]),
          ]),
          sub.body ? renderAnnotatedText(sub.body, anns) : null,
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px' } }, anns.map((a) =>
            h('div', { class: 'callout warn' }, [
              h('span', { class: 'ann-glyph', style: { marginLeft: 0 }, text: a.mark_symbol || a.mark_code }),
              h('div', {}, [
                h('strong', { text: `${a.mark_label || a.mark_code} — “${a.excerpt}”` }),
                a.comment ? h('div', { style: { fontSize: '12.5px', marginTop: '2px' }, text: a.comment }) : null,
              ]),
            ])
          )),
        ])
      );
    }).catch(() => {});
  }

  // Lazy-load rubric breakdown
  if (asg.rubric_id) {
    loadRubric(asg).then((loaded) => {
      const node = renderRubricSection(loaded);
      if (node) {
        clear(rubricSlot);
        rubricSlot.appendChild(node);
      }
    }).catch(() => {});
  }
}

export function renderAssignments() {
  let statusFilter = 'all';
  let classFilter = 'all';
  let query = '';

  const root = h('div', {});
  const listContainer = h('div', { class: 'card', style: { padding: '8px 10px' } });

  function renderList() {
    clear(listContainer);
    const filtered = store.assignments.filter((a) => {
      if (classFilter !== 'all' && a.class_id !== classFilter) return false;
      const st = statusOf(a).key;
      if (statusFilter === 'todo' && !['todo', 'draft', 'missing'].includes(st)) return false;
      if (statusFilter === 'submitted' && !['submitted', 'returned'].includes(st)) return false;
      if (statusFilter === 'graded' && st !== 'graded') return false;
      if (query && !`${a.title} ${a.category} ${classById(a.class_id)?.name || ''}`.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });

    if (filtered.length === 0) {
      listContainer.appendChild(
        h('div', { class: 'empty-state' }, [
          h('strong', { text: 'No matching assignments' }),
          'Try switching the filter or clearing your search.',
        ])
      );
      return;
    }

    const stack = h('div', { class: 'list-stack' }, filtered.map((asg) => {
      const cls = classById(asg.class_id);
      const st = statusOf(asg);
      const grade = gradeForAssignment(asg.id);
      const sub = submissionForAssignment(asg.id);
      return h('div', { class: 'list-row clickable', onClick: () => openAssignmentDrawer(asg) }, [
        h('div', { class: 'row-main' }, [
          h('div', { class: 'row-title' }, [
            h('span', { class: 'dot', style: { background: classColor(cls) } }),
            h('span', { text: asg.title }),
            asg.rubric_id ? h('span', { class: 'pill', text: 'Rubric' }) : null,
            sub?.file_uploads ? h('span', { class: 'pill', text: 'File' }) : null,
          ]),
          h('div', { class: 'row-sub' }, [
            h('span', { text: cls?.name || 'Class' }),
            h('span', { text: '·' }),
            h('span', { text: asg.category }),
            h('span', { text: '·' }),
            h('span', { text: `${asg.points_possible} pts` }),
            h('span', { text: '·' }),
            h('span', { text: relativeDueLabel(asg.due_date) }),
          ]),
        ]),
        h('div', { class: 'row-right' }, [
          grade && grade.points_earned != null
            ? h('span', { class: 'mono sensitive', style: { fontWeight: 600, fontSize: '13px' }, text: `${grade.points_earned}/${asg.points_possible}` })
            : null,
          h('span', { class: `pill ${st.tone}`, text: st.label }),
        ]),
      ]);
    }));

    listContainer.appendChild(stack);
  }

  const tabs = [
    { id: 'all', label: 'All' },
    { id: 'todo', label: 'Active & Drafts' },
    { id: 'submitted', label: 'Submitted' },
    { id: 'graded', label: 'Graded' },
  ];

  const segWrap = h('div', { class: 'segmented' });
  function renderSeg() {
    clear(segWrap);
    for (const tab of tabs) {
      segWrap.appendChild(
        h('button', {
          class: `seg-btn${statusFilter === tab.id ? ' active' : ''}`,
          text: tab.label,
          onClick: () => {
            statusFilter = tab.id;
            renderSeg();
            renderList();
          },
        })
      );
    }
  }
  renderSeg();

  const classSelect = h('select', {
    class: 'select',
    style: { width: 'auto', minWidth: '180px', height: '36px', padding: '0 12px' },
    onChange: (e) => {
      classFilter = e.target.value;
      renderList();
    },
  }, [
    h('option', { value: 'all', text: 'All classes' }),
    ...store.classes.map((c) => h('option', { value: c.id, text: c.name })),
  ]);

  const searchInput = h('input', {
    class: 'input',
    style: { width: '220px', height: '36px', padding: '0 12px' },
    placeholder: 'Filter assignments…',
    onInput: (e) => {
      query = e.target.value;
      renderList();
    },
  });

  root.appendChild(
    h('div', { class: 'page-head' }, [
      h('div', {}, [
        h('h1', { text: 'Assignments' }),
        h('p', { text: 'Click any assignment to view feedback, inline marks, rubric scores, or turn in work.' }),
      ]),
    ])
  );
  root.appendChild(
    h('div', { class: 'filter-bar' }, [
      segWrap,
      h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, [classSelect, searchInput]),
    ])
  );
  root.appendChild(listContainer);

  renderList();
  return root;
}
