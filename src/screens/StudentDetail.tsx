import { Link, useParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { setStudentArchived, usePlaces, useStudent, useStudentHistory } from '../data/repo';
import { timeOfISO } from '../data/dates';
import { Empty, MapsLink, PageHeader, PhoneLink, ProgramBadge, SubjectBadge } from '../components/ui';

export function StudentDetail() {
  const { id } = useParams();
  const { t, fmtDate, weekdayShort } = useI18n();
  const student = useStudent(id);
  const places = usePlaces();
  const history = useStudentHistory(id);
  if (student === undefined) return null;
  if (student === null) return <Empty>{t('notFound')}</Empty>;
  const place = (pid: string) => places?.find((p) => p.id === pid);
  const school = place(student.schoolId);
  const home = place(student.homePlaceId);

  // Group pickup/drop-off events by date
  const byDate = new Map<string, { pickup?: string; dropoff?: string }>();
  for (const e of history?.events ?? []) {
    const row = byDate.get(e.date) ?? {};
    row[e.kind] = timeOfISO(e.at);
    byDate.set(e.date, row);
  }

  return (
    <div>
      <PageHeader title={student.name} back="/students" action={<Link className="btn btn-secondary" to={`/students/${student.id}/edit`}>✏️ {t('edit')}</Link>} />
      {student.archived && <div className="notice">{t('archivedNotice')}</div>}
      <div className="card detail">
        <div className="detail-row">{student.nameKana && <span className="muted">{student.nameKana}</span>} <ProgramBadge program={student.program} /></div>
        <dl>
          <dt>{t('school')}</dt><dd>{school?.name ?? '—'} <MapsLink place={school} compact /></dd>
          <dt>{t('dropoffAddress')}</dt><dd>{home?.address || home?.name || '—'} <MapsLink place={home} compact /></dd>
          <dt>{t('parent')}</dt><dd>{student.parentName || '—'} <PhoneLink phone={student.parentPhone} /></dd>
          {student.notes && (<><dt>{t('notes')}</dt><dd>💬 {student.notes}</dd></>)}
        </dl>
      </div>

      <h2 className="section-title">{t('weeklySlots')}</h2>
      {history?.weekly.length ? (
        <div className="card">
          {history.weekly.map((w) => (
            <Link key={w.id} to={`/schedule/${w.id}/edit`} className="slot-line">
              <strong>{weekdayShort(w.weekday)}</strong> {w.pickupTime} {place(w.pickupPlaceId)?.name} → {place(w.lessonLocationId)?.name} {w.lessonStart}–{w.lessonEnd} <SubjectBadge subject={w.subject} />
            </Link>
          ))}
        </div>
      ) : <Empty>{t('noSlots')}</Empty>}
      <Link className="chip-link" to={`/schedule/new?student=${student.id}`}>＋ {t('addSlot')}</Link>

      <h2 className="section-title">{t('lessonHistory')}</h2>
      {history?.logs.length ? (
        <ul className="list">
          {history.logs.map((l) => (
            <li key={l.id} className="card history-row">
              <div className="row-title">{fmtDate(l.date)} · {place(l.locationId)?.name} <SubjectBadge subject={l.subject} /></div>
              <div><strong>{l.topic || '—'}</strong></div>
              {l.note && <div className="muted">{l.note}</div>}
              <Link className="chip-link" to={`/logs/${l.id}/edit`}>✏️ {t('edit')}</Link>
            </li>
          ))}
        </ul>
      ) : <Empty>{t('noLogsYet')}</Empty>}

      <h2 className="section-title">{t('runHistory')}</h2>
      {byDate.size ? (
        <table className="table">
          <thead><tr><th>{t('date')}</th><th>{t('pickedUp')}</th><th>{t('droppedOff')}</th></tr></thead>
          <tbody>
            {[...byDate.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([d, r]) => (
              <tr key={d}><td>{fmtDate(d)}</td><td>{r.pickup ?? '—'}</td><td>{r.dropoff ?? '—'}</td></tr>
            ))}
          </tbody>
        </table>
      ) : <Empty>{t('noRunsYet')}</Empty>}

      <div className="danger-zone">
        {student.archived ? (
          <button className="btn btn-secondary" onClick={() => setStudentArchived(student.id, false)}>↩ {t('restore')}</button>
        ) : (
          <button className="btn btn-secondary" onClick={() => setStudentArchived(student.id, true)}>🗄 {t('archive')}</button>
        )}
        <p className="muted small">{t('archiveHint')}</p>
      </div>
    </div>
  );
}
