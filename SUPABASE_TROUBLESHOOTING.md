# Supabase Connection Troubleshooting Guide

## Issue: "Unable to connect to Supabase. Check your internet connection and VITE_SUPABASE_URL in .env"

### Quick Checklist

- [ ] Check `.env` file has VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY
- [ ] Verify internet connection is working
- [ ] Try accessing Supabase URL in browser: https://zmvgonpzhzwqwfisyqal.supabase.co
- [ ] Check browser developer console (F12) for exact error
- [ ] Restart dev server after changing .env

---

## Step-by-Step Troubleshooting

### 1. **Verify Environment Variables**

Check `.env` file contains:
```env
VITE_SUPABASE_URL="https://zmvgonpzhzwqwfisyqal.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InptdmdvbnB6aHp3cXdmaXN5cWFsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjYyMDg4NjMsImV4cCI6MjA4MTc4NDg2M30.LOZwyXoOQCJAwbD6TLP5RfEdp4abQZeS9AYiLbw6Uy0"
VITE_SUPABASE_PROJECT_ID="zmvgonpzhzwqwfisyqal"
```

**❌ WRONG:**
```env
VITE_SUPABASE_URL=https://zmvgonpzhzwqwfisyqal.supabase.co  # Missing quotes
VITE_SUPABASE_PUBLISHABLE_KEY=eyJ...  # Missing quotes
```

**✅ CORRECT:**
```env
VITE_SUPABASE_URL="https://zmvgonpzhzwqwfisyqal.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="eyJ..."
```

### 2. **Restart Dev Server**

After modifying `.env`:

```bash
# Stop the current dev server (Ctrl+C)
# Then restart:
npm run dev
# or
bun dev
```

### 3. **Check Browser Console (F12)**

Press `F12` → Console tab and look for:

- **"Failed to fetch"** = Network/CORS issue or Supabase is down
- **"TypeError"** = Wrong URL or invalid configuration
- **"404"** = Wrong project ID
- **"Unauthorized"** = Wrong API key

### 4. **Test Supabase Availability**

Open browser and visit:
```
https://zmvgonpzhzwqwfisyqal.supabase.co
```

You should see a Supabase response (JSON with status).

### 5. **Check Supabase Project Status**

1. Go to https://supabase.com
2. Login to your account
3. Check project "zmvgonpzhzwqwfisyqal" status
4. Verify it's "Active" (not paused or down for maintenance)

### 6. **Test Connection Programmatically**

In browser console, paste and run:

```javascript
// Test 1: Check if Supabase URL is accessible
fetch('https://zmvgonpzhzwqwfisyqal.supabase.co')
  .then(r => console.log('✅ Supabase URL is reachable:', r.status))
  .catch(e => console.error('❌ Cannot reach Supabase:', e.message))

// Test 2: Check environment variables
console.log('VITE_SUPABASE_URL:', import.meta.env.VITE_SUPABASE_URL)
console.log('VITE_SUPABASE_PUBLISHABLE_KEY exists:', !!import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
```

### 7. **Apply Database Migration**

The login feature requires these tables to exist:

1. Go to Supabase Dashboard
2. SQL Editor
3. Copy and paste content from: `supabase/migrations/20260528_add_auth_tables.sql`
4. Run the migration

This creates:
- `profiles` table (stores user info)
- `login_logs` table (stores login activity)
- Auto-create profile trigger

### 8. **Network Issues**

**If you're behind a proxy/firewall:**

1. Check if your IT department allows access to `supabase.co`
2. Try using a VPN
3. Contact your network administrator

**If you see CORS errors:**

This is normal in browser - Supabase handles CORS properly.

### 9. **Still Not Working?**

Check:
- [ ] Internet is stable (try www.google.com)
- [ ] `.env` file is in root directory (not inside `src/`)
- [ ] No typos in VITE_SUPABASE_URL
- [ ] Supabase project is not paused
- [ ] Browser is not blocking third-party cookies
- [ ] Try incognito/private mode
- [ ] Clear browser cache (Ctrl+Shift+Delete)

### 10. **Enable Debug Mode**

Edit `Auth.tsx` and look at console output:

```bash
# Open browser DevTools (F12)
# Go to Console tab
# Login with test credentials
# Check for detailed error messages and logs
```

---

## Expected Behavior After Fix

✅ Login page loads without errors
✅ Can enter email and password
✅ "Sign In" button works
✅ User data stored in database
✅ Redirects to home page after login

---

## Database Tables Created

After applying migration, these tables are created:

### `profiles`
```sql
id (UUID) → auth.users.id
email (TEXT, UNIQUE)
full_name (TEXT)
created_at (TIMESTAMP)
updated_at (TIMESTAMP)
```

### `login_logs`
```sql
id (UUID)
user_id (UUID) → auth.users.id
email (TEXT)
login_time (TIMESTAMP)
ip_address (TEXT)
user_agent (TEXT)
```

---

## Contact Support

If issues persist:
1. Share the exact error message from browser console
2. Check Supabase project status
3. Try creating a new test account
