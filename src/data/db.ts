// Dexie (IndexedDB) database. Only repo.ts and importExport.ts should import this file.
import Dexie, { type EntityTable } from 'dexie';
import type { DayOverride, LessonLog, MetaRow, Place, RunEvent, Student, WeeklyEntry } from './types';

export class SchoolRunDB extends Dexie {
  places!: EntityTable<Place, 'id'>;
  students!: EntityTable<Student, 'id'>;
  weekly!: EntityTable<WeeklyEntry, 'id'>;
  overrides!: EntityTable<DayOverride, 'id'>;
  logs!: EntityTable<LessonLog, 'id'>;
  events!: EntityTable<RunEvent, 'id'>;
  meta!: EntityTable<MetaRow, 'key'>;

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
  }
}

export const db = new SchoolRunDB();
