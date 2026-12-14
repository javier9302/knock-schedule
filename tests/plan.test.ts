import { describe, expect, it } from 'vitest';
import { buildDayPlan, resolveSlots } from '../src/data/plan';
import { buildDemoData } from '../src/data/demo';
import { validateBackup } from '../src/data/importExport';
import { weekdayOf } from '../src/data/dates';
import type { WeeklyEntry } from '../src/data/types';

const MONDAY = '2026-12-14';
const demo = buildDemoData(MONDAY);
const active = new Set(demo.students.map((s) => s.id));

describe('dates', () => {
  it('knows the weekday', () => {
    expect(weekdayOf('2026-12-14')).toBe(1);
    expect(weekdayOf('2026-12-20')).toBe(7);
  });
});

describe('resolveSlots', () => {
  const entry: WeeklyEntry = {
    id: 'w1', weekday: 1, studentId: 's1', pickupPlaceId: 'sch', pickupTime: '15:10', lessonLocationId: 'home-base',
    lessonStart: '16:00', lessonEnd: '17:30', subject: 'english', dropoffPlaceId: 'h1', dropoffOrder: 1,
  };
  const ids = new Set(['s1', 's2']);

  it('uses the weekly schedule', () => {
    expect(resolveSlots(MONDAY, [entry], [], ids)).toHaveLength(1);
    expect(resolveSlots('2026-12-15', [entry], [], ids)).toHaveLength(0);
  });
  it('removes absent students', () => {
    const slots = resolveSlots(MONDAY, [entry], [{ id: 'o', date: MONDAY, type: 'absent', studentId: 's1', weeklyEntryId: 'w1' }], ids);
    expect(slots).toHaveLength(0);
  });
  it('applies a time change only on that date', () => {
    const o = { id: 'o', date: MONDAY, type: 'change' as const, studentId: 's1', weeklyEntryId: 'w1', pickupTime: '14:30' };
    expect(resolveSlots(MONDAY, [entry], [o], ids)[0].pickupTime).toBe('14:30');
    expect(resolveSlots('2026-12-21', [entry], [o], ids)[0].pickupTime).toBe('15:10');
  });
  it('adds extra lessons', () => {
    const slots = resolveSlots('2026-12-16', [entry], [{
      id: 'x', date: '2026-12-16', type: 'extra', studentId: 's2', pickupPlaceId: 'sch', pickupTime: '15:00',
      lessonLocationId: 'knock', lessonStart: '15:30', lessonEnd: '16:30', subject: 'programming', dropoffPlaceId: 'h2',
    }], ids);
    expect(slots).toHaveLength(1);
    expect(slots[0].source).toBe('extra');
  });
  it('skips archived students', () => {
    expect(resolveSlots(MONDAY, [entry], [], new Set())).toHaveLength(0);
  });
});

describe('buildDayPlan with demo data', () => {
  const plan = buildDayPlan({
    date: MONDAY, weekly: demo.weeklySchedule, overrides: demo.overrides ?? [], students: demo.students,
    places: demo.places, events: demo.runEvents ?? [], logs: demo.lessonLogs ?? [],
  });
  it('orders pickups by time and groups lessons', () => {
    expect(plan.total).toBe(5);
    const times = plan.pickups.map((p) => p.slot.pickupTime);
    expect([...times].sort()).toEqual(times);
    expect(plan.lessons.map((l) => l.location?.name).sort()).toEqual(['Home Base', 'Knock']);
    expect(plan.lessons.find((l) => l.location?.name === 'Home Base')?.minutes).toBe(90);
  });
  it('has some pickups done today, no drop-offs yet', () => {
    expect(plan.pickedUp).toBe(3);
    expect(plan.droppedOff).toBe(0);
  });
});

describe('validateBackup', () => {
  it('accepts the demo data', () => {
    const r = validateBackup(demo);
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
  });
  it('accepts a minimal real-data file with defaults', () => {
    const r = validateBackup({
      places: [
        { id: 'hb', name: 'Home Base', kind: 'lessonLocation', address: 'x' },
        { id: 'sch', name: 'A School', kind: 'school', address: 'y' },
        { id: 'h1', name: 'Home', kind: 'home', address: 'z' },
      ],
      students: [{ id: 's1', name: 'Kid', schoolId: 'sch', program: 'english', homePlaceId: 'h1' }],
      weeklySchedule: [{ weekday: 'Tue', studentId: 's1', pickupTime: '15:10', lessonLocationId: 'hb' }],
    });
    expect(r.errors).toEqual([]);
    const w = r.data!.weeklySchedule[0];
    expect(w).toMatchObject({ weekday: 2, pickupPlaceId: 'sch', dropoffPlaceId: 'h1', lessonStart: '16:00', lessonEnd: '17:30', subject: 'english' });
  });
  it('reports broken references and does not return data', () => {
    const r = validateBackup({
      places: [{ id: 'hb', name: 'Home Base', kind: 'lessonLocation' }],
      students: [{ id: 's1', name: 'Kid', schoolId: 'nope', homePlaceId: 'hb' }],
      weeklySchedule: [{ weekday: 9, studentId: 'ghost', pickupTime: '25:00', lessonLocationId: 'hb' }],
    });
    expect(r.ok).toBe(false);
    expect(r.data).toBeUndefined();
    expect(r.errors.join('\n')).toMatch(/unknown place "nope"/);
    expect(r.errors.join('\n')).toMatch(/unknown student "ghost"/);
    expect(r.errors.join('\n')).toMatch(/weekday/);
  });
  it('rejects non-objects', () => {
    expect(validateBackup([]).ok).toBe(false);
    expect(validateBackup({ format: 'other', places: [], students: [], weeklySchedule: [] }).ok).toBe(false);
  });
});

describe('docs/sample-import.json', () => {
  it('is a valid import file', async () => {
    const fs = await import('node:fs');
    const raw = JSON.parse(fs.readFileSync(new URL('../docs/sample-import.json', import.meta.url), 'utf8'));
    expect(validateBackup(raw).errors).toEqual([]);
  });
});
