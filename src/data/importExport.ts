// Validation of import files. Pure functions (no database access) so they are easy to test.
import { isValidDate, isValidTime } from './dates';
import type {
  BackupFile, DayNote, DayOverride, LessonLog, Place, PlaceKind, Program, Ride, RunEvent, Session, Student, Subject,
  WeeklyEntry, Weekday,
} from './types';

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  data?: Required<Omit<BackupFile, 'exportedAt' | 'isDemo' | 'myName'>> & { isDemo: boolean; myName?: string };
}

const PLACE_KINDS: PlaceKind[] = ['school', 'home', 'lessonLocation', 'other'];
const PROGRAMS: Program[] = ['english', 'support', 'pickup'];
const SUBJECTS: Subject[] = ['english', 'programming', 'event'];
const DAY_NAMES = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export function newId(prefix: string): string {
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rnd}`;
}

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v.trim() : v == null ? fallback : String(v));

function parseWeekday(v: unknown): Weekday | null {
  if (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 7) return v as Weekday;
  if (typeof v === 'string') {
    const n = Number(v);
    if (Number.isInteger(n) && n >= 1 && n <= 7) return n as Weekday;
    const i = DAY_NAMES.indexOf(v.trim().slice(0, 3).toLowerCase());
    if (i >= 0) return (i + 1) as Weekday;
  }
  return null;
}

/** Validate and normalise an import file. Never partially succeeds: any error → ok=false. */
export function validateBackup(raw: unknown): ValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['The file is not a JSON object.'] };
  }
  const r = raw as Record<string, unknown>;
  if (r.format !== undefined && r.format !== 'school-run') errors.push(`"format" must be "school-run".`);
  if (r.version !== undefined && r.version !== 1) errors.push(`Unsupported "version": ${String(r.version)} (expected 1).`);
  for (const k of ['places', 'students', 'weeklySchedule']) {
    if (!Array.isArray(r[k])) errors.push(`"${k}" must be a list ([ ... ]).`);
  }
  if (errors.length) return { ok: false, errors };

  const arr = (k: string) => (Array.isArray(r[k]) ? (r[k] as Record<string, unknown>[]) : []);

  // Places
  const places: Place[] = [];
  const placeIds = new Set<string>();
  arr('places').forEach((p, i) => {
    const where = `places[${i}]`;
    const id = str(p?.id);
    const name = str(p?.name);
    const kind = str(p?.kind) as PlaceKind;
    if (!id) errors.push(`${where}: missing "id".`);
    else if (placeIds.has(id)) errors.push(`${where}: duplicate id "${id}".`);
    if (!name) errors.push(`${where}: missing "name".`);
    if (!PLACE_KINDS.includes(kind)) errors.push(`${where}: "kind" must be one of ${PLACE_KINDS.join(', ')}.`);
    placeIds.add(id);
    places.push({
      id, name, kind, address: str(p?.address), mapsUrl: str(p?.mapsUrl) || undefined,
      phone: str(p?.phone) || undefined, note: str(p?.note) || undefined,
    });
  });
  const placeKind = new Map(places.map((p) => [p.id, p.kind]));
  const checkPlace = (where: string, field: string, id: string, kinds?: PlaceKind[]) => {
    if (!id) errors.push(`${where}: missing "${field}".`);
    else if (!placeIds.has(id)) errors.push(`${where}: "${field}" refers to unknown place "${id}".`);
    else if (kinds && !kinds.includes(placeKind.get(id)!)) errors.push(`${where}: "${field}" must be a ${kinds.join(' or ')} place.`);
  };

  // Students
  const students: Student[] = [];
  const studentIds = new Set<string>();
  arr('students').forEach((s, i) => {
    const where = `students[${i}]`;
    const id = str(s?.id);
    if (!id) errors.push(`${where}: missing "id".`);
    else if (studentIds.has(id)) errors.push(`${where}: duplicate id "${id}".`);
    studentIds.add(id);
    const name = str(s?.name);
    if (!name) errors.push(`${where}: missing "name".`);
    const program = str(s?.program, 'english') as Program;
    if (!PROGRAMS.includes(program)) errors.push(`${where}: "program" must be "english", "support" or "pickup".`);
    // School and drop-off place are optional, but must exist if given.
    const schoolId = str(s?.schoolId);
    if (schoolId) checkPlace(where, 'schoolId', schoolId);
    const homePlaceId = str(s?.homePlaceId);
    if (homePlaceId) checkPlace(where, 'homePlaceId', homePlaceId);
    students.push({
      id, name, nameKana: str(s?.nameKana) || undefined, schoolId, program, homePlaceId,
      parentName: str(s?.parentName), parentPhone: str(s?.parentPhone), notes: str(s?.notes),
      usualSchedule: str(s?.usualSchedule) || undefined, teachingNotes: str(s?.teachingNotes) || undefined,
      archived: s?.archived === true,
    });
  });
  const checkStudent = (where: string, id: string) => {
    if (!id) errors.push(`${where}: missing "studentId".`);
    else if (!studentIds.has(id)) errors.push(`${where}: unknown student "${id}".`);
  };
  const checkTime = (where: string, field: string, v: unknown, required = true) => {
    if (v === undefined || v === null || v === '') { if (required) errors.push(`${where}: missing "${field}".`); return; }
    if (!isValidTime(v)) errors.push(`${where}: "${field}" must look like "16:00".`);
  };
  const checkSubject = (where: string, v: string) => {
    if (!SUBJECTS.includes(v as Subject)) errors.push(`${where}: "subject" must be "english" or "programming".`);
  };

  // Weekly schedule
  const weekly: WeeklyEntry[] = [];
  const weeklyIds = new Set<string>();
  arr('weeklySchedule').forEach((w, i) => {
    const where = `weeklySchedule[${i}]`;
    const id = str(w?.id) || newId('w');
    if (weeklyIds.has(id)) errors.push(`${where}: duplicate id "${id}".`);
    weeklyIds.add(id);
    const weekday = parseWeekday(w?.weekday);
    if (!weekday) errors.push(`${where}: "weekday" must be 1–7 (1 = Monday) or "Mon".."Sun".`);
    const studentId = str(w?.studentId);
    checkStudent(where, studentId);
    const student = students.find((s) => s.id === studentId);
    const pickupPlaceId = str(w?.pickupPlaceId) || student?.schoolId || '';
    const dropoffPlaceId = str(w?.dropoffPlaceId) || student?.homePlaceId || '';
    if (pickupPlaceId) checkPlace(where, 'pickupPlaceId', pickupPlaceId);
    checkPlace(where, 'lessonLocationId', str(w?.lessonLocationId), ['lessonLocation']);
    if (dropoffPlaceId) checkPlace(where, 'dropoffPlaceId', dropoffPlaceId);
    const isEnglishOnly = student?.program === 'english';
    const lessonStart = str(w?.lessonStart) || (isEnglishOnly ? '16:00' : '');
    const lessonEnd = str(w?.lessonEnd) || (isEnglishOnly ? '17:30' : '');
    checkTime(where, 'pickupTime', w?.pickupTime);
    checkTime(where, 'lessonStart', lessonStart);
    checkTime(where, 'lessonEnd', lessonEnd);
    const subject = str(w?.subject, 'english');
    checkSubject(where, subject);
    if (!pickupPlaceId) errors.push(`${where}: missing "pickupPlaceId" (the student has no school).`);
    if (!dropoffPlaceId) errors.push(`${where}: missing "dropoffPlaceId" (the student has no drop-off place).`);
    weekly.push({
      id, weekday: weekday ?? 1, studentId, pickupPlaceId, pickupTime: str(w?.pickupTime),
      lessonLocationId: str(w?.lessonLocationId), lessonStart, lessonEnd, subject: subject as Subject,
      dropoffPlaceId, dropoffOrder: Number(w?.dropoffOrder ?? 1) || 1,
    });
  });

  // Optional: overrides
  const overrides: DayOverride[] = [];
  arr('overrides').forEach((o, i) => {
    const where = `overrides[${i}]`;
    if (!isValidDate(o?.date)) errors.push(`${where}: "date" must look like "2026-04-15".`);
    const type = str(o?.type);
    if (!['absent', 'extra', 'change'].includes(type)) errors.push(`${where}: "type" must be absent, extra or change.`);
    checkStudent(where, str(o?.studentId));
    if ((type === 'absent' || type === 'change') && !weeklyIds.has(str(o?.weeklyEntryId))) {
      errors.push(`${where}: "weeklyEntryId" must refer to a weekly schedule entry.`);
    }
    for (const f of ['pickupTime', 'lessonStart', 'lessonEnd']) checkTime(where, f, o?.[f], type === 'extra');
    overrides.push({ ...(o as unknown as DayOverride), id: str(o?.id) || newId('o') });
  });

  // Optional: lesson logs
  const lessonLogs: LessonLog[] = [];
  arr('lessonLogs').forEach((l, i) => {
    const where = `lessonLogs[${i}]`;
    if (!isValidDate(l?.date)) errors.push(`${where}: "date" must look like "2026-04-15".`);
    const ids = Array.isArray(l?.studentIds) ? (l.studentIds as unknown[]).map((x) => str(x)) : [];
    ids.forEach((sid) => { if (!studentIds.has(sid)) errors.push(`${where}: unknown student "${sid}".`); });
    lessonLogs.push({
      id: str(l?.id) || newId('l'), date: str(l?.date), studentIds: ids, locationId: str(l?.locationId),
      subject: (str(l?.subject, 'english') as Subject), start: str(l?.start), end: str(l?.end),
      topic: str(l?.topic), note: str(l?.note),
    });
  });

  // Optional: pickup / drop-off history
  const runEvents: RunEvent[] = [];
  arr('runEvents').forEach((e, i) => {
    const where = `runEvents[${i}]`;
    if (!isValidDate(e?.date)) errors.push(`${where}: "date" must look like "2026-04-15".`);
    checkStudent(where, str(e?.studentId));
    const kind = str(e?.kind);
    if (kind !== 'pickup' && kind !== 'dropoff') errors.push(`${where}: "kind" must be pickup or dropoff.`);
    if (Number.isNaN(Date.parse(str(e?.at)))) errors.push(`${where}: "at" must be a timestamp.`);
    runEvents.push({ id: str(e?.id) || newId('e'), date: str(e?.date), studentId: str(e?.studentId), kind: kind as RunEvent['kind'], at: str(e?.at) });
  });

  const studentList = (where: string, v: unknown): string[] => {
    const ids = Array.isArray(v) ? (v as unknown[]).map((x) => str(x)) : [];
    ids.forEach((sid) => { if (!studentIds.has(sid)) errors.push(`${where}: unknown student "${sid}".`); });
    return ids;
  };

  // Optional: dated runs
  const rides: Ride[] = [];
  arr('rides').forEach((x, i) => {
    const where = `rides[${i}]`;
    if (!isValidDate(x?.date)) errors.push(`${where}: "date" must look like "2026-04-15".`);
    checkTime(where, 'pickupTime', x?.pickupTime);
    checkTime(where, 'dropoffTime', x?.dropoffTime, false);
    const pickupPlaceId = str(x?.pickupPlaceId);
    if (pickupPlaceId) checkPlace(where, 'pickupPlaceId', pickupPlaceId);
    const ids = studentList(where, x?.studentIds);
    if (!ids.length) errors.push(`${where}: "studentIds" needs at least one student.`);
    rides.push({
      id: str(x?.id) || newId('r'), date: str(x?.date), pickupTime: str(x?.pickupTime), studentIds: ids,
      pickupPlaceId: pickupPlaceId || undefined, pickedUpBy: str(x?.pickedUpBy), droppedOffBy: str(x?.droppedOffBy),
      dropoffTime: str(x?.dropoffTime) || undefined, note: str(x?.note) || undefined,
    });
  });

  // Optional: dated lessons / classes / events
  const sessions: Session[] = [];
  arr('sessions').forEach((x, i) => {
    const where = `sessions[${i}]`;
    if (!isValidDate(x?.date)) errors.push(`${where}: "date" must look like "2026-04-15".`);
    checkPlace(where, 'locationId', str(x?.locationId), ['lessonLocation']);
    checkTime(where, 'start', x?.start);
    checkTime(where, 'end', x?.end);
    const subject = str(x?.subject, 'english');
    checkSubject(where, subject);
    sessions.push({
      id: str(x?.id) || newId('c'), date: str(x?.date), locationId: str(x?.locationId), start: str(x?.start), end: str(x?.end),
      subject: subject as Subject, title: str(x?.title) || undefined, studentIds: studentList(where, x?.studentIds),
      note: str(x?.note) || undefined,
    });
  });

  // Optional: day notes
  const notes: DayNote[] = [];
  arr('notes').forEach((x, i) => {
    const where = `notes[${i}]`;
    const from = str(x?.from);
    const to = str(x?.to);
    if (from && !isValidDate(from)) errors.push(`${where}: "from" must look like "2026-04-15".`);
    if (to && !isValidDate(to)) errors.push(`${where}: "to" must look like "2026-04-15".`);
    if (!str(x?.text)) errors.push(`${where}: missing "text".`);
    notes.push({ id: str(x?.id) || newId('n'), from: from || undefined, to: to || undefined, text: str(x?.text) });
  });

  if (errors.length) return { ok: false, errors: errors.slice(0, 50) };
  return {
    ok: true,
    errors: [],
    data: {
      format: 'school-run', version: 1, isDemo: r.isDemo === true, myName: str(r.myName) || undefined,
      places, students, weeklySchedule: weekly, overrides, lessonLogs, runEvents, rides, sessions, notes,
    },
  };
}
