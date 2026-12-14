import { Link, useNavigate, useParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { addDays, isValidDate, mondayOf, todayISO } from '../data/dates';
import { useWeekPlans } from '../data/repo';
import { SubjectBadge } from '../components/ui';

export function Week() {
  const { monday: param } = useParams();
  const monday = mondayOf(isValidDate(param) ? param : todayISO());
  const nav = useNavigate();
  const { t, fmtDate } = useI18n();
  const plans = useWeekPlans(monday);
  const today = todayISO();
  const go = (m: string) => nav(m === mondayOf(today) ? '/week' : `/week/${m}`);

  return (
    <div>
      <div className="day-nav">
        <button className="btn-icon" onClick={() => go(addDays(monday, -7))} aria-label={t('prevWeek')}>◀</button>
        <div className="day-title">
          <h1>{fmtDate(monday)} – {fmtDate(addDays(monday, 6))}</h1>
          {monday !== mondayOf(today) && <button className="link-btn" onClick={() => go(mondayOf(today))}>{t('thisWeek')}</button>}
        </div>
        <button className="btn-icon" onClick={() => go(addDays(monday, 7))} aria-label={t('nextWeek')}>▶</button>
      </div>

      <div className="week-grid">
        {plans?.map((p) => (
          <Link key={p.date} to={p.date === today ? '/' : `/day/${p.date}`} className={`card week-day ${p.date === today ? 'is-today' : ''} ${p.isEmpty ? 'is-empty' : ''}`}>
            <div className="week-day-head">
              <strong>{fmtDate(p.date)}</strong>
            </div>
            {p.notes.map((n) => <div key={n.id} className="small week-note">📌 {n.text}</div>)}
            {p.isEmpty ? <div className="muted small">{t('noLessons')}</div> : (
              <>
                {p.pickups.length > 0 && (
                  <div className="small week-pickups">
                    🚗 {t('weekMyPickups', { n: p.pickupTotal })}: {p.pickups.map((x) => `${x.time} ${x.kids.map((k) => k.student?.name.split(' ')[0] ?? '?').join(', ')}`).join(' · ')}
                  </div>
                )}
                {p.dropoffs.length > 0 && (
                  <div className="small week-pickups">
                    🏠 {t('weekMyDropoffs', { n: p.dropoffTotal })}: {p.dropoffs.map((x) => x.kids.map((k) => k.student?.name.split(' ')[0] ?? '?').join(', ')).join(' · ')}
                  </div>
                )}
                {p.lessons.map((g) => (
                  <div key={g.key} className={`week-lesson loc-${g.locationId}`}>
                    <div><strong>{g.start}–{g.end}</strong> · {g.location?.name} <SubjectBadge subject={g.subject} /></div>
                    {g.title && <div className="small"><strong>{g.title}</strong></div>}
                    {g.students.length > 0 && <div className="small">{g.students.length > 6 ? t('kidsCount', { n: g.students.length }) + ': ' : ''}{g.students.map((s) => s.name.split(' ')[0]).join(', ')}</div>}
                  </div>
                ))}
                {p.absences.length > 0 && (
                  <div className="small absent-line">✕ {t('absentNames', { names: p.absences.map((a) => a.student?.name.split(' ')[0] ?? '?').join(', ') })}</div>
                )}
              </>
            )}
          </Link>
        ))}
      </div>
      <Link to="/schedule" className="btn btn-secondary btn-block">🗓 {t('editWeeklySchedule')}</Link>
    </div>
  );
}
