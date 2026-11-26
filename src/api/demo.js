// Rich Offline Demo Dataset ("Joshua W." — matching MERAKI_API.md §0.4)
// Allows exploring every screen, interaction, What-If grade, Quiz Runner, Annotations,
// Rubrics, Calendar, Messages, Portfolio & Check-ins with zero network calls.

import { localDateStr } from '../utils/math.js';

function offsetDay(deltaDays) {
  const d = new Date();
  d.setDate(d.getDate() + deltaDays);
  return localDateStr(d);
}

function offsetIso(deltaDays, hour = 15) {
  const d = new Date();
  d.setDate(d.getDate() + deltaDays);
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
}

export function createDemoSnapshot() {
  const USER_ID = '0a5a2f19-5c17-5e18-a3fe-bf8e9d8396d8';
  const STUDENT_ID = 'a0057f39-003e-5d0a-b6f8-3366077ec9d5';

  const T_HARRY = 'aa728ace-a952-5584-b900-caf6f4d8ef6e';
  const T_LEONARD = 'c3f1b8d2-6a4e-5b07-9d2c-1e8f0a7b4c55';
  const T_CLAIRE = 'd4e1f710-2a19-5102-8841-91c2a0b4e312';
  const T_MARCUS = 'e5a28901-7c33-5390-b122-40f9c8d1a220';
  const T_ADMIN = '88c4b193-a993-4029-bd8f-629fb68143aa';

  const C_CALC = '626fbb6f-a779-5732-a894-ec22698d5778';
  const C_PHYS = '34d653da-8e5a-532d-8d48-5faef810524f';
  const C_LIT  = '91c8e402-119b-57fa-9c10-2093ab55c118';
  const C_CS   = '77a01bd4-4c88-50e1-a214-88e1c4b7f003';
  const C_HIST = '55b20fc8-9f12-54c3-8e90-1142db90e201';

  const classes = [
    { id: C_CALC, name: 'AP Calculus BC', subject: 'Math', period: 1, room: '118', term: 'Fall 2026', teacher_id: T_HARRY, teacher_name: 'Harry Y.', weights: { homework: 20, quizzes: 30, tests: 50 }, grade_level: 11, timezone: 'America/Chicago' },
    { id: C_PHYS, name: 'AP Physics 1', subject: 'Science', period: 2, room: '204', term: 'Fall 2026', teacher_id: T_LEONARD, teacher_name: 'Leonard C.', weights: { labs: 30, homework: 20, exams: 50 }, grade_level: 11, timezone: 'America/Chicago' },
    { id: C_LIT,  name: 'World Literature', subject: 'English', period: 4, room: '309', term: 'Fall 2026', teacher_id: T_CLAIRE, teacher_name: 'Claire M.', weights: { essays: 45, seminars: 25, reading: 30 }, grade_level: 11, timezone: 'America/Chicago' },
    { id: C_CS,   name: 'AP Computer Science A', subject: 'Computer Science', period: 5, room: 'Lab B', term: 'Fall 2026', teacher_id: T_MARCUS, teacher_name: 'Marcus K.', weights: { projects: 50, quizzes: 20, labs: 30 }, grade_level: 11, timezone: 'America/Chicago' },
    { id: C_HIST, name: 'Modern World History', subject: 'History', period: 6, room: '215', term: 'Fall 2026', teacher_id: T_CLAIRE, teacher_name: 'Claire M.', weights: { essays: 40, homework: 25, tests: 35 }, grade_level: 11, timezone: 'America/Chicago' },
  ];

  const assignments = [
    { id: 'asg-1', class_id: C_CALC, title: 'Problem Set 4: Related Rates', category: 'homework', due_date: offsetDay(1), points_possible: 20, description: 'Complete problems 1–12 in Chapter 4.3. Show all implicit differentiation steps clearly and attach a PDF scan or type your work below.', submission_mode: 'online', rubric_id: null, created_at: offsetIso(-5), status: 'published' },
    { id: 'asg-2', class_id: C_CALC, title: 'Worksheet 2: Chain Rule', category: 'homework', due_date: offsetDay(-6), points_possible: 20, description: 'Practice applying the chain rule to composite trigonometric and exponential functions.', submission_mode: 'online', rubric_id: null, created_at: offsetIso(-12), status: 'published' },
    { id: 'asg-3', class_id: C_CALC, title: 'Unit 2 Exam: Differentiation', category: 'tests', due_date: offsetDay(-10), points_possible: 100, description: 'In-class unit exam covering limits, continuity, product/quotient/chain rules, and implicit differentiation.', submission_mode: 'collected', rubric_id: null, created_at: offsetIso(-16), status: 'published' },
    { id: 'asg-4', class_id: C_CALC, title: 'Quiz 2: Implicit Differentiation', category: 'quizzes', due_date: offsetDay(-14), points_possible: 25, description: '20-minute timed check on implicit curves and tangent lines.', submission_mode: 'other', rubric_id: null, created_at: offsetIso(-18), status: 'published' },
    { id: 'asg-5', class_id: C_PHYS, title: 'Lab 3: Projectile Motion Video Analysis', category: 'labs', due_date: offsetDay(2), points_possible: 40, description: 'Upload your Tracker CSV data and write a 1-page error analysis comparing theoretical vs. measured horizontal range.', submission_mode: 'online', rubric_id: 'rub-phys-lab', created_at: offsetIso(-4), status: 'published' },
    { id: 'asg-6', class_id: C_PHYS, title: 'Kinematics Problem Packet', category: 'homework', due_date: offsetDay(-8), points_possible: 30, description: '2D kinematics vector decomposition practice.', submission_mode: 'online', rubric_id: null, created_at: offsetIso(-14), status: 'published' },
    { id: 'asg-7', class_id: C_PHYS, title: 'Unit 1 Exam: Kinematics & Forces', category: 'exams', due_date: offsetDay(-15), points_possible: 100, description: 'Free-body diagrams, Newton’s laws, and inclined planes.', submission_mode: 'collected', rubric_id: null, created_at: offsetIso(-20), status: 'published' },
    { id: 'asg-8', class_id: C_LIT,  title: 'Close Reading Essay: Borges & Labyrinths', category: 'essays', due_date: offsetDay(-3), points_possible: 50, description: '1,200-word analytical essay examining narrative framing in "The Garden of Forking Paths." Graded with the Analytical Essay Rubric.', submission_mode: 'online', rubric_id: 'rub-lit-essay', created_at: offsetIso(-14), status: 'published' },
    { id: 'asg-9', class_id: C_LIT,  title: 'Socratic Seminar Prep: Kafka', category: 'seminars', due_date: offsetDay(4), points_possible: 20, description: 'Bring 3 text-anchored questions and two annotated passages.', submission_mode: 'online', rubric_id: null, created_at: offsetIso(-2), status: 'published' },
    { id: 'asg-10', class_id: C_CS,  title: 'Project 2: Huffman Compression Tree', category: 'projects', due_date: offsetDay(3), points_possible: 60, description: 'Implement a priority-queue-backed Huffman encoder/decoder with bit-level serialization tests.', submission_mode: 'online', rubric_id: null, created_at: offsetIso(-7), status: 'published' },
    { id: 'asg-11', class_id: C_CS,  title: 'Lab 4: Recursive Backtracking Maze', category: 'labs', due_date: offsetDay(-5), points_possible: 30, description: 'Solve an N×N grid maze and return the shortest path.', submission_mode: 'online', rubric_id: null, created_at: offsetIso(-11), status: 'published' },
    { id: 'asg-12', class_id: C_HIST, title: 'Primary Source DBQ: Industrial Revolution', category: 'essays', due_date: offsetDay(-7), points_possible: 40, description: 'Synthesize at least 5 of the 7 provided parliamentary records.', submission_mode: 'online', rubric_id: null, created_at: offsetIso(-14), status: 'published' },
    { id: 'asg-13', class_id: C_HIST, title: 'Reading Check: Treaty of Westphalia', category: 'homework', due_date: offsetDay(0), points_possible: 15, description: 'Short 3-paragraph synthesis due tonight.', submission_mode: 'online', rubric_id: null, created_at: offsetIso(-3), status: 'published' },
  ];

  const grades = [
    { id: 'grd-1', assignment_id: 'asg-2', student_id: STUDENT_ID, points_earned: 18, comment: 'Nice work on #7 — watch your signs on #4.', updated_at: offsetIso(-4, 19), is_draft: false, posted_at: null, assignments: { title: 'Worksheet 2: Chain Rule', points_possible: 20, due_date: offsetDay(-6), class_id: C_CALC } },
    { id: 'grd-2', assignment_id: 'asg-3', student_id: STUDENT_ID, points_earned: 94, comment: 'Clean algebraic setup throughout the free-response section.', updated_at: offsetIso(-8, 16), is_draft: false, posted_at: null, assignments: { title: 'Unit 2 Exam: Differentiation', points_possible: 100, due_date: offsetDay(-10), class_id: C_CALC } },
    { id: 'grd-3', assignment_id: 'asg-4', student_id: STUDENT_ID, points_earned: 23, comment: 'Minor arithmetic slip on Q5.', updated_at: offsetIso(-12, 14), is_draft: false, posted_at: null, assignments: { title: 'Quiz 2: Implicit Differentiation', points_possible: 25, due_date: offsetDay(-14), class_id: C_CALC } },
    { id: 'grd-4', assignment_id: 'asg-6', student_id: STUDENT_ID, points_earned: 27, comment: 'Great vector diagrams!', updated_at: offsetIso(-6, 17), is_draft: false, posted_at: null, assignments: { title: 'Kinematics Problem Packet', points_possible: 30, due_date: offsetDay(-8), class_id: C_PHYS } },
    { id: 'grd-5', assignment_id: 'asg-7', student_id: STUDENT_ID, points_earned: 88, comment: 'Strong conceptual reasoning; double-check friction direction on #9.', updated_at: offsetIso(-13, 18), is_draft: false, posted_at: null, assignments: { title: 'Unit 1 Exam: Kinematics & Forces', points_possible: 100, due_date: offsetDay(-15), class_id: C_PHYS } },
    { id: 'grd-6', assignment_id: 'asg-8', student_id: STUDENT_ID, points_earned: 46, comment: 'Compelling thesis and crisp textual evidence. Tighten transitions in paragraph 3.', updated_at: offsetIso(-1, 20), is_draft: false, posted_at: null, assignments: { title: 'Close Reading Essay: Borges & Labyrinths', points_possible: 50, due_date: offsetDay(-3), class_id: C_LIT } },
    { id: 'grd-7', assignment_id: 'asg-11', student_id: STUDENT_ID, points_earned: 30, comment: 'Zero edge-case failures, clean O(V+E) BFS solution.', updated_at: offsetIso(-3, 15), is_draft: false, posted_at: null, assignments: { title: 'Lab 4: Recursive Backtracking Maze', points_possible: 30, due_date: offsetDay(-5), class_id: C_CS } },
    { id: 'grd-8', assignment_id: 'asg-12', student_id: STUDENT_ID, points_earned: 35, comment: 'Solid sourcing; expand on the counter-perspective in doc 6.', updated_at: offsetIso(-5, 16), is_draft: false, posted_at: null, assignments: { title: 'Primary Source DBQ: Industrial Revolution', points_possible: 40, due_date: offsetDay(-7), class_id: C_HIST } },
  ];

  const assignment_submissions = [
    {
      id: 'sub-asg-2',
      assignment_id: 'asg-2',
      student_id: STUDENT_ID,
      status: 'returned',
      submitted_at: offsetIso(-6, 21),
      body: 'Problem 4: d/dx [cos(3x²)] = -sin(3x²) * (6x) = -12x * sin(3x²).\n\nProblem 7: Using the chain rule twice on ln(sec(2x) + tan(2x)) simplifies cleanly to 2 sec(2x).',
      teacher_note: 'Reviewed and returned — see inline mark on Problem 4.',
      file_upload_id: 'file-1',
      is_late: false,
      file_uploads: { id: 'file-1', file_name: 'worksheet2-joshua.pdf', storage_path: 'assignments/asg-2/student/worksheet2-joshua.pdf' },
    },
    {
      id: 'sub-asg-8',
      assignment_id: 'asg-8',
      student_id: STUDENT_ID,
      status: 'returned',
      submitted_at: offsetIso(-3, 22),
      body: 'In Jorge Luis Borges’s "The Garden of Forking Paths," time ceases to flow as a single corridor and instead fractures into an infinite lattice of coexisting outcomes. By framing Yu Tsun’s espionage confession inside a dry historical footnote, Borges forces the reader to weigh linear causality against branching possibility.',
      teacher_note: 'Excellent close reading. See rubric breakdown below.',
      file_upload_id: null,
      is_late: false,
      file_uploads: null,
    },
    {
      id: 'sub-asg-1',
      assignment_id: 'asg-1',
      student_id: STUDENT_ID,
      status: 'draft',
      submitted_at: offsetIso(0, 11),
      body: 'Draft notes:\n#1: V = (4/3)πr³, dV/dt = 4πr² dr/dt.\n#2: Ladder problem — x² + y² = 25, dx/dt = 1.5 ft/s...',
      teacher_note: null,
      file_upload_id: null,
      is_late: false,
      file_uploads: null,
    },
  ];

  const annotationsBySubmission = {
    'sub-asg-2': [
      { id: 'ann-1', submission_id: 'sub-asg-2', mark_code: 'sign', mark_symbol: '±', mark_label: 'Algebra slip', excerpt: '= -12x', start_offset: 47, end_offset: 53, comment: 'Should be -6x, not -12x — derivative of 3x² is 6x.', created_at: offsetIso(-4, 19) },
      { id: 'ann-2', submission_id: 'sub-asg-2', mark_code: 'nice', mark_symbol: '★', mark_label: 'Clean step', excerpt: '2 sec(2x)', start_offset: 150, end_offset: 159, comment: 'Spot-on simplification!', created_at: offsetIso(-4, 19) },
    ],
    'sub-asg-8': [
      { id: 'ann-3', submission_id: 'sub-asg-8', mark_code: 'thesis', mark_symbol: '✓', mark_label: 'Strong claim', excerpt: 'infinite lattice of coexisting outcomes', start_offset: 109, end_offset: 148, comment: 'Sharp phrasing that anchors the whole essay.', created_at: offsetIso(-1, 20) },
    ],
  };

  const rubricsByAssignment = {
    'asg-8': {
      rubric: {
        id: 'rub-lit-essay',
        title: 'Analytical Essay Rubric',
        total_points: 50,
        criteria: [
          { id: 'c1', title: 'Thesis & Argumentative Depth', weight: 1, levels: [{ label: 'Exemplary', points: 14, maxPoints: 15, descriptor: 'Original, nuanced claim sustained throughout.' }, { label: 'Proficient', points: 11, maxPoints: 13, descriptor: 'Clear claim with minor scope gaps.' }] },
          { id: 'c2', title: 'Textual Evidence & Close Reading', weight: 1, levels: [{ label: 'Exemplary', points: 14, maxPoints: 15, descriptor: 'Seamless integration of apt quotations.' }, { label: 'Proficient', points: 11, maxPoints: 13, descriptor: 'Relevant quotes with adequate analysis.' }] },
          { id: 'c3', title: 'Structure & Transitions', weight: 1, levels: [{ label: 'Exemplary', points: 9, maxPoints: 10, descriptor: 'Cohesive progression between paragraphs.' }, { label: 'Proficient', points: 7, maxPoints: 8, descriptor: 'Logical order; occasional abrupt shifts.' }] },
          { id: 'c4', title: 'Prose Style & Mechanics', weight: 1, levels: [{ label: 'Exemplary', points: 9, maxPoints: 10, descriptor: 'Crisp, varied, virtually error-free prose.' }] },
        ],
      },
      score: {
        selections: { c1: 15, c2: 14, c3: 8, c4: 9 },
        points_earned: 46,
        comment: 'Tighten the bridge into paragraph 3 and this is an A+ paper.',
      },
    },
  };

  const assessments = [
    { id: 'quiz-open-1', class_id: C_CALC, title: 'Quiz 3: Related Rates & Optimization', kind: 'quiz', instructions: '20 minutes · 4 multiple-choice questions · Instant auto-grading in Demo Mode.', due_at: offsetIso(2, 23), available_from: offsetIso(-1, 8), closes_at: offsetIso(2, 23), time_limit_minutes: 20, published: true, grammar_check_enabled: false, assignment_id: null, classes: { name: 'AP Calculus BC' } },
    { id: 'quiz-done-1', class_id: C_CS, title: 'Checkpoint Quiz: Big-O & Recursion', kind: 'quiz', instructions: '15 minutes · Covers recurrence relations and sorting bounds.', due_at: offsetIso(-4, 23), available_from: offsetIso(-6, 8), closes_at: offsetIso(-4, 23), time_limit_minutes: 15, published: true, grammar_check_enabled: false, assignment_id: null, classes: { name: 'AP Computer Science A' } },
  ];

  const quizQuestionsByAssessment = {
    'quiz-open-1': [
      { id: 'q1', position: 1, prompt: 'If y = x³ and dx/dt = 2, find dy/dt when x = 3.', points: 3, options: ['18', '27', '54', '6'], correctIndex: 2 },
      { id: 'q2', position: 2, prompt: 'A circle’s radius grows at 3 cm/s. How fast is its area changing when r = 5 cm?', points: 3, options: ['15π cm²/s', '30π cm²/s', '25π cm²/s', '10π cm²/s'], correctIndex: 1 },
      { id: 'q3', position: 3, prompt: 'At a local maximum of a differentiable function f(x), which must hold?', points: 2, options: ['f′(x) = 0', 'f″(x) > 0', 'f(x) > 0', 'f′(x) > 0'], correctIndex: 0 },
      { id: 'q4', position: 4, prompt: 'For x² + y² = 25, what is dy/dx at the point (3, 4)?', points: 2, options: ['3/4', '-3/4', '-4/3', '4/3'], correctIndex: 1 },
    ],
    'quiz-done-1': [
      { id: 'qc1', position: 1, prompt: 'What is the worst-case time complexity of Merge Sort?', points: 5, options: ['O(n)', 'O(n log n)', 'O(n²)', 'O(log n)'], correctIndex: 1 },
      { id: 'qc2', position: 2, prompt: 'Which data structure backs Breadth-First Search (BFS)?', points: 5, options: ['Stack', 'Queue', 'Min-Heap', 'Trie'], correctIndex: 1 },
    ],
  };

  const assessment_submissions = [
    { id: 'asub-1', assessment_id: 'quiz-done-1', auto_score: 10, manual_score: null, total_points: 10, status: 'graded', submitted_at: offsetIso(-5, 14), is_late: false, late_accepted: false, assessments: { title: 'Checkpoint Quiz: Big-O & Recursion', class_id: C_CS, time_limit_minutes: 15 } },
  ];

  const assessmentAnswersBySub = {
    'asub-1': [
      { id: 'aa-1', question_id: 'qc1', response: { choice: 1 }, is_correct: true, points_awarded: 5, feedback: 'Correct — splits log n times with O(n) merge per level.', created_at: offsetIso(-5, 14) },
      { id: 'aa-2', question_id: 'qc2', response: { choice: 1 }, is_correct: true, points_awarded: 5, feedback: 'FIFO queue guarantees level-order traversal.', created_at: offsetIso(-5, 14) },
    ],
  };

  const attendance = [
    { id: 'att-1', date: offsetDay(0), status: 'present', note: null, class_id: C_CALC },
    { id: 'att-2', date: offsetDay(0), status: 'present', note: null, class_id: C_PHYS },
    { id: 'att-3', date: offsetDay(-1), status: 'present', note: null, class_id: C_CALC },
    { id: 'att-4', date: offsetDay(-1), status: 'tardy', note: 'Arrived 4 minutes after bell', class_id: C_LIT },
    { id: 'att-5', date: offsetDay(-2), status: 'present', note: null, class_id: C_CS },
    { id: 'att-6', date: offsetDay(-3), status: 'present', note: null, class_id: C_HIST },
    { id: 'att-7', date: offsetDay(-4), status: 'present', note: null, class_id: C_CALC },
    { id: 'att-8', date: offsetDay(-5), status: 'absent', note: 'Excused — medical appointment', class_id: C_PHYS },
    { id: 'att-9', date: offsetDay(-6), status: 'present', note: null, class_id: C_CS },
    { id: 'att-10', date: offsetDay(-7), status: 'present', note: null, class_id: C_CALC },
  ];

  const calendar_events = [
    { id: 'ev-1', title: 'PSAT / NMSQT (Juniors)', description: 'Bring two #2 pencils and an approved graphing calculator.', event_date: offsetDay(5), start_time: '08:00:00', end_time: '11:30:00', location: 'Gymnasium', category: 'exam', color: '#3b5bdb', audience: 'everyone', grade_level: 11 },
    { id: 'ev-2', title: 'Robotics Club Open Lab', description: 'Autonomous path tuning and chassis check.', event_date: offsetDay(1), start_time: '15:30:00', end_time: '17:00:00', location: 'Maker Lab', category: 'club', color: '#0f9d6e', audience: 'everyone', grade_level: null },
    { id: 'ev-3', title: 'Fall Science Symposium', description: 'Junior physics & chemistry poster session.', event_date: offsetDay(9), start_time: '13:00:00', end_time: '15:00:00', location: 'Atrium', category: 'event', color: '#7c3aed', audience: 'everyone', grade_level: 11 },
  ];

  const announcements = [
    { id: 'annc-1', title: 'Midterm Schedule & Room Assignments Posted', body: 'Room assignments for upcoming midterms are posted outside the academic office and uploaded in the Files tab. Please confirm any AP testing accommodations by Friday.', created_at: offsetIso(-1, 10), audience: 'everyone', author_id: T_ADMIN },
    { id: 'annc-2', title: 'AP Calculus BC — Extra Review Session Thursday', body: 'I will hold an optional 45-minute related rates and optimization clinic in Room 118 right after 6th period on Thursday.', created_at: offsetIso(-2, 15), audience: 'class', author_id: T_HARRY },
    { id: 'annc-3', title: 'Physics Lab Safety Sign-Off', body: 'Remember to bring closed-toe shoes for Lab 3 projectile launcher runs tomorrow.', created_at: offsetIso(-4, 9), audience: 'class', author_id: T_LEONARD },
  ];

  const discussions = [
    { id: 'disc-1', class_id: C_CALC, title: 'Is calculus "discovered" or "invented"?', prompt: 'Take a clear philosophical stance and anchor it with one theorem or historical episode from this unit (Newton vs. Leibniz).', due_date: offsetDay(3), due_at: null, required_replies: 2, graded: true, points_possible: 10, closed: false, classes: { name: 'AP Calculus BC' }, created_at: offsetIso(-3, 12) },
    { id: 'disc-2', class_id: C_LIT, title: 'Unreliable Narrators Across Cultures', prompt: 'Compare how Borges and Kafka use bureaucratic or archival tone to unsettle the reader.', due_date: offsetDay(6), due_at: null, required_replies: 2, graded: true, points_possible: 15, closed: false, classes: { name: 'World Literature' }, created_at: offsetIso(-2, 14) },
  ];

  const messages = [
    { id: 'msg-1', subject: 'Question on Problem Set 4 (#9)', body: 'Hi Mr. Y — on #9 should we express the rate in terms of theta first before substituting?', created_at: offsetIso(-1, 16), read: true, read_at: offsetIso(-1, 17), sender_id: USER_ID, recipient_id: T_HARRY },
    { id: 'msg-2', subject: 'Re: Question on Problem Set 4 (#9)', body: 'Yes! Differentiate tan(θ) = y/x implicitly first, then plug in the triangle values at that instant. See you in class!', created_at: offsetIso(-1, 18), read: false, read_at: null, sender_id: T_HARRY, recipient_id: USER_ID },
    { id: 'msg-3', subject: 'Great work on Lab 4', body: 'Really clean BFS implementation, Joshua. Consider adding a quick unit test for disconnected grids if you reuse it for your portfolio.', created_at: offsetIso(-2, 11), read: false, read_at: null, sender_id: T_MARCUS, recipient_id: USER_ID },
    { id: 'msg-4', subject: 'Essay conference slot', body: 'Your Tuesday 3:15 PM conference slot is confirmed in Room 309.', created_at: offsetIso(-5, 13), read: true, read_at: offsetIso(-5, 14), sender_id: T_CLAIRE, recipient_id: USER_ID },
  ];

  const message_contacts = [
    { id: T_HARRY, full_name: 'Harry Y.', label: 'AP Calculus BC' },
    { id: T_LEONARD, full_name: 'Leonard C.', label: 'AP Physics 1' },
    { id: T_CLAIRE, full_name: 'Claire M.', label: 'World Literature' },
    { id: T_MARCUS, full_name: 'Marcus K.', label: 'AP Computer Science A' },
    { id: T_ADMIN, full_name: 'Dana R.', label: 'School administration' },
  ];

  const message_participant_names = [
    { id: USER_ID, full_name: 'Joshua W.' },
    ...message_contacts.map(({ id, full_name }) => ({ id, full_name })),
  ];

  const file_uploads = [
    { id: 'file-1', title: 'Worksheet 2: Chain Rule — submission', file_name: 'worksheet2-joshua.pdf', mime_type: 'application/pdf', size_bytes: 412880, storage_path: 'assignments/asg-2/student/worksheet2-joshua.pdf', audience: 'teachers', created_at: offsetIso(-6, 21), uploaded_by: USER_ID, class_id: C_CALC, classes: { name: 'AP Calculus BC' } },
    { id: 'file-2', title: 'Unit 3 Formula Sheet & Related Rates Guide', file_name: 'unit3-related-rates-notes.pdf', mime_type: 'application/pdf', size_bytes: 1284500, storage_path: 'handouts/calc/unit3-related-rates-notes.pdf', audience: 'class', created_at: offsetIso(-5, 9), uploaded_by: T_HARRY, class_id: C_CALC, classes: { name: 'AP Calculus BC' } },
    { id: 'file-3', title: 'Lab 3 Projectile Motion Template', file_name: 'lab3-projectile-template.xlsx', mime_type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', size_bytes: 68400, storage_path: 'handouts/phys/lab3-projectile-template.xlsx', audience: 'class', created_at: offsetIso(-4, 11), uploaded_by: T_LEONARD, class_id: C_PHYS, classes: { name: 'AP Physics 1' } },
    { id: 'file-4', title: 'Huffman Starter Harness & Sample Corpus', file_name: 'huffman-starter.zip', mime_type: 'application/zip', size_bytes: 235900, storage_path: 'handouts/cs/huffman-starter.zip', audience: 'class', created_at: offsetIso(-7, 14), uploaded_by: T_MARCUS, class_id: C_CS, classes: { name: 'AP Computer Science A' } },
  ];

  const portfolio_items = [
    { id: 'port-1', student_id: STUDENT_ID, title: 'Parametric Truss Load Simulator (Desmos)', description: 'Interactive static equilibrium solver modeling pin-joint truss tension for AP Physics.', link: 'https://www.desmos.com/calculator', kind: 'artifact', created_at: offsetIso(-11, 19), added_by: USER_ID },
    { id: 'port-2', student_id: STUDENT_ID, title: 'Shortest-Path Maze Visualizer', description: 'Animated BFS vs. A* grid solver written for AP CS Lab 4.', link: 'https://github.com', kind: 'artifact', created_at: offsetIso(-3, 20), added_by: USER_ID },
    { id: 'port-3', student_id: STUDENT_ID, title: 'Distinguished Essay Selection — Fall Showcase', description: 'Selected by the English department for clarity of textual analysis.', link: null, kind: 'evidence', created_at: offsetIso(-1, 15), added_by: T_CLAIRE },
  ];

  const checkins = [
    {
      id: 'chk-1', student_id: STUDENT_ID, mood: 4, note: 'Good flow today — wrapped up the CS maze lab early.', date: offsetDay(-1), created_at: offsetIso(-1, 13),
      responses: [],
    },
    {
      id: 'chk-2', student_id: STUDENT_ID, mood: 3, note: 'Busy week with physics lab and essay due back-to-back.', date: offsetDay(-3), created_at: offsetIso(-3, 13),
      responses: [
        { id: 'cr-1', author: 'Claire M.', author_id: T_CLAIRE, body: 'Thanks for letting me know, Joshua — happy to look over your essay outline after class if that helps lighten the load.', created_at: offsetIso(-3, 16) },
      ],
    },
    {
      id: 'chk-3', student_id: STUDENT_ID, mood: 5, note: 'Nailed the Calculus Unit 2 exam!', date: offsetDay(-8), created_at: offsetIso(-8, 15),
      responses: [],
    },
  ];

  const behavior_notes = [
    { id: 'beh-1', kind: 'note', reason: 'Peer tutoring commendation', notes: 'Helped two classmates debug their recursion base cases during lab period.', date: offsetDay(-5), scored_zero: false, assignment_id: null, assignments: null, students: { first_name: 'Joshua', last_name: 'W.' } },
  ];

  const detentions = [];

  const report_cards = [
    { id: 'rc-1', class_id: C_CALC, term: 'Quarter 1', grade_pct: 93.2, letter: 'A', comment: 'Consistently thorough proofs and strong participation.', published: true, updated_at: offsetIso(-25, 10) },
    { id: 'rc-2', class_id: C_PHYS, term: 'Quarter 1', grade_pct: 89.4, letter: 'B+', comment: 'Strong lab intuition; keep checking sign conventions.', published: true, updated_at: offsetIso(-25, 10) },
    { id: 'rc-3', class_id: C_LIT,  term: 'Quarter 1', grade_pct: 92.0, letter: 'A-', comment: 'Insightful seminar voice and disciplined close reading.', published: true, updated_at: offsetIso(-25, 10) },
    { id: 'rc-4', class_id: C_CS,   term: 'Quarter 1', grade_pct: 98.5, letter: 'A', comment: 'Exceptional code cleanliness and testing habits.', published: true, updated_at: offsetIso(-25, 10) },
  ];

  const login_events = [
    { id: 'log-1', signed_in_at: offsetIso(0, 8) },
    { id: 'log-2', signed_in_at: offsetIso(-1, 19) },
    { id: 'log-3', signed_in_at: offsetIso(-3, 9) },
    { id: 'log-4', signed_in_at: offsetIso(-5, 14) },
  ];

  const activity_feed = [
    { id: 'act-1', kind: 'grade', classId: C_LIT, className: 'World Literature', title: 'Close Reading Essay graded', subtitle: '46 / 50 (92%)', body: 'Compelling thesis and crisp textual evidence.', at: offsetIso(-1, 20), studentName: 'Joshua W.' },
    { id: 'act-2', kind: 'announcement', classId: null, className: 'School-wide', title: 'Midterm Schedule & Room Assignments Posted', subtitle: 'Dana R.', body: 'Confirm any AP testing accommodations by Friday.', at: offsetIso(-1, 10), studentName: 'Joshua W.' },
    { id: 'act-3', kind: 'grade', classId: C_CS, className: 'AP Computer Science A', title: 'Lab 4: Recursive Backtracking Maze graded', subtitle: '30 / 30 (100%)', body: 'Zero edge-case failures, clean O(V+E) BFS solution.', at: offsetIso(-3, 15), studentName: 'Joshua W.' },
    { id: 'act-4', kind: 'grade', classId: C_CALC, className: 'AP Calculus BC', title: 'Worksheet 2: Chain Rule graded', subtitle: '18 / 20 (90%)', body: 'Nice work on #7 — watch your signs on #4.', at: offsetIso(-4, 19), studentName: 'Joshua W.' },
  ];

  const enrollments = [
    { id: 'enr-1', student_id: STUDENT_ID, class_id: C_CALC, students: { id: STUDENT_ID, first_name: 'Joshua', last_name: 'W.', grade_level: 11, student_number: '20261142' } },
    { id: 'enr-2', student_id: 'stu-2', class_id: C_CALC, students: { id: 'stu-2', first_name: 'Maya', last_name: 'L.', grade_level: 11, student_number: '20261088' } },
    { id: 'enr-3', student_id: 'stu-3', class_id: C_CALC, students: { id: 'stu-3', first_name: 'Ethan', last_name: 'R.', grade_level: 11, student_number: '20261105' } },
    { id: 'enr-4', student_id: STUDENT_ID, class_id: C_PHYS, students: { id: STUDENT_ID, first_name: 'Joshua', last_name: 'W.', grade_level: 11, student_number: '20261142' } },
    { id: 'enr-5', student_id: STUDENT_ID, class_id: C_LIT, students: { id: STUDENT_ID, first_name: 'Joshua', last_name: 'W.', grade_level: 11, student_number: '20261142' } },
    { id: 'enr-6', student_id: STUDENT_ID, class_id: C_CS, students: { id: STUDENT_ID, first_name: 'Joshua', last_name: 'W.', grade_level: 11, student_number: '20261142' } },
    { id: 'enr-7', student_id: STUDENT_ID, class_id: C_HIST, students: { id: STUDENT_ID, first_name: 'Joshua', last_name: 'W.', grade_level: 11, student_number: '20261142' } },
  ];

  return {
    session: {
      mode: 'demo',
      user_id: USER_ID,
      email: 'joshua@meraki.local',
      invisible: false,
    },
    student: { id: STUDENT_ID, first_name: 'Joshua', last_name: 'W.', grade_level: 11 },
    classes,
    assignments,
    grades,
    assessments,
    assessment_submissions,
    assignment_submissions,
    discussions,
    report_cards,
    enrollments,
    attendance,
    calendar_events,
    announcements,
    behavior_notes,
    detentions,
    checkins,
    file_uploads,
    messages,
    portfolio_items,
    message_contacts,
    message_participant_names,
    activity_feed,
    login_events,
    // Demo-only lookup caches for lazy endpoints
    _demo: {
      annotationsBySubmission,
      rubricsByAssignment,
      quizQuestionsByAssessment,
      assessmentAnswersBySub,
    },
  };
}
