const { createClient } = require('@supabase/supabase-js');
const PRODUCTION_REF = 'vvgtvtgnhgpiymnbpqxx';   // the live JujaDash project: tests must NEVER run against it
function env() {
  const url = process.env.E2E_SUPABASE_URL, anon = process.env.E2E_ANON_KEY, service = process.env.E2E_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) throw new Error('Set E2E_SUPABASE_URL, E2E_ANON_KEY and E2E_SERVICE_ROLE_KEY (STAGING project values). See tests/e2e/README.md');
  if (url.includes(PRODUCTION_REF)) throw new Error('REFUSING TO RUN: E2E_SUPABASE_URL is the PRODUCTION project. Use a separate staging project.');
  if (process.env.E2E_CONFIRM_STAGING !== 'yes') throw new Error('Set E2E_CONFIRM_STAGING=yes to confirm this is a disposable staging project.');
  return { url, anon, service };
}
const E = () => env();
const admin = () => createClient(E().url, E().service, { auth: { persistSession: false } });
const anonClient = () => createClient(E().url, E().anon, { auth: { persistSession: false } });
async function asUser(email, password) {
  const c = createClient(E().url, E().anon, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password }); if (error) throw error; return c;
}
async function makeUser(email, password, name) {
  const { data, error } = await admin().auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw error; return data.user;
}
async function loginUI(page, email, password) {
  await page.goto('/login'); await page.getByLabel('Email').fill(email); await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await page.getByRole('button', { name: 'Sign out' }).waitFor();
}
// Answer window.prompt()/confirm() dialogs in order
function answerDialogs(page, answers) { page.removeAllListeners('dialog'); page.on('dialog', d => d.accept(answers.length ? answers.shift() : 'ok')); }
module.exports = { admin, anonClient, asUser, makeUser, loginUI, answerDialogs, E };
