import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import type { Place, Program, Subject } from '../data/types';

export function mapsUrl(place: Pick<Place, 'address' | 'mapsUrl' | 'name'>): string {
  if (place.mapsUrl) return place.mapsUrl;
  const q = place.address || place.name;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export function MapsLink({ place, compact }: { place?: Place; compact?: boolean }) {
  const { t } = useI18n();
  if (!place || (!place.address && !place.mapsUrl)) return null;
  return (
    <a className={compact ? 'chip-link' : 'btn btn-secondary'} href={mapsUrl(place)} target="_blank" rel="noreferrer">
      📍 {t('openInMaps')}
    </a>
  );
}

export function PhoneLink({ phone, label }: { phone?: string; label?: string }) {
  if (!phone) return null;
  return (
    <a className="chip-link" href={`tel:${phone.replace(/[^\d+]/g, '')}`}>
      📞 {label ?? phone}
    </a>
  );
}

export function ProgramBadge({ program }: { program: Program }) {
  const { t } = useI18n();
  const label = program === 'support' ? t('programSupport') : program === 'pickup' ? t('programPickup') : t('programEnglish');
  return <span className={`badge badge-${program}`}>{label}</span>;
}

export function SubjectBadge({ subject }: { subject: Subject }) {
  const { t } = useI18n();
  const label = subject === 'programming' ? t('subjectProgramming') : subject === 'event' ? t('subjectEvent') : t('subjectEnglish');
  return <span className={`badge badge-subj-${subject}`}>{label}</span>;
}

export function PageHeader({ title, back, action }: { title: string; back?: string; action?: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="page-header">
      {back && <Link to={back} className="back-link" aria-label={t('back')}>‹ {t('back')}</Link>}
      <h1>{title}</h1>
      {action && <div className="page-header-action">{action}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

/** A labelled form field. Use `group` for button groups (Segmented), which must not sit inside a <label>. */
export function Field({ label, children, hint, group }: { label: string; children: ReactNode; hint?: string; group?: boolean }) {
  if (group) {
    return (
      <div className="field" role="group" aria-label={label}>
        <span className="field-label">{label}</span>
        {children}
        {hint && <span className="field-hint">{hint}</span>}
      </div>
    );
  }
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function Segmented<T extends string | number>({ value, options, onChange }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="segmented" role="radiogroup">
      {options.map((o) => (
        <button
          type="button" key={String(o.value)} role="radio" aria-checked={o.value === value}
          className={o.value === value ? 'active' : ''} onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A button that asks "Are you sure?" inline before running. */
export function ConfirmButton({ label, confirmLabel, onConfirm, className = 'btn btn-danger', requireText }: {
  label: string; confirmLabel: string; onConfirm: () => void | Promise<void>; className?: string; requireText?: string;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  if (!open) return <button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>;
  const ok = !requireText || typed.trim().toUpperCase() === requireText.toUpperCase();
  return (
    <div className="confirm-box" role="alertdialog">
      <p>{confirmLabel}</p>
      {requireText && (
        <Field label={t('typeToConfirm', { word: requireText })}>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" />
        </Field>
      )}
      <div className="row">
        <button type="button" className="btn btn-secondary" onClick={() => { setOpen(false); setTyped(''); }}>{t('cancel')}</button>
        <button type="button" className="btn btn-danger" disabled={!ok} onClick={async () => { await onConfirm(); setOpen(false); setTyped(''); }}>
          {t('yesDoIt')}
        </button>
      </div>
    </div>
  );
}
