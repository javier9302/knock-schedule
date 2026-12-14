import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { savePlace, saveStudent, usePlaces, useStudent } from '../data/repo';
import type { Program, Student } from '../data/types';
import { Field, PageHeader, Segmented } from '../components/ui';

const NEW = '__new';
const blank: Student = { id: '', name: '', nameKana: '', schoolId: '', program: 'english', homePlaceId: NEW, parentName: '', parentPhone: '', notes: '', archived: false };

export function StudentForm() {
  const { id } = useParams();
  const isNew = !id;
  const nav = useNavigate();
  const { t } = useI18n();
  const existing = useStudent(id);
  const places = usePlaces() ?? [];
  const [s, setS] = useState<Student>(blank);
  const [newAddress, setNewAddress] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { if (existing) setS({ ...existing, homePlaceId: existing.homePlaceId || NEW }); }, [existing]);

  const schools = places.filter((p) => p.kind === 'school' || p.kind === 'other');
  const homes = places.filter((p) => p.kind === 'home' || p.kind === 'other');
  const set = <K extends keyof Student>(k: K, v: Student[K]) => setS((prev) => ({ ...prev, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!s.name.trim()) return setError(t('errNameRequired'));
    let homePlaceId = s.homePlaceId;
    if (homePlaceId === NEW) {
      homePlaceId = newAddress.trim()
        ? await savePlace({ id: '', name: t('homeOf', { name: s.name.trim() }), kind: 'home', address: newAddress.trim() })
        : '';
    }
    const savedId = await saveStudent({ ...s, name: s.name.trim(), homePlaceId });
    nav(`/students/${savedId}`, { replace: true });
  };

  const selectedHome = places.find((p) => p.id === s.homePlaceId);

  return (
    <form onSubmit={submit} className="form">
      <PageHeader title={isNew ? t('addStudent') : t('editStudent')} back={isNew ? '/students' : `/students/${id}`} />
      <Field label={t('name') + ' *'}><input value={s.name} onChange={(e) => set('name', e.target.value)} autoComplete="off" /></Field>
      <Field label={t('nameKana')}><input value={s.nameKana ?? ''} onChange={(e) => set('nameKana', e.target.value)} autoComplete="off" /></Field>
      <Field group label={t('program')}>
        <Segmented<Program> value={s.program} onChange={(v) => set('program', v)}
          options={[{ value: 'english', label: t('programEnglish') }, { value: 'support', label: t('programSupport') }, { value: 'pickup', label: t('programPickup') }]} />
      </Field>
      <p className="muted small">{s.program === 'english' ? t('programEnglishHint') : s.program === 'support' ? t('programSupportHint') : t('programPickupHint')}</p>
      <Field label={t('school')}>
        <select value={s.schoolId} onChange={(e) => set('schoolId', e.target.value)}>
          <option value="">{t('notKnownYet')}</option>
          {schools.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Field>
      {schools.length === 0 && <Link className="chip-link" to="/places/new?kind=school">＋ {t('addSchoolFirst')}</Link>}
      <Field label={t('dropoffPlace')}>
        <select value={s.homePlaceId} onChange={(e) => set('homePlaceId', e.target.value)}>
          <option value={NEW}>＋ {t('newAddress')}</option>
          {homes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Field>
      {s.homePlaceId === NEW ? (
        <Field label={t('dropoffAddress')} hint={t('leaveEmptyIfUnknown')}><input value={newAddress} onChange={(e) => setNewAddress(e.target.value)} /></Field>
      ) : selectedHome && <p className="muted small">{selectedHome.address} · <Link to={`/places/${selectedHome.id}/edit`}>{t('editAddress')}</Link></p>}
      <Field label={t('usualSchedule')}><input value={s.usualSchedule ?? ''} onChange={(e) => set('usualSchedule', e.target.value)} placeholder={t('usualSchedulePlaceholder')} /></Field>
      <Field label={t('parentName')}><input value={s.parentName} onChange={(e) => set('parentName', e.target.value)} /></Field>
      <Field label={t('parentPhone')}><input type="tel" inputMode="tel" value={s.parentPhone} onChange={(e) => set('parentPhone', e.target.value)} /></Field>
      <Field label={t('notes')} hint={t('notesHint')}>
        <input value={s.notes} maxLength={120} onChange={(e) => set('notes', e.target.value)} placeholder={t('notesPlaceholder')} />
      </Field>
      <Field label={t('teachingNotes')} hint={t('teachingNotesHint')}>
        <textarea rows={3} value={s.teachingNotes ?? ''} onChange={(e) => set('teachingNotes', e.target.value)} />
      </Field>
      {error && <div className="error">{error}</div>}
      <button className="btn btn-primary btn-big" type="submit">{t('save')}</button>
    </form>
  );
}
