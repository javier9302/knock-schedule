import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import { PageHeader } from '../components/ui';

export function More() {
  const { t } = useI18n();
  const items = [
    { to: '/schedule', icon: '🗓', label: t('weeklySchedule'), hint: t('weeklyScheduleHint') },
    { to: '/notes', icon: '📌', label: t('notesTitle'), hint: t('notesHint2') },
    { to: '/logs', icon: '📝', label: t('lessonLog'), hint: t('lessonLogHint') },
    { to: '/settings', icon: '⚙️', label: t('settings'), hint: t('settingsHint') },
  ];
  return (
    <div>
      <PageHeader title={t('tabMore')} />
      <ul className="list">
        {items.map((i) => (
          <li key={i.to}>
            <Link to={i.to} className="card list-row">
              <span className="menu-icon" aria-hidden>{i.icon}</span>
              <div className="grow"><div className="row-title">{i.label}</div><div className="muted small">{i.hint}</div></div>
              <span className="chev">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
