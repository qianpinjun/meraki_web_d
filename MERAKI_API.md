# The Meraki API (Revision 2 — November 2026)

> Unofficial reverse-engineered reference compiled from `meraki-web` source (`src/*.js`) and ten HAR captures of the official site (15 Sept – 2 Nov 2026).
>
> **Authorization notice (§0.3):** This reference documents the same row-level security (RLS) and account boundaries as the official site. It grants no elevated access or policy bypass.

---

## Part I — Talking to the Backend

### 1. Environment & Request Conventions

| Constant | Value | Used For |
| :--- | :--- | :--- |
| `SUPABASE_URL` | `https://qjzryyxpbofeesmtdpvi.supabase.co` | Auth (§2), REST (Part II), Storage (§7), RPC (§9) |
| `SUPABASE_ANON_KEY` | `sb_publishable_A46q6yNO7bKHJO4WqrqCkQ_4K8nO2TY` | `apikey` header on every Supabase call (public project identifier; RLS on JWT is the security boundary) |
| `APP_URL` | `https://meraki-education.app` | TanStack Start server functions (§8) |

#### PostgREST Query Conventions (§1.3)
- `select=a,b,c` — column projection; foreign-key embeds use `table(col1,col2)` (sent unencoded).
- Filters: `col=eq.<val>`, `gte.`, `lte.`, `not.is.null`, `is.null`, `in.(a,b,c)`, `or=(a.eq.x,b.eq.y)` with nested `and(...)`.
- `order=col.asc[.nullslast]` / `col.desc`.
- `limit=` / `offset=` — combined with `Prefer: count=exact` returns total count in `Content-Range: 0-68/245` (otherwise `0-10/*`).
- `HEAD` + `Prefer: count=exact` — returns only `Content-Range` with no body (used for unread message badge).
- `columns=` — column list on array inserts (used by official site on `messages` `POST`).
- `Content-Profile: public` — schema selector sent by official site on writes.

#### RLS on Writes (§1.4)
PostgREST returns **HTTP `200`** with an empty array `[]` when RLS filters out a `PATCH` or `DELETE` target. Always send `select=id` with `Prefer: return=representation` and treat `[]` as failure.

#### Bot Detection Telemetry (§1.5)
The official site's browser DOM monitors for untrusted/scripted clicks and keystrokes (`isTrusted === false`) and logs automated `strike` rows in `behavior_notes` (§5.4) under an administrator `recorded_by` account.

#### Mandatory Explicit Scoping (§1.6) & Postgres `57014` Timeouts (§1.7)
Although RLS scopes rows per student, omitting explicit filters forces Postgres to evaluate RLS across candidate rows instead of using indexes, causing **HTTP `500` / SQLSTATE `57014` (`canceling statement due to statement timeout`)** on `grades` and `assignment_submissions` when paired with embeds and `Prefer: count=exact`.

| Table | Recommended Filter |
| :--- | :--- |
| `students` | `user_id=eq.<auth_user_id>` (resolved first on every refresh to get `student_id`) |
| `grades` | `student_id=eq.<student_id>&is_draft=eq.false` |
| `attendance` | `student_id=eq.<student_id>` (or `in.(<student_id>)`) |
| `assignment_submissions` | `student_id=eq.<student_id>` (official site adds `status=in.(submitted,collected,returned)` for counts) |
| `assignments` | `status=eq.published` |
| `assessment_submissions` | Filtered by `assessment_id` only (none seen for `student_id`) |

**Retry & Degradation Strategy (`meraki-web`):**
- Connection drop / 20s timeout / `502` / `503` / `504`: retry up to 2× (after 0.5s and 1.5s).
- `429`, other `4xx`, login failure: never retried.
- `57014` on a paged read: retry without `count=exact`; if that times out, drop page size to 20 rows (infer "more available" from full page).
- Load the 4 heavy paged tables (`grades`, `attendance`, `assignment_submissions`, `assessment_submissions`) sequentially alongside light tables.

---

### 2. Authentication & Sessions (GoTrue)

