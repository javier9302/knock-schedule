import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { deleteWeeklyEntry, saveWeeklyEntry, usePlaces, useStudents, useWeekly } from '../data/repo';
import { minutesOf, todayISO, weekdayOf } from '../data/dates';
import type { Student, WeeklyEntry, Weekday } from '../data/types';
import { ConfirmButton, Empty, Field, PageHeader, Segmented, SubjectBadge } from '../components/ui';
import { SlotFields, slotMissing, type SlotValues } from '../components/SlotFields';

const DAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export function Schedule() {
  const { t, weekdayShort, weekdayLong } = useI18n();
  const [qs, setQs] = useSearchParams();
  const day = (Number(qs.get('day')) || weekdayOf(todayISO())) as Weekday;
  const weekly = useWeekly();
  const students = useStudents();
  const places = usePlaces();
  const name = (id: string) => students?.find((s) => s.id === id)?.name ?? '?';
  const pname = (id: string) => places?.find((p) => p.id === id)?.name ?? '?';
  const list = (weekly ?? []).filter((w) => w.weekday === day)
    .sort((a, b) => minutesOf(a.pickupTime) - minutesOf(b.pickupTime) || name(a.studentId).localeCompare(name(b.studentId)));

  return (
    <div>
      <PageHeader title={t('weeklySchedule')} back="/more" />
      <p className="muted small">{t('weeklyScheduleHint')}</p>
      <div className="day-chips">
        {DAYS.map((d) => {
          const n = weekly?.filter((w) => w.weekday === d).length ?? 0;
          return (
            <button key={d} className={`day-chip ${d === day ? 'active' : ''}`} onClick={() => setQs({ day: String(d) }, { replace: true })}>
              {weekdayShort(d)}{n > 0 && <span className="chip-count">{n}</span>}
            </button>
          );
        })}
      </div>
      <h2 className="section-title">{weekdayLong(day)}</h2>
      {list.length === 0 ? <Empty>{t('noSlotsDay')}</Empty> : list.map((w) => (
        <Link key={w.id} to={`/schedule/${w.id}/edit`} className={`card slot-card loc-${w.lessonLocationId}`}>
          <div className="row-title">{name(w.studentId)} <SubjectBadge subject={w.subject} /></div>
          <div className="small">🚗 {w.pickupTime} {pname(w.pickupPlaceId)}</div>
          <div className="small">🏫 {w.lessonStart}–{w.lessonEnd} {pname(w.lessonLocationId)}</div>
          <div className="small">🏠 #{w.dropoffOrder} {pname(w.dropoffPlaceId)}</div>
        </Link>
      ))}
      <Link className="btn btn-primary btn-block" to={`/schedule/new?day=${day}`}>＋ {t('addSlot')}</Link>
    </div>
  );
}

function defaultsFor(student: Student | undefined): Partial<SlotValues> {
  if (!student) return {};
  const base = { pickupPlaceId: student.schoolId, dropoffPlaceId: student.homePlaceId };
  return student.program === 'english'
    ? { ...base, lessonStart: '16:00', lessonEnd: '17:30', subject: 'english' as const, pickupTime: '15:15' }
    : base;
}

export function ScheduleEntryForm() {
  const { id } = useParams();
  const [qs] = useSearchParams();
  const nav = useNavigate();
  const { t, weekdayShort } = useI18n();
  const weekly = useWeekly();
  const allStudents = useStudents();
  const students = (allStudents ?? []).filter((s) => !s.archived);
  const places = usePlaces() ?? [];
  const [e, setE] = useState<WeeklyEntry>({
    id: '', weekday: (Number(qs.get('day')) || 1) as Weekday, studentId: '', pickupPlaceId: '', pickupTime: '15:15',
    lessonLocationId: 'home-base', lessonStart: '16:00', lessonEnd: '17:30', subject: 'english', dropoffPlaceId: '', dropoffOrder: 1,
  });
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (loaded || !weekly || !allStudents || !places.length) return;
    if (id) {
      const found = weekly.find((w) => w.id === id);
      if (found) setE(found);
    } else {
      const firstLoc = places.find((p) => p.kind === 'lessonLocation')?.id ?? '';
      const sid = qs.get('student') ?? '';
      const st = students.find((s) => s.id === sid);
      setE((prev) => ({ ...prev, lessonLocationId: firstLoc, studentId: sid, ...defaultsFor(st) }));
    }
    setLoaded(true);
  }, [id, weekly, places, students, allStudents, qs, loaded]);

  const pickStudent = (sid: string) => {
    const st = students.find((s) => s.id === sid);
    setE((prev) => ({ ...prev, studentId: sid, ...defaultsFor(st) }));
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!e.studentId) return setError(t('errStudentRequired'));
    if (slotMissing(e)) return setError(t('errFillAll'));
    if (minutesOf(e.lessonEnd) <= minutesOf(e.lessonStart)) return setError(t('errEndAfterStart'));
    await saveWeeklyEntry(e);
    nav(`/schedule?day=${e.weekday}`, { replace: true });
  };

  return (
    <form onSubmit={submit} className="form">
      <PageHeader title={id ? t('editSlot') : t('addSlot')} back={`/schedule?day=${e.weekday}`} />
      <Field group label={t('weekday')}>
        <Segmented<Weekday> value={e.weekday} onChange={(d) => setE({ ...e, weekday: d })}
          options={DAYS.map((d) => ({ value: d, label: weekdayShort(d) }))} />
      </Field>
      <Field label={t('student') + ' *'}>
        <select value={e.studentId} onChange={(ev) => pickStudent(ev.target.value)}>
          <option value="">{t('choose')}</option>
          {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </Field>
      <SlotFields v={e} places={places} onChange={(patch) => setE((prev) => ({ ...prev, ...patch }))} />
      {error && <div className="error">{error}</div>}
      <button className="btn btn-primary btn-big" type="submit">{t('save')}</button>
      {id && (
        <div className="danger-zone">
          <ConfirmButton label={t('deleteSlot')} confirmLabel={t('deleteSlotConfirm')}
            onConfirm={async () => { await deleteWeeklyEntry(id); nav(`/schedule?day=${e.weekday}`, { replace: true }); }} />
        </div>
      )}
    </form>
  );
}
