// All data shapes used by the app. Times are "HH:MM" (24h), dates are "YYYY-MM-DD" (local).

export type PlaceKind = 'school' | 'home' | 'lessonLocation' | 'other';
/** english = English only (Knock class), support = HOME BASE lessons, pickup = pickup only */
export type Program = 'english' | 'support' | 'pickup';
export type Subject = 'english' | 'programming' | 'event';
/** 1 = Monday … 7 = Sunday (ISO weekday) */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface Place {
  id: string;
  name: string;
  kind: PlaceKind;
  address: string;
  /** Optional custom map link. If empty, a Google Maps search for the address is used. */
  mapsUrl?: string;
  phone?: string;
  note?: string;
}

export interface Student {
  id: string;
  name: string;
  /** Name in Japanese (kanji or kana). */
  nameKana?: string;
  /** School / pickup place. Empty string = not known yet. */
  schoolId: string;
  program: Program;
  /** Drop-off place (usually the student's home). Empty string = not known yet. */
  homePlaceId: string;
  /** e.g. "English · Mon, Wed" */
  usualSchedule?: string;
  /** How they learn best, progress, etc. */
  teachingNotes?: string;
  parentName: string;
  parentPhone: string;
  /** Short practical notes only, e.g. "front seat". */
  notes: string;
  archived: boolean;
}

/** One student on one weekday: pickup → lesson → drop-off. */
export interface WeeklyEntry {
  id: string;
  weekday: Weekday;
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

export type OverrideType = 'absent' | 'extra' | 'change';

/**
 * A one-off change for a single date.
 * - absent: the weekly entry `weeklyEntryId` does not happen that day
 * - change: the weekly entry happens with the given fields replaced
 * - extra:  a new slot that day (all slot fields are required)
 */
export interface DayOverride {
  id: string;
  date: string;
  type: OverrideType;
  studentId: string;
  weeklyEntryId?: string;
  pickupPlaceId?: string;
  pickupTime?: string;
  lessonLocationId?: string;
  lessonStart?: string;
  lessonEnd?: string;
  subject?: Subject;
  dropoffPlaceId?: string;
  dropoffOrder?: number;
  note?: string;
}

export interface LessonLog {
  id: string;
  date: string;
  studentIds: string[];
  locationId: string;
  subject: Subject;
  start: string;
  end: string;
  topic: string;
  note: string;
}

/**
 * A dated run: a group of kids picked up at one time and place.
 * pickedUpBy / droppedOffBy are staff names as written in the schedule ("Alex", "Ken, Alex").
 * The app shows a leg on "Today" when it contains the user's own name (Settings → Your name).
 */
export interface Ride {
  id: string;
  date: string;
  pickupTime: string;
  studentIds: string[];
  pickupPlaceId?: string;
  pickedUpBy: string;
  droppedOffBy: string;
  /** Usually after the lesson; empty = 18:00 */
  dropoffTime?: string;
  note?: string;
}

/** A dated lesson, class or event (e.g. the Knock English class on 12/14). */
export interface Session {
  id: string;
  date: string;
  locationId: string;
  start: string;
  end: string;
  subject: Subject;
  title?: string;
  studentIds: string[];
  note?: string;
}

/** A note for a day or a date range (closures, parties, working hours) or a general note (no dates). */
export interface DayNote {
  id: string;
  from?: string;
  to?: string;
  text: string;
}

export type RunEventKind = 'pickup' | 'dropoff';

export interface RunEvent {
  id: string;
  date: string;
  studentId: string;
  kind: RunEventKind;
  /** ISO timestamp of when the button was tapped. */
  at: string;
}

export interface MetaRow {
  key: string;
  value: unknown;
}

/** The import/export file format. */
export interface BackupFile {
  format: 'school-run';
  version: 1;
  exportedAt?: string;
  isDemo?: boolean;
  places: Place[];
  students: Student[];
  weeklySchedule: WeeklyEntry[];
  overrides?: DayOverride[];
  lessonLogs?: LessonLog[];
  runEvents?: RunEvent[];
  rides?: Ride[];
  sessions?: Session[];
  notes?: DayNote[];
  /** The user's own name as written in pickedUpBy / droppedOffBy. */
  myName?: string;
}
