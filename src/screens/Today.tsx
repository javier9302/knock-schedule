import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { addDays, isValidDate, timeOfISO, todayISO } from '../data/dates';
import {
  deleteOverride, isEmpty, loadDemoData, markDone, markInitialised, undoEvent, useDayPlan, useOverridesFrom, useStudents,
} from '../data/repo';
import type { DropoffItem, PickupItem } from '../data/plan';
import { Empty, MapsLink, PhoneLink, ProgramBadge, SubjectBadge } from '../components/ui';

export function Today() {
  const { date: dateParam } = useParams();
  const date = isValidDate(dateParam) ? dateParam : todayISO();
  const isToday = date === todayISO();
  const nav = useNavigate();
  const { t, fmtDate } = useI18n();
  const plan = useDayPlan(date);
  const overrides = useOverridesFrom(date)?.filter((o) => o.date === date);
  const students = useStudents();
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

      {!plan ? <p className="muted">…</p> : plan.total === 0 ? (
        <Empty>
          <p>{t('nothingToday')}</p>
          <Link className="btn btn-secondary" to={`/change/new?date=${date}&type=extra`}>＋ {t('addExtraLesson')}</Link>
        </Empty>
      ) : (
        <>
          <div className="progress card">
            <ProgressRow label={t('pickedUpCount', { n: plan.pickedUp, total: plan.total })} done={plan.pickedUp} total={plan.total} />
            <ProgressRow label={t('droppedOffCount', { n: plan.droppedOff, total: plan.total })} done={plan.droppedOff} total={plan.total} />
          </div>

          <section>
            <h2 className="section-title">① {t('pickups')}</h2>
            {plan.pickups.map((p) => (
              <RunCard key={p.slot.studentId} item={p} kind="pickup" date={date} time={p.slot.pickupTime} />
            ))}
          </section>

          <section>
            <h2 className="section-title">② {t('lessons')}</h2>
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
                  </div>
                  <div className="lesson-place">🏫 {g.location?.name ?? '?'}</div>
                  <div className="lesson-kids">{g.students.map((s) => s.name).join(', ')}</div>
                  {g.log ? (
                    <div className="lesson-log">
                      <div><strong>{t('topic')}:</strong> {g.log.topic || '—'}</div>
                      {g.log.note && <div className="muted">{g.log.note}</div>}
                      <Link className="chip-link" to={`/logs/${g.log.id}/edit`}>✏️ {t('editLog')}</Link>
                    </div>
                  ) : (
                    <Link className="btn btn-secondary" to={`/logs/new?${q}`}>📝 {t('writeLog')}</Link>
                  )}
                </div>
              );
            })}
          </section>

          <section>
            <h2 className="section-title">③ {t('dropoffs')}</h2>
            {plan.dropoffs.map((d, i) => (
              <RunCard key={d.slot.studentId} item={d} kind="dropoff" date={date} order={i + 1} time={d.slot.lessonEnd} />
            ))}
          </section>
        </>
      )}

      {overrides?.length ? (
        <section>
          <h2 className="section-title">{t('changesThisDay')}</h2>
          {overrides?.map((o) => {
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

      <Link className="btn btn-secondary btn-block" to={`/change/new?date=${date}`}>＋ {t('addChangeForDay')}</Link>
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

function RunCard({ item, kind, date, time, order }: {
  item: PickupItem | DropoffItem; kind: 'pickup' | 'dropoff'; date: string; time: string; order?: number;
}) {
  const { t } = useI18n();
  const { student, place, doneEvent } = item;
  const [busy, setBusy] = useState(false);
  const tap = async () => { setBusy(true); try { await markDone(date, item.slot.studentId, kind); } finally { setBusy(false); } };
  return (
    <div className={`card run-card ${doneEvent ? 'done' : ''}`}>
      <div className="run-top">
        {order != null ? <span className="order-num">{order}</span> : <span className="time-big">{time}</span>}
        <div className="run-who">
          <Link to={`/students/${item.slot.studentId}`} className="run-name">{student?.name ?? '?'}</Link>
          {student && <ProgramBadge program={student.program} />}
          {item.slot.changed && <span className="badge badge-change-change">{t('typeChange')}</span>}
          {item.slot.source === 'extra' && <span className="badge badge-change-extra">{t('typeExtra')}</span>}
        </div>
      </div>
      <div className="run-place">
        {kind === 'pickup' ? '🏫' : '🏠'} {place?.name ?? '?'}
        {kind === 'dropoff' && place?.address && <div className="muted small">{place.address}</div>}
        {kind === 'dropoff' && <div className="muted small">{t('lessonEndsAt', { time })}</div>}
      </div>
      {student?.notes && <div className="run-notes">💬 {student.notes}</div>}
      <div className="run-links">
        <MapsLink place={place} compact />
        <PhoneLink phone={student?.parentPhone} label={student?.parentName || student?.parentPhone} />
      </div>
      {doneEvent ? (
        <div className="done-row">
          <span className="done-text">✓ {kind === 'pickup' ? t('pickedUpAt', { time: timeOfISO(doneEvent.at) }) : t('droppedOffAt', { time: timeOfISO(doneEvent.at) })}</span>
          <button className="btn btn-undo" onClick={() => undoEvent(doneEvent.id)}>↩ {t('undo')}</button>
        </div>
      ) : (
        <button className="btn btn-primary btn-big" disabled={busy} onClick={tap}>
          ✓ {kind === 'pickup' ? t('markPickedUp') : t('markDroppedOff')}
        </button>
      )}
    </div>
  );
}
