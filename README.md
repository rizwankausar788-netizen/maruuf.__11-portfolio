# Cinematic Portfolio — Real Backend Login Guide

Ye version **real backend** wala hai:

- 🔐 Admin login email + password se hoga (Supabase Auth), aur login
  button page par **hidden** hai — sirf `?admin=1` wale link se khulta hai
- ✏️ Login karke text, background video, naye videos edit karo
- ⚡ **Save dabate hi change sab visitors ko turant dikhega**
- 👀 Bina login ke visitors sirf portfolio dekh sakte hain, edit nahi kar sakte
- 🎥 Naye videos website se hi upload honge, GitHub jaane ki zaroorat nahi

Backend ke liye **Supabase** (free) aur website hosting ke liye **Vercel** (free)
use hoga. Setup ek hi baar karna hai, lagbhag 10–15 minute.

---

## Step 1 — Supabase project banao

1. [supabase.com](https://supabase.com) par jao → **Start your project** →
   GitHub ya email se sign up karo.
2. **New project** banao:
   - Name: `cinematic-portfolio`
   - Database password: koi strong password rakho aur kahi note kar lo
     (ye website ke admin password se alag hai)
   - Region: paas wala chuno, jaise Mumbai / Singapore
3. Project banne me 1–2 minute lagega.

## Step 2 — Admin user banao

1. Left menu me **Authentication → Users** kholo.
2. **Add user → Create new user** dabao.
3. Apna **admin email** aur ek **strong password** daalo.
   - Yahi email/password website par login ke kaam aayega.
   - **Auto Confirm User** on rakho, taaki email confirm na karna pade.
4. Phir **Authentication → Sign In / Providers → Email** me jaakar
   **Allow new users to sign up** band (off) kar do, taaki koi aur account
   na bana sake.
   - Agar ye option na mile toh tension nahi: database sirf tumhare admin
     email ko hi edit karne dega, baki koi account bana bhi le toh edit nahi
     kar payega.

## Step 3 — Database setup (SQL chalao)

1. Is package ki `supabase-setup.sql` file kholo.
2. Usme jaha-jaha `YOUR_ADMIN_EMAIL@example.com` likha hai, waha apna
   **wahi admin email** likho jo Step 2 me use kiya tha (chhote letters me).
3. Supabase dashboard me **SQL Editor → New query** kholo, poori file paste
   karo aur **Run** dabao.
4. “Success” aana chahiye. Isse content table, video storage aur security
   rules ban jayenge — public sirf padh sakta hai, sirf tumhara admin email
   edit/upload kar sakta hai.

## Step 4 — Website ko backend se jodo

1. Supabase me **Project Settings → API** (ya **API Keys**) kholo.
2. Waha se ye copy karo:
   - **Project URL** — jaise `https://abcdefgh.supabase.co`
   - **Publishable key** (`sb_publishable_...`) — purane projects me ye
     **anon key** naam se milegi.
3. Is package ki `config.js` file kholo aur 3 cheezein bharo:
   - `SUPABASE_URL` me Project URL
   - `SUPABASE_PUBLISHABLE_KEY` me publishable/anon key
   - `ADMIN_EMAIL` me apna admin email
4. ⚠️ **Secret / service_role key kabhi website me mat daalna.** Publishable
   key safe hai kyunki database security rules (RLS) lage hue hain.

## Step 5 — Vercel par deploy karo

1. [github.com](https://github.com) par naya repository banao, jaise
   `cinematic-portfolio-live`.
2. Is folder (`backend-site`) ke **andar ki saari files** repo me upload karo.
   `index.html` repo ke sabse upar (root) par hona chahiye.
3. [vercel.com](https://vercel.com) par GitHub se login karo →
   **Add New → Project** → repo **Import** karo.
4. **Framework Preset: Other**, Build Command khali, phir **Deploy** dabao.
5. Tumhara public link mil jayega, jaise `cinematic-portfolio-live.vercel.app`.

## Step 6 — Test karo

1. Apna Vercel link kholo aur uske end me `?admin=1` lagao — jaise
   `cinematic-portfolio-live.vercel.app/?admin=1`. Admin login page par
   dikhta nahi hai; ye hidden link hi login kholega. (Ya page par naam par
   5 baar tap karo, ya computer par Ctrl+Shift+A dabao.)
2. Admin email + password se login karo → **✏️ Edit** panel khulega.
3. Naam ya title badal ke **💾 Save karo** dabao.
4. Wahi link dusre phone ya Incognito window me kholo — naya text turant
   dikhna chahiye. ✅
5. Background video ya naya video upload karke bhi test kar lo.

---

## Roz ka edit kaise hoga

| Kya karna hai | Kaise |
|---|---|
| Naam / title / tagline badalna | Admin Login → Edit → text badlo → Save |
| Background video badalna | Edit panel me naya video upload karo → Save |
| Naya video add karna | **➕ Naya video add karo** → file upload → title/caption → reel hai toh Vertical tick → Save |
| Video hatana | Us video par Delete → Save |
| WhatsApp / Instagram | Edit panel me number/username daalo → Save |
| Password badalna | Edit panel ke neeche **🔑 Password badlo** |
| Logout | Edit panel me **🔒 Logout / Lock karo** |

GitHub/Vercel par dobara jaane ki zaroorat nahi — sab website se hoga.

## Free plan ki limits (dhyan rakhna)

- Ek video zyada se zyada **50 MB**; saare videos milakar **1 GB** storage.
  Video 10–20 MB se chhota rakho, page fast khulega aur storage bachega.
- Mahine me lagbhag **5 GB** video dekhne ka data (egress) free hai.
  Portfolio viral ho jaye toh Supabase ka paid plan lag sakta hai.
- Free project lagbhag **1 hafte bilkul use na ho** toh pause ho sakta hai;
  Supabase dashboard se ek click me wapas chalu ho jata hai. Site par
  visitors aate rahe toh pause nahi hoga.

## Kuch gadbad ho toh

- **Login par “Backend setup abhi baki hai”** → `config.js` me 3 values
  bhari nahi hain, ya file GitHub par upload nahi hui.
- **Login fail / Invalid login credentials** → email/password galat hai, ya
  Step 2 me user banaya hi nahi. Supabase **Authentication → Users** me check karo.
- **Save fail** → SQL me admin email galat dala hoga. `supabase-setup.sql` me
  sahi email daal ke SQL Editor me dobara Run karo.
- **Video upload fail** → file 50 MB se badi hai, ya format MP4/WebM nahi hai.
  Compress karke dobara try karo.
- **Edit dikh nahi raha** → page refresh karo. Phir bhi na dikhe toh check
  karo ki Save par “✅ Save ho gaya” aaya tha.

## 🤖 Muse se help

Setup me kahi atko toh bas Muse ko bol do ki kis step par atke ho aur screen
par kya error dikh raha hai — wahi se aage guide kar dega. Supabase ki
**secret key ya password chat me kabhi mat bhejna**; Project URL aur
publishable key bhejna safe hai.
