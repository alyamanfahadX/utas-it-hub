import { createClient } from "@supabase/supabase-js";

// The publishable key is public by design; access is enforced by row level security.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://srulauhnciwupdxysjnv.supabase.co";
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_C1ELkn4lQaw_Lf6oPAWVGQ_r4HLJmfh";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

export type ResourceKind = "slides" | "summary" | "questions";
export type Resource = {
  id: string;
  course_code: string;
  kind: ResourceKind;
  title: string;
  description: string | null;
  file_path: string;
  file_size: number | null;
  status: "pending" | "approved" | "rejected";
  submitted_by_name: string | null;
  submitted_by_email: string | null;
  created_at: string;
};

export const fileUrl = (path: string) =>
  supabase.storage.from("resources").getPublicUrl(path).data.publicUrl;

export const kinds: ResourceKind[] = ["slides", "summary", "questions"];
