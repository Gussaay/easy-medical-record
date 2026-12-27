import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useStore } from '../data/store.jsx';
import { can } from '../lib/access.js';
import { LOCATIONS } from '../demo/catalog.js';
import { ageLabel } from '../lib/growth.js';
import { Icon, Avatar } from './ui.jsx';

// Navigation in four groups, the way OpenMRS 3 splits its apps. Each item
// shows only to roles that can use it.
export const NAV = [
  ['clinical', [
    { to: '/', key: 'home', icon: 'home' },
    { to: '/flow', key: 'today', icon: 'flow', need: 'patient.readNames' },
    { to: '/patients', key: 'patients', icon: 'patients', need: 'patient.readNames' },
    { to: '/appointments', key: 'appointments', icon: 'calendar', need: 'patient.readNames' },
    { to: '/telemedicine', key: 'telemedicine', icon: 'video', need: 'note.write' },
    { to: '/health', key: 'health', icon: 'flask' },
    { to: '/portal', key: 'portal', icon: 'user' },
    { to: '/connect', key: 'connect', icon: 'chat', need: 'note.write' },
  ]],
  ['hospital', [
    { to: '/wards', key: 'wards', icon: 'bed', need: ['ward.manage', 'ward.admit'] },
    { to: '/lab', key: 'lab', icon: 'flask', need: ['lab.work', 'lab.read'] },
    { to: '/scan', key: 'scan', icon: 'camera', need: ['lab.work', 'lab.read', 'patients.read'] },
    { to: '/pharmacy', key: 'pharmacy', icon: 'pill', need: 'pharmacy.dispense' },
    { to: '/stock', key: 'stock', icon: 'box', need: 'stock.manage' },
  ]],
  ['insight', [
    { to: '/lists', key: 'lists', icon: 'list', need: 'list.manage' },
    { to: '/reports', key: 'reports', icon: 'report', need: 'reports.run' },
    { to: '/dashboards', key: 'dashboards', icon: 'chart' },
  ]],
  ['admin', [
    { to: '/settings', key: 'settings', icon: 'settings' },
  ]],
];

const allowed = (user, need) => !need || (Array.isArray(need) ? need.some((n) => can(user, n)) : can(user, need));

/** The mark: a rising curve on a soft square. */
export const Mark = ({ className = 'h-8 w-8' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <rect width="32" height="32" rx="9" fill="#2457F5" />
    <path d="M8 22c3-.6 4.6-4.5 7-7.2S19.6 10.4 24 9.6" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    <circle cx="24" cy="9.6" r="2.2" fill="#7AA2FF" />
  </svg>
);

function SideNav({ onNavigate }) {
  const { t } = useTranslation();
  const { user, state } = useStore();
  const pendingLab = state.orders.filter((o) => o.kind === 'lab' && o.fulfillment === 'new').length;
  const pendingRx = state.orders.filter((o) => o.kind === 'drug' && o.status === 'active' && o.fulfillment === 'new').length;
  const requests = state.admissions.filter((a) => a.status === 'requested').length;
  let connectUnread = 0; try { connectUnread = JSON.parse(localStorage.getItem('emr-connect-threads') || '[]').reduce((a, t) => a + (t.unreadClinic || 0) + (t.status === 'pending' && t.guardianName ? 1 : 0), 0); } catch { /* ignore */ }
  const counts = { '/lab': pendingLab, '/pharmacy': pendingRx, '/wards': requests, '/flow': state.tickets.filter((x) => x.step !== 'done').length, '/connect': connectUnread };
  return (
    <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Main">
      {NAV.map(([group, items]) => {
        const vis = items.filter((n) => allowed(user, n.need));
        if (!vis.length) return null;
        return (
          <div key={group} className="mt-5 first:mt-2">
            <div className="eyebrow px-3 mb-1.5">{t(`nav_${group}`)}</div>
            {vis.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'} onClick={onNavigate}
                className={({ isActive }) => `group flex items-center gap-3 rounded-full px-3 h-10 text-[14px] ${isActive ? 'bg-pen text-white font-bold shadow-sm' : 'text-ink-soft hover:bg-pen-wash hover:text-ink'}`}>
                <Icon name={n.icon} className="h-[18px] w-[18px]" />
                <span className="flex-1 truncate">{t(n.key)}</span>
                {counts[n.to] > 0 && <span className="num text-[11px] rounded-full bg-paper-grid group-[.active]:bg-pen/10 px-1.5 min-w-[20px] text-center text-ink-soft">{counts[n.to]}</span>}
              </NavLink>
            ))}
          </div>
        );
      })}
    </nav>
  );
}

