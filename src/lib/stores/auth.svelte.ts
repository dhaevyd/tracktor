import { goto } from '$app/navigation';
import { env } from '$lib/config/env';
import { isManager, type Role } from '$lib/domain/roles';
import { apiClient } from '../helper/api.helper';
import type { ApiResponse } from '../response';
import { toast } from 'svelte-sonner';

interface User {
  id: string;
  username: string;
  role: Role;
  mustChangePassword: boolean;
  onboarded: boolean;
}

class AuthStore {
  user = $state<User | null>(null);
  isLoggedIn = $state<boolean>(false);
  hasUsers = $state<boolean>(false);
  userCount = $state<number>(0);
  isAuthDisabled = $state<boolean>(env.DISABLE_AUTH);

  /** With sign-in switched off there is no account to limit. The server enforces both. */
  get isAdmin() {
    return this.isAuthDisabled || isManager(this.user?.role);
  }

  get canWrite() {
    return this.isAuthDisabled || (!!this.user && this.user.role !== 'viewer');
  }

  /** Members change only what they added themselves. */
  canChange = (record: object): boolean => {
    if (this.isAdmin) return true;
    const { createdBy } = record as { createdBy?: string | null };
    return this.user?.role === 'member' && createdBy === this.user.id;
  };

  /** Signed in, but still has to go through the welcome steps. */
  get needsWelcome() {
    return !this.isAuthDisabled && !!this.user && !this.user.onboarded;
  }

  constructor() {
    this.isLoggedIn = env.DISABLE_AUTH;
    this.hasUsers = env.DISABLE_AUTH;
  }

  checkAuthStatus = async () => {
    if (this.isAuthDisabled) {
      this.isLoggedIn = true;
      this.hasUsers = true;
      return;
    }

    try {
      const { data: res } = await apiClient.get<ApiResponse>('/auth', {
        skipInterceptors: true
      });
      this.isAuthDisabled = !!res.data?.isAuthDisabled;
      this.hasUsers = res.data?.hasUsers ?? false;
      this.userCount = res.data?.count ?? 0;

      if (this.isAuthDisabled) {
        this.isLoggedIn = true;
        this.hasUsers = true;
        return;
      }

      if (res.data.isAuthenticated && res.data.user) {
        this.user = res.data.user;
        this.isLoggedIn = true;
      } else {
        this.user = null;
        this.isLoggedIn = false;
      }
    } catch (error) {
      console.error('Error checking auth status:', error);
      this.hasUsers = false;
      this.user = null;
      this.isLoggedIn = this.isAuthDisabled;
    }
  };

  login = async (username: string, password: string) => {
    try {
      const { data: res } = await apiClient.post<ApiResponse>(
        '/auth',
        { username, password },
        { skipInterceptors: true }
      );

      if (res.success && res.data) {
        this.user = res.data.user;
        this.isLoggedIn = true;
        toast.success('Login successful');
        return true;
      }
      return false;
    } catch (err: any) {
      this.user = null;
      this.isLoggedIn = false;
      console.error('Login error:', err);
      toast.error(`Login failed: ${err.response?.data?.message || err.message}`);
      return false;
    }
  };

  register = async (username: string, password: string) => {
    try {
      const { data: res } = await apiClient.post<ApiResponse>(
        '/auth/register',
        { username, password },
        { skipInterceptors: true }
      );

      if (res.success) {
        this.hasUsers = true;
        return await this.login(username, password);
      }
      return false;
    } catch (err: any) {
      console.error('Registration error:', err);
      toast.error(`Registration failed: ${err.response?.data?.message || err.message}`);
      return false;
    }
  };

  logout = async () => {
    try {
      await apiClient.delete('/auth');
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      this.user = null;
      this.isLoggedIn = false;
      goto('/login');
    }
  };

  /** Returns an error message, or null when it worked. */
  updateProfile = async (data: {
    username?: string;
    currentPassword?: string;
    newPassword?: string;
  }): Promise<string | null> => {
    try {
      const { data: res } = await apiClient.put<ApiResponse>('/auth/profile', data);
      this.user = { ...this.user!, username: res.data.username };
      return null;
    } catch (err: any) {
      return String(err.response?.data?.message || err.message);
    }
  };

  /** Both return an error message, or null when it worked. */
  private updateOwnAccount = async (changes: { newPassword?: string; onboarded?: true }) => {
    try {
      await apiClient.put('/auth/profile', changes);
      if (changes.newPassword) this.user = { ...this.user!, mustChangePassword: false };
      if (changes.onboarded) this.user = { ...this.user!, onboarded: true };
      return null;
    } catch (err: any) {
      return String(err.response?.data?.message || err.message);
    }
  };

  chooseFirstPassword = (newPassword: string) => this.updateOwnAccount({ newPassword });
  finishWelcome = () => this.updateOwnAccount({ onboarded: true });
}

export const authStore = new AuthStore();
