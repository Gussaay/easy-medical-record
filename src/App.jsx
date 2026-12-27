import React, { useEffect, useState } from 'react';
import { HashRouter, Routes, Route, useLocation, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { StoreProvider, useStore } from './data/store.jsx';
import Sidebar, { TopBar, BottomNav, CommandPalette, IconRail } from './components/Rail.jsx';
import Board from './screens/Board.jsx';
import { prodSignIn, registerClinic, onSyncStatus } from './lib/firestoreSync.js';
import { setProductionMode } from './lib/production.js';
import { Mark } from './components/Rail.jsx';

/** Production mode's front door: a real sign-in, no demo roles. */
function ProdGate() {
  const { setProd, dispatch } = useStore();
  const [mode, setMode] = useState('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [clinicName, setClinicName] = useState('');
  const [clinicType, setClinicType] = useState('physical');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      if (mode === 'in') setProd(await prodSignIn(email.trim(), password));
      else {
        const r = await registerClinic({ email: email.trim(), password, doctorName: doctorName.trim(), clinicName: clinicName.trim(), clinicType });
        dispatch({ type: 'addClinic', clinic: { name: clinicName.trim(), type: clinicType } });
        dispatch({ type: 'setFacilityName', name: clinicName.trim() });
        setProd(r);
      }
    } catch (err) { setError(err.message || 'Sign-in failed.'); }
    finally { setBusy(false); }
  };
  return (
    <div className="min-h-screen grid place-items-center bg-paper px-5" dir="rtl">
      <form onSubmit={submit} className="card p-6 w-full max-w-sm space-y-4">
        <div className="flex items-center gap-3"><Mark /><div><div className="font-medium">Easy Medical Record</div><div className="text-xs text-ink-faint">حساب العيادة — مزامنة Firestore</div></div></div>
        <div className="flex gap-2">
          <button type="button" className={mode === 'in' ? 'btn-pen flex-1' : 'btn-line flex-1'} onClick={() => setMode('in')}>تسجيل دخول</button>
          <button type="button" className={mode === 'up' ? 'btn-pen flex-1' : 'btn-line flex-1'} onClick={() => setMode('up')}>عيادة جديدة</button>
        </div>
        {mode === 'up' && <>
          <label className="block text-sm">اسم العيادة<input required className="field mt-1" value={clinicName} onChange={(e) => setClinicName(e.target.value)} /></label>
          <label className="block text-sm">اسم الطبيب<input required className="field mt-1" value={doctorName} onChange={(e) => setDoctorName(e.target.value)} /></label>
          <div className="flex gap-2">
            <button type="button" className={clinicType === 'physical' ? 'btn-pen flex-1' : 'btn-line flex-1'} onClick={() => setClinicType('physical')}>🏥 عيادة واقعية</button>
            <button type="button" className={clinicType === 'virtual' ? 'btn-pen flex-1' : 'btn-line flex-1'} onClick={() => setClinicType('virtual')}>📹 عيادة افتراضية</button>
          </div>
        </>}
        <label className="block text-sm">البريد الإلكتروني<input type="email" required className="field mt-1" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" dir="ltr" /></label>
        <label className="block text-sm">كلمة المرور<input type="password" required minLength={6} className="field mt-1" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} dir="ltr" /></label>
        {error && <p role="alert" className="text-sm text-triage-emergency">{error}</p>}
        <button className="btn-pen w-full" disabled={busy}>{busy ? 'جارٍ…' : mode === 'in' ? 'دخول' : 'إنشاء حساب العيادة'}</button>
        <button type="button" className="btn-ghost w-full text-sm" onClick={() => { setProductionMode(false); window.location.reload(); }}>المتابعة على هذا الجهاز فقط</button>
      </form>
    </div>
  );
}