| Endpoint | Method | Confidence | Notes |
| :--- | :--- | :--- | :--- |
| `/auth/v1/token?grant_type=password` | `POST` | `har + source` | Body: `{"email": "<user>@meraki.local", "password": "<pw>", "gotrue_meta_security": {}}`. Bare usernames default to `@meraki.local`. Returns `access_token`, `refresh_token`, `expires_in` (3600), `expires_at`, `user`. |
| `/auth/v1/token?grant_type=refresh_token` | `POST` | `har + source` | Body: `{"refresh_token": "<token>"}`. **Refresh tokens rotate** — serialize concurrent `401` retries behind a single in-flight promise. |
| `/auth/v1/user` | `GET` | `har` | Header: `Authorization: Bearer <access_token>`. Returns full GoTrue user object; polled by official site for liveness. |
| `/auth/v1/logout?scope=global` | `POST` | `har` | Returns `204`. Revokes refresh token globally. (Note: `meraki-web` only clears `localStorage` without calling this.) |

---

## Part II — REST API Reference (`/rest/v1/*`)

> Every request includes:
> - `Host: qjzryyxpbofeesmtdpvi.supabase.co`
> - `apikey: <SUPABASE_ANON_KEY>`
> - `Authorization: Bearer <access_token>`

### 3. Academic Core

#### 3.1 `classes` — `GET` (`har + source`)
- **Columns (11):** `id` (uuid), `name` (text), `subject` (text), `period` (int), `room` (text), `term` (text), `teacher_id` (uuid → `auth.users.id`), `teacher_name` (text), `weights` (jsonb: category → percent), `grade_level` (int), `timezone` (text, IANA).
- **Representative read:** `GET /rest/v1/classes?select=id,name,subject,period,room,term,teacher_id,teacher_name,weights,grade_level,timezone&order=period.asc`
- **Filters:** `order=period.asc`, `id=eq.<uuid>`.
- **RLS:** Enrolled classes only (or taught / guardian-linked).

#### 3.2 `assignments` — `GET` (`har + source`)
- **Columns (11):** `id` (uuid), `title` (text), `category` (text), `due_date` (date), `points_possible` (numeric), `description` (text), `submission_mode` (text: `online` | `collected` | `other`), `rubric_id` (uuid, nullable), `created_at` (timestamptz), `status` (text: `published`), `class_id` (uuid → `classes.id`).
- **Representative read:** `GET /rest/v1/assignments?select=id,title,category,due_date,points_possible,description,submission_mode,rubric_id,created_at,class_id&status=eq.published&order=due_date.asc`
- **Filters:** `class_id=eq.<uuid>`, `class_id=in.(...)`, `status=eq.published`, `due_date=not.is.null&due_date=gte.<today>&limit=<n>`, `due_date=gte.<month-start>&due_date=lte.<month-end>`.
- **RLS:** Enrolled classes only.

#### 3.3 `grades` — `GET` (`har + source`)
- **Columns (8):** `id` (uuid), `points_earned` (numeric, nullable), `comment` (text), `updated_at` (timestamptz), `assignment_id` (uuid → `assignments.id`), `student_id` (uuid → `students.id`), `is_draft` (boolean), `posted_at` (timestamptz, nullable).
- **Representative read:** `GET /rest/v1/grades?select=id,points_earned,comment,updated_at,assignment_id,assignments(title,points_possible,due_date,class_id)&order=updated_at.desc&student_id=eq.<student_id>&is_draft=eq.false`
- **Filters:** `student_id=eq.<uuid>&is_draft=eq.false`, `assignment_id=eq.<uuid>`, `assignment_id=in.(...)`, `limit`/`offset`.
- **RLS:** Own rows only. Always pass `student_id` to avoid `57014` timeout.

#### 3.4 `assessments` — `GET` (`har + source`)
- **Columns (12):** `id` (uuid), `title` (text), `kind` (text: `quiz`), `instructions` (text), `due_at` (timestamptz), `available_from` (timestamptz, nullable), `closes_at` (timestamptz, nullable), `time_limit_minutes` (int, nullable), `published` (boolean — **client-filtered, not RLS**), `grammar_check_enabled` (boolean), `assignment_id` (uuid, nullable), `class_id` (uuid → `classes.id`).
- **Representative read:** `GET /rest/v1/assessments?select=id,title,kind,instructions,due_at,available_from,closes_at,time_limit_minutes,published,grammar_check_enabled,assignment_id,class_id,classes(name)&order=due_at.desc&limit=69`
- **Filters:** `class_id=eq.<uuid>`, `published=eq.true&due_at=not.is.null&due_at=gte.<now>&limit=<n>`.
- **RLS:** Enrolled classes only. Questions live off-API in §8.4.

