export async function upload(supabase, bucket, folder, file) {
  if (!file) return null;
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type });
  if (error) throw new Error(error.message);
  return path;
}
export const publicUrl = (supabase, bucket, path) => supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
export async function openPrivate(supabase, bucket, path) {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 120);
  if (error) return alert(error.message); window.open(data.signedUrl, '_blank');
}
