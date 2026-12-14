// Clearly fake demo data for a fictional town ("Midorigawa-cho").
// Generated relative to today's date so the demo always looks current.
import { addDays, todayISO, weekdayOf } from './dates';
import { buildDayPlan } from './plan';
import type { BackupFile, DayNote, DayOverride, LessonLog, Place, Ride, RunEvent, Session, Student, Subject, WeeklyEntry, Weekday } from './types';

const TOWN = 'Midorigawa-cho (fictional)';

const places: Place[] = [
  { id: 'home-base', name: 'Home Base', kind: 'lessonLocation', address: `2-5-8 Chuo, ${TOWN}`, note: 'Park behind the building.' },
  { id: 'knock', name: 'Knock', kind: 'lessonLocation', address: `1-14 Ekimae, ${TOWN}`, note: 'Key box by the side door.' },
  { id: 'sch-sakura', name: 'Sakuragaoka Elementary', kind: 'school', address: `4-1 Sakuragaoka, ${TOWN}`, note: 'Wait at the east gate.' },
  { id: 'sch-minami', name: 'Minami Elementary', kind: 'school', address: `7-3 Minamimachi, ${TOWN}` },
  { id: 'sch-kita', name: 'Kita Elementary', kind: 'school', address: `12-9 Kitayama, ${TOWN}`, note: 'Sign in at the office.' },
  { id: 'h-haruto', name: 'Sato home', kind: 'home', address: `3-12 Sakuragaoka, ${TOWN}` },
  { id: 'h-yui', name: 'Tanaka home', kind: 'home', address: `5-7 Sakuragaoka, ${TOWN}` },
  { id: 'h-sota', name: 'Suzuki home', kind: 'home', address: `2-20 Minamimachi, ${TOWN}` },
  { id: 'h-mio', name: 'Takahashi home', kind: 'home', address: `8-4 Minamimachi, ${TOWN}` },
  { id: 'h-ren', name: 'Watanabe home', kind: 'home', address: `1-33 Kitayama, ${TOWN}` },
  { id: 'h-aoi', name: 'Ito home', kind: 'home', address: `6-2 Kitayama, ${TOWN}` },
  { id: 'h-kaito', name: 'Yamamoto home', kind: 'home', address: `9-15 Chuo, ${TOWN}` },
  { id: 'h-hina', name: 'Nakamura home', kind: 'home', address: `4-8 Ekimae, ${TOWN}` },
  { id: 'h-riku', name: 'Mori home', kind: 'home', address: `2-2 Kitayama, ${TOWN}` },
];

const students: Student[] = [
  { id: 's-haruto', name: 'Haruto Sato', nameKana: 'さとう はると', schoolId: 'sch-sakura', program: 'english', homePlaceId: 'h-haruto', parentName: 'Mrs. Sato', parentPhone: '090-0000-0001', notes: 'Front seat. Loves dinosaurs.', archived: false },
  { id: 's-yui', name: 'Yui Tanaka', nameKana: 'たなか ゆい', schoolId: 'sch-sakura', program: 'english', homePlaceId: 'h-yui', parentName: 'Mr. Tanaka', parentPhone: '090-0000-0002', notes: 'Grandma picks up on Fridays sometimes – check message.', archived: false },
  { id: 's-sota', name: 'Sota Suzuki', nameKana: 'すずき そうた', schoolId: 'sch-minami', program: 'english', homePlaceId: 'h-sota', parentName: 'Mrs. Suzuki', parentPhone: '090-0000-0003', notes: 'Booster seat in the trunk.', archived: false },
  { id: 's-mio', name: 'Mio Takahashi', nameKana: 'たかはし みお', schoolId: 'sch-minami', program: 'english', homePlaceId: 'h-mio', parentName: 'Mrs. Takahashi', parentPhone: '090-0000-0004', notes: 'Allergy card in bag.', archived: false },
  { id: 's-ren', name: 'Ren Watanabe', nameKana: 'わたなべ れん', schoolId: 'sch-kita', program: 'english', homePlaceId: 'h-ren', parentName: 'Mr. Watanabe', parentPhone: '090-0000-0005', notes: '', archived: false },
  { id: 's-aoi', name: 'Aoi Ito', nameKana: 'いとう あおい', schoolId: 'sch-kita', program: 'support', homePlaceId: 'h-aoi', parentName: 'Mrs. Ito', parentPhone: '090-0000-0006', notes: 'Likes a 2-minute heads-up before changing activity.', archived: false },
  { id: 's-kaito', name: 'Kaito Yamamoto', nameKana: 'やまもと かいと', schoolId: 'sch-sakura', program: 'support', homePlaceId: 'h-kaito', parentName: 'Mrs. Yamamoto', parentPhone: '090-0000-0007', notes: 'Headphones in bag for quiet time.', archived: false },
  { id: 's-riku', name: 'Riku Mori', nameKana: 'もり りく', schoolId: 'sch-kita', program: 'pickup', homePlaceId: 'h-riku', parentName: 'Mrs. Mori', parentPhone: '090-0000-0009', notes: 'Pickup only (shared with Ken).', usualSchedule: 'Pickup only · varies', archived: false },
  { id: 's-hina', name: 'Hina Nakamura', nameKana: 'なかむら ひな', schoolId: 'sch-minami', program: 'support', homePlaceId: 'h-hina', parentName: 'Mr. Nakamura', parentPhone: '090-0000-0008', notes: 'Back seat, left side.', archived: false },
];

