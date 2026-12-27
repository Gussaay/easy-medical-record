# ربط EMR مع Firestore — خطوة واحدة من د. قصي

الكود جاهز ومنشور. المزامنة الحقيقية تبدأ بعد نشر قواعد الأمان مرة واحدة
(الملف `firestore.rules` في الريبو). اختر طريقة واحدة:

## الطريقة الأسهل: لصق القواعد في Firebase Console (دقيقتان)
1. افتح: https://console.firebase.google.com/project/easy-medical-records/firestore/rules
2. امسح المحتوى الحالي، والصق محتوى ملف `firestore.rules` كاملاً
   (من الريبو: https://github.com/Gussaay/easy-medical-record/blob/main/firestore.rules)
3. دوس **Publish**.
4. تأكد أيضاً من: Authentication ← Sign-in method ← تفعيل
   **Email/Password** و **Anonymous**:
   https://console.firebase.google.com/project/easy-medical-records/authentication/providers
5. افتح التطبيق ← الإدارة ← System ← «تفعيل المزامنة مع Firestore» ←
   تبويب «عيادة جديدة»: اسم العيادة + واقعية/افتراضية + بريد + كلمة مرور.
   بيانات الجهاز الحالي (مرضى/مواعيد/محادثات) تُرفع تلقائياً عند أول مزامنة.

## الطريقة الدائمة: النشر التلقائي مع كل تحديث
عدّل ملف `.github/workflows/Deploy.yml` في الريبو (خطوة لا يستطيع التكامل
رفعها): أضف قبل خطوة FirebaseExtended أو بعدها:

```yaml
      - name: Deploy Firestore rules
        run: npx firebase-tools@latest deploy --only firestore:rules --project easy-medical-records
        env:
          GOOGLE_APPLICATION_CREDENTIALS: ${{ runner.temp }}/sa.json
      # وقبلها خطوة تكتب السر في الملف:
      - name: Write service account
        run: echo '${{ secrets.FIREBASE_SERVICE_ACCOUNT }}' > ${{ runner.temp }}/sa.json
```

(ترتيب الخطوتين: Write أولاً ثم Deploy.) بعدها كل نشر يحدّث القواعد وحده.

## ما الذي يتزامن
- العيادات (واقعية/افتراضية) وأقسامها وأطباؤها، المرضى، المواعيد، الزيارات،
  الطلبات، النتائج، الصرف، التنويم، الملاحظات، التدقيق — مرآة حالة تحت
  `facilities/{clinicId}/state/*`، للأعضاء فقط.
- محادثات «تواصل آمن» تحت `connectThreads/{threadId}.{token}` — ولي الأمر
  يصل لمحادثته فقط برابط الدعوة، والعيادة ترى محادثاتها بعضويتها.
- إشارة مكالمات الفيديو تحت `telemed/{sessionId}/events` (موجودة أصلاً).
- الحفظ على الجهاز أولاً دائماً (كاش Firestore الدائم)، ثم المزامنة؛
  شريط الحالة أعلى التطبيق يقول: محفوظ على الجهاز / جارٍ المزامنة /
  تمت المزامنة / بانتظار الاتصال.
