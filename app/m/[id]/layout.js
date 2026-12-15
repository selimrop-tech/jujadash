import { createClient } from '@supabase/supabase-js';
export async function generateMetadata({ params }) {
  const { id } = await params;
  try {
    const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
    const { data: m } = await sb.from('merchants').select('name,description,address_text,logo_url').eq('id', id).maybeSingle();
    if (!m) return { title: 'Merchant not found' };
    const desc = m.description || `Order from ${m.name} in ${m.address_text} with delivery.`;
    return { title: `${m.name} — order online | JujaDash`, description: desc, openGraph: { title: m.name, description: desc, images: m.logo_url ? [m.logo_url] : [] } };
  } catch { return { title: 'JujaDash' }; }
}
export default function Layout({ children }) { return children; }
