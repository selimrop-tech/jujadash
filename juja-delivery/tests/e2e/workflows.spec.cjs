// End-to-end tests for the 22 workflows in the brief. They drive the REAL website against a STAGING Supabase project.
// They are meant to run in order (shared state). NEVER point them at production: helpers.cjs refuses.
const { test, expect } = require('@playwright/test');
const { admin, anonClient, asUser, makeUser, loginUI, answerDialogs } = require('./helpers.cjs');

const run = Date.now().toString(36), PW = 'Test-pass-12345!';
const u = { customer: `cust+${run}@e2e.test`, owner: `owner+${run}@e2e.test`, admin: `admin+${run}@e2e.test`, rider: `rider+${run}@e2e.test`, rider2: `rider2+${run}@e2e.test`, stranger: `stranger+${run}@e2e.test`, newcomer: `new+${run}@e2e.test` };
const S = { zoneName: `E2E Zone ${run}`, shop: `E2E Kitchen ${run}`, product: 'E2E Chapati' };   // shared state across tests
test.describe.configure({ mode: 'serial' });
const db = () => admin();
const poll = (fn, timeout = 15000) => expect.poll(fn, { timeout });

test.beforeAll(async () => {
  const c = db(); const ids = {};
  for (const [k, email] of Object.entries(u)) { if (k === 'newcomer') continue; ids[k] = (await makeUser(email, PW, k)).id; }
  S.ids = ids;
  await c.from('user_roles').insert({ user_id: ids.admin, role: 'super_admin' });
  const { data: cat } = await c.from('merchant_categories').select('id,slug').eq('slug', 'restaurants').single(); S.cat = cat.id;
  await c.from('merchant_categories').update({ default_commission_bps: 1000 }).eq('id', cat.id);          // 10% (staging only)
  const { data: z } = await c.from('delivery_zones').insert({ name: S.zoneName, slug: `e2e-zone-${run}`, center_lat: -1.1, center_lng: 37.0, radius_m: 5000, base_delivery_fee_kes: 100, rider_share_bps: 7000 }).select('id').single(); S.zone = z.id;
  await c.from('riders').insert([{ user_id: ids.rider, vehicle_type: 'motorcycle', emergency_contact_name: 'Kin', emergency_contact_phone: '0700000000', status: 'approved', is_online: true }, { user_id: ids.rider2, vehicle_type: 'motorcycle', emergency_contact_name: 'Kin Two', emergency_contact_phone: '0700000001', status: 'approved', is_online: true }]);
  await c.from('rider_locations').insert([{ rider_id: ids.rider, lat: -1.1, lng: 37.0 }, { rider_id: ids.rider2, lat: -1.101, lng: 37.001 }]);
});

