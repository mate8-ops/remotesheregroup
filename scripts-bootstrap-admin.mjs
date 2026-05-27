import { createClient } from '@supabase/supabase-js';
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const EMAIL = 'warav91money@gmail.com';
const PASSWORD = 'Login@1$';

// Find existing user
let userId = null;
for (let page = 1; page <= 50 && !userId; page++) {
  const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
  if (error) throw error;
  const m = (data?.users ?? []).find(u => (u.email ?? '').toLowerCase() === EMAIL);
  if (m) userId = m.id;
  if ((data?.users ?? []).length < 200) break;
}

if (userId) {
  const { error } = await sb.auth.admin.updateUserById(userId, { password: PASSWORD, email_confirm: true });
  if (error) throw error;
  console.log('Updated existing user', userId);
} else {
  const { data, error } = await sb.auth.admin.createUser({ email: EMAIL, password: PASSWORD, email_confirm: true });
  if (error) throw error;
  userId = data.user.id;
  console.log('Created user', userId);
}

// Update admin_settings
const { error: e1 } = await sb.from('admin_settings').update({ owner_email: EMAIL, owner_user_id: userId, updated_at: new Date().toISOString() }).eq('id', 1);
if (e1) throw e1;

// Ensure only this user has admin role
const { error: e2 } = await sb.from('user_roles').delete().eq('role', 'admin').neq('user_id', userId);
if (e2) throw e2;
const { error: e3 } = await sb.from('user_roles').upsert({ user_id: userId, role: 'admin' }, { onConflict: 'user_id,role' });
if (e3) throw e3;

console.log('Done. Admin:', EMAIL, 'id:', userId);
