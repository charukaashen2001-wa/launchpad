/**
 * Runtime config for the browser.
 *
 * SUPABASE_URL and SUPABASE_ANON_KEY are NOT secrets — Supabase's anon key is
 * designed to be shipped to the browser. Every table it can touch is locked
 * down with Row Level Security (see /supabase/schema.sql), so the anon key on
 * its own can only do what the RLS policies explicitly allow (read published
 * content, insert a contact enquiry). It can never read other people's
 * enquiries or write to portfolio/services/testimonials without an
 * authenticated admin session.
 *
 * The SERVICE ROLE key is a real secret and must NEVER appear in this file,
 * anywhere in /assets, or anywhere else the browser can fetch. It isn't
 * needed by this app at all — every admin action goes through the
 * authenticated Supabase client, which is still bound by RLS.
 *
 * Replace the two placeholder values below with the ones from your Supabase
 * project (Project Settings -> API). See .env.example for where to get them.
 */
window.__ENV__ = {
  SUPABASE_URL: "https://yskyaynqamktgzzcdhin.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlza3lheW5xYW1rdGd6emNkaGluIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcwMjA2NzksImV4cCI6MjEwMjU5NjY3OX0.dGKvkXMxF7TuOs6PI59eM8H9pE7ZJE6TDuMySUoBtPE"
};
