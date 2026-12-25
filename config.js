/* ============================================================
   🔧 SIRF YE 3 CHEEZEIN BHARNI HAIN (Supabase setup ke baad)

   1. SUPABASE_URL:
      Supabase dashboard → Project Settings → API → Project URL
      Example: "https://abcdefgh.supabase.co"

   2. SUPABASE_PUBLISHABLE_KEY:
      Supabase dashboard → Project Settings → API Keys →
      Publishable key (sb_publishable_...) ya purani anon key.
      ✅ Ye key website me rakhna safe hai, kyunki database
         Row Level Security se protected hai.
      ❌ Secret / service_role key KABHI yaha mat daalna.

   3. ADMIN_EMAIL:
      Wahi email jo Supabase → Authentication → Users me
      admin user banate time use kiya tha.
      Sirf isi email se login karke edit ho sakega.
   ============================================================ */
window.PORTFOLIO_CONFIG = {
  SUPABASE_URL: "https://qiokrsujvblcajnciwzl.supabase.co/rest/v1/",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_CPHOI8mMM1tFJ21SbBFwzQ_EKubR454",
  ADMIN_EMAIL: "rizwankausar788@gmail.com"
};
