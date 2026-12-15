import { createClient } from '@supabase/supabase-js';
import Link from 'next/link';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

function db() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const sb = db();
  const { data: category } = await sb.from('merchant_categories').select('name').eq('slug', slug).eq('is_active', true).maybeSingle();
  if (!category) return { title: 'Category not found | JujaDash' };
  return {
    title: `${category.name} delivery in Juja | JujaDash`,
    description: `Discover ${category.name.toLowerCase()} shops in Juja. Browse local merchants, compare products and order delivery with JujaDash.`,
    alternates: { canonical: `/category/${slug}` }
  };
}

export default async function CategoryPage({ params }) {
  const { slug } = await params;
  const sb = db();
  const { data: category } = await sb.from('merchant_categories').select('id,name,slug').eq('slug', slug).eq('is_active', true).maybeSingle();
  if (!category) notFound();
  const { data: merchants } = await sb.from('merchants')
    .select('id,name,description,address_text,is_open,cover_url,logo_url')
    .eq('category_id', category.id).eq('status', 'active')
    .order('sponsored_until', { ascending: false, nullsFirst: false }).order('name');
  return <main className="wrap">
    <div className="eyebrow">JUJADASH LOCAL DISCOVERY</div>
    <h1>{category.name} in Juja</h1>
    <p className="muted">Discover local {category.name.toLowerCase()} merchants, explore their storefronts and order for delivery around Juja.</p>
    {!merchants?.length ? <div className="empty"><h3>More local shops are coming</h3><p className="muted">We are onboarding verified merchants in this category. Check back soon or browse other categories.</p><Link className="btn" href="/">Explore JujaDash</Link></div> :
      <div className="grid" style={{margin:'22px 0 48px'}}>
        {merchants.map(m => <article className="card" key={m.id}>
          {m.cover_url && <img src={m.cover_url} alt={m.name} loading="lazy" style={{width:'100%',height:160,objectFit:'cover',borderRadius:10}} />}
          <div className="row" style={{justifyContent:'space-between',marginTop:10}}><strong>{m.name}</strong><span className={'tag'+(m.is_open?'':' off')}>{m.is_open?'Open':'Closed'}</span></div>
          <div className="muted">{m.address_text}</div>
          {m.description && <p>{m.description}</p>}
          <Link className="btn" href={`/m/${m.id}`}>View shop</Link>
        </article>)}
      </div>}
    <Link className="text-link" href="/">← Browse all categories</Link>
  </main>;
}
