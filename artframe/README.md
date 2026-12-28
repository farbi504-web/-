# متجر ARTframe_mm

## التجربة على الحاسوب (يلزم Node 18 أو أحدث)
    ADMIN_PASSWORD=كلمة_سر_قوية node server.js
(في Windows PowerShell:  $env:ADMIN_PASSWORD="كلمة_سر_قوية"; node server.js )

- المتجر: http://localhost:3000
- لوحة التحكم: http://localhost:3000/admin

## النشر على الانترنت (Vercel + Supabase)
1. في Supabase > SQL Editor شغّل `supabase.sql` بعد ما تعوّض `PUT_SHA256_OF_DB_SECRET` ببصمة SHA-256 لسر طويل عشوائي.
2. في Vercel استورد المستودع (Root Directory: مجلد الموقع) وزيد المتغيرات:
   `SUPABASE_URL` و `SUPABASE_KEY` (المفتاح العام) و `DB_SECRET` و `ADMIN_PASSWORD`.

## قبل ما تبدأ البيع
- بدّل أسعار المنتجات وأسعار التوصيل (الموجودة تجريبية).
- اربط شركة التوصيل من لوحة التحكم > شركة التوصيل، وجرب بطلب حقيقي واحد.
- التصاميم في public/art مستخرجة من لقطة الشاشة: عوضها بملفات التصميم الأصلية (بلا إطار، بنسبة 5×7) من لوحة التحكم.

بيانات البلديات: geoalgeria (رخصة MIT).
