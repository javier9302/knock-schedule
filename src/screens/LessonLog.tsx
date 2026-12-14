import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { deleteLessonLog, saveLessonLog, useLessonLog, useLessonLogs, usePlaces, useStudents } from '../data/repo';
import { isValidDate, minutesOf, todayISO } from '../data/dates';
import type { LessonLog, Subject } from '../data/types';
import { ConfirmButton, Empty, Field, PageHeader, Segmented, SubjectBadge } from '../components/ui';

export function LessonLogList() {
  const { t, fmtDate } = useI18n();
  const logs = useLessonLogs(200);
  const students = useStudents();
  const places = usePlaces();
  const name = (id: string) => students?.find((s) => s.id === id)?.name.split(' ')[0] ?? '?';
  return (
    <div>
      <PageHeader title={t('lessonLog')} back="/more" action={<Link className="btn btn-primary" to="/logs/new">＋ {t('newLog')}</Link>} />
      {logs?.length === 0 && <Empty>{t('noLogsYet')}</Empty>}
      <ul className="list">
        {logs?.map((l) => (
          <li key={l.id}>
            <Link to={`/logs/${l.id}/edit`} className={`card history-row loc-${l.locationId}`}>
              <div className="row-title">{fmtDate(l.date)} · {l.start}–{l.end} · {places?.find((p) => p.id === l.locationId)?.name} <SubjectBadge subject={l.subject} /></div>
              <div><strong>{l.topic || '—'}</strong></div>
              <div className="small">{l.studentIds.map(name).join(', ')}</div>
              {l.note && <div className="muted small">{l.note}</div>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LessonLogForm() {
  const { id } = useParams();
  const [qs] = useSearchParams();
  const nav = useNavigate();
  const { t } = useI18n();
  const existing = useLessonLog(id);
  const students = useStudents() ?? [];
  const places = usePlaces() ?? [];
  const locations = places.filter((p) => p.kind === 'lessonLocation');
  const qd = qs.get('date');
  const [l, setL] = useState<LessonLog>({
    id: '', date: isValidDate(qd) ? qd : todayISO(), studentIds: qs.get('students')?.split(',').filter(Boolean) ?? [],
    locationId: qs.get('loc') ?? '', subject: (qs.get('subject') as Subject) || 'english',
    start: qs.get('start') ?? '16:00', end: qs.get('end') ?? '17:30', topic: '', note: '',
  });
  const [error, setError] = useState('');
  useEffect(() => { if (existing) setL(existing); }, [existing]);
  useEffect(() => {
    if (!l.locationId && locations[0]) setL((prev) => ({ ...prev, locationId: locations[0].id }));
  }, [l.locationId, locations]);
  const set = <K extends keyof LessonLog>(k: K, v: LessonLog[K]) => setL((prev) => ({ ...prev, [k]: v }));
  const toggle = (sid: string) => set('studentIds', l.studentIds.includes(sid) ? l.studentIds.filter((x) => x !== sid) : [...l.studentIds, sid]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!l.studentIds.length) return setError(t('errPickStudents'));
    if (!l.start || !l.end || minutesOf(l.end) <= minutesOf(l.start)) return setError(t('errEndAfterStart'));
    await saveLessonLog({ ...l, topic: l.topic.trim(), note: l.note.trim() });
    nav(-1);
  };

  const visible = students.filter((s) => !s.archived || l.studentIds.includes(s.id));
  return (
    <form onSubmit={submit} className="form">
      <PageHeader title={id ? t('editLog') : t('writeLog')} back="/logs" />
      <Field label={t('topic')}><input value={l.topic} onChange={(e) => set('topic', e.target.value)} placeholder={t('topicPlaceholder')} autoFocus={!id} /></Field>
      <Field label={t('shortNote')}><textarea rows={3} value={l.note} onChange={(e) => set('note', e.target.value)} placeholder={t('logNotePlaceholder')} /></Field>
      <Field label={t('date')}><input type="date" value={l.date} onChange={(e) => e.target.value && set('date', e.target.value)} /></Field>
      <Field group label={t('location')}>
        <Segmented value={l.locationId} onChange={(v) => set('locationId', v)} options={locations.map((p) => ({ value: p.id, label: p.name }))} />
      </Field>
      <Field group label={t('subject')}>
        <Segmented<Subject> value={l.subject} onChange={(v) => set('subject', v)}
          options={[{ value: 'english', label: t('subjectEnglish') }, { value: 'programming', label: t('subjectProgramming') }]} />
      </Field>
      <div className="row">
        <Field label={t('start')}><input type="time" value={l.start} onChange={(e) => set('start', e.target.value)} /></Field>
        <Field label={t('end')}><input type="time" value={l.end} onChange={(e) => set('end', e.target.value)} /></Field>
      </div>
      <fieldset className="fieldset">
        <legend>{t('studentsInLesson')}</legend>
        <div className="check-list">
          {visible.map((s) => (
            <label key={s.id} className={`check ${l.studentIds.includes(s.id) ? 'on' : ''}`}>
              <input type="checkbox" checked={l.studentIds.includes(s.id)} onChange={() => toggle(s.id)} /> {s.name}
            </label>
          ))}
        </div>
      </fieldset>
      {error && <div className="error">{error}</div>}
      <button className="btn btn-primary btn-big" type="submit">{t('save')}</button>
      {id && (
        <div className="danger-zone">
          <ConfirmButton label={t('deleteLog')} confirmLabel={t('deleteLogConfirm')} onConfirm={async () => { await deleteLessonLog(id); nav(-1); }} />
        </div>
      )}
    </form>
  );
}
