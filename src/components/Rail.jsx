import React from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useStore } from '../data/store.jsx';

const NAV = [
  { to: '/', key: 'today', icon: 'M4 6h16M4 12h10M4 18h6' },
  { to: '/patients', key: 'patients', icon: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5 8c0-3 2.2-5 5-5s5 2 5 5M16 11a2.5 2.5 0 1 0 0-5M16 14c2.5 0 4.5 1.8 4.5 4.5' },
  { to: '/appointments', key: 'appointments', icon: 'M5 6h14v13H5zM5 10h14M9 3v5M15 3v5' },
  { to: '/telemedicine', key: 'telemedicine', icon: 'M3 7h12v10H3zM15 10l6-3v10l-6-3' },
  { to: '/dashboards', key: 'dashboards', icon: 'M5 19V11M10 19V5M15 19v-6M20 19V9' },
  { to: '/settings', key: 'settings', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1' },
];

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

/** The mark: a growth curve crossing the chart-paper grid. */
export const Mark = ({ className = 'h-7 w-7' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <rect x="1" y="1" width="30" height="30" rx="4" fill="none" stroke="currentColor" strokeOpacity=".35" />
    <path d="M1 11h30M1 21h30M11 1v30M21 1v30" stroke="currentColor" strokeOpacity=".15" />
    <path d="M4 26C10 24 13 16 18 12s7-5 10-6" fill="none" stroke="#9FB0FF" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

export default function Rail() {
  const { t, i18n } = useTranslation();
  const { state, dispatch, user, staff } = useStore();
  const lang = i18n.language;
  return (
    <>
      <aside className="hidden md:flex w-60 shrink-0 flex-col bg-ink text-white/90 min-h-screen sticky top-0 h-screen">
        <div className="flex items-center gap-3 px-5 h-16 text-white">
          <Mark />
          <span className="font-medium leading-tight">Easy Medical<br /><span className="font-light text-white/70">Record</span></span>
        </div>
        <nav className="mt-4 flex flex-col">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'}
              className={({ isActive }) => `flex items-center gap-3 px-5 h-11 text-[15px] border-s-[3px] ${isActive ? 'border-[#9FB0FF] bg-white/[.07] text-white' : 'border-transparent text-white/70 hover:text-white hover:bg-white/[.04]'}`}>
              <Icon d={n.icon} />{t(n.key)}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto px-5 pb-5 text-sm">
          <label className="block text-white/50 text-xs mb-1" htmlFor="role">{t('switchRole')}</label>
          <select id="role" value={state.userId} onChange={(e) => dispatch({ type: 'setUser', userId: e.target.value })}
            className="w-full rounded-slip bg-white/10 text-white border border-white/15 h-9 px-2 text-sm">
            {staff.map((s) => <option key={s.uid} value={s.uid} className="text-ink">{s.name} ({s.roles[0].replace('_', ' ')})</option>)}
          </select>
          <p className="mt-3 text-white/50 text-xs">{t('signedInAs')} <span className="text-white/80">{user.name}</span></p>
          <button className="mt-3 text-[#9FB0FF] hover:text-white text-sm" onClick={() => { const l = lang === 'ar' ? 'en' : 'ar'; i18n.changeLanguage(l); dispatch({ type: 'setLang', lang: l }); }}>{t('language')}</button>
        </div>
      </aside>
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-ink text-white/70 flex justify-around h-16 pb-[env(safe-area-inset-bottom)]">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `flex flex-col items-center justify-center gap-1 flex-1 text-[11px] ${isActive ? 'text-white' : ''}`}>
            <Icon d={n.icon} />{t(n.key)}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