function Brand() {
  const { facility } = useStore();
  return (
    <div className="flex items-center gap-2.5 px-5 h-16 shrink-0">
      <Mark />
      <div className="leading-tight"><div className="font-medium text-[15px]">Easy Medical Record</div><div className="text-[11.5px] text-ink-faint">{facility.name}</div></div>
    </div>
  );
}

export default function Sidebar({ open, onClose }) {
  return (
    <>
      <aside className="hidden lg:flex w-[248px] shrink-0 flex-col bg-paper-sheet border-e border-rule h-screen sticky top-0">
        <Brand />
        <SideNav />
        <OfflineNote />
      </aside>
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 bg-ink/30" onClick={onClose}>
          <aside className="rise h-full w-[272px] bg-paper-sheet flex flex-col shadow-pop" onClick={(e) => e.stopPropagation()}>
            <Brand />
            <SideNav onNavigate={onClose} />
            <OfflineNote />
          </aside>
        </div>
      )}
    </>
  );
}

function useOnline() {
  const [on, setOn] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => { const u = () => setOn(true), d = () => setOn(false); window.addEventListener('online', u); window.addEventListener('offline', d); return () => { window.removeEventListener('online', u); window.removeEventListener('offline', d); }; }, []);
  return on;
}

function OfflineNote() {
  const on = useOnline();
  return (
    <div className="px-5 py-3 border-t border-rule text-xs text-ink-faint flex items-center gap-2">
      <span className={`h-2 w-2 rounded-full ${on ? 'bg-triage-routine' : 'bg-triage-priority'}`} />
      {on ? 'متصل. البيانات محفوظة على هذا الجهاز.' : 'غير متصل. التغييرات محفوظة على الجهاز.'}
    </div>
  );
}

/** Ctrl+K: find a patient or jump to a page. */
export function CommandPalette({ onClose }) {
  const { t } = useTranslation();
  const { state, user } = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const input = useRef(null);
  useEffect(() => { input.current?.focus(); }, []);
  const norm = (s) => (s || '').toLowerCase().replace(/\s+/g, '');
  const items = useMemo(() => {
    const pages = NAV.flatMap(([, it]) => it).filter((n) => allowed(user, n.need)).map((n) => ({ kind: 'page', id: n.to, title: t(n.key), icon: n.icon, go: n.to }));
    const pts = can(user, 'patient.readNames') ? state.patients.filter((p) => !p.mergedInto).map((p) => ({ kind: 'patient', id: p.id, title: p.name, sub: `${p.mrn} · ${ageLabel(p.dob)} · ${p.phone || ''}`, p, go: `/patients/${p.id}` })) : [];
    const nq = norm(q);
    const match = (x) => !nq || norm(x.title).includes(nq) || norm(x.sub).includes(nq) || (x.p?.ids || []).some((id) => norm(id.value).includes(nq));
    return [...pts.filter(match).slice(0, 7), ...pages.filter(match).slice(0, 6)];
  }, [q, state.patients, user, t]);
  const go = (x) => { nav(x.go); onClose(); };
  return (
    <div className="fixed inset-0 z-[60] bg-ink/30 backdrop-blur-[2px] flex items-start justify-center pt-[12vh] px-4" onClick={onClose}>
      <div role="dialog" aria-label="Search" className="rise w-full max-w-xl card shadow-pop overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 px-4 border-b border-rule">
          <Icon name="search" className="h-5 w-5 text-ink-faint" />
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} placeholder="Search patients by name, MRN, phone or ID, or a page"
            onKeyDown={(e) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(items.length - 1, x + 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(0, x - 1)); } if (e.key === 'Enter' && items[i]) go(items[i]); }}
            className="flex-1 h-14 bg-transparent outline-none text-[15px] placeholder:text-ink-faint" aria-label="Search" />
          <kbd className="text-[11px] text-ink-faint border border-rule rounded px-1.5 py-0.5">Esc</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto py-2">
          {items.map((x, n) => (
            <li key={x.kind + x.id}>
              <button onMouseEnter={() => setI(n)} onClick={() => go(x)} className={`w-full flex items-center gap-3 px-4 py-2 text-start ${n === i ? 'bg-pen-wash' : ''}`}>
                {x.kind === 'patient' ? <Avatar name={x.title} size={32} /> : <span className="h-8 w-8 rounded-lg bg-paper-grid grid place-items-center text-ink-soft"><Icon name={x.icon} className="h-4 w-4" /></span>}
                <span className="min-w-0 flex-1"><span className="block truncate font-medium text-[14px]">{x.title}</span>{x.sub && <span className="block truncate text-xs text-ink-soft num">{x.sub}</span>}</span>
                <span className="text-[11px] text-ink-faint">{x.kind === 'patient' ? 'Patient' : 'Page'}</span>
              </button>
            </li>
          ))}
          {!items.length && <li className="px-4 py-6 text-sm text-ink-soft">Nothing matches “{q}”.</li>}
        </ul>
      </div>
    </div>
  );
}

