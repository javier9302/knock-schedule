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
  BackupFile, DayOverride, LessonLog, Place, RunEvent, RunEventKind, Student, WeeklyEntry,
} from './types';

export { newId };

const ALL_TABLES = () => [db.places, db.students, db.weekly, db.overrides, db.logs, db.events, db.meta];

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

async function planFor(dates: string[]): Promise<DayPlan[]> {
  const [weekly, overrides, students, places, events, logs] = await Promise.all([
    db.weekly.toArray(),
    db.overrides.where('date').anyOf(dates).toArray(),
    db.students.toArray(),
    db.places.toArray(),
    db.events.where('date').anyOf(dates).toArray(),
    db.logs.where('date').anyOf(dates).toArray(),
  ]);
  return dates.map((date) => buildDayPlan({ date, weekly, overrides, students, places, events, logs }));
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
  const [s, w] = await Promise.all([
    db.students.filter((x) => x.schoolId === placeId || x.homePlaceId === placeId).count(),
    db.weekly.filter((x) => x.pickupPlaceId === placeId || x.dropoffPlaceId === placeId || x.lessonLocationId === placeId).count(),
  ]);
  return s + w;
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
  const [places, students, weeklySchedule, overrides, lessonLogs, runEvents, isDemo] = await Promise.all([
    db.places.toArray(), db.students.toArray(), db.weekly.toArray(), db.overrides.toArray(),
    db.logs.toArray(), db.events.toArray(), db.meta.get('isDemo'),
  ]);
  return {
    format: 'school-run', version: 1, exportedAt: new Date().toISOString(), isDemo: isDemo?.value === true,
    places, students, weeklySchedule, overrides, lessonLogs, runEvents,
  };
}

export function checkImport(raw: unknown): ValidationResult {
  return validateBackup(raw);
}

/**
 * Write validated data. mode "replace" deletes everything first;
 * mode "merge" adds new records and updates ones with the same id.
 */
export async function importData(data: NonNullable<ValidationResult['data']>, mode: 'replace' | 'merge'): Promise<void> {
  await db.transaction('rw', ALL_TABLES(), async () => {
    if (mode === 'replace') await Promise.all(ALL_TABLES().map((t) => t.clear()));
    await db.places.bulkPut(data.places);
    await db.students.bulkPut(data.students);
    await db.weekly.bulkPut(data.weeklySchedule);
    await db.overrides.bulkPut(data.overrides);
    await db.logs.bulkPut(data.lessonLogs);
    await db.events.bulkPut(data.runEvents);
    // Real data replaces demo data → badge off. Merging into demo keeps it on.
    if (mode === 'replace') await db.meta.put({ key: 'isDemo', value: data.isDemo });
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
