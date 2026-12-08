import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// English and Arabic from day one. Template labels carry their own two
// languages; these are the app's own words.
const en = {
  today: 'Clinic flow', home: 'Home', telemedicine: 'Telemedicine', patients: 'Patients', appointments: 'Appointments', dashboards: 'Dashboards', settings: 'Administration', wards: 'Wards', lab: 'Laboratory', pharmacy: 'Dispensing', stock: 'Stock', lists: 'Patient lists', reports: 'Reports', nav_clinical: 'Clinic', nav_hospital: 'Hospital', nav_insight: 'Insight', nav_admin: 'System',
  checkin: 'Check-in', triage: 'Triage', waiting: 'Waiting', consult: 'With clinician', done: 'Done',
  emergency: 'Emergency', priority: 'Priority', routine: 'Routine',
  min: 'min', startTriage: 'Triage', callIn: 'Call in', openVisit: 'Open visit', sendToTriage: 'Send to triage',
  signedInAs: 'Signed in as', switchRole: 'Demo: sign in as', language: 'العربية',
  searchPatients: 'Search by name, MRN or phone', registerPatient: 'Register patient', checkIn: 'Check in',
  name: 'Name', mrn: 'MRN', age: 'Age', sex: 'Sex', male: 'Boy', female: 'Girl', guardian: 'Guardian', phone: 'Phone', allergies: 'Allergies', noAllergies: 'No known allergies', lastVisit: 'Last visit',
  signVisit: 'Sign visit', signed: 'Signed', missing: 'Still to fill', pastVisits: 'Past visits', noVisits: 'First visit at this clinic',
  saveTriage: 'Save triage', dangerSigns: 'Danger signs', level: 'Priority', reason: 'Reason for visit', cancel: 'Cancel',
  demoNote: 'Demo with made-up patients. Changes stay in this browser.', resetDemo: 'Reset demo',
  noAccess: 'Your role cannot open this. Ask your clinic lead for access.',
  notInClinic: 'Not in clinic today.', inClinic: 'In clinic today: {{step}}.', startVisit: 'Start a visit', problems: 'Problems', weightForAge: 'weight for age', clinicianOnly: 'Visits are written by clinicians. Your role can view this summary.',
};
const ar = {
  today: 'سير العيادة', home: 'الرئيسية', telemedicine: 'الطب عن بعد', patients: 'المرضى', appointments: 'المواعيد', dashboards: 'لوحات المؤشرات', settings: 'الإدارة', wards: 'الأقسام الداخلية', lab: 'المختبر', pharmacy: 'صرف الأدوية', stock: 'المخزون', lists: 'قوائم المرضى', reports: 'التقارير', nav_clinical: 'العيادة', nav_hospital: 'المستشفى', nav_insight: 'التحليل', nav_admin: 'النظام',
  checkin: 'الاستقبال', triage: 'الفرز', waiting: 'الانتظار', consult: 'مع الطبيب', done: 'انتهت',
  emergency: 'طارئ', priority: 'أولوية', routine: 'عادي',
  min: 'د', startTriage: 'فرز', callIn: 'استدعاء', openVisit: 'فتح الزيارة', sendToTriage: 'إلى الفرز',
  signedInAs: 'مسجل الدخول باسم', switchRole: 'تجربة: الدخول باسم', language: 'English',
  searchPatients: 'ابحث بالاسم أو رقم الملف أو الهاتف', registerPatient: 'تسجيل مريض', checkIn: 'تسجيل الحضور',
  name: 'الاسم', mrn: 'رقم الملف', age: 'العمر', sex: 'الجنس', male: 'ذكر', female: 'أنثى', guardian: 'ولي الأمر', phone: 'الهاتف', allergies: 'الحساسية', noAllergies: 'لا توجد حساسية معروفة', lastVisit: 'آخر زيارة',
  signVisit: 'توقيع الزيارة', signed: 'موقعة', missing: 'حقول متبقية', pastVisits: 'الزيارات السابقة', noVisits: 'أول زيارة لهذه العيادة',
  saveTriage: 'حفظ الفرز', dangerSigns: 'علامات الخطر', level: 'الأولوية', reason: 'سبب الزيارة', cancel: 'إلغاء',
  demoNote: 'نسخة تجريبية بمرضى وهميين. التغييرات تبقى في هذا المتصفح.', resetDemo: 'إعادة التجربة',
  noAccess: 'دورك لا يسمح بفتح هذه الصفحة. اطلب الصلاحية من رئيس العيادة.',
  notInClinic: 'ليس في العيادة اليوم.', inClinic: 'في العيادة اليوم: {{step}}.', startVisit: 'بدء زيارة', problems: 'المشاكل الصحية', weightForAge: 'الوزن مقابل العمر', clinicianOnly: 'يكتب الأطباء الزيارات. يمكن لدورك عرض هذا الملخص.',
};

i18n.use(initReactI18next).init({ resources: { en: { translation: en }, ar: { translation: ar } }, lng: 'en', fallbackLng: 'en', interpolation: { escapeValue: false } });
export default i18n;
