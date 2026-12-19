# نقطه و خط

## نصب و اجرا
1. `npm install`
2. در [Firebase Console](https://console.firebase.google.com) پروژه بسازید، **Realtime Database** را بسازید و در Authentication روش **Anonymous** را فعال کنید.
3. `cp .env.example .env` و مقدارهای پروژه (Project settings ← Your apps ← Web) را در آن بنویسید.
4. `npm run dev` برای اجرا، `npm test` برای تست منطق بازی (`src/logic.js`).

## قوانین امنیتی
فایل `database.rules.json` آماده است: فقط کاربر واردشده (ناشناس) می‌خواند، لیست اتاق‌ها قابل خواندن نیست، و فقط اعضای اتاق (یا نفر دوم هنگام ورود) می‌نویسند.
نکته: این قوانین نمی‌توانند «نوبت» و «اعتبار حرکت» را کامل اجبار کنند؛ برای جلوگیری از تقلب جدی، حرکت‌ها را به Cloud Function منتقل کنید.

## دیپلوی
```
npm i -g firebase-tools && firebase login && firebase init   # Hosting و Database را انتخاب کنید، public = dist
npm run build
firebase deploy --only database,hosting
```
فایل `firebase.json` مسیرهای `/room/XXXX` را به `index.html` هدایت می‌کند. روی هاست‌های دیگر (Netlify، Vercel) هم یک rewrite مشابه لازم است.

## دیپلوی روی GitHub Pages
1. پروژه را روی شاخهٔ `main` یک ریپوی GitHub بگذارید.
2. Settings ← Pages ← Source: **GitHub Actions**.
3. Settings ← Secrets and variables ← Actions: پنج مقدار `VITE_FIREBASE_*` از `.env.example` را به‌عنوان Secret اضافه کنید.
4. با هر push روی `main` سایت ساخته و منتشر می‌شود (آدرس: `https://USER.github.io/REPO/`). برای ریپوی `USER.github.io` مقدار `VITE_BASE` را در workflow برابر `/` بگذارید.
5. قوانین دیتابیس جدا از سایت است: یک‌بار `firebase deploy --only database` را اجرا کنید.

## ظاهر (R’MiM Design)
سه سبک `nocturne`، `terra`، `velvet` و دو حالت `dark`/`light` در `src/index.css` تعریف شده‌اند و از منوی «ظاهر» عوض می‌شوند (ذخیره در `localStorage` با کلید `dab-theme`). رنگ‌ها، گوشه‌ها و سایه‌ها فقط از متغیرهای CSS خوانده می‌شوند؛ هیچ رنگ ثابتی در کامپوننت‌ها نیست مگر رنگ بازیکن‌ها (`COLORS` در `logic.js`).
