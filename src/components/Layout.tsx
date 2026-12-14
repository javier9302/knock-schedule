import { NavLink, Outlet } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useIsDemo } from '../data/repo';

export function Layout() {
  const { t, lang, setLang } = useI18n();
  const isDemo = useIsDemo();
  const tabs = [
    { to: '/', icon: '🚗', label: t('tabToday'), end: true },
    { to: '/week', icon: '📅', label: t('tabWeek') },
    { to: '/students', icon: '🧒', label: t('tabStudents') },
    { to: '/places', icon: '📍', label: t('tabPlaces') },
    { to: '/more', icon: '☰', label: t('tabMore') },
  ];
  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">{t('appName')}</span>
        {isDemo && <span className="demo-badge" title={t('demoBadgeHint')}>{t('demoBadge')}</span>}
        <button
          type="button" className="lang-toggle" onClick={() => setLang(lang === 'en' ? 'ja' : 'en')}
          aria-label={t('language')}
        >
          {lang === 'en' ? '日本語' : 'EN'}
        </button>
      </header>
      <main className="content">
        <Outlet />
      </main>
      <nav className="tabbar">
        {tabs.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end={tab.end} className={({ isActive }) => (isActive ? 'tab active' : 'tab')}>
            <span className="tab-icon" aria-hidden>{tab.icon}</span>
            <span className="tab-label">{tab.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
