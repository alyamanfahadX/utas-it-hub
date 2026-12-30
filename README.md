# UTAS IT Hub

منصة طلابية تجمع ملخصات وسلايدات وأسئلة مواد تخصص تقنية المعلومات في UTAS.

## التشغيل محلياً
```bash
npm install
npm run dev   # http://localhost:3000 → /ar
```

## الهيكل
- `src/data/courses.json`: قائمة المواد من الخطط الدراسية الرسمية لقسم IT (Version 5).
- `src/lib/catalog.ts`: المسارات (التخصصات) وتجميع المواد. لإضافة تخصص جديد أضفه في `tracks`.
- `src/lib/i18n.ts`: نصوص الواجهة بالعربي والإنجليزي.
- `src/app/[lang]/...`: الصفحات (الرئيسية، المسار، المادة).

## إعداد Supabase (مرة وحدة)
1. افتح SQL Editor في Supabase، والصق محتوى `supabase/migrations/20261209000000_resources.sql` واضغط Run.
2. من Authentication ← Users ← Add user، أنشئ حساب لكل عضو في الفريق (إيميل وكلمة سر).
3. في SQL Editor أضف العضو للفريق:
   ```sql
   insert into team_members (user_id, display_name)
   select id, 'الاسم' from auth.users where email = 'member@example.com';
   ```
4. شغّل باقي ملفات `supabase/migrations/` بترتيب التاريخ. ملف `20261227000000_private_contributor_email.sql` يحجب البريد عن القرّاء ويتيح للفريق الاطلاع عليه أثناء مراجعة المساهمة فقط.
   على موقع منشور من قبل: شغّل `20261228000000_answers_submissions_usage.sql` **قبل** نشر النسخة الجديدة، و`20261228010000_close_old_access.sql` **بعد** ما تشتغل. الأول يضيف فقط، والثاني يقفل الوصول القديم.
5. لوحة الفريق على `/ar/admin`.

## الصفحات
- `/ar` الرئيسية، `/ar/year/<n>` السنة، `/ar/year/<n>/<slug>` المسار، `/ar/course/<code>` المادة وملفاتها.
- `/ar/file/<id>` عرض الملف داخل الموقع (PDF، PowerPoint وWord وExcel عبر عارض Microsoft، الصور) مع زر تحميل. ملفات PDF يعرضها عارض المتصفح نفسه، ولو ما عنده عارض (أغلب الجوالات) يرسم الموقع الصفحات بمكتبة PDF.js (`src/components/PdfPreview.tsx`). ملف العرض يجي من `/api/view` بدون شكل PDF، عشان برامج التحميل مثل IDM ما تخطفه (`src/lib/pdfBytes.ts`).
- `/ar/quiz/<id>` حل اختبار MCQ سؤال سؤال مع النتيجة والشرح. الإجابات ما تنزل مع الصفحة: تنطلب عند بداية التدريب أو بعد تسليم الاختبار.
- `/ar/contribute` مساهمة الطلاب بملف (بدون تسجيل، تروح للمراجعة). الملف يبقى في حاوية خاصة `submissions`، وينتقل إلى الحاوية العامة `resources` عند اعتماده. الاختبارات ينشئها الفريق فقط من لوحة التحكم.
- `/ar/admin` لوحة الفريق: مراجعة المساهمات، ورفع الملفات وإدارتها، والـ Quizzes، والإحصائيات.

## الإحصائيات
تبويب "الإحصائيات" في `/ar/admin` يعرض عدد الزوار وفتح الملفات وتحميلها وحل الـ Quizzes وأكثر المواد زيارة.
- العدّ في `src/lib/usage.ts`، والجداول والدوال في `supabase/migrations/20261226000000_usage_stats.sql`.
- العدّ مجهول: رقم عشوائي لكل متصفح لعدّ الزوار، ومجاميع يومية لكل ملف ومادة و Quiz. ما ينحفظ اسم ولا إيميل ولا عنوان IP، ولا أي زائر فتح أي ملف.
- ما ينحسب الفريق وهم مسجلين دخول، ولا نسخ المعاينة (preview) في Vercel.

## الخط
الموقع بخط ثمانية (Thmanyah Sans). رخصته تمنع نشر ملفات الخط، والمستودع عام، فالموجود هنا نسخة مشفّرة فقط (`assets/thmanyah.enc`):
- المتغير `FONT_KEY` في Vercel يفك التشفير وقت البناء (`scripts/thmanyah.mjs`). بدونه يشتغل الموقع بخط IBM Plex Sans Arabic.
- لا ترفع ملفات الخط الأصلية (`woff2` أو `otf`) للمستودع أبداً.
- لتحديث الخط: حمّله من https://font.thmanyah.com ثم شغّل `FONT_KEY=<المفتاح> node scripts/thmanyah.mjs <مجلد ملفات woff2>`. لو ضاع المفتاح، ولّد مفتاح جديد بالأمر `openssl rand -base64 32` وحدّثه في Vercel.

## AI quiz generation

Team members can generate quiz questions from an uploaded file (PDF, pptx, docx, images) in the team dashboard.
The server route `src/app/api/generate-quiz/route.ts` checks team membership, sends the file to Claude and returns
draft questions for review. Add one key in the Vercel environment variables:
- `DEEPSEEK_API_KEY` to use DeepSeek (default model `deepseek-flash`; PDFs are sent as extracted text, and scanned PDFs as page images, first 20 pages), or
- `ANTHROPIC_API_KEY` to use Claude (default model `claude-opus-5-5`; reads PDFs including diagrams and scans).
If both are set, DeepSeek is used. Optional: `QUIZ_MODEL` to override the model.
