'use client';

import React, {
  createContext,
  useContext,
  useEffect,
  useCallback,
  useState,
  type ReactNode,
} from 'react';
import {
  apiRequest,
  getAccessToken,
  setAccessToken,
} from '@/lib/api';

export type FrontendRole = 'owner' | 'vet' | 'provider' | 'admin';
export type BackendRole =
  | 'PET_OWNER'
  | 'VETERINARIAN'
  | 'SERVICE_STAFF'
  | 'SERVICE_PROVIDER'
  | 'ADMIN';

export interface AuthUser {
  id: string;
  numericId: number;
  name: string;
  fullName: string;
  email: string;
  phone: string;
  role: FrontendRole;
  backendRole: BackendRole;
  accountStatus: string;
  address?: string | null;
  bio?: string | null;
  specialty?: string | null;
  providerApplicationStatus: string;
  createdAt: string;
}

export interface AppNotification {
  id: number;
  userId: number;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  bookingId: number | null;
  createdAt: string;
}

const roleMap: Record<string, FrontendRole> = {
  PET_OWNER: 'owner',
  VETERINARIAN: 'vet',
  SERVICE_STAFF: 'provider',
  SERVICE_PROVIDER: 'provider',
  ADMIN: 'admin',
};

export function getDashboardRouteForRole(role: FrontendRole): string {
  switch (role) {
    case 'vet':
      return '/vet-dashboard';
    case 'provider':
      return '/provider-dashboard';
    case 'admin':
      return '/admin-dashboard';
    default:
      return '/dashboard';
  }
}

function mapBackendUser(backendUser: Record<string, unknown>): AuthUser {
  const backendRole = String(backendUser.role) as BackendRole;
  const role = roleMap[backendRole];
  if (!role) {
    throw new Error('Unknown account role');
  }
  const fullName = String(backendUser.fullName ?? '');
  return {
    id: String(backendUser.id),
    numericId: Number(backendUser.id),
    name: fullName,
    fullName,
    email: String(backendUser.email ?? ''),
    phone: String(backendUser.phone ?? ''),
    role,
    backendRole,
    accountStatus: String(backendUser.accountStatus ?? 'ACTIVE'),
    address: (backendUser.address as string | null) ?? null,
    bio: (backendUser.bio as string | null) ?? null,
    specialty: (backendUser.specialty as string | null) ?? null,
    providerApplicationStatus: String(
      backendUser.providerApplicationStatus ?? 'NOT_APPLIED',
    ),
    createdAt: String(backendUser.createdAt ?? new Date().toISOString()),
  };
}

interface PawCareContextValue {
  user: AuthUser | null;
  authLoading: boolean;
  notifications: AppNotification[];
  unreadCount: number;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (data: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: number) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  // Legacy shim object so any component checking state.currentUser works cleanly
  state: {
    currentUser: AuthUser | null;
    notifications: AppNotification[];
  };
}

const PawCareContext = createContext<PawCareContextValue | null>(null);

export function PawCareProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const refreshNotifications = useCallback(async () => {
    try {
      const list = await apiRequest<AppNotification[]>('/notifications');
      if (Array.isArray(list)) {
        setNotifications(list);
      }
    } catch {
      // Ignore if unauthenticated
    }
  }, []);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const token = getAccessToken();
      if (!token) {
        setUser(null);
        return null;
      }
      const data = await apiRequest<{ user: Record<string, unknown> }>(
        '/auth/me',
      );
      if (data?.user) {
        const mapped = mapBackendUser(data.user);
        setUser(mapped);
        return mapped;
      }
      setUser(null);
      return null;
    } catch {
      setAccessToken(null);
      setUser(null);
      setNotifications([]);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const u = await refreshUser();
        if (active && u) {
          await refreshNotifications();
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshUser, refreshNotifications]);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthUser> => {
      const data = await apiRequest<{
        accessToken?: string;
        user: Record<string, unknown>;
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      if (data.accessToken) {
        setAccessToken(data.accessToken);
      }
      const mapped = mapBackendUser(data.user);
      setUser(mapped);
      await refreshNotifications();
      return mapped;
    },
    [refreshNotifications],
  );

  const register = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      phone: string;
      password: string;
    }): Promise<AuthUser> => {
      const data = await apiRequest<{
        accessToken?: string;
        user: Record<string, unknown>;
      }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: payload.fullName.trim(),
          email: payload.email.trim(),
          phone: payload.phone.trim(),
          password: payload.password,
        }),
      });

      if (data.accessToken) {
        setAccessToken(data.accessToken);
      }
      const mapped = mapBackendUser(data.user);
      setUser(mapped);
      return mapped;
    },
    [],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session even if server call fails
    } finally {
      setAccessToken(null);
      setUser(null);
      setNotifications([]);
    }
  }, []);

  const markNotificationRead = useCallback(async (id: number) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
    );
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    await apiRequest('/notifications/read-all', { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <PawCareContext.Provider
      value={{
        user,
        authLoading,
        notifications,
        unreadCount,
        login,
        register,
        logout,
        refreshUser,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        state: {
          currentUser: user,
          notifications,
        },
      }}
    >
      {children}
    </PawCareContext.Provider>
  );
}

export function usePawCare() {
  const ctx = useContext(PawCareContext);
  if (!ctx) {
    throw new Error('usePawCare must be used inside PawCareProvider');
  }
  return ctx;
}
