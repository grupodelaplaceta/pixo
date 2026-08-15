import { create } from "zustand";
import type { InventoryItem, Item } from "@/types";
import { api } from "@/lib/db";

export interface InventoryEntry extends InventoryItem {
  item?: Item;
}

interface InventoryState {
  entries: InventoryEntry[];
  ready: boolean;
  load: (userId: string) => Promise<void>;
  equip: (userId: string, itemId: string, equipped: boolean) => Promise<void>;
  buy: (userId: string, itemId: string) => Promise<void>;
  refresh: (userId: string) => Promise<void>;
}

export const useInventory = create<InventoryState>((set, get) => ({
  entries: [],
  ready: false,
  load: async (userId) => {
    await get().refresh(userId);
    set({ ready: true });
  },
  refresh: async (userId) => {
    const [inventory, items] = await Promise.all([api.getInventory(userId), api.getItems()]);
    const entries = inventory
      .map((inv) => ({ ...inv, item: items.find((i) => i.id === inv.itemId) }))
      .filter((e) => e.item) as InventoryEntry[];
    set({ entries });
  },
  equip: async (userId, itemId, equipped) => {
    await api.equipItem(userId, itemId, equipped);
    await get().refresh(userId);
  },
  buy: async (userId, itemId) => {
    await api.buyItem(userId, itemId);
    await get().refresh(userId);
  },
}));