export function TopBar({ onMenu, onSearch }) {
  const { t, i18n } = useTranslation();
  const { state, dispatch, user, staff } = useStore();
  const [menu, setMenu] = useState(false);
  const loc = useLocation();
  useEffect(() => setMenu(false), [loc.pathname]);
  const dark = state.theme === 'dark';
  return (
    <div className="sticky top-0 z-30 h-14 bg-paper-sheet/85 backdrop-blur border-b border-rule flex items-center gap-2 px-3 md:px-5">
      <button className="lg:hidden btn-ghost h-9 w-9 px-0" onClick={onMenu} aria-label="Open menu"><Icon name="menu" /></button>
      <button onClick={onSearch} className="flex items-center gap-2 h-9 rounded-lg border border-rule bg-paper px-3 text-sm text-ink-faint hover:border-ink-faint/50 flex-1 min-w-0 max-w-sm">
        <Icon name="search" className="h-4 w-4" /><span className="flex-1 text-start truncate">{t('searchPatients')}</span>
        <kbd className="hidden md:inline text-[11px] border border-rule rounded px-1.5">Ctrl K</kbd>
      </button>
      <div className="ms-auto flex items-center gap-0.5 sm:gap-1 shrink-0">
        <label className="hidden md:flex items-center gap-1.5 h-9 rounded-lg px-2 text-sm text-ink-soft hover:bg-paper-grid">
          <Icon name="pin" className="h-4 w-4" />
          <select aria-label="Location" value={state.locationId} onChange={(e) => dispatch({ type: 'setLocation', locationId: e.target.value })} className="bg-transparent outline-none cursor-pointer">
            {LOCATIONS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        <button className="btn-ghost h-9 w-9 px-0" aria-label={dark ? 'Light theme' : 'Dark theme'} onClick={() => dispatch({ type: 'setTheme', theme: dark ? 'light' : 'dark' })}><Icon name={dark ? 'sun' : 'moon'} className="h-[18px] w-[18px]" /></button>
        <button className="btn-ghost h-9 px-2 text-sm" onClick={() => { const l = i18n.language === 'ar' ? 'en' : 'ar'; i18n.changeLanguage(l); dispatch({ type: 'setLang', lang: l }); }}><Icon name="globe" className="h-[18px] w-[18px]" /><span className="hidden sm:inline">{t('language')}</span></button>
        <div className="relative">
          <button className="flex items-center gap-2 h-9 rounded-lg ps-1 pe-2 hover:bg-paper-grid" onClick={() => setMenu((m) => !m)} aria-expanded={menu}>
            <Avatar name={user.name} size={28} />
            <span className="hidden md:block text-sm text-start leading-tight"><span className="block">{user.name}</span><span className="block text-[11px] text-ink-faint capitalize">{user.roles[0].replace('_', ' ')}</span></span>
          </button>
          {menu && (
            <div className="rise absolute end-0 mt-2 w-72 card shadow-pop p-2 z-40">
              <div className="eyebrow px-2 py-1.5">{t('switchRole')}</div>
              <ul className="max-h-80 overflow-y-auto">
                {staff.map((s) => (
                  <li key={s.uid}><button onClick={() => { dispatch({ type: 'setUser', userId: s.uid }); setMenu(false); }} className={`w-full flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-start text-sm hover:bg-paper-grid ${s.uid === user.uid ? 'bg-pen-wash' : ''}`}>
                    <Avatar name={s.name} size={26} /><span className="flex-1"><span className="block">{s.name}</span><span className="block text-[11px] text-ink-faint capitalize">{s.roles.map((r) => r.replace('_', ' ')).join(', ')}</span></span>
                    {s.uid === user.uid && <Icon name="check" className="h-4 w-4 text-pen" />}
                  </button></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function BottomNav() {
  const { t } = useTranslation();
  const { user } = useStore();
  const all = NAV.flatMap(([, items]) => items);
  // Home first, then the three places this role actually works — a lab
  // tech's bar is not a clinician's bar.
  const picks = {
    lab_tech: ['/lab', '/patients', '/reports'],
    pharmacist: ['/pharmacy', '/stock', '/patients'],
    nurse: ['/flow', '/wards', '/patients'],
    receptionist: ['/flow', '/appointments', '/patients'],
    data_viewer: ['/reports', '/dashboards', '/patients'],
    facility_admin: ['/settings', '/reports', '/patients'],
    template_approver: ['/settings', '/patients', '/flow'],
  };
  const items = ['/', '/patients', '/connect', '/appointments', '/settings']
    .map((to) => all.find((n) => n.to === to))
    .filter((n) => n && allowed(user, n.need));
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-paper-sheet/95 backdrop-blur border-t border-rule flex justify-around h-16 pb-[env(safe-area-inset-bottom)]">
      {items.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `flex flex-col items-center justify-center gap-1 flex-1 text-[11px] ${isActive ? 'text-pen font-bold' : 'text-ink-soft'}`}>
          <Icon name={n.icon} />{t(n.key)}
        </NavLink>
      ))}
    </nav>
  );
}

/** Tablet tier: a slim icon rail between phone and desktop widths. */
export function IconRail() {
  const { t } = useTranslation();
  const { user, state } = useStore();
  const pendingLab = state.orders.filter((o) => o.kind === 'lab' && o.fulfillment === 'new').length;
  const pendingRx = state.orders.filter((o) => o.kind === 'drug' && o.status === 'active' && o.fulfillment === 'new').length;
  const counts = { '/lab': pendingLab, '/pharmacy': pendingRx, '/flow': state.tickets.filter((x) => x.step !== 'done').length };
  const items = NAV.flatMap(([, it]) => it).filter((n) => allowed(user, n.need));
  return (
    <aside className="hidden md:flex lg:hidden w-[68px] shrink-0 flex-col items-center bg-paper-sheet border-e border-rule h-screen sticky top-0 py-3 gap-1" aria-label="Main">
      <Mark className="h-8 w-8 mb-3" />
      {items.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.to === '/'} title={t(n.key)} aria-label={t(n.key)}
          className={({ isActive }) => `relative h-11 w-11 grid place-items-center rounded-xl ${isActive ? 'bg-pen-wash text-pen' : 'text-ink-soft hover:bg-paper-grid'}`}>
          <Icon name={n.icon} className="h-5 w-5" />
          {counts[n.to] > 0 && <span className="absolute top-1 end-1 num text-[9px] rounded-full bg-triage-priority text-white px-1 min-w-[15px] text-center">{counts[n.to]}</span>}
        </NavLink>
      ))}
    </aside>
  );
}