#### 3.5 `assessment_submissions` — `GET` (`har + source`)
- **Columns (9):** `id` (uuid), `assessment_id` (uuid → `assessments.id`), `auto_score` (numeric, nullable), `manual_score` (numeric, nullable), `total_points` (numeric), `status` (text: `submitted` | `graded`), `submitted_at` (timestamptz), `is_late` (boolean), `late_accepted` (boolean).
- **Representative read:** `GET /rest/v1/assessment_submissions?select=id,assessment_id,auto_score,manual_score,total_points,submitted_at,is_late,late_accepted,assessments(title,class_id,time_limit_minutes)&order=submitted_at.desc`
- **Filters:** `assessment_id=eq.<uuid>&order=submitted_at.desc&limit=1`.
- **RLS:** Own submissions only. Created only via §8.5 server function.

#### 3.6 `assessment_answers` — `GET` (`har + source`)
- **Columns (8):** `id` (uuid), `question_id` (uuid), `response` (jsonb, e.g. `{"choice": 2}`), `is_correct` (boolean, nullable), `points_awarded` (numeric), `feedback` (text, nullable), `created_at` (timestamptz), `submission_id` (uuid → `assessment_submissions.id`).
- **Representative read:** `GET /rest/v1/assessment_answers?select=id,question_id,response,is_correct,points_awarded,feedback,created_at&submission_id=eq.<uuid>&order=created_at.asc`
- **RLS:** Own submitted answers readable; `assessment_questions` returns empty.

#### 3.7 `assignment_submissions` — `GET`, `POST`, `PATCH` (`har + source`)
- **Columns (13):** `id` (uuid), `assignment_id` (uuid), `student_id` (uuid → `students.id`), `body` (text, nullable), `file_upload_id` (uuid, nullable → `file_uploads.id`), `status` (text: `draft` | `submitted` | `collected` | `returned`), `teacher_note` (text, nullable), `submitted_at` (timestamptz), `is_late` (boolean), `late_override_by` (uuid, nullable), `late_override_at` (timestamptz, nullable), `late_override_reason` (text, nullable), `late_penalty_override_pct` (numeric, nullable).
- **Representative read:** `GET /rest/v1/assignment_submissions?select=id,assignment_id,submitted_at,status,body,teacher_note,file_upload_id,file_uploads(id,file_name,storage_path)&order=submitted_at.desc&student_id=eq.<student_id>`
- **POST write:** `POST /rest/v1/assignment_submissions?select=id` (`Prefer: return=representation`) — `{ assignment_id, student_id, body, file_upload_id, status }` (`draft` or `submitted`).
- **PATCH write:** `PATCH /rest/v1/assignment_submissions?id=eq.<row>&select=id` (`Prefer: return=representation`) — `{ body, file_upload_id, status, submitted_at }`. Draft sync adds `&student_id=eq.<uuid>&status=eq.draft`. `returned` status cannot be downgraded.

#### 3.8 `submission_annotations` — `GET` (`har + source`)
- **Columns (10):** `id` (uuid), `mark_code` (text), `mark_symbol` (text), `mark_label` (text), `excerpt` (text), `start_offset` (int, nullable), `end_offset` (int, nullable), `comment` (text, nullable), `created_at` (timestamptz), `submission_id` (uuid → `assignment_submissions.id`).
- **Representative read:** `GET /rest/v1/submission_annotations?select=id,mark_code,mark_symbol,mark_label,excerpt,start_offset,end_offset,comment,created_at&submission_id=eq.<uuid>&order=start_offset.asc.nullslast`
- **RLS:** Reachable only through caller's own submission.

