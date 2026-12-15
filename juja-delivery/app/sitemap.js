import { createClient } from '@supabase/supabase-js';
export default async function sitemap() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const [merchants, categories] = await Promise.all([
    sb.from('merchants').select('id,updated_at').eq('status','active'),
    sb.from('merchant_categories').select('slug,updated_at').eq('is_active',true)
  ]);
  return [
    { url: base, changeFrequency: 'daily' },
    { url: base + '/send' },
    { url: base + '/deals', changeFrequency: 'daily' },
    { url: base + '/support' },
    { url: base + '/merchant/apply' },
    { url: base + '/rider' },
    ...(categories.data || []).map(c => ({ url: `${base}/category/${c.slug}`, lastModified: c.updated_at, changeFrequency: 'daily' })),
    ...(merchants.data || []).map(m => ({ url: `${base}/m/${m.id}`, lastModified: m.updated_at, changeFrequency: 'daily' }))
  ];
}
