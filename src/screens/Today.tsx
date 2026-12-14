import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { addDays, isValidDate, timeOfISO, todayISO } from '../data/dates';
import {
  deleteOverride, isEmpty, loadDemoData, markDone, markInitialised, undoEvent, useDayPlan, useMyName, useOverridesFrom, useStudents,
} from '../data/repo';
import type { RideItem, RideKid } from '../data/plan';
import { Empty, MapsLink, PhoneLink, ProgramBadge, SubjectBadge } from '../components/ui';

export function Today() {
  const { date: dateParam } = useParams();
  const date = isValidDate(dateParam) ? dateParam : todayISO();
  const isToday = date === todayISO();
  const nav = useNavigate();
  const { t, fmtDate } = useI18n();
  const plan = useDayPlan(date);
  const myName = useMyName();
  const students = useStudents();
  const overrides = useOverridesFrom(date)?.filter((o) => o.date === date);
  const [firstRun, setFirstRun] = useState(false);

  useEffect(() => { isEmpty().then(setFirstRun); }, []);

  const go = (d: string) => nav(d === todayISO() ? '/' : `/day/${d}`);

  if (firstRun) {
    return (
      <div className="welcome card">
        <h1>{t('welcomeTitle')}</h1>
        <p>{t('welcomeText')}</p>
        <button className="btn btn-primary btn-big" onClick={async () => { await loadDemoData(); setFirstRun(false); }}>
          {t('loadDemo')}
        </button>
        <button className="btn btn-secondary" onClick={async () => { await markInitialised(); setFirstRun(false); }}>
          {t('startEmpty')}
        </button>
      </div>
    );
  }

  const hasTeamRides = !!plan?.teamRides.length;
  const noMyName = hasTeamRides && !myName;

  return (
    <div className="today">
      <div className="day-nav">
        <button className="btn-icon" onClick={() => go(addDays(date, -1))} aria-label={t('prevDay')}>◀</button>
        <div className="day-title">
          <h1>{fmtDate(date, { long: true })}</h1>
          {isToday ? <span className="today-pill">{t('today')}</span>
            : <button className="link-btn" onClick={() => go(todayISO())}>{t('backToToday')}</button>}
        </div>
        <button className="btn-icon" onClick={() => go(addDays(date, 1))} aria-label={t('nextDay')}>▶</button>
      </div>

      {plan?.notes.map((n) => (
        <Link key={n.id} to={`/notes/${n.id}/edit`} className="day-note">📌 {n.text}</Link>
      ))}
      {noMyName && <Link to="/settings" className="notice block-link">{t('setYourName')}</Link>}

      {!plan ? <p className="muted">…</p> : plan.isEmpty ? (
        <Empty><p>{t('nothingToday')}</p></Empty>
      ) : (
        <>
          {(plan.pickupTotal > 0 || plan.dropoffTotal > 0) && (
            <div className="progress card">
              {plan.pickupTotal > 0 && <ProgressRow label={t('pickedUpCount', { n: plan.pickedUp, total: plan.pickupTotal })} done={plan.pickedUp} total={plan.pickupTotal} />}
              {plan.dropoffTotal > 0 && <ProgressRow label={t('droppedOffCount', { n: plan.droppedOff, total: plan.dropoffTotal })} done={plan.droppedOff} total={plan.dropoffTotal} />}
            </div>
          )}

          <section>
            <h2 className="section-title">① {t('myPickups')}</h2>
            {plan.pickups.length === 0 ? <p className="muted small">{t('noPickupsForMe')}</p>
              : plan.pickups.map((p) => <RunCard key={p.key} item={p} kind="pickup" date={date} />)}
          </section>

          <section>
            <h2 className="section-title">② {t('lessons')}</h2>
            {plan.lessons.length === 0 && <p className="muted small">{t('noLessons')}</p>}
            {plan.lessons.map((g) => {
              const q = new URLSearchParams({
                date, loc: g.locationId, start: g.start, end: g.end, subject: g.subject, students: g.students.map((s) => s.id).join(','),
              });
              return (
                <div className={`card lesson-card loc-${g.locationId}`} key={g.key}>
                  <div className="lesson-top">
                    <span className="time-big">{g.start}–{g.end}</span>
                    <span className="muted">{t('minutes', { n: g.minutes })}</span>
                    <SubjectBadge subject={g.subject} />
                    {g.sessionId && <Link className="edit-corner" to={`/sessions/${g.sessionId}/edit`} aria-label={t('edit')}>✏️</Link>}
                  </div>
                  <div className="lesson-place">🏫 {g.location?.name ?? '?'}{g.title ? ` · ${g.title}` : ''}</div>
                  {g.students.length > 0 && (
                    <div className="lesson-kids">
                      <strong>{t('kidsCount', { n: g.students.length })}:</strong> {g.students.map((s) => s.name).join(', ')}
                    </div>
                  )}
                  {g.note && <div className="run-notes">💬 {g.note}</div>}
                  {g.log ? (
                    <div className="lesson-log">
                      <div><strong>{t('topic')}:</strong> {g.log.topic || '—'}</div>
                      {g.log.note && <div className="muted">{g.log.note}</div>}
                      <Link className="chip-link" to={`/logs/${g.log.id}/edit`}>✏️ {t('editLog')}</Link>
                    </div>
                  ) : g.subject !== 'event' && (
                    <Link className="btn btn-secondary" to={`/logs/new?${q}`}>📝 {t('writeLog')}</Link>
                  )}
                </div>
              );
            })}
          </section>

          <section>
            <h2 className="section-title">③ {t('myDropoffs')}</h2>
            {plan.dropoffs.length === 0 ? <p className="muted small">{t('noDropoffsForMe')}</p>
              : plan.dropoffs.map((d, i) => <RunCard key={d.key} item={d} kind="dropoff" date={date} order={i + 1} />)}
          </section>

          {hasTeamRides && (
            <details className="team card">
              <summary>👥 {t('everyonesRuns', { n: plan.teamRides.length })}</summary>
              <table className="table team-table">
                <thead><tr><th>{t('time')}</th><th>{t('kids')}</th><th>{t('pickedUpBy')}</th><th>{t('droppedOffBy')}</th></tr></thead>
                <tbody>
                  {plan.teamRides.map(({ ride, students: kids, mine }) => (
                    <tr key={ride.id} onClick={() => nav(`/rides/${ride.id}/edit`)}>
                      <td>{ride.pickupTime}</td>
                      <td>{kids.map((s) => s.name).join(', ')}{ride.note && <div className="muted small">{ride.note}</div>}</td>
                      <td className={mine.pickup ? 'me' : ''}>{ride.pickedUpBy || '—'}</td>
                      <td className={mine.dropoff ? 'me' : ''}>{ride.droppedOffBy || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
        </>
      )}

      {overrides?.length ? (
        <section>
          <h2 className="section-title">{t('changesThisDay')}</h2>
          {overrides.map((o) => {
            const name = students?.find((s) => s.id === o.studentId)?.name ?? '?';
            return (
              <div className="card change-row" key={o.id}>
                <span className={`badge badge-change-${o.type}`}>{t(o.type === 'absent' ? 'typeAbsent' : o.type === 'extra' ? 'typeExtra' : 'typeChange')}</span>
                <span className="grow">{name}{o.note ? ` — ${o.note}` : ''}</span>
                <Link className="chip-link" to={`/change/${o.id}/edit`}>✏️</Link>
                <button className="chip-link" onClick={() => deleteOverride(o.id)} aria-label={t('delete')}>✕</button>
              </div>
            );
          })}
        </section>
      ) : null}

      <h2 className="section-title">＋ {t('addToThisDay')}</h2>
      <div className="add-grid">
        <Link className="btn btn-secondary" to={`/rides/new?date=${date}`}>🚗 {t('addRun')}</Link>
        <Link className="btn btn-secondary" to={`/sessions/new?date=${date}`}>🏫 {t('addLesson')}</Link>
        <Link className="btn btn-secondary" to={`/notes/new?date=${date}`}>📌 {t('addNote')}</Link>
        <Link className="btn btn-secondary" to={`/change/new?date=${date}`}>🔁 {t('addChangeShort')}</Link>
      </div>
    </div>
  );
}

function ProgressRow({ label, done, total }: { label: string; done: number; total: number }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="progress-row">
      <div className="progress-label">{label}</div>
      <div className="progress-bar"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

function RunCard({ item, kind, date, order }: { item: RideItem; kind: 'pickup' | 'dropoff'; date: string; order?: number }) {
  const { t } = useI18n();
  const allDone = item.kids.every((k) => k.doneEvent);
  const single = item.kids.length === 1;
  const other = item.otherLeg === 'me' ? '' : item.otherLeg;
  return (
    <div className={`card run-card ${allDone ? 'done' : ''}`}>
      <div className="run-top">
        {order != null && <span className="order-num">{order}</span>}
        <span className="time-big">{item.time}</span>
        <div className="run-who grow">
          {item.place && <span className="run-place-inline">🏫 {item.place.name}</span>}
          {item.changed && <span className="badge badge-change-change">{t('typeChange')}</span>}
          {item.source === 'extra' && <span className="badge badge-change-extra">{t('typeExtra')}</span>}
        </div>
        {item.rideId && <Link className="edit-corner" to={`/rides/${item.rideId}/edit`} aria-label={t('edit')}>✏️</Link>}
      </div>
      {item.otherLeg !== 'me' && (
        <div className="other-leg small">
          {kind === 'pickup'
            ? (other ? t('thenDropsOff', { name: other }) : t('dropoffNotListed'))
            : (other ? t('pickedUpByAt', { name: other, time: item.otherLegTime ?? '' }) : t('pickupNotListed'))}
        </div>
      )}
      {item.note && <div className="run-notes">💬 {item.note}</div>}
      {kind === 'pickup' && item.place && (
        <div className="run-links">
          <MapsLink place={item.place} compact />
          {item.place.phone && <PhoneLink phone={item.place.phone} label={t('callSchool')} />}
          {item.place.note && <span className="muted small place-note">{item.place.note}</span>}
        </div>
      )}
      <div className={single ? '' : 'kid-list'}>
        {item.kids.map((k) => <KidRow key={k.studentId} k={k} kind={kind} date={date} big={single} />)}
      </div>
    </div>
  );
}

function KidRow({ k, kind, date, big }: { k: RideKid; kind: 'pickup' | 'dropoff'; date: string; big: boolean }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const s = k.student;
  const tap = async () => { setBusy(true); try { await markDone(date, k.studentId, kind); } finally { setBusy(false); } };
  return (
    <div className={`kid-row ${k.doneEvent ? 'done' : ''}`}>
      <div className="kid-head">
        <Link to={`/students/${k.studentId}`} className="run-name">{s?.name ?? '?'}</Link>
        {s?.nameKana && <span className="muted small">{s.nameKana}</span>}
        {s && <ProgramBadge program={s.program} />}
      </div>
      {s?.notes && <div className="run-notes">💬 {s.notes}</div>}
      {kind === 'dropoff' && k.dropoffPlace && (
        <div className="small">🏠 {k.dropoffPlace.address || k.dropoffPlace.name}</div>
      )}
      <div className="run-links">
        {kind === 'dropoff' && <MapsLink place={k.dropoffPlace} compact />}
        <PhoneLink phone={s?.parentPhone} label={s?.parentName || s?.parentPhone} />
      </div>
      {k.doneEvent ? (
        <div className="done-row">
          <span className="done-text">✓ {kind === 'pickup' ? t('pickedUpAt', { time: timeOfISO(k.doneEvent.at) }) : t('droppedOffAt', { time: timeOfISO(k.doneEvent.at) })}</span>
          <button className="btn btn-undo" onClick={() => undoEvent(k.doneEvent!.id)}>↩ {t('undo')}</button>
        </div>
      ) : (
        <button className={`btn btn-primary ${big ? 'btn-big' : 'btn-kid'}`} disabled={busy} onClick={tap}>
          ✓ {kind === 'pickup' ? t('markPickedUp') : t('markDroppedOff')}{big ? '' : ` · ${s?.name.split(' ')[0] ?? ''}`}
        </button>
      )}
    </div>
  );
}