#### 3.9 `discussions` — `GET` (`har + source`)
- **Columns (19):** `id` (uuid), `title` (text), `prompt` (text), `due_date` (date), `due_at` (timestamptz, nullable), `available_from` (timestamptz, nullable), `required_replies` (int), `graded` (boolean), `points_possible` (numeric, nullable), `response_points` (numeric, nullable), `reply_points` (numeric, nullable), `closed` (boolean), `assignment_id` (uuid, nullable), `share_group` (text, nullable), `thread_id` (uuid, nullable), `edited_at` (timestamptz, nullable), `created_by` (uuid), `class_id` (uuid), `created_at` (timestamptz).
- **Representative read:** `GET /rest/v1/discussions?select=id,title,prompt,due_date,required_replies,graded,points_possible,closed,assignment_id,class_id,classes(name),created_at&order=created_at.desc&limit=69`
- **RLS:** Enrolled classes only.

#### 3.10 `standards` — `GET` (`har + source`)
- **Columns (5):** `id` (uuid), `code` (text), `description` (text), `subject` (text), `grade_level` (int).
- **Representative read:** `GET /rest/v1/standards?select=id,code,description,subject,grade_level&order=code.asc`
- **RLS:** Readable school-wide.

#### 3.11 `assignment_standards` — `GET` (`har + source`)
- **Columns (3):** `id` (uuid), `standard_id` (uuid → `standards.id`), `assignment_id` (uuid → `assignments.id`).
- **Representative read:** `GET /rest/v1/assignment_standards?select=id,standard_id,assignment_id,assignments(title,class_id)`
- **RLS:** Follows `assignments` scoping.

#### 3.12 `report_cards` — `GET` (`har + source`)
- **Columns (9):** `id` (uuid), `student_id` (uuid), `class_id` (uuid), `term` (text), `grade_pct` (numeric, nullable), `letter` (text, nullable), `comment` (text, nullable), `published` (boolean — **client-filtered, not RLS**), `updated_at` (timestamptz).
- **Representative read:** `GET /rest/v1/report_cards?select=id,class_id,term,grade_pct,letter,comment,published,updated_at&order=updated_at.desc`
- **RLS:** Own records only.

---

### 4. People, Roles & Access

#### 4.1 `students` — `GET` (`har + source`)
- **Columns (9):** `id` (uuid — used as `student_id` everywhere), `user_id` (uuid → `auth.users.id`), `guardian_user_id` (uuid, nullable → `auth.users.id`), `first_name` (text), `last_name` (text), `grade_level` (int), `student_number` (text, via `enrollments` embed), `is_tester` (boolean, via `enrollments` embed), `guardian_email` (text, via `detentions` embed).
- **Representative read:** `GET /rest/v1/students?select=id,first_name,last_name,grade_level&user_id=eq.<user_id>` (official site uses `or=(user_id.eq.<uid>,guardian_user_id.eq.<uid>)`).

#### 4.2 `profiles` — `GET` (`har`)
- **Columns (3):** `id` (uuid = `auth.users.id`), `full_name` (text), `email` (text).
- **Filters:** `id=eq.<uuid>`, `id=in.(...)`.
- **RLS:** Mixed `200`/`403` observed; scoped to shared classes/conversations.

#### 4.3 `user_roles` — `GET` (`har`)
- **Columns (2):** `user_id` (uuid), `role` (text: `student` observed; `teacher`/`admin` inferred).
- **Query:** `GET /rest/v1/user_roles?select=role&user_id=eq.<uuid>`

#### 4.4 `enrollments` — `GET` (`har + source`)
- **Columns (3):** `id` (uuid), `student_id` (uuid), `class_id` (uuid).
- **Representative read:** `GET /rest/v1/enrollments?select=id,student_id,class_id,students(id,first_name,last_name,grade_level,student_number)&order=class_id.asc`
- **RLS:** Own enrollment rows + class roster visibility for enrolled classes.

#### 4.5 `class_co_teachers` — `GET` (`har`)
- **Columns (2):** `class_id` (uuid), `teacher_id` (uuid).
- **Official query:** `GET /rest/v1/class_co_teachers?select=class_id&teacher_id=eq.<user_id>` — returns `[]` for students.

#### 4.6 `login_events` — `GET`, `POST` (`har + source`)
- **Columns (3):** `id` (uuid), `user_id` (uuid), `signed_in_at` (timestamptz, server default).
- **GET:** `GET /rest/v1/login_events?select=id,signed_in_at&user_id=eq.<user_id>&order=signed_in_at.desc&limit=100`
- **POST:** `POST /rest/v1/login_events` — `{"user_id": "<uuid>"}`. Best-effort right after login.

