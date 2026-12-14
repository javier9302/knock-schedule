// All data shapes used by the app. Times are "HH:MM" (24h), dates are "YYYY-MM-DD" (local).

export type PlaceKind = 'school' | 'home' | 'lessonLocation' | 'other';
export type Program = 'english' | 'support';
export type Subject = 'english' | 'programming';
/** 1 = Monday … 7 = Sunday (ISO weekday) */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface Place {
  id: string;
  name: string;
  kind: PlaceKind;
  address: string;
  /** Optional custom map link. If empty, a Google Maps search for the address is used. */
  mapsUrl?: string;
  note?: string;
}

export interface Student {
  id: string;
  name: string;
  nameKana?: string;
  schoolId: string;
  program: Program;
  /** Drop-off place (usually the student's home). */
  homePlaceId: string;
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
}