const school = (sid: string) => students.find((s) => s.id === sid)!.schoolId;
const home = (sid: string) => students.find((s) => s.id === sid)!.homePlaceId;
const PICKUP_TIME: Record<string, string> = { 'sch-sakura': '15:10', 'sch-minami': '15:25', 'sch-kita': '15:00' };

let wCount = 0;
function slot(
  weekday: Weekday, studentId: string, loc: string, start: string, end: string, subject: Subject,
  dropoffOrder: number, opts: { pickupTime?: string; pickupPlaceId?: string } = {},
): WeeklyEntry {
  wCount += 1;
  return {
    id: `w-${String(wCount).padStart(2, '0')}`,
    weekday, studentId,
    pickupPlaceId: opts.pickupPlaceId ?? school(studentId),
    pickupTime: opts.pickupTime ?? PICKUP_TIME[school(studentId)],
    lessonLocationId: loc, lessonStart: start, lessonEnd: end, subject,
    dropoffPlaceId: home(studentId), dropoffOrder,
  };
}

function buildWeekly(): WeeklyEntry[] {
  wCount = 0;
  const E = ['16:00', '17:30'] as const; // English-only default
  return [
    // Monday
    slot(1, 's-haruto', 'home-base', ...E, 'english', 1),
    slot(1, 's-yui', 'home-base', ...E, 'english', 2),
    slot(1, 's-sota', 'home-base', ...E, 'english', 3),
    slot(1, 's-mio', 'home-base', ...E, 'english', 4),
    slot(1, 's-aoi', 'knock', '15:30', '16:30', 'programming', 1, { pickupTime: '14:50' }),
    // Tuesday
    slot(2, 's-mio', 'knock', ...E, 'english', 2),
    slot(2, 's-ren', 'knock', ...E, 'english', 1),
    slot(2, 's-kaito', 'home-base', '15:45', '16:45', 'english', 1),
    slot(2, 's-hina', 'home-base', '16:00', '17:00', 'programming', 2),
    // Wednesday
    slot(3, 's-haruto', 'home-base', ...E, 'english', 1),
    slot(3, 's-mio', 'home-base', ...E, 'english', 2),
    slot(3, 's-ren', 'home-base', ...E, 'english', 3),
    slot(3, 's-aoi', 'knock', '15:30', '16:30', 'english', 1, { pickupTime: '14:50' }),
    slot(3, 's-kaito', 'knock', '16:45', '17:45', 'programming', 2),
    // Thursday
    slot(4, 's-yui', 'knock', ...E, 'english', 1),
    slot(4, 's-sota', 'knock', ...E, 'english', 2),
    slot(4, 's-hina', 'home-base', '15:45', '16:45', 'english', 1),
    slot(4, 's-aoi', 'home-base', '16:00', '17:15', 'programming', 2),
    // Friday
    slot(5, 's-haruto', 'home-base', ...E, 'english', 1),
    slot(5, 's-yui', 'home-base', ...E, 'english', 2),
    slot(5, 's-sota', 'home-base', ...E, 'english', 3),
    slot(5, 's-ren', 'home-base', ...E, 'english', 4),
    slot(5, 's-kaito', 'knock', '15:30', '16:30', 'english', 1, { pickupTime: '15:00' }),
    // Saturday (picked up from home)
    slot(6, 's-mio', 'knock', '10:00', '11:30', 'english', 1, { pickupPlaceId: 'h-mio', pickupTime: '09:40' }),
    slot(6, 's-ren', 'knock', '10:00', '11:30', 'english', 2, { pickupPlaceId: 'h-ren', pickupTime: '09:30' }),
    slot(6, 's-hina', 'knock', '10:00', '11:00', 'programming', 3, { pickupPlaceId: 'h-hina', pickupTime: '09:45' }),
  ];
}

