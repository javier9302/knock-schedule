// Pure logic: turn the weekly schedule + one-off changes into a plan for one date.
import { durationMinutes, minutesOf, weekdayOf } from './dates';
import type {
  DayOverride, LessonLog, Place, RunEvent, Student, Subject, WeeklyEntry,
} from './types';

/** A resolved slot for one student on one date. */
export interface DaySlot {
  key: string; // weekly entry id or override id
  source: 'weekly' | 'extra';
  changed: boolean; // a "change" override was applied
  overrideId?: string;
  weeklyEntryId?: string;
  studentId: string;
  pickupPlaceId: string;
  pickupTime: string;
  lessonLocationId: string;
  lessonStart: string;
  lessonEnd: string;
  subject: Subject;
  dropoffPlaceId: string;
  dropoffOrder: number;
}

export interface PickupItem {
  slot: DaySlot;
  student?: Student;
  place?: Place;
  doneEvent?: RunEvent;
}

export interface LessonGroup {
  key: string;
  locationId: string;
  location?: Place;
  start: string;
  end: string;
  minutes: number;
  subject: Subject;
  students: Student[];
  log?: LessonLog;
}

export interface DropoffItem {
  slot: DaySlot;
  student?: Student;
  place?: Place;
  doneEvent?: RunEvent;
}

export interface AbsentItem {
  override: DayOverride;
  student?: Student;
}

export interface DayPlan {
  date: string;
  slots: DaySlot[];
  pickups: PickupItem[];
  lessons: LessonGroup[];
  dropoffs: DropoffItem[];
  absences: AbsentItem[];
  pickedUp: number;
  droppedOff: number;
  total: number;
}

export interface PlanInput {
  date: string;
  weekly: WeeklyEntry[];
  overrides: DayOverride[];
  students: Student[];
  places: Place[];
  events: RunEvent[];
  logs: LessonLog[];
}

/** Resolve which slots happen on a date. Archived students are skipped. */
export function resolveSlots(
  date: string,
  weekly: WeeklyEntry[],
  overrides: DayOverride[],
  activeStudentIds: Set<string>,
): DaySlot[] {
  const wd = weekdayOf(date);
  const todays = overrides.filter((o) => o.date === date);
  const slots: DaySlot[] = [];

  for (const e of weekly) {
    if (e.weekday !== wd || !activeStudentIds.has(e.studentId)) continue;
    const absent = todays.find((o) => o.type === 'absent' && o.weeklyEntryId === e.id);
    if (absent) continue;
    const change = todays.find((o) => o.type === 'change' && o.weeklyEntryId === e.id);
    const slot: DaySlot = {
      key: e.id,
      source: 'weekly',
      changed: !!change,
      overrideId: change?.id,
      weeklyEntryId: e.id,
      studentId: e.studentId,
      pickupPlaceId: change?.pickupPlaceId ?? e.pickupPlaceId,
      pickupTime: change?.pickupTime ?? e.pickupTime,
      lessonLocationId: change?.lessonLocationId ?? e.lessonLocationId,
      lessonStart: change?.lessonStart ?? e.lessonStart,
      lessonEnd: change?.lessonEnd ?? e.lessonEnd,
      subject: change?.subject ?? e.subject,
      dropoffPlaceId: change?.dropoffPlaceId ?? e.dropoffPlaceId,
      dropoffOrder: change?.dropoffOrder ?? e.dropoffOrder,
    };
    slots.push(slot);
  }

  for (const o of todays) {
    if (o.type !== 'extra' || !activeStudentIds.has(o.studentId)) continue;
    if (!o.pickupPlaceId || !o.pickupTime || !o.lessonLocationId || !o.lessonStart || !o.lessonEnd || !o.dropoffPlaceId) continue;
    slots.push({
      key: o.id,
      source: 'extra',
      changed: false,
      overrideId: o.id,
      studentId: o.studentId,
      pickupPlaceId: o.pickupPlaceId,
      pickupTime: o.pickupTime,
      lessonLocationId: o.lessonLocationId,
      lessonStart: o.lessonStart,
      lessonEnd: o.lessonEnd,
      subject: o.subject ?? 'english',
      dropoffPlaceId: o.dropoffPlaceId,
      dropoffOrder: o.dropoffOrder ?? 99,
    });
  }
  return slots;
}

