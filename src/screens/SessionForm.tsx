// A dated lesson, class or event (e.g. "Knock English class, 12/14, 8 kids").
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { deleteSession, saveSession, usePlaces, useSession, useStudents } from '../data/repo';
import { isValidDate, minutesOf, todayISO } from '../data/dates';
import type { Session, Subject } from '../data/types';
import { ConfirmButton, Field, PageHeader, Segmented } from '../components/ui';
import { StudentPicker } from '../components/StudentPicker';

export function SessionForm() {
  const { id } = useParams();
  const [qs] = useSearchParams();
  const nav = useNavigate();
  const { t } = useI18n();
  const existing = useSession(id);
  const students = useStudents() ?? [];
  const places = usePlaces() ?? [];
  const locations = places.filter((p) => p.kind === 'lessonLocation');
  const qd = qs.get('date');
  const [x, setX] = useState<Session>({
    id: '', date: isValidDate(qd) ? qd : todayISO(), locationId: '', start: '16:00', end: '17:30', subject: 'english',
    title: '', studentIds: [], note: '',
  });
  const [error, setError] = useState('');
  useEffect(() => { if (existing) setX({ title: '', note: '', ...existing }); }, [existing]);
  useEffect(() => {
    if (!x.locationId && locations[0]) setX((prev) => ({ ...prev, locationId: locations[0].id }));
  }, [x.locationId, locations]);
  const set = <K extends keyof Session>(k: K, v: Session[K]) => setX((prev) => ({ ...prev, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!x.locationId) return setError(t('errFillAll'));
    if (!x.start || !x.end || minutesOf(x.end) <= minutesOf(x.start)) return setError(t('errEndAfterStart'));
    await saveSession({ ...x, title: x.title?.trim() || undefined, note: x.note?.trim() || undefined });
    nav(-1);
  };

  return (
    <form onSubmit={submit} className="form">
      <PageHeader title={id ? t('editLesson') : t('addLesson')} back={x.date === todayISO() ? '/' : `/day/${x.date}`} />
      <Field label={t('date')}><input type="date" value={x.date} onChange={(e) => e.target.value && set('date', e.target.value)} /></Field>
      <Field group label={t('location')}>
        <Segmented value={x.locationId} onChange={(v) => set('locationId', v)} options={locations.map((p) => ({ value: p.id, label: p.name }))} />
      </Field>
      <div className="row">
        <Field label={t('start')}><input type="time" value={x.start} onChange={(e) => set('start', e.target.value)} /></Field>
        <Field label={t('end')}><input type="time" value={x.end} onChange={(e) => set('end', e.target.value)} /></Field>
      </div>
      <Field group label={t('subject')}>
        <Segmented<Subject> value={x.subject} onChange={(v) => set('subject', v)} options={[
          { value: 'english', label: t('subjectEnglish') }, { value: 'programming', label: t('subjectProgramming') },
          { value: 'event', label: t('subjectEvent') },
        ]} />
      </Field>
      <Field label={t('titleOptional')}><input value={x.title ?? ''} onChange={(e) => set('title', e.target.value)} placeholder={t('sessionTitlePlaceholder')} /></Field>
      <fieldset className="fieldset">
        <legend>{t('studentsInLesson')}</legend>
        <StudentPicker students={students} selected={x.studentIds} onChange={(ids) => set('studentIds', ids)} />
      </fieldset>
      <Field label={t('note')}><input value={x.note ?? ''} onChange={(e) => set('note', e.target.value)} placeholder={t('changeNotePlaceholder')} /></Field>
      {error && <div className="error">{error}</div>}
      <button className="btn btn-primary btn-big" type="submit">{t('save')}</button>
      {id && (
        <div className="danger-zone">
          <ConfirmButton label={t('deleteLesson')} confirmLabel={t('deleteLessonConfirm')} onConfirm={async () => { await deleteSession(id); nav(-1); }} />
        </div>
      )}
    </form>
  );
}
