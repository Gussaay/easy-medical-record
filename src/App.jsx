import React, { useEffect, useState } from 'react';
import { HashRouter, Routes, Route, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { StoreProvider, useStore } from './data/store.jsx';
import Sidebar, { TopBar, BottomNav, CommandPalette } from './components/Rail.jsx';
import Home from './screens/Home.jsx';
import Today from './screens/Today.jsx';
import Patients from './screens/Patients.jsx';
import PatientRecord from './screens/PatientRecord.jsx';
import Appointments from './screens/Appointments.jsx';
import Dashboards from './screens/Dashboards.jsx';
import Settings from './screens/Settings.jsx';
import Telemedicine from './screens/Telemedicine.jsx';
import TeleRoom from './screens/TeleRoom.jsx';
import JoinVisit from './screens/JoinVisit.jsx';
import Wards from './screens/Wards.jsx';
import Lab from './screens/Lab.jsx';
import Pharmacy from './screens/Pharmacy.jsx';
import Stock from './screens/Stock.jsx';
import PatientLists from './screens/PatientLists.jsx';
import Reports from './screens/Reports.jsx';

function Shell() {
  const { i18n, t } = useTranslation();
  const { state } = useStore();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const loc = useLocation();
  useEffect(() => { if (i18n.language !== state.lang) i18n.changeLanguage(state.lang); }, [state.lang, i18n]);
  useEffect(() => { document.documentElement.lang = i18n.language; document.documentElement.dir = i18n.language === 'ar' ? 'rtl' : 'ltr'; }, [i18n.language]);
  useEffect(() => { document.documentElement.classList.toggle('dark', state.theme === 'dark'); }, [state.theme]);
  useEffect(() => { const k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  return (
    <div className="flex min-h-screen">
      <Sidebar open={menu} onClose={() => setMenu(false)} />
      <div className="flex-1 min-w-0 pb-16 lg:pb-0">
        <TopBar onMenu={() => setMenu(true)} onSearch={() => setSearch(true)} />
        <div className="bg-pen-wash/60 text-pen text-xs px-5 md:px-8 py-1.5">{t('demoNote')}</div>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/flow" element={<Today />} />
          <Route path="/patients" element={<Patients />} />
          <Route path="/patients/:id" element={<PatientRecord />} />
          <Route path="/patients/:id/:tab" element={<PatientRecord />} />
          <Route path="/appointments" element={<Appointments />} />
          <Route path="/dashboards" element={<Dashboards />} />
          <Route path="/telemedicine" element={<Telemedicine />} />
          <Route path="/telemedicine/:id" element={<TeleRoom />} />
          <Route path="/wards" element={<Wards />} />
          <Route path="/lab" element={<Lab />} />
          <Route path="/pharmacy" element={<Pharmacy />} />
          <Route path="/stock" element={<Stock />} />
          <Route path="/lists" element={<PatientLists />} />
          <Route path="/lists/:id" element={<PatientLists />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/settings/:tab" element={<Settings />} />
        </Routes>
      </div>
      <BottomNav />
      {search && <CommandPalette onClose={() => setSearch(false)} />}
    </div>
  );
}

// HashRouter so the same build works from Hosting, the Capacitor WebView and
// a plain file preview without server rewrites.
export default function App() {
  // The parent's join page has no staff navigation.
  return <StoreProvider><HashRouter><Routes><Route path="/join/:token" element={<JoinVisit />} /><Route path="*" element={<Shell />} /></Routes></HashRouter></StoreProvider>;
}
