// ─────────────────────────────────────────────────────────────────────────────
// THE DATA LAYER. Every screen reads and writes data only through this file.
// To add cloud sync later (e.g. Supabase), replace the bodies of these functions
// and hooks; the screens do not need to change.
// ─────────────────────────────────────────────────────────────────────────────
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { addDays } from './dates';
import { buildDemoData } from './demo';
import { newId, validateBackup, type ValidationResult } from './importExport';
import { buildDayPlan, type DayPlan } from './plan';
import type {
  BackupFile, DayNote, DayOverride, LessonLog, Place, Ride, RunEvent, RunEventKind, Session, Student, WeeklyEntry,
} from './types';

export { newId };

const ALL_TABLES = () => [db.places, db.students, db.weekly, db.overrides, db.logs, db.events, db.meta, db.rides, db.sessions, db.notes];
/** The schedule (what the "Update schedule" import replaces). Logs and pickup history are kept. */
const SCHEDULE_TABLES = () => [db.places, db.students, db.weekly, db.overrides, db.rides, db.sessions, db.notes];

// ── Reading (React hooks, update live when data changes) ─────────────────────

export function usePlaces(): Place[] | undefined {
  return useLiveQuery(() => db.places.toArray().then((ps) => ps.sort(byName)), []);
}

export function useStudents(): Student[] | undefined {
  return useLiveQuery(() => db.students.toArray().then((ss) => ss.sort(byName)), []);
}

export function useStudent(id: string | undefined): Student | null | undefined {
  return useLiveQuery(async () => (id ? (await db.students.get(id)) ?? null : null), [id]);
}

export function usePlace(id: string | undefined): Place | null | undefined {
  return useLiveQuery(async () => (id ? (await db.places.get(id)) ?? null : null), [id]);
}

export function useWeekly(): WeeklyEntry[] | undefined {
  return useLiveQuery(() => db.weekly.toArray(), []);
}

export function useOverridesFrom(fromDate: string): DayOverride[] | undefined {
  return useLiveQuery(() => db.overrides.where('date').aboveOrEqual(fromDate).sortBy('date'), [fromDate]);
}

export function useOverride(id: string | undefined): DayOverride | null | undefined {
  return useLiveQuery(async () => (id ? (await db.overrides.get(id)) ?? null : null), [id]);
}

export function useLessonLogs(limit = 100): LessonLog[] | undefined {
  return useLiveQuery(async () => (await db.logs.orderBy('date').reverse().limit(limit).toArray()), [limit]);
}

export function useLessonLog(id: string | undefined): LessonLog | null | undefined {
  return useLiveQuery(async () => (id ? (await db.logs.get(id)) ?? null : null), [id]);
}

export function useIsDemo(): boolean {
  return useLiveQuery(async () => (await db.meta.get('isDemo'))?.value === true, []) ?? false;
}

export function useMyName(): string | undefined {
  return useLiveQuery(async () => ((await db.meta.get('myName'))?.value as string | undefined) ?? '', []);
}

export async function setMyName(name: string): Promise<void> {
  await db.meta.put({ key: 'myName', value: name.trim() });
}

async function planFor(dates: string[]): Promise<DayPlan[]> {
  const [weekly, overrides, students, places, events, logs, rides, sessions, notes, myName] = await Promise.all([
    db.weekly.toArray(),
    db.overrides.where('date').anyOf(dates).toArray(),
    db.students.toArray(),
    db.places.toArray(),
    db.events.where('date').anyOf(dates).toArray(),
    db.logs.where('date').anyOf(dates).toArray(),
    db.rides.where('date').anyOf(dates).toArray(),
    db.sessions.where('date').anyOf(dates).toArray(),
    db.notes.toArray(),
    db.meta.get('myName'),
  ]);
  return dates.map((date) => buildDayPlan({
    date, weekly, overrides, students, places, events, logs, rides, sessions, notes, myName: myName?.value as string | undefined,
  }));
}

export function useRide(id: string | undefined): Ride | null | undefined {
  return useLiveQuery(async () => (id ? (await db.rides.get(id)) ?? null : null), [id]);
}

export function useSession(id: string | undefined): Session | null | undefined {
  return useLiveQuery(async () => (id ? (await db.sessions.get(id)) ?? null : null), [id]);
}

export function useNotes(): DayNote[] | undefined {
  return useLiveQuery(async () => (await db.notes.toArray()).sort((a, b) => (a.from ?? '').localeCompare(b.from ?? '')), []);
}

