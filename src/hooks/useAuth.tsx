import { useState, useEffect } from 'react';
import { UserProfile } from '@/types';
import { defaultLocalStrategy } from '@/strategies/LocalDataStrategy';

const DEFAULT_USER: UserProfile = {
  id: 'user-admin',
  email: 'admin@helmets.com',
  full_name: 'System Administrator',
  role: 'admin',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString()
};

export function useAuth() {
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem('app_current_user');
      return saved ? JSON.parse(saved) : DEFAULT_USER;
    } catch {
      return DEFAULT_USER;
    }
  });

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      localStorage.setItem('app_current_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('app_current_user');
    }
  }, [user]);

  const signIn = async (email: string, password?: string): Promise<{ success: boolean; error?: string }> => {
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 200));

    const users = await defaultLocalStrategy.getUsers();
    const existing = users.find(u => u.email.toLowerCase() === email.toLowerCase().trim());

    if (existing) {
      setUser(existing);
      setLoading(false);
      return { success: true };
    }

    // Create profile on the fly for any valid email login
    const newUser: UserProfile = {
      id: 'user-' + Date.now(),
      email: email.trim(),
      full_name: email.split('@')[0].replace('.', ' '),
      role: 'admin',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    setUser(newUser);
    setLoading(false);
    return { success: true };
  };

  const signUp = async (email: string, fullName: string): Promise<{ success: boolean; error?: string }> => {
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 250));

    const newUser: UserProfile = {
      id: 'user-' + Date.now(),
      email: email.trim(),
      full_name: fullName.trim() || email.split('@')[0],
      role: 'admin',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    setUser(newUser);
    setLoading(false);
    return { success: true };
  };

  const signOut = async () => {
    setUser(null);
  };

  return { user, loading, signIn, signUp, signOut };
}
