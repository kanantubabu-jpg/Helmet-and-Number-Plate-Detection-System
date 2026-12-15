import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment (.env).');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const [,, email, password, fullName = ''] = process.argv;

if (!email || !password) {
  console.error('Usage: node scripts/create_user.js <email> <password> [fullName]');
  process.exit(1);
}

try {
  console.log(`Creating user ${email}...`);
  const res = await supabase.auth.admin.createUser({
    email,
    password,
    user_metadata: { full_name: fullName },
    email_confirm: true
  });

  if (res.error) {
    console.error('Error creating user:', res.error);
    process.exit(1);
  }

  console.log('User created successfully:', res.data);
} catch (err) {
  console.error('Unexpected error:', err);
  process.exit(1);
}
