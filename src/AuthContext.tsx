import React, { createContext, useContext, useEffect, useState } from 'react';
import { Employee, AppUser } from './types';

interface AuthContextType {
  user: { uid: string; email: string; name?: string; displayName?: string } | null;
  profile: Employee | AppUser | null;
  loading: boolean;
  isAdmin: boolean;
  isHR: boolean;
  isFinance: boolean;
  login: (email: string, password?: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  isAdmin: false,
  isHR: false,
  isFinance: false,
  login: async () => {},
  logout: () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<{ uid: string; email: string; name?: string; displayName?: string } | null>(null);
  const [profile, setProfile] = useState<Employee | AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (email: string) => {
    try {
      const response = await fetch(`/api/auth/me?email=${encodeURIComponent(email)}`);
      if (response.ok) {
        const userData = await response.json();
        setUser({ uid: userData.email, email: userData.email, name: userData.name, displayName: userData.name });
        
        // Find associated employee if any
        const empResponse = await fetch('/api/employees');
        const employees = await empResponse.json();
        const employee = employees.find((e: any) => e.email?.toLowerCase() === email.toLowerCase());
        
        setProfile(userData.role ? userData : (employee || null));
      } else {
        logout();
      }
    } catch (e) {
      console.error('Auth check failed', e);
      logout();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const savedEmail = localStorage.getItem('user_email');
    if (savedEmail) {
      fetchProfile(savedEmail);
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (email: string, password?: string) => {
    setLoading(true);
    try {
      if (password) {
        const response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });
        
        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || 'فشل تسجيل الدخول');
        }
      }
      
      localStorage.setItem('user_email', email);
      await fetchProfile(email);
    } catch (error) {
      setLoading(false);
      throw error;
    }
  };

  const logout = () => {
    localStorage.removeItem('user_email');
    setUser(null);
    setProfile(null);
    setLoading(false);
  };

  const isAdmin = (profile as any)?.role === 'Admin' || user?.email?.toLowerCase() === 'yahia1671999@gmail.com' || user?.email?.toLowerCase() === 'mohameed.yahia1@gmail.com';
  const isHR = (profile as any)?.role === 'HR' || isAdmin;
  const isFinance = (profile as any)?.role === 'Finance' || isAdmin;

  return (
    <AuthContext.Provider value={{ user, profile, loading, isAdmin, isHR, isFinance, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
