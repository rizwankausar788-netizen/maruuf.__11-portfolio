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
  SUPABASE_URL: "PASTE_SUPABASE_URL_HERE",
  SUPABASE_PUBLISHABLE_KEY: "PASTE_SUPABASE_PUBLISHABLE_KEY_HERE",
  ADMIN_EMAIL: "PASTE_ADMIN_EMAIL_HERE"
};