export function useNote(id: string | undefined): DayNote | null | undefined {
  return useLiveQuery(async () => (id ? (await db.notes.get(id)) ?? null : null), [id]);
}

/** Dated runs and lessons for a student from a date on. */
export function useStudentUpcoming(studentId: string | undefined, fromDate: string) {
  return useLiveQuery(async () => {
    if (!studentId) return { rides: [] as Ride[], sessions: [] as Session[] };
    const [rides, sessions] = await Promise.all([
      db.rides.where('studentIds').equals(studentId).filter((r) => r.date >= fromDate).toArray(),
      db.sessions.where('studentIds').equals(studentId).filter((x) => x.date >= fromDate).toArray(),
    ]);
    return {
      rides: rides.sort((a, b) => a.date.localeCompare(b.date) || a.pickupTime.localeCompare(b.pickupTime)),
      sessions: sessions.sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start)),
    };
  }, [studentId, fromDate]);
}

export function useDayPlan(date: string): DayPlan | undefined {
  return useLiveQuery(async () => (await planFor([date]))[0], [date]);
}

export function useWeekPlans(monday: string): DayPlan[] | undefined {
  return useLiveQuery(() => planFor([0, 1, 2, 3, 4, 5, 6].map((i) => addDays(monday, i))), [monday]);
}

export interface StudentHistory {
  logs: LessonLog[];
  events: RunEvent[];
  weekly: WeeklyEntry[];
}

export function useStudentHistory(studentId: string | undefined): StudentHistory | undefined {
  return useLiveQuery(async () => {
    if (!studentId) return { logs: [], events: [], weekly: [] };
    const [logs, events, weekly] = await Promise.all([
      db.logs.where('studentIds').equals(studentId).toArray(),
      db.events.where('studentId').equals(studentId).toArray(),
      db.weekly.where('studentId').equals(studentId).toArray(),
    ]);
    return {
      logs: logs.sort((a, b) => b.date.localeCompare(a.date) || b.start.localeCompare(a.start)),
      events: events.sort((a, b) => b.at.localeCompare(a.at)),
      weekly: weekly.sort((a, b) => a.weekday - b.weekday || a.lessonStart.localeCompare(b.lessonStart)),
    };
  }, [studentId]);
}

/** Counts of things that use a place (to block deleting a place that is in use). */
export async function placeUsage(placeId: string): Promise<number> {
  const [s, w, r, x] = await Promise.all([
    db.students.filter((x) => x.schoolId === placeId || x.homePlaceId === placeId).count(),
    db.weekly.filter((x) => x.pickupPlaceId === placeId || x.dropoffPlaceId === placeId || x.lessonLocationId === placeId).count(),
    db.rides.filter((x) => x.pickupPlaceId === placeId).count(),
    db.sessions.filter((x) => x.locationId === placeId).count(),
  ]);
  return s + w + r + x;
}

// ── Writing ──────────────────────────────────────────────────────────────────

export async function savePlace(p: Place): Promise<string> {
  const id = p.id || newId('p');
  await db.places.put({ ...p, id });
  return id;
}

export async function deletePlace(id: string): Promise<boolean> {
  if ((await placeUsage(id)) > 0) return false;
  await db.places.delete(id);
  return true;
}

export async function saveStudent(s: Student): Promise<string> {
  const id = s.id || newId('s');
  await db.students.put({ ...s, id });
  return id;
}

export async function setStudentArchived(id: string, archived: boolean): Promise<void> {
  await db.students.update(id, { archived });
}

export async function saveWeeklyEntry(e: WeeklyEntry): Promise<string> {
  const id = e.id || newId('w');
  await db.weekly.put({ ...e, id });
  return id;
}

export async function deleteWeeklyEntry(id: string): Promise<void> {
  await db.transaction('rw', db.weekly, db.overrides, async () => {
    await db.weekly.delete(id);
    await db.overrides.filter((o) => o.weeklyEntryId === id).delete();
  });
}

export async function saveOverride(o: DayOverride): Promise<string> {
  const id = o.id || newId('o');
  await db.overrides.put({ ...o, id });
  return id;
}

export async function deleteOverride(id: string): Promise<void> {
  await db.overrides.delete(id);
}

export async function saveRide(r: Ride): Promise<string> {
  const id = r.id || newId('r');
  await db.rides.put({ ...r, id });
  return id;
}

export async function deleteRide(id: string): Promise<void> {
  await db.rides.delete(id);
}

export async function saveSession(x: Session): Promise<string> {
  const id = x.id || newId('c');
  await db.sessions.put({ ...x, id });
  return id;
}

export async function deleteSession(id: string): Promise<void> {
  await db.sessions.delete(id);
}

