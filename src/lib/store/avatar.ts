import { create } from "zustand";
import type { AvatarConfig } from "@/types";
import { api } from "@/lib/db";

interface AvatarState {
  config: AvatarConfig | null;
  load: (userId: string) => Promise<void>;
  update: (userId: string, patch: Partial<AvatarConfig>) => Promise<void>;
}

export const useAvatar = create<AvatarState>((set) => ({
  config: null,
  load: async (userId) => {
    const config = await api.getAvatar(userId);
    set({ config });
  },
  update: async (userId, patch) => {
    const config = await api.updateAvatar(userId, patch);
    set({ config });
  },
}));