test('01 customer registration', async ({ page }) => {
  await page.goto('/login'); await page.getByRole('button', { name: /Create an account/ }).click();
  await page.getByLabel('Full name').fill('New Customer'); await page.getByLabel('Email').fill(u.newcomer); await page.getByLabel('Password').fill(PW);
  await page.getByRole('button', { name: 'Sign up' }).click(); await expect(page.getByText(/Account created/)).toBeVisible();
  await poll(async () => (await db().auth.admin.listUsers({ perPage: 200 })).data.users.some(x => x.email === u.newcomer)).toBe(true);
});
test('02 customer login', async ({ page }) => { await loginUI(page, u.customer, PW); await expect(page.getByRole('link', { name: 'Orders' })).toBeVisible(); });
test('03 merchant registration', async ({ page }) => {
  await loginUI(page, u.owner, PW); await page.goto('/merchant/apply');
  await page.getByLabel('Business name').fill(S.shop); await page.getByLabel('Category').selectOption(S.cat);
  await page.getByLabel('Physical address').fill('Gate A, Juja'); await page.getByLabel('Latitude').fill('-1.1'); await page.getByLabel('Longitude').fill('37.0');
  await page.getByLabel('Owner name').fill('Owner E2E'); await page.getByLabel('Phone').fill('0712345678');
  await page.getByRole('button', { name: 'Submit application' }).click(); await expect(page.getByText(/Application submitted/)).toBeVisible();
  const { data } = await db().from('merchants').select('id,status').eq('name', S.shop).single(); S.merchant = data.id; expect(data.status).toBe('pending');
});
test('04 admin approves merchant', async ({ page }) => {
  await loginUI(page, u.admin, PW); await page.goto('/admin');
  await page.locator('article', { hasText: S.shop }).getByRole('button', { name: 'approve' }).click();
  await poll(async () => (await db().from('merchants').select('status').eq('id', S.merchant).single()).data.status).toBe('active');
  const { data } = await db().from('user_roles').select('role').eq('user_id', S.ids.owner); expect(data.map(r => r.role)).toContain('merchant_owner');
});
test('05 merchant creates a product (and opens the store)', async ({ page }) => {
  await loginUI(page, u.owner, PW); await page.goto('/merchant/dashboard');
  await page.locator('label.chip', { hasText: S.zoneName }).locator('input').check();
  await page.getByRole('button', { name: /Closed — click to open/ }).click();
  await page.getByPlaceholder('Product name').fill(S.product); await page.getByPlaceholder('Price (KES)').fill('60'); await page.getByRole('button', { name: 'Add product' }).click();
  await poll(async () => (await db().from('products').select('id').eq('merchant_id', S.merchant).eq('name', S.product)).data.length).toBe(1);
  S.productId = (await db().from('products').select('id').eq('merchant_id', S.merchant).single()).data.id;
  expect((await db().from('merchants').select('is_open').eq('id', S.merchant).single()).data.is_open).toBe(true);
});
test('06 merchant edits product price', async ({ page }) => {
  await loginUI(page, u.owner, PW); await page.goto('/merchant/dashboard');
  const price = page.locator('tr', { hasText: S.product }).locator('input[type=number]').first(); await price.fill('70'); await price.blur();
  await poll(async () => (await db().from('products').select('price_kes').eq('id', S.productId).single()).data.price_kes).toBe(70);
});
test('07 merchant toggles product availability', async ({ page }) => {
  await loginUI(page, u.owner, PW); await page.goto('/merchant/dashboard');
  const box = page.locator('tr', { hasText: S.product }).locator('input[type=checkbox]'); await box.uncheck();
  await poll(async () => (await db().from('products').select('is_available').eq('id', S.productId).single()).data.is_available).toBe(false);
  expect((await anonClient().from('products').select('id').eq('id', S.productId)).data).toHaveLength(0);   // hidden from the public (the owner still sees it)
  await page.goto('/merchant/dashboard'); await page.locator('tr', { hasText: S.product }).locator('input[type=checkbox]').check();
  await poll(async () => (await db().from('products').select('is_available').eq('id', S.productId).single()).data.is_available).toBe(true);
});
test('08 customer checks out (cash on delivery)', async ({ page }) => {
  await loginUI(page, u.customer, PW); await page.goto(`/m/${S.merchant}`);
  await page.getByRole('button', { name: 'Add one' }).first().click(); await page.getByRole('button', { name: 'Add one' }).first().click();
  await page.locator('select').first().selectOption(S.zone); await page.getByLabel('Address / landmark').fill('Gate A hostel'); await page.getByLabel('Phone').fill('0712345678');
  await page.getByRole('button', { name: 'Place order' }).click(); await page.waitForURL('**/orders');
  const { data } = await db().from('orders').select('*').eq('merchant_id', S.merchant).single(); S.order = data;
  expect(data.subtotal_kes).toBe(140); expect(data.delivery_fee_kes).toBe(100); expect(data.total_kes).toBe(240); expect(data.payment_method).toBe('cod');
});
test('09 payment: M-Pesa sandbox path (server-verified, never the browser)', async () => {
  const cust = await asUser(u.customer, PW);
  const { data: oid, error } = await cust.rpc('place_order', { p_merchant_id: S.merchant, p_zone_id: S.zone, p_items: [{ product_id: S.productId, qty: 1 }], p_address: 'Gate B', p_lat: null, p_lng: null, p_phone: '0712345678', p_payment_method: 'mpesa' });
  expect(error).toBeNull(); S.mpesaOrder = oid;
  const merchant = await asUser(u.owner, PW);   // an unpaid M-Pesa order cannot be accepted
  expect((await merchant.rpc('update_order_status', { p_order_id: oid, p_to: 'accepted' })).error).not.toBeNull();
  const res = await cust.functions.invoke('mpesa-stk-push', { body: { order_id: oid } });
  if (process.env.E2E_MPESA_CONFIGURED === 'yes') { expect(res.error).toBeNull(); await poll(async () => (await db().from('payments').select('status').eq('order_id', oid)).data?.[0]?.status).toBe('pending'); }
  else expect(res.error ?? res.data?.error).toBeTruthy();   // 501 "not configured" until Daraja sandbox secrets exist
  // Simulate the verified server-side callback with the service role (no real money, no real Safaricom call)
  await db().from('payments').insert({ order_id: oid, provider: 'mpesa', amount_kes: 190, checkout_request_id: `e2e_${run}` });
  const bad = await db().rpc('record_mpesa_result', { p_checkout_request_id: `e2e_${run}`, p_result_code: 0, p_desc: 'ok', p_receipt: `R${run}`, p_amount: 5, p_phone: '2547' }); expect(bad.data).toBe('amount_mismatch');
  await db().from('payments').insert({ order_id: oid, provider: 'mpesa', amount_kes: 190, checkout_request_id: `e2e2_${run}` });
  const ok = await db().rpc('record_mpesa_result', { p_checkout_request_id: `e2e2_${run}`, p_result_code: 0, p_desc: 'ok', p_receipt: `R2${run}`, p_amount: 190, p_phone: '2547' }); expect(ok.data).toBe('success');
  expect((await db().rpc('record_mpesa_result', { p_checkout_request_id: `e2e2_${run}`, p_result_code: 0, p_desc: 'ok', p_receipt: `R2${run}`, p_amount: 190, p_phone: '2547' })).data).toBe('duplicate');
});
test('10 merchant accepts and prepares the order', async ({ page }) => {
  await loginUI(page, u.owner, PW); await page.goto('/merchant/dashboard');
  const card = page.locator('article', { hasText: S.order.order_no });
  await card.getByRole('button', { name: 'Accept' }).click(); await poll(async () => (await db().from('orders').select('status').eq('id', S.order.id).single()).data.status).toBe('accepted');
  await card.getByRole('button', { name: 'Start preparing' }).click(); await poll(async () => (await db().from('orders').select('status').eq('id', S.order.id).single()).data.status).toBe('preparing');
});
test('11 every available rider sees the same open delivery', async ({ page }) => {
  await loginUI(page, u.owner, PW); await page.goto('/merchant/dashboard');
  await page.locator('article', { hasText: S.order.order_no }).getByRole('button', { name: 'Mark ready' }).click();
  const riderA = await asUser(u.rider, PW), riderB = await asUser(u.rider2, PW);
  const [a, b] = await Promise.all([riderA.rpc('rider_available_jobs'), riderB.rpc('rider_available_jobs')]);
  expect(a.error).toBeNull(); expect(b.error).toBeNull();
  expect(a.data.some(j => j.job_id === S.order.id && j.job_type === 'order')).toBe(true);
  expect(b.data.some(j => j.job_id === S.order.id && j.job_type === 'order')).toBe(true);
  expect((await db().from('delivery_assignments').select('id').eq('order_id', S.order.id)).data).toHaveLength(0);
});
test('12 first rider to accept wins and the job is removed from the pool', async ({ page }) => {
  await loginUI(page, u.rider, PW); await page.goto('/rider');
  await page.locator('article', { hasText: S.order.order_no }).getByRole('button', { name: 'Accept delivery' }).click();
  await poll(async () => (await db().from('orders').select('rider_id,rider_payable_kes').eq('id', S.order.id).single()).data.rider_id).toBe(S.ids.rider);
  expect((await db().from('orders').select('rider_payable_kes').eq('id', S.order.id).single()).data.rider_payable_kes).toBe(70);
  const assignment = (await db().from('delivery_assignments').select('id,status,rider_id').eq('order_id', S.order.id).single()).data;
  expect(assignment.status).toBe('accepted'); expect(assignment.rider_id).toBe(S.ids.rider);
  const riderB = await asUser(u.rider2, PW);
  const losingClaim = await riderB.rpc('rider_claim_job', { p_job_type: 'order', p_job_id: S.order.id });
  expect(losingClaim.error).not.toBeNull();
  expect((await riderB.rpc('rider_available_jobs')).data.some(j => j.job_id === S.order.id)).toBe(false);
});
test('13 customer can track the rider', async ({ page }) => {
  const rider = await asUser(u.rider, PW); await rider.from('rider_locations').upsert({ rider_id: S.ids.rider, lat: -1.101, lng: 37.001 });
  const cust = await asUser(u.customer, PW); const { data } = await cust.rpc('order_tracking', { p_order_id: S.order.id });
  expect(data[0].lat).toBeCloseTo(-1.101, 3);
  await loginUI(page, u.customer, PW); await page.goto('/orders'); await expect(page.getByText(/Rider/).first()).toBeVisible();
  const stranger = await asUser(u.stranger, PW); expect((await stranger.rpc('order_tracking', { p_order_id: S.order.id })).data).toHaveLength(0);
});
test('14 proof of delivery with the customer code', async ({ page }) => {
  const cust = await asUser(u.customer, PW); const code = (await cust.from('order_secrets').select('delivery_otp').eq('order_id', S.order.id).single()).data.delivery_otp;
  await loginUI(page, u.rider, PW); await page.goto('/rider'); const card = page.locator('article', { hasText: S.order.order_no });
  await card.getByRole('button', { name: 'Picked up' }).click(); await card.getByPlaceholder("Customer's 6-digit code").waitFor();
  await card.getByPlaceholder("Customer's 6-digit code").fill(code === '000000' ? '111111' : '000000'); await card.getByRole('button', { name: 'Confirm delivery' }).click();
  await expect(page.getByText('Wrong delivery code')).toBeVisible();
  await card.getByPlaceholder("Customer's 6-digit code").fill(code); await card.getByRole('button', { name: 'Confirm delivery' }).click();
  await poll(async () => (await db().from('orders').select('status').eq('id', S.order.id).single()).data.status).toBe('delivered');
});
test('15 order completion is recorded (paid, ledger balanced)', async () => {
  const { data: o } = await db().from('orders').select('*').eq('id', S.order.id).single(); expect(o.payment_status).toBe('paid'); expect(o.delivered_at).not.toBeNull();
  const { data: led } = await db().from('ledger_entries').select('account,amount_kes').eq('order_id', S.order.id); const sum = k => led.filter(x => (k ? x.account === 'customer_payment' : x.account !== 'customer_payment')).reduce((a, x) => a + x.amount_kes, 0);
  expect(led).toHaveLength(6); expect(sum(false)).toBe(sum(true));
  const { data: h } = await db().from('order_status_history').select('to_status').eq('order_id', S.order.id); expect(h.length).toBeGreaterThanOrEqual(6);
});
test('16 commission is calculated on the delivered order', async () => {
  const { data: o } = await db().from('orders').select('commission_bps,commission_kes,subtotal_kes,platform_earnings_kes').eq('id', S.order.id).single();
  expect(o.commission_bps).toBe(1000); expect(o.commission_kes).toBe(14);   // 10% of 140
  expect(o.platform_earnings_kes).toBe(14 + 100 - 70);                      // commission + delivery fee - rider share
});
test('17 merchant settlement is calculated', async ({ page }) => {
  await loginUI(page, u.admin, PW); await page.goto('/admin/finance'); await page.getByRole('button', { name: /Generate settlements/ }).click();
  await poll(async () => (await db().from('merchant_settlements').select('net_kes,gross_kes,commission_kes').eq('merchant_id', S.merchant)).data?.[0]?.net_kes).toBe(126);   // 140 - 14
  const owner = await asUser(u.owner, PW); expect((await owner.from('merchant_settlements').select('id')).data).toHaveLength(1);
});
test('18 rider earnings are calculated', async () => {
  const rider = await asUser(u.rider, PW); const { data } = await rider.rpc('rider_earnings'); expect(Number(data[0].today_kes)).toBe(70); expect(Number(data[0].delivered_total)).toBe(1);
  const cash = await rider.rpc('rider_cash_position'); expect(Number(cash.data[0].owed_kes)).toBe(240);   // cash collected on COD
});
test('19 customer requests a refund', async ({ page }) => {
  await loginUI(page, u.customer, PW); await page.goto('/orders'); answerDialogs(page, ['50', 'Chapati arrived cold']);
  await page.locator('article', { hasText: S.order.order_no }).getByRole('button', { name: 'Request refund' }).click();
  await poll(async () => (await db().from('refunds').select('amount_kes,status').eq('order_id', S.order.id)).data?.[0]?.status).toBe('requested');
});
test('20 dispute is opened and resolved by admin', async ({ page }) => {
  await loginUI(page, u.customer, PW); await page.goto('/orders'); answerDialogs(page, ['Food was cold on arrival']);
  await page.locator('article', { hasText: S.order.order_no }).getByRole('button', { name: 'Report a problem' }).click();
  await poll(async () => (await db().from('disputes').select('status').eq('order_id', S.order.id)).data?.[0]?.status).toBe('open');
  await page.getByRole('button', { name: 'Sign out' }).click(); await loginUI(page, u.admin, PW); await page.goto('/admin/trust'); answerDialogs(page, ['Partial refund agreed with customer']);
  await page.locator('tr', { hasText: S.order.order_no }).getByRole('button', { name: 'Resolve' }).first().click();
  await poll(async () => (await db().from('disputes').select('status').eq('order_id', S.order.id)).data?.[0]?.status).toBe('resolved');
});
test('21 role-based access restrictions', async ({ page }) => {
  const stranger = await asUser(u.stranger, PW), cust = await asUser(u.customer, PW), rider = await asUser(u.rider, PW), owner = await asUser(u.owner, PW);
  expect((await stranger.from('orders').select('id')).data).toHaveLength(0);                          // customers see only their own orders
  expect((await rider.from('orders').select('id')).data).toHaveLength(0);                             // riders never read orders directly
  expect((await cust.rpc('admin_dashboard')).error).not.toBeNull();                                  // admin functions are closed to customers
  expect((await owner.rpc('admin_review_merchant', { p_merchant_id: S.merchant, p_decision: 'suspend', p_reason: 'self' })).error).not.toBeNull();
  expect((await owner.from('merchants').update({ status: 'active', commission_bps_override: 0 }).eq('id', S.merchant)).error).not.toBeNull();   // cannot change own commission
  expect((await cust.from('user_roles').insert({ user_id: S.ids.customer, role: 'super_admin' })).error).not.toBeNull();   // cannot self-promote
  expect((await stranger.from('merchant_private').select('*')).data).toHaveLength(0);
  await loginUI(page, u.customer, PW); await page.goto('/admin'); await expect(page.getByText(/admin account/i)).toBeVisible();
});
test('22 mobile responsiveness', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true }); const page = await ctx.newPage();
  for (const path of ['/', `/m/${S.merchant}`, '/send', '/login']) {
    await page.goto(path); await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); expect(overflow, `${path} must not scroll sideways`).toBeLessThanOrEqual(1);
  }
  await page.goto('/'); await expect(page.getByPlaceholder(/Search/)).toBeVisible(); await ctx.close();
});