---

### 5. School Life & Records

#### 5.1 `attendance` — `GET` (`har + source`)
- **Columns (6):** `id` (uuid), `date` (date), `status` (text: `present` | `absent` | `tardy`), `note` (text, nullable), `class_id` (uuid), `student_id` (uuid).
- **Representative read:** `GET /rest/v1/attendance?select=id,date,status,note,class_id&order=date.desc&student_id=eq.<student_id>`

#### 5.2 `calendar_events` — `GET` (`har + source`)
- **Columns (14):** `id` (uuid), `title` (text), `description` (text, nullable), `event_date` (date), `start_time` (time, nullable), `end_time` (time, nullable), `location` (text, nullable), `category` (text), `color` (text, nullable), `audience` (text), `audiences` (text[], nullable), `class_id` (uuid, nullable), `class_ids` (uuid[], nullable), `grade_level` (int, nullable).
- **Representative read:** `GET /rest/v1/calendar_events?select=id,title,description,event_date,start_time,end_time,location,category,color,audience,audiences,class_id,class_ids,grade_level&order=event_date.asc&limit=69`

#### 5.3 `announcements` — `GET` (`har + source`)
- **Columns (6):** `id` (uuid), `title` (text), `body` (text), `created_at` (timestamptz), `audience` (text), `author_id` (uuid).
- **Representative read:** `GET /rest/v1/announcements?select=id,title,body,created_at,audience,author_id&order=created_at.desc&limit=69`

#### 5.4 `behavior_notes` — `GET` (`har + source`)
- **Columns (10):** `id` (uuid), `kind` (text: `note` | `strike`), `reason` (text, nullable), `notes` (text, nullable), `date` (date), `scored_zero` (boolean), `assignment_id` (uuid, nullable), `student_id` (uuid), `class_id` (uuid, nullable), `recorded_by` (uuid).
- **Representative read:** `GET /rest/v1/behavior_notes?select=id,kind,reason,notes,date,scored_zero,assignment_id,assignments(title),students(first_name,last_name)&order=date.desc&limit=69`

#### 5.5 `detentions` — `GET` (`har + source`)
- **Columns (8):** `id` (uuid), `reason` (text), `strike_count` (int), `scheduled_date` (date), `status` (text: `scheduled` | `completed`), `notes` (text, nullable), `created_at` (timestamptz), `student_id` (uuid).
- **Representative read:** `GET /rest/v1/detentions?select=id,reason,strike_count,scheduled_date,status,notes,created_at,students(first_name,last_name,guardian_email)&order=scheduled_date.desc`

#### 5.6 `checkins` — `GET`, `POST` (`har + source`)
- **Columns (6):** `id` (uuid), `student_id` (uuid), `mood` (int, 1–5), `note` (text, nullable), `date` (date — local calendar date, not UTC), `created_at` (timestamptz).
- **GET:** `GET /rest/v1/checkins?select=id,mood,note,date,created_at&order=date.desc&limit=69` (intermittently returns `403` since Sept 20; official site appears to have moved reads to §8.7).
- **POST:** `POST /rest/v1/checkins` — `{ student_id, mood, note, date }`.

#### 5.7 `checkin_staff_notes` — `GET` (`har`)
- **Columns (3):** `checkin_id` (uuid), `note` (text), `created_by` (uuid).
- **RLS:** Always `403` for student sessions (staff-only).

---

### 6. Files & Messaging

#### 6.1 `file_uploads` — `GET`, `POST` (`har + source`)
- **Columns:** `id` (uuid), `title` (text), `file_name` (text, ≤200 chars), `mime_type` (text, nullable), `size_bytes` (int), `storage_path` (text), `audience` (text, e.g. `teachers`), `created_at` (timestamptz), `uploaded_by` (uuid), `class_id` (uuid), `student_id` (uuid, on submission uploads).
- **GET:** `GET /rest/v1/file_uploads?select=id,title,file_name,mime_type,size_bytes,storage_path,audience,created_at,uploaded_by,class_id,classes(name)&order=created_at.desc&limit=69`
- **POST:** `POST /rest/v1/file_uploads?select=id` (`Prefer: return=representation`, `Accept: application/vnd.pgrst.object+json`) right after Storage upload (§7.3).

