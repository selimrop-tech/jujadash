import { createClient } from '@supabase/supabase-js';
export default async function sitemap() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const { data } = await sb.from('merchants').select('id,updated_at');
  return [{ url: base, changeFrequency: 'daily' }, { url: base + '/send' }, { url: base + '/merchant/apply' }, { url: base + '/rider' },
    ...(data || []).map(m => ({ url: `${base}/m/${m.id}`, lastModified: m.updated_at, changeFrequency: 'daily' }))];
}
