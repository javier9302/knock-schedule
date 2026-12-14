# Knock Schedule

A small personal web app for planning and tracking the school run:
**pickups → lessons (Home Base / Knock) → drop-offs**, plus a lesson log for each student.

- Works on a phone (add it to your home screen) and on a Mac.
- Works offline.
- **Your data stays on your device** (stored in the browser). Only the app's code is put online. No accounts or logins.
- English / 日本語 switch (button at the top right, also in Settings). On first launch the app follows the phone's
  language, so a Japanese staff member's phone starts in Japanese. Each person's choice is remembered on their own device.

---

## 1. Run it on your computer

You need [Node.js](https://nodejs.org) (version 20 or newer).

```bash
cd knock-schedule
```

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints (usually http://localhost:5173).

Other useful commands:

| Command | What it does |
|---|---|
| `npm test` | Runs the automatic checks (schedule logic, import checks) |
| `npm run build` | Makes the final version in the `dist/` folder |
| `npm run preview` | Serves the `dist/` folder so you can try the final version |

---

## 2. Put it online (free)

### Option A: GitHub Pages (recommended, updates itself)

1. Create a free account at https://github.com, then click **New repository**.
   Name it e.g. `knock-schedule`. It can be **Public** or **Private**. (Free GitHub Pages needs a public repo
   unless you have a paid plan. That's fine: the code contains **no student data**, only the fake demo data.)
2. Upload this folder to the repository. In a terminal inside `knock-schedule`:

   ```bash
   git remote add origin https://github.com/YOUR-USERNAME/knock-schedule.git
   ```

   ```bash
   git push -u origin main
   ```
3. On GitHub, open the repository → **Settings** → **Pages** → under *Build and deployment*, set **Source** to **GitHub Actions**.
4. Go to the **Actions** tab. The "Deploy to GitHub Pages" job runs (about 1 minute). If it ran before step 3, click it and press **Re-run all jobs**.
5. Your app is now at **`https://YOUR-USERNAME.github.io/knock-schedule/`**.

Every time you push a change to `main`, the site updates automatically.
The workflow file is `.github/workflows/deploy.yml`.

### Option B: Netlify (drag and drop)

1. Run `npm run build` (this creates the `dist` folder).
2. Go to https://app.netlify.com/drop and drag the **`dist`** folder onto the page.
3. Netlify gives you an address like `https://something.netlify.app`. Done.
   (To update later, build again and drag the new `dist` folder onto your site's *Deploys* page.)

---

## 3. Install it on your phone's home screen

**iPhone (Safari):**
1. Open the app's address in **Safari** (not Chrome; on iPhone only Safari can add apps to the home screen reliably).
2. Tap the **Share** button (square with an arrow) → **Add to Home Screen** → **Add**.
3. Open it from the new "Knock Schedule" icon. It opens full-screen like a normal app.

**Android (Chrome):**
1. Open the address in **Chrome**.
2. Tap the **⋮** menu → **Install app** (or **Add to Home screen**).

**Important:** data is stored separately in each browser. The home-screen app on your phone, Safari on your
phone, and Chrome on your Mac each have their **own** data. Use Export/Import (below) to move data between them.

---

## 4. Back up and restore your data

Data lives only on your device. If you delete the app or clear Safari's website data, it is gone.
**Make a backup regularly** (e.g. once a week).

**Back up (export):** **More → Settings → Export all data (JSON)**.
A file like `knock-schedule-backup-2026-12-14.json` is downloaded. On iPhone choose *Save to Files* and keep it
in iCloud Drive (or Google Drive). Treat this file as private: it contains students' names, addresses and phone numbers.

**Restore (import):** **More → Settings → Import data (JSON)** → choose the file. The app checks the file first
and shows what's in it. Then choose:
- **Update the schedule (keep my history)**: for a new version of the schedule.
- **Replace all my data with this file**: the normal choice when restoring a backup or moving to a new phone.
- **Add to my data (merge)**: adds the file's records; records with the same `id` are updated.

If anything in the file is wrong (e.g. a student points to a school that doesn't exist) **nothing is imported**,
and the app lists the problems.

**Other Settings:**
- **Load demo data**: replaces everything with the fake demo (a yellow **DEMO DATA** badge is shown).
- **Delete all data**: wipes everything from this device (you must type `DELETE` to confirm).

---

## 5. Import file format (for your real students)

A JSON file with three required lists (`"format": "school-run"` is the file format's fixed name from the first version; keep it as is): `places`, `students`, `weeklySchedule`.
A ready-to-edit template is in **`docs/sample-import.json`**.

```json
{
  "format": "school-run",
  "version": 1,
  "places": [ ... ],
  "students": [ ... ],
  "weeklySchedule": [ ... ]
}
```

### `places`
| Field | Required | Notes |
|---|---|---|
| `id` | yes | Any unique short text, e.g. `"sch-sakura"`, `"home-base"` |
| `name` | yes | e.g. `"Sakura Elementary"` |
| `kind` | yes | `"lessonLocation"` (Home Base, Knock), `"school"`, `"home"` or `"other"` |
| `address` | – | Used for the "Maps" button |
| `mapsUrl` | – | Optional exact Google Maps link (overrides the address search) |
| `note` | – | e.g. `"Wait at the east gate"` |

### `students`
| Field | Required | Notes |
|---|---|---|
| `id` | yes | Unique, e.g. `"s-yuto"` |
| `name` | yes | |
| `nameKana` | – | |
| `program` | – | `"english"` (English only, default) or `"support"` |
| `schoolId` | yes | `id` of a place |
| `homePlaceId` | yes | `id` of the drop-off place (usually a `home`) |
| `parentName`, `parentPhone` | – | Phone becomes a tap-to-call button |
| `notes` | – | Short and practical only (no medical details) |
| `archived` | – | `true` to hide from the schedule |

### `weeklySchedule` (one row = one student on one weekday)
| Field | Required | Notes |
|---|---|---|
| `weekday` | yes | `1`–`7` (1 = Monday) or `"Mon"` … `"Sun"` |
| `studentId` | yes | |
| `pickupTime` | yes | `"15:10"` (24-hour) |
| `lessonLocationId` | yes | `id` of a `lessonLocation` place |
| `pickupPlaceId` | – | Defaults to the student's school |
| `lessonStart`, `lessonEnd` | yes for Support | Default `16:00`–`17:30` for English-only students |
| `subject` | – | `"english"` (default) or `"programming"` |
| `dropoffPlaceId` | – | Defaults to the student's home |
| `dropoffOrder` | – | 1 = first stop on the way home (default 1) |
| `id` | – | Generated if missing |

### Optional: dated schedule (how the team actually works)

| List | One entry is | Fields |
|---|---|---|
| `rides` | one pickup stop: kids picked up together | `date`, `pickupTime`, `studentIds` (list), `pickupPlaceId`, `pickedUpBy`, `droppedOffBy`, `dropoffTime` (empty = when their lesson ends, or 18:00), `note` |
| `sessions` | a dated lesson, class or event | `date`, `locationId` (a `lessonLocation`), `start`, `end`, `subject` (`english` / `programming` / `event`), `title`, `studentIds`, `note` |
| `notes` | a day note (or a general note without dates) | `text`, `from`, `to` |

`pickedUpBy` / `droppedOffBy` are staff names as written in the schedule, several separated by commas
(`"Sara, Yoko, Alex"`). Add `"myName": "Alex"` at the top of the file (or set **Settings → Your name**):
the legs with your name appear under **My pickups / My drop-offs** on Today, and everything else under
**Everyone's runs today**. Each child in a run gets their own ✓ button.

Students may leave `schoolId` and `homePlaceId` empty when they are not known yet. `program` can also be
`"pickup"` (pickup only). Places can have a `phone`. Students can have `usualSchedule` and `teachingNotes`.

A full **export** also contains `overrides` (one-off changes), `lessonLogs` and `runEvents`
(pickup/drop-off taps with times). These are optional when importing.

### Re-importing when the schedule changes

Choose **Update the schedule (keep my history)**: students, places and the schedule are replaced by the
file, but your ✓ pickup/drop-off times and lesson logs stay.

**Never commit a real data file to this repository** (it is public). Keep import files on your phone/computer only.

---

## 6. How the app is organised (for later changes)

```
src/
  data/
    types.ts         all data shapes
    repo.ts          ← THE data layer: every screen reads/writes only through this file
    db.ts            IndexedDB (Dexie) tables
    plan.ts          builds a day's plan from the weekly schedule + one-off changes
    importExport.ts  checks import files
    demo.ts          fake demo data (generated relative to today)
  i18n/              en.ts / ja.ts translations
  screens/           Today, Week, Students, Places, Schedule, Lesson log, Settings…
  components/        shared buttons, fields, layout
tests/               automatic checks (npm test)
```

**Adding cloud sync later (e.g. Supabase):** only `src/data/repo.ts` needs to change. Its functions
(`saveStudent`, `markDone`, `useDayPlan`, …) are the only way screens touch data.

**Changing a translation:** edit `src/i18n/en.ts` and `src/i18n/ja.ts` (same keys in both).