const ENGLISH_TOPICS = [
  'Colours & shapes', 'Phonics: short "a"', 'Days of the week', 'Animals – "Can you…?"', 'Weather words',
  'Telling the time', 'Food – "I like / I don\'t like"', 'Winter & holiday words', 'Numbers 11–20', 'Body parts song',
];
const PROGRAMMING_TOPICS = [
  'Scratch: moving a sprite', 'Scratch: loops', 'Scratch: maze game (part 1)', 'micro:bit: LED name badge',
  'Scratch: sounds & keys', 'Scratch: maze game (part 2)',
];
const NOTES = [
  'Great focus today.', 'Tired after school – short activities worked well.', 'Loved the song, sang it twice.',
  'Needs a little more review next time.', 'Very proud of the finished project.', 'Good day, lots of speaking.',
];

/** Time on a date as ISO timestamp (local), plus some minutes of jitter. */
function at(date: string, hhmm: string, plusMin: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  return new Date(y, m - 1, d, h, mi + plusMin).toISOString();
}

export function buildDemoData(today = todayISO()): BackupFile {
  const weeklySchedule = buildWeekly();
  const overrides: DayOverride[] = [];
  const lessonLogs: LessonLog[] = [];
  const runEvents: RunEvent[] = [];

  // A past absence, an upcoming absence, an upcoming extra lesson, and a time change.
  const findEntry = (date: string, sid: string) =>
    weeklySchedule.find((w) => w.weekday === weekdayOf(date) && w.studentId === sid);
  const nextDayWith = (sid: string, from: number) => {
    for (let i = from; i < from + 7; i++) {
      const d = addDays(today, i);
      const e = findEntry(d, sid);
      if (e) return { d, e };
    }
    return null;
  };
  const pastAbs = nextDayWith('s-yui', -7);
  if (pastAbs && pastAbs.d < today) overrides.push({ id: 'o-1', date: pastAbs.d, type: 'absent', studentId: 's-yui', weeklyEntryId: pastAbs.e.id, note: 'Fever' });
  const upAbs = nextDayWith('s-ren', 1);
  if (upAbs) overrides.push({ id: 'o-2', date: upAbs.d, type: 'absent', studentId: 's-ren', weeklyEntryId: upAbs.e.id, note: 'Family trip' });
  const upChange = nextDayWith('s-kaito', 1);
  if (upChange) overrides.push({ id: 'o-3', date: upChange.d, type: 'change', studentId: 's-kaito', weeklyEntryId: upChange.e.id, pickupTime: '14:30', note: 'School finishes early (short day)' });
  const extraDay = addDays(today, weekdayOf(today) <= 4 ? 5 - weekdayOf(today) : 1); // this Friday or tomorrow
  overrides.push({
    id: 'o-4', date: extraDay, type: 'extra', studentId: 's-hina', pickupPlaceId: 'sch-minami', pickupTime: '15:25',
    lessonLocationId: 'knock', lessonStart: '15:45', lessonEnd: '16:45', subject: 'programming', dropoffPlaceId: 'h-hina', dropoffOrder: 2,
    note: 'Make-up lesson',
  });
  // If today is Sunday, add a small extra lesson so the Today screen isn't empty.
  if (weekdayOf(today) === 7) {
    overrides.push({
      id: 'o-5', date: today, type: 'extra', studentId: 's-aoi', pickupPlaceId: 'h-aoi', pickupTime: '13:30',
      lessonLocationId: 'home-base', lessonStart: '14:00', lessonEnd: '15:00', subject: 'programming', dropoffPlaceId: 'h-aoi', dropoffOrder: 1,
      note: 'Special Sunday session',
    });
  }

  // History for the past 14 days: everything picked up / dropped off and a log per lesson.
  let topicIdx = 0;
  let progIdx = 0;
  let eId = 0;
  for (let i = 14; i >= 0; i--) {
    const date = addDays(today, -i);
    const plan = buildDayPlan({ date, weekly: weeklySchedule, overrides, students, places, events: [], logs: [] });
    const isToday = i === 0;
    plan.pickups.forEach((p, idx) => {
      // Today: the first ~half are already picked up so the demo looks "in progress".
      if (isToday && idx >= Math.ceil(plan.pickups.length / 2)) return;
      runEvents.push({ id: `e-${++eId}`, date, studentId: p.kids[0].studentId, kind: 'pickup', at: at(date, p.time, 1 + (idx % 4)) });
    });
    if (isToday) continue;
    plan.dropoffs.forEach((d, idx) => {
      runEvents.push({ id: `e-${++eId}`, date, studentId: d.kids[0].studentId, kind: 'dropoff', at: at(date, d.time, 8 + idx * 7) });
    });
    plan.lessons.forEach((g, idx) => {
      const topic = g.subject === 'programming'
        ? PROGRAMMING_TOPICS[progIdx++ % PROGRAMMING_TOPICS.length]
        : ENGLISH_TOPICS[topicIdx++ % ENGLISH_TOPICS.length];
      lessonLogs.push({
        id: `l-${date}-${idx}`, date, studentIds: g.students.map((s) => s.id), locationId: g.locationId,
        subject: g.subject, start: g.start, end: g.end, topic, note: NOTES[(topicIdx + progIdx + idx) % NOTES.length],
      });
    });
  }

  // Runs shared with another (fictional) staff member, Ken. "Alex" is the demo teacher's name.
  const rides: Ride[] = [
    { id: 'r-1', date: today, pickupTime: '15:00', studentIds: ['s-riku'], pickupPlaceId: 'sch-kita', pickedUpBy: 'Ken', droppedOffBy: 'Alex', dropoffTime: '17:45', note: 'Ken brings him to Home Base' },
    { id: 'r-2', date: addDays(today, 1), pickupTime: '14:40', studentIds: ['s-riku'], pickupPlaceId: 'sch-kita', pickedUpBy: 'Alex', droppedOffBy: 'Ken' },
    { id: 'r-3', date: addDays(today, 2), pickupTime: '15:00', studentIds: ['s-riku'], pickupPlaceId: 'sch-kita', pickedUpBy: 'Ken', droppedOffBy: 'Ken' },
  ];
  const sessions: Session[] = [
    { id: 'c-party', date: addDays(today, 4), locationId: 'knock', start: '16:00', end: '17:30', subject: 'event', title: 'Christmas party', studentIds: ['s-mio', 's-ren', 's-hina', 's-yui'], note: 'Bring the speaker' },
  ];
  const notes: DayNote[] = [
    { id: 'n-1', from: today, text: 'Staff meeting after the last drop-off.' },
    { id: 'n-2', from: addDays(today, 10), to: addDays(today, 16), text: 'Knock closed (winter break).' },
    { id: 'n-3', text: 'Sakuragaoka: wait at the east gate. Kita: sign in at the office.' },
  ];

  return {
    format: 'school-run', version: 1, isDemo: true, exportedAt: new Date().toISOString(), myName: 'Alex',
    places, students, weeklySchedule, overrides, lessonLogs, runEvents, rides, sessions, notes,
  };
}