export async function saveNote(n: DayNote): Promise<string> {
  const id = n.id || newId('n');
  await db.notes.put({ ...n, id });
  return id;
}

export async function deleteNote(id: string): Promise<void> {
  await db.notes.delete(id);
}

/** Tap "✓ Picked up" / "✓ Dropped off": stores the current time. */
export async function markDone(date: string, studentId: string, kind: RunEventKind): Promise<void> {
  const existing = await db.events.where('[date+studentId]').equals([date, studentId]).filter((e) => e.kind === kind).count();
  if (existing > 0) return;
  await db.events.add({ id: newId('e'), date, studentId, kind, at: new Date().toISOString() });
}

export async function undoEvent(eventId: string): Promise<void> {
  await db.events.delete(eventId);
}

export async function saveLessonLog(l: LessonLog): Promise<string> {
  const id = l.id || newId('l');
  await db.logs.put({ ...l, id });
  return id;
}

export async function deleteLessonLog(id: string): Promise<void> {
  await db.logs.delete(id);
}

// ── Backup, demo, reset ──────────────────────────────────────────────────────

export async function exportAll(): Promise<BackupFile> {
  const [places, students, weeklySchedule, overrides, lessonLogs, runEvents, isDemo, rides, sessions, notes, myName] = await Promise.all([
    db.places.toArray(), db.students.toArray(), db.weekly.toArray(), db.overrides.toArray(),
    db.logs.toArray(), db.events.toArray(), db.meta.get('isDemo'),
    db.rides.toArray(), db.sessions.toArray(), db.notes.toArray(), db.meta.get('myName'),
  ]);
  return {
    format: 'school-run', version: 1, exportedAt: new Date().toISOString(), isDemo: isDemo?.value === true,
    myName: (myName?.value as string | undefined) || undefined,
    places, students, weeklySchedule, overrides, lessonLogs, runEvents, rides, sessions, notes,
  };
}

export function checkImport(raw: unknown): ValidationResult {
  return validateBackup(raw);
}

export type ImportMode = 'replace' | 'schedule' | 'merge';

/**
 * Write validated data.
 * - replace:  delete everything first.
 * - schedule: replace students, places and the whole schedule, but KEEP lesson logs and
 *             pickup/drop-off history (use this to re-import an updated schedule).
 * - merge:    add new records and update ones with the same id.
 */
export async function importData(data: NonNullable<ValidationResult['data']>, mode: ImportMode): Promise<void> {
  await db.transaction('rw', ALL_TABLES(), async () => {
    if (mode === 'replace') await Promise.all(ALL_TABLES().map((t) => t.clear()));
    if (mode === 'schedule') await Promise.all(SCHEDULE_TABLES().map((t) => t.clear()));
    await db.places.bulkPut(data.places);
    await db.students.bulkPut(data.students);
    await db.weekly.bulkPut(data.weeklySchedule);
    await db.overrides.bulkPut(data.overrides);
    await db.logs.bulkPut(data.lessonLogs);
    await db.events.bulkPut(data.runEvents);
    await db.rides.bulkPut(data.rides);
    await db.sessions.bulkPut(data.sessions);
    await db.notes.bulkPut(data.notes);
    if (data.myName) await db.meta.put({ key: 'myName', value: data.myName });
    // Real data replaces demo data → badge off. Merging into demo keeps it on.
    if (mode !== 'merge') await db.meta.put({ key: 'isDemo', value: data.isDemo });
  });
}

export async function loadDemoData(): Promise<void> {
  const res = validateBackup(buildDemoData());
  if (!res.ok || !res.data) throw new Error('Demo data is invalid: ' + res.errors.join('; '));
  await importData({ ...res.data, isDemo: true }, 'replace');
}

export async function wipeAll(): Promise<void> {
  await db.transaction('rw', ALL_TABLES(), async () => {
    await Promise.all(ALL_TABLES().map((t) => t.clear()));
    await db.meta.put({ key: 'isDemo', value: false }); // keeps the welcome screen from coming back
  });
}

/** True when the database has never been used (first launch). */
export async function isEmpty(): Promise<boolean> {
  const [p, s, m] = await Promise.all([db.places.count(), db.students.count(), db.meta.count()]);
  return p === 0 && s === 0 && m === 0;
}

export async function markInitialised(): Promise<void> {
  if (!(await db.meta.get('isDemo'))) await db.meta.put({ key: 'isDemo', value: false });
}

function byName<T extends { name: string }>(a: T, b: T) {
  return a.name.localeCompare(b.name);
}