#### 6.2 `messages` — `GET`, `POST`, `PATCH`, `HEAD` (`har + source`)
- **Columns (8):** `id` (uuid), `subject` (text), `body` (text), `created_at` (timestamptz), `read` (boolean), `read_at` (timestamptz, nullable, DB-populated), `sender_id` (uuid), `recipient_id` (uuid).
- **GET:** `GET /rest/v1/messages?select=id,subject,body,created_at,read,read_at,sender_id,recipient_id&order=created_at.desc&limit=150`
- **POST:** `POST /rest/v1/messages?select=id` (`Prefer: return=representation`) — `{ sender_id, recipient_id, subject, body }`. Follow optionally with §8.6 `notify message`.
- **PATCH (mark read):** `PATCH /rest/v1/messages?id=eq.<row>&select=id` (`Prefer: return=representation`) — `{"read": true}`.
- **HEAD (unread count):** `HEAD /rest/v1/messages?select=id&recipient_id=eq.<user_id>&read=eq.false` with `Prefer: count=exact` → read `Content-Range`.

#### 6.3 `portfolio_items` — `GET`, `POST`, `DELETE` (`har + source`)
- **Columns (8):** `id` (uuid), `student_id` (uuid), `title` (text, ≥2 chars), `description` (text, nullable), `link` (text, nullable URL), `kind` (text: `artifact` for student, `evidence` for staff), `created_at` (timestamptz), `added_by` (uuid).
- **GET:** `GET /rest/v1/portfolio_items?select=id,title,description,link,kind,created_at&order=created_at.desc`
- **POST:** `POST /rest/v1/portfolio_items` — `{ student_id, title, description, link, kind: "artifact", added_by }`.
- **DELETE:** `DELETE /rest/v1/portfolio_items?id=eq.<row>&select=id` (`Prefer: return=representation`).

---

## Part III — Beyond the REST API

### 7. Storage API (`school-files` private bucket)
- **Submission path convention:** `assignments/<assignment_id>/<student_id>/<epoch_ms>-<safe_file_name>` (`[a-zA-Z0-9._-]`, last 80 chars). Staff handouts use `<class_id>/<uploader_id>/...`. Always trust `file_uploads.storage_path`.
- **Sign download URL:** `POST /storage/v1/object/sign/school-files/<storage_path>` with `{"expiresIn": 3600}` → `{"signedURL": "/object/sign/school-files/...?token=..."}`.
- **Upload:** `POST /storage/v1/object/school-files/<storage_path>` (`x-upsert: false`, `multipart/form-data` with `cacheControl=3600` and file under empty field name), then insert metadata row into `file_uploads` (§6.1).

### 8. Server Functions (`https://meraki-education.app/_serverFn/<hash>`)
All requests carry `x-tsr-serverfn: true` and `Authorization: Bearer <access_token>`. Arguments/responses use TanStack Start's **`seroval`** node-tree format (`{t:0,s}` number, `{t:1,s}` escaped string, `{t:2,s:0..7}` constants, `{t:4,i}` back-ref, `{t:9,i,a}` array, `{t:10|11,i,p:{k,v}}` object). Hashes change when Meraki redeploys a modified function.

| Function | Method | Hash ID | Payload / Response |
| :--- | :--- | :--- | :--- |
| **Activity feed** (§8.3) | `GET` | `5be8a2da4b23158c74ac7dace718c1a9991a24c1596ce3152d5fc329da82d0f1` | No body; returns `[{ id, kind, classId, className, title, subtitle, body, at, studentName }]` |
| **Assessment + questions** (§8.4) | `POST` | `7cb06537c536f77255905af66a89d7c4dfa691e83a9096078709110c3a571da9` | `{ data: { assessmentId } }` → `result.questions: [{ id, position, prompt, points, options }]` |
| **Submit assessment** (§8.5) | `POST` | `7d62ba3d6bcbca16b644ea201e5915ef5652106aac524f5331494e48dd9657cf` | `{ data: { assessmentId, answers: [{ questionId, response: { choice } }] } }` → `{ submissionId, autoScore, totalPoints, needsReview }` |
| **Notify message** (§8.6) | `POST` | `b6d92294f634873df182796b77a7b3ee247ce7573b4b9c02e05d0ef5f5b82216` | `{ data: { message_id } }` → `{ sent: true }` |
| **Check-ins feed** (§8.7) | `GET` | `79f987dd61a5621d2c55dae2a3eb8e075bcacc69e7b5a4806fd8f320bae6880f` | Query `?payload=<url-encoded {"t":<seroval of {data:{teacherMode:false}}>,"f":127,"m":[]}>` → check-ins with `studentName` and `responses: []` |

