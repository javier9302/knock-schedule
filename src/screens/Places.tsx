import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useI18n, type MessageKey } from '../i18n';
import { deletePlace, savePlace, usePlace, usePlaces } from '../data/repo';
import type { Place, PlaceKind } from '../data/types';
import { ConfirmButton, Empty, Field, MapsLink, PageHeader, PhoneLink } from '../components/ui';

export const KIND_LABEL: Record<PlaceKind, MessageKey> = {
  lessonLocation: 'kindLessonLocation', school: 'kindSchool', home: 'kindHome', other: 'kindOther',
};
const ORDER: PlaceKind[] = ['lessonLocation', 'school', 'home', 'other'];

export function Places() {
  const { t } = useI18n();
  const places = usePlaces();
  return (
    <div>
      <PageHeader title={t('places')} action={<Link className="btn btn-primary" to="/places/new">＋ {t('addPlace')}</Link>} />
      {places?.length === 0 && <Empty>{t('noPlaces')}</Empty>}
      {ORDER.map((kind) => {
        const list = places?.filter((p) => p.kind === kind) ?? [];
        if (!list.length) return null;
        return (
          <section key={kind}>
            <h2 className="section-title">{t(KIND_LABEL[kind])} <span className="muted">({list.length})</span></h2>
            {list.map((p) => (
              <div key={p.id} className={`card place-card loc-${p.id}`}>
                <div className="row">
                  <div className="grow">
                    <div className="row-title">{p.name}</div>
                    <div className="muted small">{p.address || '—'}</div>
                    {p.note && <div className="small">💬 {p.note}</div>}
                  </div>
                </div>
                <div className="run-links">
                  <MapsLink place={p} compact />
                  <PhoneLink phone={p.phone} />
                  <Link className="chip-link" to={`/places/${p.id}/edit`}>✏️ {t('edit')}</Link>
                </div>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}

export function PlaceForm() {
  const { id } = useParams();
  const [qs] = useSearchParams();
  const nav = useNavigate();
  const { t } = useI18n();
  const existing = usePlace(id);
  const [p, setP] = useState<Place>({ id: '', name: '', kind: (qs.get('kind') as PlaceKind) || 'school', address: '', mapsUrl: '', phone: '', note: '' });
  const [error, setError] = useState('');
  useEffect(() => { if (existing) setP({ mapsUrl: '', phone: '', note: '', ...existing }); }, [existing]);
  const set = <K extends keyof Place>(k: K, v: Place[K]) => setP((prev) => ({ ...prev, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!p.name.trim()) return setError(t('errNameRequired'));
    await savePlace({ ...p, name: p.name.trim(), address: p.address.trim(), mapsUrl: p.mapsUrl?.trim() || undefined, phone: p.phone?.trim() || undefined, note: p.note?.trim() || undefined });
    nav(-1);
  };

  return (
    <form onSubmit={submit} className="form">
      <PageHeader title={id ? t('editPlace') : t('addPlace')} back="/places" />
      <Field label={t('name') + ' *'}><input value={p.name} onChange={(e) => set('name', e.target.value)} /></Field>
      <Field label={t('kind')}>
        <select value={p.kind} onChange={(e) => set('kind', e.target.value as PlaceKind)}>
          {ORDER.map((k) => <option key={k} value={k}>{t(KIND_LABEL[k])}</option>)}
        </select>
      </Field>
      <Field label={t('address')}><input value={p.address} onChange={(e) => set('address', e.target.value)} /></Field>
      <Field label={t('mapsLinkOptional')} hint={t('mapsLinkHint')}>
        <input type="url" value={p.mapsUrl ?? ''} onChange={(e) => set('mapsUrl', e.target.value)} placeholder="https://maps.app.goo.gl/…" />
      </Field>
      <Field label={t('phone')}><input type="tel" inputMode="tel" value={p.phone ?? ''} onChange={(e) => set('phone', e.target.value)} /></Field>
      <Field label={t('note')}><input value={p.note ?? ''} onChange={(e) => set('note', e.target.value)} placeholder={t('placeNotePlaceholder')} /></Field>
      {error && <div className="error">{error}</div>}
      <button className="btn btn-primary btn-big" type="submit">{t('save')}</button>
      {id && (
        <div className="danger-zone">
          <ConfirmButton label={t('deletePlace')} confirmLabel={t('deletePlaceConfirm')} onConfirm={async () => {
            const ok = await deletePlace(id);
            if (ok) nav('/places', { replace: true }); else setError(t('placeInUse'));
          }} />
        </div>
      )}
    </form>
  );
}
