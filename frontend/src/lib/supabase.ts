import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL?.trim() || "https://cftlwkndsqfvuaqwhabp.supabase.co") as string;
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || "sb_publishable_Ah8IAVXZUJ2ExBM-B-IsnA_VDRuMwkQ") as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
