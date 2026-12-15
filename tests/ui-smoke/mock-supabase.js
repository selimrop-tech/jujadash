// In-memory stand-in for @supabase/supabase-js used ONLY by the UI smoke tests.
const db = () => window.__DB;
const log = () => window.__LOG;
let seq = 1000;
function builder(table) {
  const q = { filters: [], order: null, limit: null, op: 'select', payload: null, single: null, count: false, head: false };
  const b = {
    select(_c, o) { if (o && o.count) { q.count = true; q.head = !!o.head; } return b; },
    insert(p) { q.op = 'insert'; q.payload = p; return b; }, update(p) { q.op = 'update'; q.payload = p; return b; },
    upsert(p) { q.op = 'upsert'; q.payload = p; return b; }, delete() { q.op = 'delete'; return b; },
    eq(c, v) { q.filters.push(r => r[c] === v); return b; }, neq(c, v) { q.filters.push(r => r[c] !== v); return b; },
    is(c, v) { q.filters.push(r => (r[c] ?? null) === v); return b; }, in(c, vs) { q.filters.push(r => vs.includes(r[c])); return b; },
    gte(c, v) { q.filters.push(r => r[c] >= v); return b; }, order(c, o) { q.order = [c, o]; return b; }, limit(n) { q.limit = n; return b; },
    maybeSingle() { q.single = 'maybe'; return b; }, single() { q.single = 'one'; return b; },
    then(res, rej) { return Promise.resolve(run()).then(res, rej); },
  };
  function run() {
    const rows = (db().tables[table] || []);
    let m = rows.filter(r => q.filters.every(f => f(r)));
    if (q.op === 'insert' || q.op === 'upsert') {
      const ins = (Array.isArray(q.payload) ? q.payload : [q.payload]).map(p => ({ id: 'new-' + (seq++), ...p }));
      log().ops.push({ table, op: q.op, payload: q.payload }); m = ins;
    } else if (q.op === 'update') { log().ops.push({ table, op: 'update', payload: q.payload, matched: m.length }); m.forEach(r => Object.assign(r, q.payload)); }
    else if (q.op === 'delete') { log().ops.push({ table, op: 'delete', matched: m.length }); }
    else {
      if (q.order) { const [c, o] = q.order; m = [...m].sort((a, z) => (a[c] > z[c] ? 1 : -1) * (o && o.ascending === false ? -1 : 1)); }
      if (q.limit) m = m.slice(0, q.limit);
    }
    if (q.head) return { data: null, count: m.length, error: null };
    if (q.single) return { data: m[0] ?? null, error: null };
    return { data: m, error: null };
  }
  return b;
}
const channel = { on() { return channel; }, subscribe() { return channel; } };
export function createClient() {
  return {
    from: builder,
    rpc(name, args) { log().rpc.push({ name, args }); const e = db().rpcErr && db().rpcErr[name]; return Promise.resolve({ data: e ? null : (db().rpc && db().rpc[name]) ?? null, error: e ? { message: e } : null }); },
    auth: {
      getSession: async () => ({ data: { session: db().session || null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signInWithPassword: async a => { log().ops.push({ op: 'signin', a }); return { error: null }; },
      signUp: async a => { log().ops.push({ op: 'signup', a }); return { error: null }; },
      signOut: async () => { log().ops.push({ op: 'signout' }); },
    },
    channel: () => channel, removeChannel() {},
    storage: { from: b => ({ upload: async (p) => { log().ops.push({ op: 'upload', bucket: b, path: p }); return { error: null }; }, getPublicUrl: p => ({ data: { publicUrl: 'https://cdn.test/' + p } }), createSignedUrl: async p => ({ data: { signedUrl: 'https://cdn.test/s/' + p }, error: null }) }) },
    functions: { invoke: async (n, o) => { log().fn.push({ n, body: o && o.body }); return { data: (db().fn && db().fn[n]) || { message: 'ok' }, error: null }; } },
  };
}
