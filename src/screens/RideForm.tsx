// A dated run: kids picked up at one time/place, by someone, and dropped off by someone.
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { deleteRide, saveRide, useMyName, usePlaces, useRide, useStudents } from '../data/repo';
import { isValidDate, todayISO } from '../data/dates';
import type { Ride } from '../data/types';
import { ConfirmButton, Field, PageHeader } from '../components/ui';
import { StudentPicker } from '../components/StudentPicker';

export function RideForm() {
  const { id } = useParams();
  const [qs] = useSearchParams();
  const nav = useNavigate();
  const { t } = useI18n();
  const existing = useRide(id);
  const students = useStudents() ?? [];
  const places = usePlaces() ?? [];
  const myName = useMyName() ?? '';
  const qd = qs.get('date');
  const [r, setR] = useState<Ride>({
    id: '', date: isValidDate(qd) ? qd : todayISO(), pickupTime: '15:00', studentIds: [], pickupPlaceId: '',
    pickedUpBy: '', droppedOffBy: '', dropoffTime: '', note: '',
  });
  const [error, setError] = useState('');
  const [touched, setTouched] = useState(false);
  useEffect(() => { if (existing) setR({ pickupPlaceId: '', dropoffTime: '', note: '', ...existing }); }, [existing]);
  // New run: fill in "me" for both legs once the name is known.
  useEffect(() => {
    if (!id && !touched && myName) setR((prev) => ({ ...prev, pickedUpBy: myName, droppedOffBy: myName }));
  }, [id, touched, myName]);
  const set = <K extends keyof Ride>(k: K, v: Ride[K]) => { setTouched(true); setR((prev) => ({ ...prev, [k]: v })); };

  const pickKids = (ids: string[]) => {
    setTouched(true);
    setR((prev) => {
      // Default the pickup place to the first kid's school.
      const school = students.find((s) => s.id === ids[0])?.schoolId;
      return { ...prev, studentIds: ids, pickupPlaceId: prev.pickupPlaceId || school || '' };
    });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!r.studentIds.length) return setError(t('errPickStudents'));
    if (!r.pickupTime) return setError(t('errFillAll'));
    await saveRide({
      ...r, pickedUpBy: r.pickedUpBy.trim(), droppedOffBy: r.droppedOffBy.trim(),
      pickupPlaceId: r.pickupPlaceId || undefined, dropoffTime: r.dropoffTime || undefined, note: r.note?.trim() || undefined,
    });
    nav(-1);
  };

  const MeChip = ({ field }: { field: 'pickedUpBy' | 'droppedOffBy' }) => myName ? (
    <button type="button" className="chip-link" onClick={() => set(field, r[field] ? `${r[field]}, ${myName}` : myName)}>＋ {myName}</button>
  ) : null;

  return (
    <form onSubmit={submit} className="form">
      <PageHeader title={id ? t('editRun') : t('addRun')} back={r.date === todayISO() ? '/' : `/day/${r.date}`} />
      <p className="muted small">{t('runHint')}</p>
      <div className="row">
        <Field label={t('date')}><input type="date" value={r.date} onChange={(e) => e.target.value && set('date', e.target.value)} /></Field>
        <Field label={t('pickupTime')}><input type="time" value={r.pickupTime} onChange={(e) => set('pickupTime', e.target.value)} /></Field>
      </div>
      <fieldset className="fieldset">
        <legend>{t('kids')} *</legend>
        <StudentPicker students={students} selected={r.studentIds} onChange={pickKids} />
      </fieldset>
      <Field label={t('pickupPlace')}>
        <select value={r.pickupPlaceId ?? ''} onChange={(e) => set('pickupPlaceId', e.target.value)}>
          <option value="">{t('none')}</option>
          {places.filter((p) => p.kind !== 'lessonLocation').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Field>
      <Field label={t('pickedUpBy')} hint={t('staffHint')}>
        <input value={r.pickedUpBy} onChange={(e) => set('pickedUpBy', e.target.value)} placeholder="Ken" />
      </Field>
      <MeChip field="pickedUpBy" />
      <Field label={t('droppedOffBy')}>
        <input value={r.droppedOffBy} onChange={(e) => set('droppedOffBy', e.target.value)} placeholder="Yoko" />
      </Field>
      <MeChip field="droppedOffBy" />
      <Field label={t('dropoffTimeOptional')} hint={t('dropoffTimeHint')}>
        <input type="time" value={r.dropoffTime ?? ''} onChange={(e) => set('dropoffTime', e.target.value)} />
      </Field>
      <Field label={t('note')}><input value={r.note ?? ''} onChange={(e) => set('note', e.target.value)} placeholder={t('runNotePlaceholder')} /></Field>
      {error && <div className="error">{error}</div>}
      <button className="btn btn-primary btn-big" type="submit">{t('save')}</button>
      {id && (
        <div className="danger-zone">
          <ConfirmButton label={t('deleteRun')} confirmLabel={t('deleteRunConfirm')} onConfirm={async () => { await deleteRide(id); nav(-1); }} />
        </div>
      )}
    </form>
  );
}
