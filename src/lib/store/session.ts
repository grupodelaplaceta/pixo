import { create } from "zustand";
import type { User } from "@/types";
import { api } from "@/lib/db";

interface SessionState {
  user: User | null;
  ready: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, displayName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (u: User | null) => void;
}

export const useSession = create<SessionState>((set) => ({
  user: null,
  ready: false,
  setUser: (user) => set({ user }),
  login: async (username, password) => {
    const user = await api.login(username, password);
    set({ user });
  },
  register: async (username, displayName, email, password) => {
    const user = await api.register(username, displayName, email, password);
    set({ user });
  },
  logout: async () => {
    await api.logout();
    set({ user: null });
  },
  refresh: async () => {
    const user = await api.getSessionUser();
    set({ user, ready: true });
  },
}));