export function buildDayPlan(input: PlanInput): DayPlan {
  const { date, weekly, overrides, students, places, events, logs } = input;
  const studentById = new Map(students.map((s) => [s.id, s]));
  const placeById = new Map(places.map((p) => [p.id, p]));
  const active = new Set(students.filter((s) => !s.archived).map((s) => s.id));
  const slots = resolveSlots(date, weekly, overrides, active);
  const dayEvents = events.filter((e) => e.date === date);
  const findEvent = (studentId: string, kind: RunEvent['kind']) =>
    dayEvents.filter((e) => e.studentId === studentId && e.kind === kind).sort((a, b) => a.at.localeCompare(b.at))[0];

  // One pickup / drop-off per student per day (if a student had two slots, use the earliest pickup).
  const byStudent = new Map<string, DaySlot>();
  for (const s of [...slots].sort((a, b) => minutesOf(a.pickupTime) - minutesOf(b.pickupTime))) {
    if (!byStudent.has(s.studentId)) byStudent.set(s.studentId, s);
  }
  const firstSlots = [...byStudent.values()];

  const pickups: PickupItem[] = firstSlots
    .map((slot) => ({
      slot,
      student: studentById.get(slot.studentId),
      place: placeById.get(slot.pickupPlaceId),
      doneEvent: findEvent(slot.studentId, 'pickup'),
    }))
    .sort((a, b) => minutesOf(a.slot.pickupTime) - minutesOf(b.slot.pickupTime)
      || (a.place?.name ?? '').localeCompare(b.place?.name ?? ''));

  // For drop-offs use each student's last slot of the day.
  const lastByStudent = new Map<string, DaySlot>();
  for (const s of [...slots].sort((a, b) => minutesOf(a.lessonEnd) - minutesOf(b.lessonEnd))) {
    lastByStudent.set(s.studentId, s);
  }
  const dropoffs: DropoffItem[] = [...lastByStudent.values()]
    .map((slot) => ({
      slot,
      student: studentById.get(slot.studentId),
      place: placeById.get(slot.dropoffPlaceId),
      doneEvent: findEvent(slot.studentId, 'dropoff'),
    }))
    .sort((a, b) => minutesOf(a.slot.lessonEnd) - minutesOf(b.slot.lessonEnd)
      || a.slot.dropoffOrder - b.slot.dropoffOrder);

  // Group lessons by location + time + subject.
  const groups = new Map<string, LessonGroup>();
  for (const s of slots) {
    const key = `${s.lessonLocationId}|${s.lessonStart}|${s.lessonEnd}|${s.subject}`;
    let g = groups.get(key);
    if (!g) {
      g = {
        key,
        locationId: s.lessonLocationId,
        location: placeById.get(s.lessonLocationId),
        start: s.lessonStart,
        end: s.lessonEnd,
        minutes: durationMinutes(s.lessonStart, s.lessonEnd),
        subject: s.subject,
        students: [],
      };
      groups.set(key, g);
    }
    const st = studentById.get(s.studentId);
    if (st && !g.students.includes(st)) g.students.push(st);
  }
  const dayLogs = logs.filter((l) => l.date === date);
  const lessons = [...groups.values()]
    .map((g) => ({
      ...g,
      students: g.students.sort((a, b) => a.name.localeCompare(b.name)),
      log: dayLogs.find((l) => l.locationId === g.locationId && l.start === g.start && l.subject === g.subject),
    }))
    .sort((a, b) => minutesOf(a.start) - minutesOf(b.start) || (a.location?.name ?? '').localeCompare(b.location?.name ?? ''));

  const absences: AbsentItem[] = overrides
    .filter((o) => o.date === date && o.type === 'absent')
    .map((o) => ({ override: o, student: studentById.get(o.studentId) }));

  return {
    date,
    slots,
    pickups,
    lessons,
    dropoffs,
    absences,
    pickedUp: pickups.filter((p) => p.doneEvent).length,
    droppedOff: dropoffs.filter((d) => d.doneEvent).length,
    total: pickups.length,
  };
}
