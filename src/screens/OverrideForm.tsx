// One-off change for a single day: absent / different time or place / extra lesson.
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { deleteOverride, saveOverride, useOverride, usePlaces, useStudents, useWeekly } from '../data/repo';
import { isValidDate, minutesOf, todayISO, weekdayOf } from '../data/dates';
import type { DayOverride, OverrideType } from '../data/types';
import { ConfirmButton, Field, PageHeader, Segmented } from '../components/ui';
import { SlotFields, slotMissing, type SlotValues } from '../components/SlotFields';

const emptySlot: SlotValues = {
  pickupPlaceId: '', pickupTime: '15:15', lessonLocationId: '', lessonStart: '16:00', lessonEnd: '17:30',
  subject: 'english', dropoffPlaceId: '', dropoffOrder: 1,
};

export function OverrideForm() {
  const { id } = useParams();
  const [qs] = useSearchParams();
  const nav = useNavigate();
  const { t, fmtDate } = useI18n();
  const existing = useOverride(id);
  const weekly = useWeekly() ?? [];
  const students = (useStudents() ?? []).filter((s) => !s.archived);
  const places = usePlaces() ?? [];

  const qDate = qs.get('date');
  const [date, setDate] = useState(isValidDate(qDate) ? qDate : todayISO());
  const [type, setType] = useState<OverrideType>((qs.get('type') as OverrideType) || 'absent');
  const [studentId, setStudentId] = useState('');
  const [weeklyEntryId, setWeeklyEntryId] = useState('');
  const [slot, setSlot] = useState<SlotValues>(emptySlot);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!existing) return;
    setDate(existing.date); setType(existing.type); setStudentId(existing.studentId);
    setWeeklyEntryId(existing.weeklyEntryId ?? ''); setNote(existing.note ?? '');
    setSlot((prev) => ({
      ...prev,
      ...Object.fromEntries(Object.entries(existing).filter(([k, v]) => k in emptySlot && v !== undefined)),
    }));
  }, [existing]);

  // Regular slots this student has on the chosen weekday.
  const entries = useMemo(
    () => weekly.filter((w) => w.studentId === studentId && w.weekday === weekdayOf(date)),
    [weekly, studentId, date],
  );
  const studentsThatDay = useMemo(() => new Set(weekly.filter((w) => w.weekday === weekdayOf(date)).map((w) => w.studentId)), [weekly, date]);

  const chooseStudent = (sid: string) => {
    setStudentId(sid);
    const st = students.find((s) => s.id === sid);
    const entry = weekly.find((w) => w.studentId === sid && w.weekday === weekdayOf(date));
    setWeeklyEntryId(entry?.id ?? '');
    if (entry) setSlot({ ...entry });
    else if (st) {
      const loc = places.find((p) => p.kind === 'lessonLocation')?.id ?? '';
      setSlot({
        ...emptySlot, lessonLocationId: loc, pickupPlaceId: st.schoolId, dropoffPlaceId: st.homePlaceId,
        ...(st.program === 'english' ? {} : { lessonStart: '', lessonEnd: '', pickupTime: '' }),
      });
    }
  };
  const chooseEntry = (eid: string) => {
    setWeeklyEntryId(eid);
    const entry = weekly.find((w) => w.id === eid);
    if (entry) setSlot({ ...entry });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!studentId) return setError(t('errStudentRequired'));
    if (type !== 'extra' && !weeklyEntryId) return setError(t('errNoRegularSlot'));
    if (type !== 'absent') {
      if (slotMissing(slot)) return setError(t('errFillAll'));
      if (minutesOf(slot.lessonEnd) <= minutesOf(slot.lessonStart)) return setError(t('errEndAfterStart'));
    }
    const o: DayOverride = {
      id: id ?? '', date, type, studentId, note: note.trim() || undefined,
      ...(type !== 'extra' ? { weeklyEntryId } : {}),
      ...(type !== 'absent' ? slot : {}),
    };
    await saveOverride(o);
    nav(date === todayISO() ? '/' : `/day/${date}`, { replace: true });
  };

  const typeOptions: { value: OverrideType; label: string }[] = [
    { value: 'absent', label: t('typeAbsent') },
    { value: 'change', label: t('typeChange') },
    { value: 'extra', label: t('typeExtra') },
  ];

  return (
    <form onSubmit={submit} className="form">
      <PageHeader title={id ? t('editChange') : t('addChangeForDay')} back={date === todayISO() ? '/' : `/day/${date}`} />
      <Field label={t('date')}><input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
      <p className="muted small">{fmtDate(date, { long: true })}</p>
      <Field group label={t('whatChanges')}><Segmented value={type} onChange={setType} options={typeOptions} /></Field>
      <p className="muted small">{t(type === 'absent' ? 'typeAbsentHint' : type === 'change' ? 'typeChangeHint' : 'typeExtraHint')}</p>
      <Field label={t('student') + ' *'}>
        <select value={studentId} onChange={(e) => chooseStudent(e.target.value)}>
          <option value="">{t('choose')}</option>
          {students
            .filter((s) => type === 'extra' || studentsThatDay.has(s.id) || s.id === studentId)
            .map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </Field>
      {type !== 'extra' && studentId && entries.length === 0 && <div className="notice">{t('errNoRegularSlot')}</div>}
      {type !== 'extra' && entries.length > 1 && (
        <Field label={t('whichSlot')}>
          <select value={weeklyEntryId} onChange={(e) => chooseEntry(e.target.value)}>
            {entries.map((w) => <option key={w.id} value={w.id}>{w.lessonStart}–{w.lessonEnd}</option>)}
          </select>
        </Field>
      )}
      {type !== 'absent' && studentId && <SlotFields v={slot} places={places} onChange={(p) => setSlot((prev) => ({ ...prev, ...p }))} />}
      <Field label={t('note')}><input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('changeNotePlaceholder')} /></Field>
      {error && <div className="error">{error}</div>}
      <button className="btn btn-primary btn-big" type="submit">{t('save')}</button>
      {id && (
        <div className="danger-zone">
          <ConfirmButton label={t('deleteChange')} confirmLabel={t('deleteChangeConfirm')}
            onConfirm={async () => { await deleteOverride(id); nav(-1); }} />
        </div>
      )}
    </form>
  );
}
