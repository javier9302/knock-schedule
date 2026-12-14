// Tick-list of students, with a search box (28+ kids is a lot to scroll on a phone).
import { useState } from 'react';
import { useI18n } from '../i18n';
import type { Student } from '../data/types';

export function StudentPicker({ students, selected, onChange }: {
  students: Student[]; selected: string[]; onChange: (ids: string[]) => void;
}) {
  const { t } = useI18n();
  const [q, setQ] = useState('');
  const visible = students
    .filter((s) => !s.archived || selected.includes(s.id))
    .filter((s) => !q || `${s.name} ${s.nameKana ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <div>
      <input className="search" type="search" placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
      {selected.length > 0 && <p className="small muted">{t('selectedCount', { n: selected.length })}</p>}
      <div className="check-list">
        {visible.map((s) => (
          <label key={s.id} className={`check ${selected.includes(s.id) ? 'on' : ''}`}>
            <input type="checkbox" checked={selected.includes(s.id)} onChange={() => toggle(s.id)} />
            <span>{s.name}{s.nameKana && <span className="muted small"> {s.nameKana}</span>}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
