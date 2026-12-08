import React, { useEffect } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { StoreProvider, useStore } from './data/store.jsx';
import Rail from './components/Rail.jsx';
import Today from './screens/Today.jsx';
import Patients from './screens/Patients.jsx';
import PatientRecord from './screens/PatientRecord.jsx';
import Appointments from './screens/Appointments.jsx';
import Dashboards from './screens/Dashboards.jsx';
import Settings from './screens/Settings.jsx';

function Shell() {
  const { i18n, t } = useTranslation();
  const { state } = useStore();
  useEffect(() => { if (i18n.language !== state.lang) i18n.changeLanguage(state.lang); }, [state.lang, i18n]);
  useEffect(() => { document.documentElement.lang = i18n.language; document.documentElement.dir = i18n.language === 'ar' ? 'rtl' : 'ltr'; }, [i18n.language]);
  return (
    <div className="flex min-h-screen">
      <Rail />
      <div className="flex-1 min-w-0">
        <div className="bg-pen-wash text-pen-deep text-xs px-5 md:px-8 py-1.5">{t('demoNote')}</div>
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/patients" element={<Patients />} />
          <Route path="/patients/:id" element={<PatientRecord />} />
          <Route path="/appointments" element={<Appointments />} />
          <Route path="/dashboards" element={<Dashboards />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </div>
    </div>
  );
}

// HashRouter so the same build works from Hosting, the Capacitor WebView and
// a plain file preview without server rewrites.
export default function App() {
  return <StoreProvider><HashRouter><Shell /></HashRouter></StoreProvider>;
}
