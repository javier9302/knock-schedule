// Shared form fields for a pickup → lesson → drop-off slot (weekly schedule and one-off changes).
import { useI18n } from '../i18n';
import type { Place, Subject } from '../data/types';
import { durationMinutes } from '../data/dates';
import { Field, Segmented } from './ui';

export interface SlotValues {
  pickupPlaceId: string;
  pickupTime: string;
  lessonLocationId: string;
  lessonStart: string;
  lessonEnd: string;
  subject: Subject;
  dropoffPlaceId: string;
  dropoffOrder: number;
}

export function SlotFields({ v, onChange, places }: {
  v: SlotValues; onChange: (patch: Partial<SlotValues>) => void; places: Place[];
}) {
  const { t } = useI18n();
  const locations = places.filter((p) => p.kind === 'lessonLocation');
  const mins = v.lessonStart && v.lessonEnd ? durationMinutes(v.lessonStart, v.lessonEnd) : 0;
  return (
    <>
      <fieldset className="fieldset">
        <legend>① {t('pickup')}</legend>
        <Field label={t('pickupPlace')}>
          <select value={v.pickupPlaceId} onChange={(e) => onChange({ pickupPlaceId: e.target.value })}>
            <option value="">{t('choose')}</option>
            {places.filter((p) => p.kind !== 'lessonLocation').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label={t('pickupTime')}><input type="time" value={v.pickupTime} onChange={(e) => onChange({ pickupTime: e.target.value })} /></Field>
      </fieldset>
      <fieldset className="fieldset">
        <legend>② {t('lesson')}</legend>
        <Field group label={t('location')}>
          <Segmented value={v.lessonLocationId} onChange={(id) => onChange({ lessonLocationId: id })}
            options={locations.map((l) => ({ value: l.id, label: l.name }))} />
        </Field>
        <div className="row">
          <Field label={t('start')}><input type="time" value={v.lessonStart} onChange={(e) => onChange({ lessonStart: e.target.value })} /></Field>
          <Field label={t('end')}><input type="time" value={v.lessonEnd} onChange={(e) => onChange({ lessonEnd: e.target.value })} /></Field>
        </div>
        {mins > 0 && <p className="muted small">{t('minutes', { n: mins })}</p>}
        <Field group label={t('subject')}>
          <Segmented<Subject> value={v.subject} onChange={(s) => onChange({ subject: s })}
            options={[{ value: 'english', label: t('subjectEnglish') }, { value: 'programming', label: t('subjectProgramming') }]} />
        </Field>
      </fieldset>
      <fieldset className="fieldset">
        <legend>③ {t('dropoff')}</legend>
        <Field label={t('dropoffPlace')}>
          <select value={v.dropoffPlaceId} onChange={(e) => onChange({ dropoffPlaceId: e.target.value })}>
            <option value="">{t('choose')}</option>
            {places.filter((p) => p.kind !== 'lessonLocation').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label={t('dropoffOrder')} hint={t('dropoffOrderHint')}>
          <input type="number" min={1} max={20} inputMode="numeric" value={v.dropoffOrder}
            onChange={(e) => onChange({ dropoffOrder: Number(e.target.value) || 1 })} />
        </Field>
      </fieldset>
    </>
  );
}

export function slotMissing(v: SlotValues): boolean {
  return !v.pickupPlaceId || !v.pickupTime || !v.lessonLocationId || !v.lessonStart || !v.lessonEnd || !v.dropoffPlaceId;
}
