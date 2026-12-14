import { Link, useParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { setStudentArchived, useMyName, usePlaces, useStudent, useStudentHistory, useStudentUpcoming } from '../data/repo';
import { namesInclude } from '../data/plan';
import { timeOfISO, todayISO } from '../data/dates';
import { Empty, MapsLink, PageHeader, PhoneLink, ProgramBadge, SubjectBadge } from '../components/ui';

export function StudentDetail() {
  const { id } = useParams();
  const { t, fmtDate, weekdayShort } = useI18n();
  const student = useStudent(id);
  const places = usePlaces();
  const history = useStudentHistory(id);
  const upcoming = useStudentUpcoming(id, todayISO());
  const myName = useMyName();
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
          {student.usualSchedule && (<><dt>{t('usualSchedule')}</dt><dd>{student.usualSchedule}</dd></>)}
          {student.notes && (<><dt>{t('notes')}</dt><dd>💬 {student.notes}</dd></>)}
          {student.teachingNotes && (<><dt>{t('teachingNotes')}</dt><dd>{student.teachingNotes}</dd></>)}
        </dl>
      </div>

      {(upcoming?.rides.length || upcoming?.sessions.length) ? (
        <>
          <h2 className="section-title">{t('comingUp')}</h2>
          <div className="card">
            {[
              ...(upcoming?.sessions ?? []).map((x) => ({
                key: x.id, date: x.date, time: x.start, to: `/sessions/${x.id}/edit`,
                text: `🏫 ${x.start}–${x.end} ${place(x.locationId)?.name ?? ''}${x.title ? ' · ' + x.title : ''}`,
              })),
              ...(upcoming?.rides ?? []).map((r) => ({
                key: r.id, date: r.date, time: r.pickupTime, to: `/rides/${r.id}/edit`,
                text: `🚗 ${r.pickupTime} ${t('pickupBy', { name: namesInclude(r.pickedUpBy, myName) ? t('me') : r.pickedUpBy || '—' })} · ${t('dropoffBy', { name: namesInclude(r.droppedOffBy, myName) ? t('me') : r.droppedOffBy || '—' })}`,
              })),
            ].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)).slice(0, 12).map((row) => (
              <Link key={row.key} to={row.to} className="slot-line"><strong>{fmtDate(row.date)}</strong> {row.text}</Link>
            ))}
          </div>
        </>
      ) : null}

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
