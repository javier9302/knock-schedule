// Day notes (closures, parties, working hours) and general notes.
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { deleteNote, saveNote, useNote, useNotes } from '../data/repo';
import { isValidDate, todayISO } from '../data/dates';
import type { DayNote } from '../data/types';
import { ConfirmButton, Empty, Field, PageHeader } from '../components/ui';

export function NotesList() {
  const { t, fmtDate } = useI18n();
  const notes = useNotes();
  const today = todayISO();
  const general = notes?.filter((n) => !n.from) ?? [];
  const dated = notes?.filter((n) => n.from && (n.to || n.from) >= today) ?? [];
  const past = notes?.filter((n) => n.from && (n.to || n.from) < today) ?? [];
  const Row = ({ n }: { n: DayNote }) => (
    <li>
      <Link to={`/notes/${n.id}/edit`} className="card list-row">
        <div className="grow">
          {n.from && <div className="small muted">{fmtDate(n.from)}{n.to && n.to !== n.from ? ` – ${fmtDate(n.to)}` : ''}</div>}
          <div>{n.text}</div>
        </div>
        <span className="chev">›</span>
      </Link>
    </li>
  );
  return (
    <div>
      <PageHeader title={t('notesTitle')} back="/more" action={<Link className="btn btn-primary" to="/notes/new">＋ {t('addNote')}</Link>} />
      {notes?.length === 0 && <Empty>{t('noNotes')}</Empty>}
      {dated.length > 0 && <><h2 className="section-title">{t('upcomingNotes')}</h2><ul className="list">{dated.map((n) => <Row key={n.id} n={n} />)}</ul></>}
      {general.length > 0 && <><h2 className="section-title">{t('generalNotes')}</h2><ul className="list">{general.map((n) => <Row key={n.id} n={n} />)}</ul></>}
      {past.length > 0 && <><h2 className="section-title">{t('pastNotes')}</h2><ul className="list past">{past.map((n) => <Row key={n.id} n={n} />)}</ul></>}
    </div>
  );
}

export function NoteForm() {
  const { id } = useParams();
  const [qs] = useSearchParams();
  const nav = useNavigate();
  const { t } = useI18n();
  const existing = useNote(id);
  const qd = qs.get('date');
  const [n, setN] = useState<DayNote>({ id: '', from: isValidDate(qd) ? qd : '', to: '', text: '' });
  const [error, setError] = useState('');
  useEffect(() => { if (existing) setN({ from: '', to: '', ...existing }); }, [existing]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!n.text.trim()) return setError(t('errNoteText'));
    if (n.from && n.to && n.to < n.from) return setError(t('errEndAfterStart'));
    await saveNote({ id: n.id, text: n.text.trim(), from: n.from || undefined, to: n.from ? n.to || undefined : undefined });
    nav(-1);
  };
  return (
    <form onSubmit={submit} className="form">
      <PageHeader title={id ? t('editNote') : t('addNote')} back="/notes" />
      <Field label={t('noteText')}><textarea rows={3} value={n.text} onChange={(e) => setN({ ...n, text: e.target.value })} placeholder={t('notePlaceholder')} /></Field>
      <div className="row">
        <Field label={t('fromDate')}><input type="date" value={n.from ?? ''} onChange={(e) => setN({ ...n, from: e.target.value })} /></Field>
        <Field label={t('toDate')}><input type="date" value={n.to ?? ''} onChange={(e) => setN({ ...n, to: e.target.value })} /></Field>
      </div>
      <p className="muted small">{t('noteDatesHint')}</p>
      {error && <div className="error">{error}</div>}
      <button className="btn btn-primary btn-big" type="submit">{t('save')}</button>
      {id && (
        <div className="danger-zone">
          <ConfirmButton label={t('deleteNote')} confirmLabel={t('deleteNoteConfirm')} onConfirm={async () => { await deleteNote(id); nav(-1); }} />
        </div>
      )}
    </form>
  );
}
