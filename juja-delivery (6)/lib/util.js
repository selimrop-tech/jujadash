export const kes = n => 'KES ' + Number(n || 0).toLocaleString('en-KE');
export const STATUS = { placed: 'Placed', accepted: 'Accepted', rejected: 'Rejected', preparing: 'Preparing', ready: 'Ready', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled' };
export const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export async function setStatus(supabase, id, to) {
  let note = null;
  if (to === 'rejected' || to === 'cancelled') { note = window.prompt('Reason:'); if (!note) return null; }
  const { error } = await supabase.rpc('update_order_status', { p_order_id: id, p_to: to, p_note: note });
  return error ? error.message : null;
}
