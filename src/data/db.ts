// Dexie (IndexedDB) database. Only repo.ts and importExport.ts should import this file.
import Dexie, { type EntityTable } from 'dexie';
import type { DayNote, DayOverride, LessonLog, MetaRow, Place, Ride, RunEvent, Session, Student, WeeklyEntry } from './types';

export class SchoolRunDB extends Dexie {
  places!: EntityTable<Place, 'id'>;
  students!: EntityTable<Student, 'id'>;
  weekly!: EntityTable<WeeklyEntry, 'id'>;
  overrides!: EntityTable<DayOverride, 'id'>;
  logs!: EntityTable<LessonLog, 'id'>;
  events!: EntityTable<RunEvent, 'id'>;
  meta!: EntityTable<MetaRow, 'key'>;
  rides!: EntityTable<Ride, 'id'>;
  sessions!: EntityTable<Session, 'id'>;
  notes!: EntityTable<DayNote, 'id'>;

  constructor() {
    // Internal name from the first version. Do not change it: data saved under this name would be lost.
    super('school-run');
    this.version(1).stores({
      places: 'id, kind, name',
      students: 'id, name, schoolId, archived',
      weekly: 'id, weekday, studentId',
      overrides: 'id, date, studentId',
      logs: 'id, date, *studentIds',
      events: 'id, date, studentId, [date+studentId]',
      meta: 'key',
    });
    // v2: dated runs (shared with other staff), dated lessons/classes, day notes.
    this.version(2).stores({
      rides: 'id, date, *studentIds',
      sessions: 'id, date, *studentIds',
      notes: 'id, from',
    });
  }
}

export const db = new SchoolRunDB();
