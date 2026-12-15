// UI smoke tests: bundles real pages with esbuild, runs them in headless Chromium against mock-supabase.js
const path = require('path'); const fs = require('fs');
const esbuild = require('esbuild'); const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..'); const OUT = path.join(require('os').tmpdir(), 'jd-ui-smoke'); fs.mkdirSync(OUT, { recursive: true });
const plugin = { name: 'alias', setup(b) {
  b.onResolve({ filter: /^@\// }, a => b.resolve('./' + a.path.slice(2), { resolveDir: ROOT, kind: a.kind }));
  b.onResolve({ filter: /^next\/link$/ }, () => ({ path: path.join(__dirname, 'shims/link.js') }));
  b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: path.join(__dirname, 'shims/navigation.js') }));
  b.onResolve({ filter: /^@supabase\/supabase-js$/ }, () => ({ path: path.join(__dirname, 'mock-supabase.js') }));
} };
async function bundle(name, rel) {
  const entry = path.join(OUT, name + '.entry.jsx');
  fs.writeFileSync(entry, `import React from 'react'; import { createRoot } from 'react-dom/client'; import Page from ${JSON.stringify(path.join(ROOT, rel))}; createRoot(document.getElementById('root')).render(<Page />);`);
  const out = path.join(OUT, name + '.js');
  await esbuild.build({ entryPoints: [entry], bundle: true, outfile: out, format: 'iife', loader: { '.js': 'jsx' }, jsx: 'automatic', plugins: [plugin], logLevel: 'error',
    define: { 'process.env.NODE_ENV': '"development"', 'process.env.NEXT_PUBLIC_SUPABASE_URL': '"http://x"', 'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': '"k"', 'process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY': '"BTESTKEY"', 'process.env.NEXT_PUBLIC_PAYMENT_METHODS': '"cod,mpesa,card"' }, nodePaths: [...(process.env.NODE_PATH || '').split(':').filter(Boolean), path.join(ROOT, 'node_modules')] });
  return out;
}
let pass = 0, fail = 0; const failures = [];
const ok = (c, msg) => { if (c) pass++; else { fail++; failures.push(msg); } console.log((c ? '  PASS ' : '  FAIL ') + msg); };
const NOW = new Date().toISOString(), SOON = new Date(Date.now() + 120000).toISOString();
const user = { id: 'u1', email: 'u1@test.dev' };
async function scenario(browser, title, rel, fixtures, params, body) {
  console.log('\n' + title);
  const js = await bundle(title.replace(/\W+/g, '_'), rel);
  const ctx = await browser.newContext({ permissions: ['geolocation'], geolocation: { latitude: -1.1, longitude: 37.0 } }); const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.on('dialog', d => d.accept(page.__dialogAnswer || 'test reason'));
  await page.addInitScript(([db, p]) => { window.__DB = db; window.__PARAMS = p; window.__LOG = { rpc: [], ops: [], nav: [], fn: [] }; }, [fixtures, params || {}]);
  await page.route('https://jd.test/**', r => { const u = new URL(r.request().url()); r.fulfill(u.pathname === '/bundle.js' ? { contentType: 'text/javascript', body: fs.readFileSync(js) } : { contentType: 'text/html', body: '<div id="root"></div><script src="/bundle.js"></script>' }); });
  await page.goto('https://jd.test/'); await page.waitForTimeout(500);
  try { await body(page, () => page.evaluate(() => window.__LOG)); } catch (e) { ok(false, 'scenario threw: ' + e.message.split('\n')[0]); }
  ok(errors.length === 0, 'no runtime errors' + (errors.length ? ' -> ' + errors[0].slice(0, 160) : ''));
  await ctx.close();
}
(async () => {
  const browser = await chromium.launch();
  const cats = ['Restaurants & Food', 'Supermarkets', 'Fresh Groceries', 'Cooking Gas', 'Fast Food', 'Drinks & Juices', 'Dairy & Breakfast', 'Bakery & Snacks', 'Dairy', 'Breakfast', 'Meals'].map((name, i) => ({ id: 'c' + i, name, slug: 'c' + i, kind: 'restaurant', sort_order: i }));
  const merchants = [{ id: 'm1', name: 'Mama Chapati Hub', description: 'Hot chapati', address_text: 'Gate A', is_open: true, category_id: 'c0', sponsored_until: null, logo_url: null, cover_url: null, merchant_categories: { name: 'Restaurants & Food', kind: 'restaurant' } },
    { id: 'm2', name: 'Juja Gas Point', description: null, address_text: 'Gate C', is_open: false, category_id: 'c3', sponsored_until: null, merchant_categories: { name: 'Cooking Gas', kind: 'gas' } }];

  await scenario(browser, 'Home page', 'app/page.js', { tables: { merchant_categories: cats, merchants, merchant_ratings: [{ merchant_id: 'm1', avg_rating: 4.5, review_count: 8 }], delivery_zones: [{ id: 'z1', name: 'Gate A' }], merchant_zones: [{ merchant_id: 'm1', zone_id: 'z1' }] },
    rpc: { popular_searches: [{ term: 'chapati', searches: 5 }], search_catalog: [{ result_type: 'product', id: 'p1', merchant_id: 'm1', name: 'Chapati', merchant_name: 'Mama Chapati Hub', price_kes: 50 }] } }, {},
    async (page) => {
      const t = await page.textContent('body');
      ok(t.includes('Mama Chapati Hub') && t.includes('Juja Gas Point'), 'both merchants listed'); ok(t.includes('★ 4.5 (8)'), 'rating shown'); ok(t.includes('Currently closed') && t.includes('Open now'), 'open/closed badges');
      ok(t.includes('Popular:') && t.includes('chapati'), 'popular searches shown'); ok(t.includes('Cooking Gas') && !t.includes('Laundry') && t.includes('Fast Food') && t.includes('Drinks & Juices') && t.includes('Dairy') && t.includes('Breakfast') && t.includes('Meals'), 'supported categories only; laundry hidden until round-trip workflow exists');
      await page.fill('input[aria-label="Search"]', 'chapatti'); await page.waitForTimeout(600);
      ok((await page.textContent('body')).includes('at Mama Chapati Hub'), 'search suggestions appear');
      await page.click('button:has-text("Cooking Gas")'); await page.waitForTimeout(200); const t2 = await page.textContent('body.grid, body'); ok(t2.includes('Juja Gas Point') && !t2.includes('Hot chapati'), 'category filter hides other categories');
    });

  const store = { session: { user }, tables: { merchants: [merchants[0]], products: [{ id: 'p1', merchant_id: 'm1', name: 'Chapati', description: null, price_kes: 50, stock_qty: 3, image_url: null }, { id: 'p2', merchant_id: 'm1', name: 'Tea', description: null, price_kes: 30, stock_qty: 0, image_url: null }],
    merchant_zones: [{ merchant_id: 'm1', delivery_zones: { id: 'z1', name: 'Gate A', base_delivery_fee_kes: 100 } }],
    customer_addresses: [{ id: 'a1', user_id: 'u1', label: 'Home', address_text: 'Gate A Hostel', lat: -1.1, lng: 37.0, zone_id: 'z1', is_default: true }] }, rpc: { current_delivery_fee: [{ base_kes: 100, surge_kes: 30, total_kes: 130 }], place_order: 'order-1', validate_discount: 20 } };
  await scenario(browser, 'Storefront checkout', 'app/m/[id]/page.js', store, { id: 'm1' }, async (page, log) => {
    let t = await page.textContent('body'); ok(t.includes('Mama Chapati Hub') && t.includes('Only 3 left') && t.includes('Sold out'), 'products + stock labels');
    await page.click('button[aria-label="Save to wishlist"]'); await page.waitForTimeout(150);
    ok((await log()).ops.some(o => o.table === 'wishlist_items' && o.op === 'insert' && o.payload.user_id === 'u1' && o.payload.product_id === 'p1'), 'product saved to customer wishlist');
    await page.click('button[aria-label="Add one"]'); await page.click('button[aria-label="Add one"]'); t = await page.textContent('body'); ok(t.includes('KES 100'), 'cart subtotal 100');
    await page.selectOption('label:has-text("Delivery area") select', 'z1'); await page.waitForTimeout(300); t = await page.textContent('body');
    ok((await page.inputValue('label:has-text("Address / landmark") input')) === 'Gate A Hostel', 'saved default address is prefilled at checkout');
    ok(t.includes('peak-time') && t.includes('KES 230'), 'surge fee included in total (230)');
    await page.fill('input[placeholder="Discount code"]', 'save20'); await page.click('button:has-text("Apply")'); await page.waitForTimeout(200); ok((await page.textContent('body')).includes('−KES 20'), 'discount applied');
    await page.fill('label:has-text("Address / landmark") input', 'Gate A hostel');
    ok((await page.inputValue('label:has-text("Delivery area") select')) === '', 'editing a saved address clears its old delivery zone');
    await page.selectOption('label:has-text("Saved address") select', 'a1');
    await page.fill('label:has-text("Phone") input', '0712345678');
    await page.selectOption('label:has-text("Payment") select', 'mpesa'); await page.click('button:has-text("Place order")'); await page.waitForTimeout(500);
    const l = await log(); const po = l.rpc.find(r => r.name === 'place_order');
    ok(po && po.args.p_items.length === 1 && po.args.p_items[0].qty === 2 && po.args.p_payment_method === 'mpesa' && po.args.p_code === 'SAVE20' && po.args.p_lat === -1.1 && po.args.p_lng === 37, 'place_order called with items, mpesa, code and saved coordinates');
    ok(l.fn.some(f => f.n === 'mpesa-stk-push' && f.body.order_id === 'order-1'), 'M-Pesa prompt requested after order'); ok(l.nav.includes('/orders'), 'redirected to orders');
  });

  await scenario(browser, 'Customer wishlist', 'app/wishlist/page.js', { session: { user }, tables: {
    wishlist_items: [{ id: 'w1', user_id: 'u1', product_id: 'p1', created_at: NOW, products: { id: 'p1', name: 'Chapati', price_kes: 50, description: null, image_url: null, merchant_id: 'm1', merchants: { name: 'Mama Chapati Hub' } } }]
  } }, {}, async (page, log) => {
    const t = await page.textContent('body'); ok(t.includes('Chapati') && t.includes('Mama Chapati Hub') && t.includes('KES 50'), 'saved product and merchant displayed');
    await page.click('button:has-text("Remove")'); await page.waitForTimeout(150);
    ok((await log()).ops.some(o => o.table === 'wishlist_items' && o.op === 'delete'), 'customer can remove a saved product');
  });

  await scenario(browser, 'Customer account and address book', 'app/account/page.js', { session: { user }, tables: {
    profiles: [{ id: 'u1', full_name: 'Test User', phone: '0711111111' }], customer_addresses: [], delivery_zones: [{ id: 'z1', name: 'Gate A', center_lat: -1.1, center_lng: 37.0 }]
  } }, {}, async (page, log) => {
    await page.fill('label:has-text("Full name") input', 'Updated Customer');
    await page.fill('label:has-text("Phone number") input', '0712345678');
    await page.click('button:has-text("Save profile")'); await page.waitForTimeout(150);
    ok((await log()).ops.some(o => o.table === 'profiles' && o.op === 'update' && o.payload.full_name === 'Updated Customer'), 'customer can update profile details');
    await page.fill('label:has-text("Address label") input', 'Hostel');
    await page.fill('input[placeholder="Address / landmark"]', 'Gate C Hostel');
    await page.fill('input[placeholder="Latitude"]', '-1.1'); await page.fill('input[placeholder="Longitude"]', '37.02');
    await page.fill('input[placeholder="Gate, block, floor or landmark"]', 'Block B, Room 12');
    await page.click('button:has-text("Save address")'); await page.waitForTimeout(150);
    ok((await log()).ops.some(o => o.table === 'customer_addresses' && o.op === 'insert' && o.payload.address_text === 'Gate C Hostel' && o.payload.is_default), 'customer can save a default delivery address');
  });

  await scenario(browser, 'Customer deals', 'app/deals/page.js', { rpc: {
    active_discount_codes: [{ code: 'SAVE10', percent_bps: 1000, fixed_kes: null, min_order_kes: 500, expires_at: null }]
  } }, {}, async page => {
    const t = await page.textContent('body');
    ok(t.includes('SAVE10') && t.includes('10% OFF') && t.includes('KES 500'), 'active discount and minimum order displayed');
  });

  await scenario(browser, 'Admin discount management', 'app/admin/discounts/page.js', { tables: { discount_codes: [] } }, {}, async (page, log) => {
    await page.fill('label:has-text("Code") input', 'JUJA10');
    await page.selectOption('label:has-text("Discount type") select', 'percent');
    await page.fill('label:has-text("Amount") input', '10');
    await page.fill('label:has-text("Minimum order") input', '500');
    await page.click('button:has-text("Create discount code")'); await page.waitForTimeout(150);
    const ins = (await log()).ops.find(o => o.table === 'discount_codes' && o.op === 'insert');
    ok(ins && ins.payload.code === 'JUJA10' && ins.payload.percent_bps === 1000 && ins.payload.min_order_kes === 500, 'admin can create a percentage discount code');
  });

  await scenario(browser, 'Admin delivery pricing', 'app/admin/pricing/page.js', { tables: {
    merchant_categories: [], surge_rules: [], pricing_rules: []
  } }, {}, async (page, log) => {
    await page.fill('label:has-text("Base fee") input >> nth=0', '80');
    await page.fill('label:has-text("Per km") input >> nth=0', '20');
    await page.fill('label:has-text("Minimum fee") input >> nth=0', '100');
    await page.fill('label:has-text("Rider share") input >> nth=0', '70');
    await page.check('label:has-text("Activate this service") input >> nth=0');
    await page.click('button:has-text("Create parcel rates")'); await page.waitForTimeout(150);
    const up = (await log()).ops.find(o => o.table === 'pricing_rules' && o.op === 'upsert');
    ok(up && up.payload.service === 'parcel' && up.payload.base_fee_kes === 80 && up.payload.per_km_kes === 20 && up.payload.rider_share_bps === 7000 && up.payload.is_active, 'admin can configure and activate parcel pricing');
  });

  const orders = [{ id: 'o1', order_no: 'JD-000001', status: 'placed', payment_method: 'mpesa', payment_status: 'pending', total_kes: 230, subtotal_kes: 100, delivery_fee_kes: 130, created_at: NOW, status_reason: null, merchants: { name: 'Mama Chapati Hub' }, order_items: [{ name: 'Chapati', qty: 2 }], order_secrets: { delivery_otp: '123456' } },
    { id: 'o2', order_no: 'JD-000002', status: 'delivered', payment_method: 'cod', payment_status: 'paid', total_kes: 180, subtotal_kes: 80, delivery_fee_kes: 100, created_at: NOW, merchants: { name: 'Mama Chapati Hub' }, order_items: [{ name: 'Tea', qty: 1 }], order_secrets: null }];
  await scenario(browser, 'Customer orders', 'app/orders/page.js', { session: { user }, tables: { orders } }, {}, async (page, log) => {
    const t = await page.textContent('body'); ok(t.includes('JD-000001') && t.includes('Delivery code: 123456'), 'delivery code shown for active order');
    ok(t.includes('Pay with M-Pesa') && t.includes('Cancel order'), 'pay + cancel actions on unpaid placed order'); ok(t.includes('Rate order') && t.includes('Request refund') && t.includes('Report a problem'), 'review/refund/dispute on delivered order');
    await page.click('button:has-text("Pay with M-Pesa")'); await page.waitForTimeout(200); ok((await log()).fn.some(f => f.n === 'mpesa-stk-push'), 'M-Pesa push invoked');
    await page.click('button:has-text("Cancel order")'); await page.waitForTimeout(200); const u = (await log()).rpc.find(r => r.name === 'update_order_status'); ok(u && u.args.p_to === 'cancelled' && u.args.p_note, 'cancel calls update_order_status with a reason');
  });

  const mrow = { id: 'm1', owner_id: 'u1', name: 'Mama Chapati Hub', status: 'active', is_open: true, logo_url: null, cover_url: null, commission_bps_override: null, promo_commission_bps: 0, promo_ends_at: new Date(Date.now() + 9e8).toISOString(), merchant_categories: { default_commission_bps: 1000 } };
  await scenario(browser, 'Merchant dashboard', 'app/merchant/dashboard/page.js', { session: { user }, tables: { merchants: [mrow], products: [{ id: 'p1', merchant_id: 'm1', name: 'Chapati', price_kes: 50, stock_qty: 3, is_available: true, image_url: null }], delivery_zones: [{ id: 'z1', name: 'Gate A', base_delivery_fee_kes: 100 }], merchant_zones: [],
    orders: [{ id: 'o1', merchant_id: 'm1', order_no: 'JD-000001', status: 'placed', total_kes: 230, merchant_payable_kes: 100, commission_kes: 0, customer_phone: '0712345678', delivery_address: 'Gate A', notes: null, created_at: NOW, order_items: [{ name: 'Chapati', qty: 2 }] }], merchant_settlements: [] },
    rpc: { merchant_revenue: [{ today_kes: 100, week_kes: 500, month_kes: 900, commission_month_kes: 0 }] } }, {}, async (page, log) => {
      const t = await page.textContent('body'); ok(t.includes('Free to use') && t.includes('0%') && t.includes('promotional'), 'free-to-use banner with promo rate'); ok(t.includes('KES 900'), 'monthly revenue shown');
      await page.click('button:has-text("Accept")'); await page.waitForTimeout(200); const u = (await log()).rpc.find(r => r.name === 'update_order_status'); ok(u && u.args.p_to === 'accepted', 'accept calls update_order_status');
      await page.fill('input[placeholder="Product name"]', 'Mandazi'); await page.fill('input[placeholder="Price (KES)"]', '20'); await page.click('button:has-text("Add product")'); await page.waitForTimeout(200);
      ok((await log()).ops.some(o => o.table === 'products' && o.op === 'insert' && o.payload.price_kes === 20), 'product insert sent');
    });

  await scenario(browser, 'Merchant express delivery', 'app/merchant/deliveries/page.js', {
    session: { user }, tables: {
      merchants: [{ id: 'm1', owner_id: 'u1', name: 'Mama Chapati Hub', status: 'active', address_text: 'Gate A', lat: -1.1, lng: 37.0 }],
      merchant_staff: [], delivery_requests: []
    }, rpc: { quote_delivery: [{ distance_km: 2.2, fee_kes: 95, rider_fee_kes: 76 }], book_merchant_delivery: 'JP-000099' }
  }, {}, async (page, log) => {
    await page.fill('input[placeholder="Address / landmark"]', 'Gate C Hostel');
    await page.fill('input[placeholder="Latitude"]', '-1.1');
    await page.fill('input[placeholder="Longitude"]', '37.02');
    await page.click('button:has-text("Calculate delivery fee")'); await page.waitForTimeout(200);
    ok((await page.textContent('body')).includes('KES 95'), 'merchant receives a delivery quote');
    await page.fill('label:has-text("Recipient name") input', 'Jane R');
    await page.fill('label:has-text("Recipient phone") input', '0722000111');
    await page.fill('label:has-text("Your business contact") input', '0712345678');
    await page.click('button:has-text("Book business delivery")'); await page.waitForTimeout(250);
    const b = (await log()).rpc.find(x => x.name === 'book_merchant_delivery');
    ok(b && b.args.p_merchant_id === 'm1' && b.args.p_dlng === 37.02 && b.args.p_recipient_name === 'Jane R', 'merchant booking is bound to its shop and recipient');
    ok((await page.textContent('body')).includes('JP-000099'), 'merchant sees the new tracking reference');
  });

  await scenario(browser, 'Rider app', 'app/rider/page.js', { session: { user }, tables: { riders: [{ user_id: 'u1', status: 'approved', is_online: true, vehicle_type: 'motorcycle' }] },
    rpc: { rider_jobs: [], rider_available_jobs: [{ job_type: 'order', job_id: 'o1', assignment_id: null, status: 'available', order_no: 'JD-000001', order_status: 'ready', merchant_name: 'Mama Chapati Hub', merchant_address: 'Gate A', merchant_lat: -1.1, merchant_lng: 37, drop_address: 'Gate C', drop_lat: -1.1, drop_lng: 37.02, customer_phone: null, notes: null, cash_to_collect_kes: 230, rider_fee_kes: 70, pickup_distance_km: 0.2 }], rider_earnings: [{ today_kes: 70, week_kes: 70, month_kes: 70, delivered_total: 1 }], rider_cash_position: [{ collected_kes: 530, remitted_kes: 200, owed_kes: 330 }] } }, {}, async (page, log) => {
      const t = await page.textContent('body'); ok(t.includes('JD-000001') && t.includes('Open deliveries') && t.includes('You earn KES 70') && t.includes('collect KES 230'), 'open job card shows fee, distance and cash to collect');
      ok(t.includes('Cash to hand over') && t.includes('KES 330'), 'rider sees cash owed to platform'); ok(!t.includes('0712'), 'customer phone hidden before acceptance'); await page.click('button:has-text("Accept delivery")'); await page.waitForTimeout(200);
      const r = (await log()).rpc.find(x => x.name === 'rider_claim_job'); ok(r && r.args.p_job_type === 'order' && r.args.p_job_id === 'o1', 'accept claims from shared rider board');
    });

  await scenario(browser, 'Admin home', 'app/admin/page.js', { session: { user }, tables: { merchants: [{ id: 'm9', name: 'New Shop', status: 'pending', address_text: 'Gate B', created_at: NOW, commission_bps_override: null, promo_commission_bps: null, promo_ends_at: null, merchant_categories: { name: 'Restaurants & Food' }, merchant_private: { owner_name: 'Jane', phone: '0711000111' }, merchant_documents: [{ id: 'd1', doc_type: 'business_registration', storage_path: 'm9/x.pdf', status: 'pending' }] }] },
    rpc: { admin_dashboard: { customers: 3, merchants: 1, pending_merchants: 1, gmv_kes: 12000, platform_revenue_kes: 900 } } }, {}, async (page, log) => {
      const t = await page.textContent('body'); ok(t.includes('Jane') && t.includes('business registration') && t.includes('category default'), 'merchant card with owner, document, commission');
      ok(t.includes('12,000') && t.includes('gmv'), 'dashboard metrics from rpc'); await page.click('button:has-text("approve")'); await page.waitForTimeout(200);
      const r = (await log()).rpc.find(x => x.name === 'admin_review_merchant'); ok(r && r.args.p_decision === 'approve' && r.args.p_merchant_id === 'm9', 'approve calls admin_review_merchant');
    });

  await scenario(browser, 'Parcel booking', 'app/send/page.js', { session: { user }, tables: { delivery_requests: [], delivery_zones: [{ id: 'z1', name: 'Gate A', center_lat: -1.1, center_lng: 37.0 }] },
    rpc: { quote_delivery: [{ distance_km: 2.22, fee_kes: 95, rider_fee_kes: 76 }], book_delivery: 'JP-000001' } }, {}, async (page, log) => {
      await page.fill('input[placeholder="Address / landmark"] >> nth=0', 'Gate A'); await page.fill('input[placeholder="Latitude"] >> nth=0', '-1.1'); await page.fill('input[placeholder="Longitude"] >> nth=0', '37.0');
      await page.fill('input[placeholder="Address / landmark"] >> nth=1', 'Gate C'); await page.fill('input[placeholder="Latitude"] >> nth=1', '-1.1'); await page.fill('input[placeholder="Longitude"] >> nth=1', '37.02');
      await page.click('button:has-text("Get quote")'); await page.waitForTimeout(300); ok((await page.textContent('body')).includes('KES 95'), 'quote displayed');
      await page.fill('label:has-text("Recipient name") input', 'Jane R'); await page.fill('label:has-text("Recipient phone") input', '0722000111'); await page.fill('label:has-text("Your phone") input', '0712345678');
      await page.click('button:has-text("Book now")'); await page.waitForTimeout(300); const b = (await log()).rpc.find(x => x.name === 'book_delivery');
      ok(b && b.args.p_kind === 'parcel' && b.args.p_dlng === 37.02 && b.args.p_recipient_name === 'Jane R', 'book_delivery called with route and recipient'); ok((await page.textContent('body')).includes('JP-000001'), 'tracking reference shown');
    });

  await scenario(browser, 'Navigation bar', 'components/Nav.js', { session: { user }, tables: { user_roles: [{ user_id: 'u1', role: 'customer' }], merchants: [], riders: [], notifications: [{ id: 'n1', title: 'Order JD-000001 is ready', body: null, link: '/orders', read_at: null, created_at: NOW }, { id: 'n2', title: 'Payment received', body: 'x', link: '/orders', read_at: null, created_at: NOW }] } }, {}, async (page) => {
    const t = await page.textContent('body'); ok(t.includes('Sell on JujaDash') && t.includes('Ride with us') && !t.includes('Admin'), 'customer sees sell/ride links, not admin'); ok(t.includes('🔔 2'), 'unread notification count');
    await page.click('button[aria-label="Notifications"]'); ok((await page.textContent('body')).includes('Order JD-000001 is ready'), 'notification list opens');
  });
  await scenario(browser, 'Admin nav role', 'components/Nav.js', { session: { user }, tables: { user_roles: [{ user_id: 'u1', role: 'super_admin' }], merchants: [{ id: 'm1', owner_id: 'u1' }], riders: [], notifications: [] } }, {}, async (page) => {
    const t = await page.textContent('body'); ok(t.includes('Admin') && t.includes('My shop'), 'admin + merchant see Admin and My shop');
  });

  await scenario(browser, 'Admin finance', 'app/admin/finance/page.js', { session: { user }, tables: { merchant_settlements: [], rider_payouts: [], discount_codes: [] },
    rpc: { admin_cash_positions: [{ rider_id: 'r1xxxxxxxx', rider_name: 'Rider One', collected_kes: 530, remitted_kes: 200, owed_kes: 330 }] } }, {}, async (page, log) => {
      const t = await page.textContent('body'); ok(t.includes('Rider One') && t.includes('KES 330'), 'cash owed per rider listed');
      let n = 0; page.__dialogAnswer = '330'; page.removeAllListeners('dialog'); page.on('dialog', d => { n++; d.accept(n === 1 ? '300' : 'MPESA-HAND-1'); });
      await page.click('button:has-text("Record handover")'); await page.waitForTimeout(300); const r = (await log()).rpc.find(x => x.name === 'admin_record_cash_handover');
      ok(r && r.args.p_amount === 300 && r.args.p_reference === 'MPESA-HAND-1' && r.args.p_rider === 'r1xxxxxxxx', 'handover recorded with amount and reference');
    });

  await scenario(browser, 'Order tracking map', 'app/orders/page.js', { session: { user }, tables: { orders: [{ id: 'o3', order_no: 'JD-000003', status: 'out_for_delivery', payment_method: 'cod', payment_status: 'pending', total_kes: 230, subtotal_kes: 100, delivery_fee_kes: 130, created_at: NOW, merchants: { name: 'Mama Chapati Hub' }, order_items: [{ name: 'Chapati', qty: 2 }], order_secrets: { delivery_otp: '654321' } }] },
    rpc: { order_tracking: [{ assignment_status: 'picked_up', rider_name: 'Rider One', vehicle_type: 'motorcycle', lat: -1.1, lng: 37.01, location_updated_at: NOW }] } }, {}, async (page) => {
      await page.waitForTimeout(300); const t = await page.textContent('body'); ok(t.includes('Rider Rider One') && t.includes('is on the way'), 'rider status shown to customer');
      ok(await page.locator('iframe[title="Rider location"]').count() === 1, 'rider map preview embedded');
    });

  await scenario(browser, 'Push alerts button', 'components/Nav.js', { session: { user }, tables: { user_roles: [{ user_id: 'u1', role: 'customer' }], merchants: [], riders: [], notifications: [] } }, {}, async (page) => {
    await page.click('button[aria-label="Notifications"]'); ok((await page.textContent('body')).includes('Turn on push alerts'), 'push opt-in offered when configured');
  });

  await scenario(browser, 'Rider open delivery board', 'app/rider/page.js', { session: { user }, tables: {
    riders: [{ user_id: 'u1', status: 'approved', is_online: true, vehicle_type: 'motorcycle' }]
  }, rpc: {
    expire_and_redispatch: 0, rider_jobs: [], rider_available_jobs: [{
      job_type: 'order', job_id: 'o-open', assignment_id: null, status: 'available', order_no: 'JD-OPEN',
      order_status: 'ready', merchant_name: 'Mama Chapati Hub', merchant_address: 'Gate A',
      merchant_lat: -1.1, merchant_lng: 37.0, drop_address: 'Gate C Hostel', drop_lat: -1.11, drop_lng: 37.01,
      rider_fee_kes: 70, cash_to_collect_kes: 240, pickup_distance_km: 0.4
    }], rider_earnings: [{ today_kes: 0, week_kes: 0, month_kes: 0, delivered_total: 0 }],
    rider_cash_position: [{ owed_kes: 0, collected_kes: 0, remitted_kes: 0 }]
  } }, {}, async (page, log) => {
    const t = await page.textContent('body');
    ok(t.includes('Open deliveries') && t.includes('JD-OPEN') && t.includes('0.4 km from you'), 'open jobs show to any approved online rider with pickup distance');
    await page.locator('article', { hasText: 'JD-OPEN' }).getByRole('button', { name: 'Accept delivery' }).click(); await page.waitForTimeout(150);
    const claim = (await log()).rpc.find(x => x.name === 'rider_claim_job');
    ok(claim && claim.args.p_job_type === 'order' && claim.args.p_job_id === 'o-open', 'rider accepts from the shared open jobs board');
  });

  await scenario(browser, 'Rider can release an unpicked delivery', 'app/rider/page.js', { session: { user }, tables: {
    riders: [{ user_id: 'u1', status: 'approved', is_online: true, vehicle_type: 'motorcycle' }]
  }, rpc: {
    expire_and_redispatch: 0, rider_available_jobs: [], rider_jobs: [{
      assignment_id: 'a1', status: 'accepted', expires_at: SOON, order_no: 'JD-CLAIMED',
      order_status: 'ready', merchant_name: 'Mama Chapati Hub', merchant_address: 'Gate A',
      merchant_lat: -1.1, merchant_lng: 37.0, drop_address: 'Gate C Hostel', drop_lat: -1.11, drop_lng: 37.01,
      rider_fee_kes: 70, cash_to_collect_kes: 240
    }], rider_earnings: [{ today_kes: 0, week_kes: 0, month_kes: 0, delivered_total: 0 }],
    rider_cash_position: [{ owed_kes: 0, collected_kes: 0, remitted_kes: 0 }]
  } }, {}, async (page, log) => {
    await page.locator('article', { hasText: 'JD-CLAIMED' }).getByRole('button', { name: 'Release delivery' }).click();
    await page.waitForTimeout(150);
    const release = (await log()).rpc.find(x => x.name === 'rider_release_job');
    ok(release && release.args.p_assignment_id === 'a1' && release.args.p_reason === 'test reason', 'rider can release an accepted delivery before pickup');
  });

  await scenario(browser, 'Admin access gate', 'app/admin/layout.js', { session: { user }, tables: {}, rpcErr: { admin_dashboard: 'not authorized' } }, {}, async (page) => {
    await page.waitForTimeout(300); ok((await page.textContent('body')).includes('You need an admin account'), 'non-admin is told admin access is required');
  });
  await scenario(browser, 'Admin access allowed', 'app/admin/layout.js', { session: { user }, tables: {}, rpc: { admin_dashboard: { customers: 1 } } }, {}, async (page) => {
    await page.waitForTimeout(300); ok(!(await page.textContent('body')).includes('You need an admin account'), 'admin passes the gate');
  });

  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`); if (fail) { console.log(failures.join('\n')); process.exit(1); }
})();
