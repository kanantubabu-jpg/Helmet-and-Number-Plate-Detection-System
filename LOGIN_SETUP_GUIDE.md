# Login System & User Database Setup Guide

## What's Been Updated ✅

### 1. **Improved Auth Component** (`src/pages/Auth.tsx`)
- ✅ Added Google OAuth "Continue with Google" button
- ✅ Enhanced error handling with detailed messages
- ✅ Added input validation
- ✅ Better error diagnosis in browser console
- ✅ Automatic user profile creation on signup
- ✅ Login activity logging to database

### 2. **Enhanced Supabase Client** (`src/integrations/supabase/client.ts`)
- ✅ Improved configuration for better reliability
- ✅ Added session detection
- ✅ Better error handling
- ✅ Proper headers for debugging

### 3. **Database Migration** (`supabase/migrations/20260528_add_auth_tables.sql`)
Creates two new tables:

**`profiles` table** - Stores user information
```sql
- id (UUID) - User ID from auth.users
- email (TEXT) - User's email
- full_name (TEXT) - User's full name  
- created_at - Account creation time
- updated_at - Last update time
```

**`login_logs` table** - Tracks login activities
```sql
- id (UUID) - Log entry ID
- user_id (UUID) - User who logged in
- email (TEXT) - Email of user
- login_time (TIMESTAMP) - When they logged in
- ip_address (TEXT) - Their IP address
- user_agent (TEXT) - Browser info
```

### 4. **Connection Testing Utility** (`src/lib/supabase-test.ts`)
Functions to test:
- Supabase connection
- Database connectivity
- Sign up process
- Login process

---

## Setup Steps

### Step 1: Apply Database Migration

1. Go to your **Supabase Dashboard**
2. Navigate to **SQL Editor**
3. Click **New Query**
4. Copy the entire content from:
   ```
   supabase/migrations/20260528_add_auth_tables.sql
   ```
5. Paste into the SQL Editor
6. Click **Run** (▶️ button)
7. Wait for completion ✅

### Step 2: Restart Dev Server

```bash
# Stop current server (Ctrl+C)
npm run dev
# or
bun dev
```

### Step 3: Set Up Google OAuth (Optional)

To enable "Continue with Google":

1. Go to **Google Cloud Console**
2. Create OAuth 2.0 credentials
3. In **Supabase Dashboard** → **Authentication** → **Providers** → **Google**
4. Add your Google Client ID and Secret
5. Enable the Google provider

### Step 4: Test the Login

1. Visit your app: `http://localhost:5173`
2. Go to login page
3. Try signing up with a test email
4. Try logging in

---

## Error Messages & Solutions

### "Cannot connect to Supabase"
**Cause:** Network issue or wrong URL
**Fix:** 
- Check internet connection
- Verify `.env` file has correct `VITE_SUPABASE_URL`
- Restart dev server
- See SUPABASE_TROUBLESHOOTING.md

### "Invalid email or password"
**Cause:** Wrong credentials
**Fix:** 
- Check email and password are correct
- Make sure you signed up first
- Verify email is confirmed (if required)

### "This email is already registered"
**Cause:** Email already has an account
**Fix:** Use Login tab instead or use different email

### "Email not verified"
**Cause:** Email verification is required but not done
**Fix:** Check your email for verification link

---

## How to Check User Data

### Via Supabase Dashboard:

1. Go to **Supabase Dashboard**
2. Navigate to **Table Editor**
3. Click `profiles` table
4. See all registered users

Or click `login_logs` to see login history

### Via SQL Query:

```sql
-- See all users
SELECT * FROM profiles;

-- See login history
SELECT * FROM login_logs ORDER BY login_time DESC;

-- See logins for specific user
SELECT * FROM login_logs WHERE email = 'user@example.com';
```

---

## Features Added

✅ **User Registration**
- Store email, name, and signup date
- Auto-create profile on signup
- Password validation (min 6 chars)

✅ **User Login**
- Store login timestamp in database
- Track login history
- Better error messages

✅ **Google OAuth** (requires setup)
- "Continue with Google" button
- Seamless signup/login with Google

✅ **Session Management**
- Auto-logout when session expires
- Persistent login across page refresh
- Auto-redirect if already logged in

✅ **Database Logging**
- All logins recorded in `login_logs`
- User profiles in `profiles` table
- Track user activity

---

## Testing with Browser Console

Open **Developer Tools** (F12) and run:

```javascript
// Test database connection
import { testSupabaseConnection } from '/src/lib/supabase-test.ts'
await testSupabaseConnection()

// Test signup
import { testSignUp } from '/src/lib/supabase-test.ts'
await testSignUp('test@example.com', 'password123', 'Test User')

// Test login
import { testLogin } from '/src/lib/supabase-test.ts'
await testLogin('test@example.com', 'password123')
```

---

## File Structure

```
src/
├── pages/
│   └── Auth.tsx (Updated - Google OAuth + better error handling)
├── integrations/supabase/
│   └── client.ts (Updated - better configuration)
└── lib/
    └── supabase-test.ts (New - connection testing)

supabase/
└── migrations/
    └── 20260528_add_auth_tables.sql (New - profiles & login_logs)

.env (Should already have VITE_SUPABASE_URL & VITE_SUPABASE_PUBLISHABLE_KEY)

SUPABASE_TROUBLESHOOTING.md (New - troubleshooting guide)
```

---

## What Happens When User Logs In

1. ✅ User enters email & password
2. ✅ App validates input
3. ✅ Supabase authenticates credentials
4. ✅ Login activity saved to `login_logs` table
5. ✅ User profile verified/updated in `profiles` table
6. ✅ Session created and stored in browser
7. ✅ User redirected to home page
8. ✅ Session persists across page refreshes

---

## Debugging Tips

### Enable Console Logging:
Open Browser DevTools (F12) → Console tab before logging in

### Check Network Requests:
DevTools → Network tab → Look for requests to `supabase.co`

### Check Stored Data:
DevTools → Application → LocalStorage → Check for `sb-` sessions

### Check Database:
Supabase Dashboard → Table Editor → View `profiles` & `login_logs`

---

## Next Steps

1. ✅ Apply the SQL migration
2. ✅ Restart your dev server
3. ✅ Test signup/login
4. ✅ Verify data in Supabase Dashboard
5. ✅ (Optional) Set up Google OAuth
6. ✅ Deploy to production

---

## Support

If you encounter issues:
1. Check SUPABASE_TROUBLESHOOTING.md
2. Open browser console (F12) and check errors
3. Verify database migration was applied
4. Check Supabase project is active
5. Restart dev server after any changes

---

**Last Updated:** May 28, 2026
**Version:** 2.0 (With User Database & Error Handling)