const SYNC_AR = { local: 'محفوظ على هذا الجهاز', pending: 'محفوظ على الجهاز · جارٍ المزامنة…', synced: 'تمت المزامنة مع Firestore ✓', offline: 'محفوظ على الجهاز · بانتظار الاتصال للمزامنة' };
function SyncBanner() {
  const [st, setSt] = useState('local');
  useEffect(() => onSyncStatus(setSt), []);
  return <div className="bg-pen-wash/70 text-pen-deep text-xs px-5 md:px-8 py-1.5">{SYNC_AR[st] || SYNC_AR.local}</div>;
}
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
import Intake from './screens/Intake.jsx';
import Book from './screens/Book.jsx';
import Wards from './screens/Wards.jsx';
import Lab from './screens/Lab.jsx';
import ScanDoc from './screens/ScanDoc.jsx';
import Pharmacy from './screens/Pharmacy.jsx';
import Stock from './screens/Stock.jsx';
import PatientLists from './screens/PatientLists.jsx';
import Reports from './screens/Reports.jsx';
import Portal from './screens/Portal.jsx';
import Connect from './screens/Connect.jsx';
import Talk from './screens/Talk.jsx';
import Health from './screens/Health.jsx';

/** Unacknowledged alerts (notifiable diseases, critical results) stay on
 *  screen on every page until someone marks them reported. */
function CriticalBanner() {
  const { state, dispatch } = useStore();
  const alerts = state.alerts.filter((a) => a.status === 'new');
  if (!alerts.length) return null;
  const a = alerts[0];
  const p = state.patients.find((x) => x.id === a.patientId);
  return (
    <div role="alert" className="bg-triage-emergency text-white px-5 md:px-8 py-2 text-sm flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className="flex-1 min-w-[220px]"><b>{alerts.length} alert{alerts.length > 1 ? 's' : ''} need attention.</b>{' '}
        {a.disease}{p && <> · <Link className="underline font-medium" to={`/patients/${p.id}`}>{p.name}</Link></>}
      </span>
      <button className="underline font-medium" onClick={() => dispatch({ type: 'alertSeen', id: a.id })}>Mark reported</button>
    </div>
  );
}

function Shell() {
  const { i18n, t } = useTranslation();
  const { state, productionMode, prod } = useStore();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const loc = useLocation();
  useEffect(() => { if (i18n.language !== state.lang) i18n.changeLanguage(state.lang); }, [state.lang, i18n]);
  useEffect(() => { document.documentElement.lang = i18n.language; document.documentElement.dir = i18n.language === 'ar' ? 'rtl' : 'ltr'; }, [i18n.language]);
  useEffect(() => { document.documentElement.classList.toggle('dark', state.theme === 'dark'); }, [state.theme]);
  useEffect(() => { const k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  if (productionMode && !prod) return <ProdGate />;
  return (
    <div className="flex min-h-screen">
      <Sidebar open={menu} onClose={() => setMenu(false)} />
      <IconRail />
      <div className="flex-1 min-w-0 pb-16 md:pb-0">
        <TopBar onMenu={() => setMenu(true)} onSearch={() => setSearch(true)} />
        <SyncBanner />
        <CriticalBanner />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/flow" element={<Today />} />
          <Route path="/board" element={<Board />} />
          <Route path="/patients" element={<Patients />} />
          <Route path="/patients/:id" element={<PatientRecord />} />
          <Route path="/patients/:id/:tab" element={<PatientRecord />} />
          <Route path="/appointments" element={<Appointments />} />
          <Route path="/dashboards" element={<Dashboards />} />
          <Route path="/telemedicine" element={<Telemedicine />} />
          <Route path="/telemedicine/:id" element={<TeleRoom />} />
          <Route path="/wards" element={<Wards />} />
          <Route path="/lab" element={<Lab />} />
          <Route path="/scan" element={<ScanDoc />} />
          <Route path="/pharmacy" element={<Pharmacy />} />
          <Route path="/stock" element={<Stock />} />
          <Route path="/lists" element={<PatientLists />} />
          <Route path="/lists/:id" element={<PatientLists />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/health" element={<Health />} />
          <Route path="/portal" element={<Portal />} />
          <Route path="/connect" element={<Connect />} />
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
  return <StoreProvider><HashRouter><Routes><Route path="/join/:token" element={<JoinVisit />} /><Route path="/intake/:id" element={<Intake />} /><Route path="/book" element={<Book />} /><Route path="/talk/:id" element={<Talk />} /><Route path="*" element={<Shell />} /></Routes></HashRouter></StoreProvider>;
}
