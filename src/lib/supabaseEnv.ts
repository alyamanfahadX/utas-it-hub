// The publishable key is public by design; access is enforced by row level security.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://srulauhnciwupdxysjnv.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_C1ELkn4lQaw_Lf6oPAWVGQ_r4HLJmfh";
