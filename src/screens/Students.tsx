import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import { usePlaces, useStudents } from '../data/repo';
import { Empty, PageHeader, ProgramBadge } from '../components/ui';
import type { Program } from '../data/types';

export function Students() {
  const { t } = useI18n();
  const students = useStudents();
  const places = usePlaces();
  const [q, setQ] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [group, setGroup] = useState<Program | 'all'>('all');
  const placeName = (id: string) => places?.find((p) => p.id === id)?.name ?? '';
  const list = (students ?? []).filter((s) => s.archived === showArchived)
    .filter((s) => group === 'all' || s.program === group)
    .filter((s) => !q || `${s.name} ${s.nameKana ?? ''} ${placeName(s.schoolId)}`.toLowerCase().includes(q.toLowerCase()));
  const archivedCount = students?.filter((s) => s.archived).length ?? 0;

  return (
    <div>
      <PageHeader title={t('students')} action={<Link className="btn btn-primary" to="/students/new">＋ {t('addStudent')}</Link>} />
      <input className="search" type="search" placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="filter-chips">
        {(['all', 'english', 'support', 'pickup'] as const).map((g) => {
          const n = (students ?? []).filter((s) => !s.archived && (g === 'all' || s.program === g)).length;
          if (g !== 'all' && n === 0) return null;
          const label = g === 'all' ? t('all') : g === 'english' ? t('programEnglish') : g === 'support' ? t('programSupport') : t('programPickup');
          return <button key={g} className={`filter-chip ${group === g ? 'active' : ''}`} onClick={() => setGroup(g)}>{label} <span className="chip-num">{n}</span></button>;
        })}
      </div>
      {list.length === 0 ? <Empty>{showArchived ? t('noArchived') : t('noStudents')}</Empty> : (
        <ul className="list">
          {list.map((s) => (
            <li key={s.id}>
              <Link to={`/students/${s.id}`} className="card list-row">
                <div className="grow">
                  <div className="row-title">{s.name}</div>
                  <div className="muted small">{[s.nameKana, placeName(s.schoolId), s.usualSchedule].filter(Boolean).join(' · ')}</div>
                </div>
                <ProgramBadge program={s.program} />
                <span className="chev">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {(archivedCount > 0 || showArchived) && (
        <button className="link-btn" onClick={() => setShowArchived(!showArchived)}>
          {showArchived ? t('showActive') : t('showArchived', { n: archivedCount })}
        </button>
      )}
    </div>
  );
}
