import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// English and Arabic from day one. Template labels carry their own two
// languages; these are the app's own words.
const en = {
  today: 'Clinic flow', home: 'Home', telemedicine: 'Telemedicine', portal: 'Patient portal', connect: 'Secure contact', health: 'Child health', patients: 'Patients', appointments: 'Appointments', dashboards: 'Dashboards', settings: 'Administration', wards: 'Wards', lab: 'Laboratory', pharmacy: 'Dispensing', stock: 'Stock', lists: 'Patient lists', reports: 'Reports', nav_clinical: 'Clinic', nav_hospital: 'Hospital', nav_insight: 'Insight', nav_admin: 'System',
  checkin: 'Check-in', triage: 'Triage', waiting: 'Waiting', consult: 'With clinician', done: 'Done',
  emergency: 'Emergency', priority: 'Priority', routine: 'Routine',
  min: 'min', startTriage: 'Triage', callIn: 'Call in', openVisit: 'Open visit', sendToTriage: 'Send to triage',
  signedInAs: 'Signed in as', switchRole: 'Signed in as', language: 'العربية',
  searchPatients: 'Search by name, MRN or phone', registerPatient: 'Register patient', checkIn: 'Check in',
  name: 'Name', mrn: 'MRN', age: 'Age', sex: 'Sex', male: 'Boy', female: 'Girl', guardian: 'Guardian', phone: 'Phone', allergies: 'Allergies', noAllergies: 'No known allergies', lastVisit: 'Last visit',
  signVisit: 'Sign visit', signed: 'Signed', missing: 'Still to fill', pastVisits: 'Past visits', noVisits: 'First visit at this clinic',
  saveTriage: 'Save triage', dangerSigns: 'Danger signs', level: 'Priority', reason: 'Reason for visit', cancel: 'Cancel',
  demoNote: 'Data is saved on this device. Cloud sync starts after Firestore rules are deployed.', resetDemo: 'Clear local data',
  noAccess: 'Your role cannot open this. Ask your clinic lead for access.',
  notInClinic: 'Not in clinic today.', inClinic: 'In clinic today: {{step}}.', startVisit: 'Start a visit', problems: 'Problems', weightForAge: 'weight for age', clinicianOnly: 'Visits are written by clinicians. Your role can view this summary.', admit: 'Admit', card: 'Card', dob: 'Date of birth', dose: 'Dose', drug: 'Drug', durationDays: 'Days', frequency: 'How often', instructions: 'Instructions', list: 'List', merge: 'Merge', nationalId: 'National ID', new: 'New', quantity: 'Quantity', referral: 'Referral', route: 'Route', unit: 'Unit', visit: 'Visit', labWorklist: 'Lab worklist', goodMorning: 'Good morning', goodAfternoon: 'Good afternoon', goodEvening: 'Good evening', tab_summary: 'Summary', tab_form: 'Visit form', tab_vitals: 'Vitals and growth', tab_conditions: 'Conditions', tab_allergies: 'Allergies', tab_medications: 'Medications', tab_results: 'Lab results', tab_visits: 'Visits', tab_immunizations: 'Immunizations', tab_programs: 'Programmes', tab_notes: 'Notes', tab_attachments: 'Attachments', tab_appointments: 'Appointments',
};
const ar = {
  today: 'سير العيادة', home: 'الرئيسية', telemedicine: 'الطب عن بعد', portal: 'بوابة المريض', connect: 'تواصل آمن', health: 'صحة الطفل', patients: 'المرضى', appointments: 'المواعيد', dashboards: 'لوحات المؤشرات', settings: 'الإدارة', wards: 'الأقسام الداخلية', lab: 'المختبر', pharmacy: 'صرف الأدوية', stock: 'المخزون', lists: 'قوائم المرضى', reports: 'التقارير', nav_clinical: 'العيادة', nav_hospital: 'المستشفى', nav_insight: 'التحليل', nav_admin: 'النظام',
  checkin: 'الاستقبال', triage: 'الفرز', waiting: 'الانتظار', consult: 'مع الطبيب', done: 'انتهت',
  emergency: 'طارئ', priority: 'أولوية', routine: 'عادي',
  min: 'د', startTriage: 'فرز', callIn: 'استدعاء', openVisit: 'فتح الزيارة', sendToTriage: 'إلى الفرز',
  signedInAs: 'مسجل الدخول باسم', switchRole: 'مسجل الدخول باسم', language: 'English',
  searchPatients: 'ابحث بالاسم أو رقم الملف أو الهاتف', registerPatient: 'تسجيل مريض', checkIn: 'تسجيل الحضور',
  name: 'الاسم', mrn: 'رقم الملف', age: 'العمر', sex: 'الجنس', male: 'ذكر', female: 'أنثى', guardian: 'ولي الأمر', phone: 'الهاتف', allergies: 'الحساسية', noAllergies: 'لا توجد حساسية معروفة', lastVisit: 'آخر زيارة',
  signVisit: 'توقيع الزيارة', signed: 'موقعة', missing: 'حقول متبقية', pastVisits: 'الزيارات السابقة', noVisits: 'أول زيارة لهذه العيادة',
  saveTriage: 'حفظ الفرز', dangerSigns: 'علامات الخطر', level: 'الأولوية', reason: 'سبب الزيارة', cancel: 'إلغاء',
  demoNote: 'البيانات محفوظة على هذا الجهاز. المزامنة السحابية تبدأ بعد نشر قواعد Firestore.', resetDemo: 'مسح البيانات المحلية',
  noAccess: 'دورك لا يسمح بفتح هذه الصفحة. اطلب الصلاحية من رئيس العيادة.',
  notInClinic: 'ليس في العيادة اليوم.', inClinic: 'في العيادة اليوم: {{step}}.', startVisit: 'بدء زيارة', problems: 'المشاكل الصحية', weightForAge: 'الوزن مقابل العمر', clinicianOnly: 'يكتب الأطباء الزيارات. يمكن لدورك عرض هذا الملخص.', admit: 'إدخال', card: 'بطاقة', dob: 'تاريخ الميلاد', dose: 'الجرعة', drug: 'الدواء', durationDays: 'الأيام', frequency: 'عدد المرات', instructions: 'التعليمات', list: 'قائمة', merge: 'دمج', nationalId: 'الرقم الوطني', new: 'جديد', quantity: 'الكمية', referral: 'تحويل', route: 'طريقة الإعطاء', unit: 'الوحدة', visit: 'زيارة', labWorklist: 'قائمة عمل المختبر', goodMorning: 'صباح الخير', goodAfternoon: 'طاب يومك', goodEvening: 'مساء الخير', tab_summary: 'الملخص', tab_form: 'نموذج الزيارة', tab_vitals: 'العلامات الحيوية والنمو', tab_conditions: 'الحالات', tab_allergies: 'الحساسية', tab_medications: 'الأدوية', tab_results: 'نتائج المختبر', tab_visits: 'الزيارات', tab_immunizations: 'التطعيمات', tab_programs: 'البرامج', tab_notes: 'الملاحظات', tab_attachments: 'المرفقات', tab_appointments: 'المواعيد',
};

i18n.use(initReactI18next).init({ resources: { en: { translation: en }, ar: { translation: ar } }, lng: 'ar', fallbackLng: 'en', interpolation: { escapeValue: false } });
export default i18n;