### 9. PostgREST RPCs (`/rest/v1/rpc/*`)
- **`POST /rest/v1/rpc/admin_exists`** (`har`): `{}` (no auth required) → `true`/`false`.
- **`POST /rest/v1/rpc/message_contacts`** (`har + source`): `{}` → `[{ id, full_name, label }]` (enrolled class teachers + `"School administration"`).
- **`POST /rest/v1/rpc/message_participant_names`** (`har + source`): `{}` → `[{ id, full_name }]` for all inbox senders/recipients.

---

## Part IV — Retired Resources
- **`hero_profiles`** (§10.3): `GET /rest/v1/hero_profiles?select=hero_class,quest_started_at,class_changes` — last seen 16 Oct 2026, absent in 2 Nov capture and removed from `meraki-web`.

---

## Part V — Post-Revision 2 Additions (from `Earth1283/meraki-web`, 12 Nov 2026)

Endpoints and behaviors added in `Earth1283/meraki-web` after the 2 November 2026 PDF revision:

### New REST Tables (`src/api.js`, `src/rubric.js`)
- **`rubrics`** (`GET`): `GET /rest/v1/rubrics?select=id,title,description,criteria,total_points&id=eq.<rubric_id>` — rubric definition (`criteria` array with `id`, `title`, `description`, `weight`, and `levels`: `{ label, points, maxPoints, descriptor }`).
- **`rubric_scores`** (`GET`): `GET /rest/v1/rubric_scores?select=selections,comment,points_earned&assignment_id=eq.<assignment_id>&limit=1` — per-criterion `selections` map (`criterion_id → points`), teacher `comment`, and `points_earned`.

### Two-Step Verification / MFA (`src/mfa.js`, `src/api.js`)
- **Login AAL1 check:** `POST /auth/v1/token?grant_type=password` returns `user.factors`; if a verified `totp` factor exists, tokens are held un-stored at AAL1 until verified.
- **Supabase Auth TOTP Factor Endpoints:**
  - `POST /auth/v1/factors` — enroll TOTP (`{ friendly_name, factor_type: "totp", issuer: "Meraki Education" }`) → returns `{ id, totp: { qr_code, secret } }`.
  - `POST /auth/v1/factors/<factor_id>/challenge` — `{ factorId }` → `{ id }`.
  - `POST /auth/v1/factors/<factor_id>/verify` — `{ challenge_id, code }` → AAL2 token response.
  - `DELETE /auth/v1/factors/<factor_id>` — remove unverified or verified factor (requires AAL2 for verified factor).
- **3 Additional Server Functions (`https://meraki-education.app/_serverFn/<hash>`, `POST` with empty body):**
  - **Generate 8 backup codes:** `150abfdca47bba770803ae0bcb1f61aca8464c1e4743453d586fdb2b6e6571dc` → `{ codes: [...] }`
  - **Remaining backup codes:** `35e495c29243781cb277b265b35ceebd34c15fac35cf13d0b52cafde85236890` → `{ remaining: <number> }`
  - **Clear backup codes:** `f91c892b3eaed6ce1c573baf261e553d9bafd69c4f9eb6e7ead9d9091635dd82`

### Session Improvements (`src/api.js`)
- **Global sign-out:** `signOut()` now wipes `localStorage` and calls `POST /auth/v1/logout?scope=global`.
- **Cross-tab refresh lock & proactive refresh:** Uses Web Locks API (`navigator.locks.request('meraki-web.refresh', ...)`) so multiple open tabs don't race rotating refresh tokens, plus `refreshSessionIfDue(300)` to refresh 5 minutes before expiry.

