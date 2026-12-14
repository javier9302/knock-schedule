// Pure logic: turn the weekly schedule + one-off changes into a plan for one date.
import { durationMinutes, minutesOf, weekdayOf } from './dates';
import type {
  DayNote, DayOverride, LessonLog, Place, Ride, RunEvent, Session, Student, Subject, WeeklyEntry,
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

/** One kid inside a run card. */
export interface RideKid {
  studentId: string;
  student?: Student;
  /** Drop-off cards: the kid's own drop-off place. */
  dropoffPlace?: Place;
  doneEvent?: RunEvent;
}

/** A card on Today: one pickup or drop-off stop, with one or more kids. */
export interface RideItem {
  key: string;
  source: 'weekly' | 'extra' | 'ride';
  changed: boolean;
  time: string;
  /** Pickup cards: where. */
  place?: Place;
  kids: RideKid[];
  /** Ride id for dated runs (to edit them). */
  rideId?: string;
  /** Override id for weekly-based extra/changed slots. */
  overrideId?: string;
  /** Who does the other leg, as written ("Ken"); empty = not listed; "me" = the user. */
  otherLeg: string;
  /** Time of the other leg (pickup time on drop-off cards). */
  otherLegTime?: string;
  note?: string;
  dropoffOrder: number;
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
  title?: string;
  note?: string;
  sessionId?: string;
  log?: LessonLog;
}

export interface TeamRide {
  ride: Ride;
  students: Student[];
  place?: Place;
  mine: { pickup: boolean; dropoff: boolean };
}

export interface AbsentItem {
  override: DayOverride;
  student?: Student;
}

export interface DayPlan {
  date: string;
  slots: DaySlot[];
  pickups: RideItem[];
  dropoffs: RideItem[];
  lessons: LessonGroup[];
  teamRides: TeamRide[];
  notes: DayNote[];
  absences: AbsentItem[];
  pickedUp: number;
  pickupTotal: number;
  droppedOff: number;
  dropoffTotal: number;
  isEmpty: boolean;
}

export interface PlanInput {
  date: string;
  weekly: WeeklyEntry[];
  overrides: DayOverride[];
  students: Student[];
  places: Place[];
  events: RunEvent[];
  logs: LessonLog[];
  rides?: Ride[];
  sessions?: Session[];
  notes?: DayNote[];
  /** The user's name as written in rides. */
  myName?: string;
}

const DEFAULT_DROPOFF = '18:00';

/** "Ken, Alex" contains "Alex"? (case-insensitive, split on , 、 / & and "and") */
export function namesInclude(list: string | undefined, name: string | undefined): boolean {
  if (!list || !name) return false;
  const want = name.trim().toLowerCase();
  if (!want) return false;
  return list.split(/[,、/&]|\band\b/i).some((n) => n.trim().toLowerCase() === want);
}

export function notesForDate(notes: DayNote[], date: string): DayNote[] {
  return notes.filter((n) => n.from && n.from <= date && (n.to || n.from) >= date);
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
  const rides = (input.rides ?? []).filter((r) => r.date === date);
  const sessions = (input.sessions ?? []).filter((x) => x.date === date);
  const studentById = new Map(students.map((s) => [s.id, s]));
  const placeById = new Map(places.map((p) => [p.id, p]));
  const active = new Set(students.filter((s) => !s.archived).map((s) => s.id));
  const slots = resolveSlots(date, weekly, overrides, active);
  const dayEvents = events.filter((e) => e.date === date);
  const findEvent = (studentId: string, kind: RunEvent['kind']) =>
    dayEvents.filter((e) => e.studentId === studentId && e.kind === kind).sort((a, b) => a.at.localeCompare(b.at))[0];
  const kid = (studentId: string, kind: RunEvent['kind'], dropoffPlaceId?: string): RideKid => ({
    studentId,
    student: studentById.get(studentId),
    dropoffPlace: kind === 'dropoff' ? placeById.get(dropoffPlaceId || studentById.get(studentId)?.homePlaceId || '') : undefined,
    doneEvent: findEvent(studentId, kind),
  });
  const byTime = (a: { time: string }, b: { time: string }) => minutesOf(a.time) - minutesOf(b.time);

  // ── Lessons: weekly groups + dated sessions ──
  const groups = new Map<string, LessonGroup>();
  for (const s of slots) {
    const key = `${s.lessonLocationId}|${s.lessonStart}|${s.lessonEnd}|${s.subject}`;
    let g = groups.get(key);
    if (!g) {
      g = {
        key, locationId: s.lessonLocationId, location: placeById.get(s.lessonLocationId), start: s.lessonStart, end: s.lessonEnd,
        minutes: durationMinutes(s.lessonStart, s.lessonEnd), subject: s.subject, students: [],
      };
      groups.set(key, g);
    }
    const st = studentById.get(s.studentId);
    if (st && !g.students.includes(st)) g.students.push(st);
  }
  const lessonGroups: LessonGroup[] = [...groups.values()];
  for (const x of sessions) {
    lessonGroups.push({
      key: x.id, sessionId: x.id, locationId: x.locationId, location: placeById.get(x.locationId), start: x.start, end: x.end,
      minutes: durationMinutes(x.start, x.end), subject: x.subject, title: x.title, note: x.note,
      students: x.studentIds.map((id) => studentById.get(id)).filter((s): s is Student => !!s),
    });
  }
  const dayLogs = logs.filter((l) => l.date === date);
  const lessons = lessonGroups
    .map((g) => ({
      ...g,
      students: [...g.students].sort((a, b) => a.name.localeCompare(b.name)),
      log: dayLogs.find((l) => l.locationId === g.locationId && l.start === g.start && l.subject === g.subject),
    }))
    .sort((a, b) => minutesOf(a.start) - minutesOf(b.start) || (a.location?.name ?? '').localeCompare(b.location?.name ?? ''));

  /** When a kid's lessons end today (for drop-off times). */
  const lessonEndFor = (studentId: string) => {
    const ends = lessons.filter((g) => g.students.some((s) => s.id === studentId)).map((g) => g.end);
    return ends.sort().pop();
  };

  // ── Weekly slots: I do both legs ──
  const firstByStudent = new Map<string, DaySlot>();
  for (const s of [...slots].sort((a, b) => minutesOf(a.pickupTime) - minutesOf(b.pickupTime))) {
    if (!firstByStudent.has(s.studentId)) firstByStudent.set(s.studentId, s);
  }
  const lastByStudent = new Map<string, DaySlot>();
  for (const s of [...slots].sort((a, b) => minutesOf(a.lessonEnd) - minutesOf(b.lessonEnd))) lastByStudent.set(s.studentId, s);

  const pickups: RideItem[] = [...firstByStudent.values()].map((slot) => ({
    key: `p-${slot.key}`, source: slot.source, changed: slot.changed, time: slot.pickupTime,
    place: placeById.get(slot.pickupPlaceId), kids: [kid(slot.studentId, 'pickup')],
    overrideId: slot.overrideId, otherLeg: 'me', dropoffOrder: 0,
  }));
  const dropoffs: RideItem[] = [...lastByStudent.values()].map((slot) => ({
    key: `d-${slot.key}`, source: slot.source, changed: slot.changed, time: slot.lessonEnd,
    kids: [kid(slot.studentId, 'dropoff', slot.dropoffPlaceId)],
    overrideId: slot.overrideId, otherLeg: 'me', dropoffOrder: slot.dropoffOrder,
  }));

  // ── Dated runs (shared with other staff) ──
  const me = input.myName;
  const teamRides: TeamRide[] = [];
  for (const r of [...rides].sort((a, b) => minutesOf(a.pickupTime) - minutesOf(b.pickupTime))) {
    const ids = r.studentIds.filter((id) => !studentById.get(id)?.archived);
    const mine = { pickup: namesInclude(r.pickedUpBy, me), dropoff: namesInclude(r.droppedOffBy, me) };
    const pickupPlace = placeById.get(r.pickupPlaceId ?? '');
    teamRides.push({ ride: r, students: ids.map((id) => studentById.get(id)).filter((s): s is Student => !!s), place: pickupPlace, mine });
    if (!ids.length) continue;
    if (mine.pickup) {
      pickups.push({
        key: `p-${r.id}`, source: 'ride', changed: false, time: r.pickupTime, place: pickupPlace,
        kids: ids.map((id) => kid(id, 'pickup')), rideId: r.id,
        otherLeg: mine.dropoff ? 'me' : r.droppedOffBy, note: r.note, dropoffOrder: 0,
      });
    }
    if (mine.dropoff) {
      const time = r.dropoffTime || ids.map(lessonEndFor).filter((x): x is string => !!x).sort().pop() || DEFAULT_DROPOFF;
      dropoffs.push({
        key: `d-${r.id}`, source: 'ride', changed: false, time,
        kids: ids.map((id) => kid(id, 'dropoff')), rideId: r.id,
        otherLeg: mine.pickup ? 'me' : r.pickedUpBy, otherLegTime: r.pickupTime, note: r.note, dropoffOrder: 50,
      });
    }
  }
  pickups.sort((a, b) => byTime(a, b) || (a.place?.name ?? '').localeCompare(b.place?.name ?? ''));
  dropoffs.sort((a, b) => byTime(a, b) || a.dropoffOrder - b.dropoffOrder);

  const absences: AbsentItem[] = overrides
    .filter((o) => o.date === date && o.type === 'absent')
    .map((o) => ({ override: o, student: studentById.get(o.studentId) }));

  const count = (items: RideItem[]) => items.reduce((n, i) => n + i.kids.length, 0);
  const done = (items: RideItem[]) => items.reduce((n, i) => n + i.kids.filter((k) => k.doneEvent).length, 0);

  return {
    date, slots, pickups, dropoffs, lessons, teamRides, absences,
    notes: notesForDate(input.notes ?? [], date),
    pickedUp: done(pickups), pickupTotal: count(pickups),
    droppedOff: done(dropoffs), dropoffTotal: count(dropoffs),
    isEmpty: !pickups.length && !dropoffs.length && !lessons.length && !teamRides.length,
  };
}
