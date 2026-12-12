# Handover: Training v1.0

State as of 2026-12-12. Service worker cache `training-v19`.

## Features

- Four workouts A1, B1, A2, B2 (internal keys `A`-`D`); the next one is suggested.
- Set table with last time, weight, goal and reps. Finished reps stay editable; "Redo last set" reopens the last one.
- Colours during a workout: blue = open set or started exercise, light green = done.
- One rest timer per exercise, several in parallel, with alarm tone. The screen stays on during a workout.
- Supersets, set up in the plan or during a workout; the app alternates between the exercises.
- Weight rounding to the available equipment, plates per side for the barbell.
- Automatic progression and resets; a suggested reset weight is confirmed at the next workout.
- Workout summary compared with the last same workout.
- History with editing and deleting. A running workout can be discarded at any time (training view, menu, finish dialog). Discarding and deleting a workout ask for confirmation.
- Progress: main lifts, accessories, weekly sets per muscle, single exercise.
- Plan and equipment configuration, day/night theme, backup export/import.
- UI language: English.

## Files

| File | Content |
|---|---|
| `index.html` | Page skeleton and Content Security Policy |
| `app.js` | All logic: state, migrations, progression, audio, views, events |
| `app.css` | Styles, night and day colours |
| `geraete.js` | Default equipment (bar, plates, dumbbells, stacks) |
| `sw.js` | Offline cache, network first |
| `manifest.webmanifest`, `icon-*.png` | Home screen app |
| `timer-test.*` | Early iPhone audio test, not used by the app |

## Data model

One object in `localStorage` under `gzclp-v1`:

- `plan`: per workout a list of `{id, name, type, step, ss}`; `id` is `name|type`.
- `ex`: per `id` the current weight `w`, scheme `stage`, `step`, `equip`, optional `rest`, `note`, reset flags (`pend`, `pendTxt`, `reset5`), `cycleBest` (T1), `ok10` (T2).
- `history`: `{date, w, start, end, sets: [{id, w, reps, t}]}`.
- `cur`: the running workout or `null`.
- Settings and flags: `gear`, `theme`, `statSel`, `lastExport`, `m12`, `dbPair`.

Weights in kg. Equipment: `bar`, `db` (one dumbbell), `db2` (both dumbbells together), `cable`, `machine`, `body`.

Renaming an exercise or changing its type changes its `id`. A change to existing data needs a migration (see `migrate()` in `app.js`), which also has to run after a backup import.

## Training rules

| Type | Scheme | Rest | Weight goes up when |
|---|---|---|---|
| T1 (`S1`) | 5x3+, 6x2+, 10x1+ | 240 s | all sets reach the reps |
| T2 (`S2`) | 3x10, 3x8, 3x6 | 150 s | all sets reach the reps |
| T3a | 3x15+ | 75 s | last set reaches 25 |
| T3b | 3x max | 150 s | 36 reps in total |
| T3c | 3x12 | 75 s | all sets reach 12 |

- T1/T2: a failed session moves to the next stage. Progression only runs if all sets of the exercise were logged.
- T1 reset: 85 % of the 5RM (best set of the cycle, Epley e1RM / 1.167), or of a tested 5RM.
- T2 reset: last successful 3x10 weight + 7.5 kg.
- Hip Thrust and Bicep Curl DB use T3c. Flat Bench is a barbell exercise.

## Statistics

- T1/T2: estimated 1RM of the best set (Epley).
- T3: volume (weight x reps); total reps for bodyweight exercises.
- Muscles: main muscle counts 1 set, helpers 0.5, target band 10-20 per week. The mapping is the `MV` table in `app.js`.

## Development

- No build step, no dependencies. Node is not needed.
- No automated tests. Check changes in a mobile-sized browser, then on the iPhone.
- Local server: any static server, for example `python3 -m http.server 8765 --bind 127.0.0.1` in the project folder. If macOS blocks it for the Documents folder, serve a copy from a temporary folder.
- After a change, raise `CACHE` in `sw.js`. A new file also goes into `FILES`.
- CSP: scripts and styles only from own files, no inline `style` attributes (set `el.style` from JavaScript).
- Publishing: push to `main`; GitHub Pages deploys it.

## iPhone audio

- `navigator.audioSession.type = 'transient'` is set once, before the first `AudioContext`. Never change it while a context runs.
- The alarm plays over music. A web app cannot lower the music volume.
- No sound while the iPhone is locked.

## Rules for the public repository

- Commit with the GitHub no-reply identity only.
- Never commit Excel files, JSON exports, backups, training data, real names, private e-mail addresses or local paths. `.gitignore` covers the file types.
- Show the files before each push.

## Open points

Not yet confirmed on the iPhone:
- Alarm tone in sync with "Done", also with music running.
- Backup export and import.
- Superset ending: it was reported that the app may leave a superset before the second exercise is done. Not reproduced; an alternation bug found on the way is fixed.

Known limitations:
- One weight per exercise, shared by all workouts that contain it (the Excel plan tracks them per workout).
- Custom or renamed exercises are missing from the muscle statistics.
- A backup import does not keep `dbPair`, so the old dumbbell-pair migration runs again on the next start and can switch a manual `db` choice back to `db2`.
- A backup import discards a running workout.

Ideas, not started: warm-up sets (declined so far), editable muscle mapping.
