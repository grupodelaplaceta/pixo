import { create } from "zustand";
import type { PixosTransaction } from "@/types";
import { api } from "@/lib/db";

interface WalletState {
  balance: number;
  transactions: PixosTransaction[];
  ready: boolean;
  load: (userId: string) => Promise<void>;
  add: (userId: string, amount: number, kind: PixosTransaction["kind"], description: string) => Promise<void>;
  spend: (userId: string, amount: number, kind: PixosTransaction["kind"], description: string) => Promise<void>;
  claimDaily: (userId: string) => Promise<void>;
  setBalance: (balance: number) => void;
}

export const useWallet = create<WalletState>((set) => ({
  balance: 0,
  transactions: [],
  ready: false,
  setBalance: (balance) => set({ balance }),
  load: async (userId) => {
    const [balance, transactions] = await Promise.all([api.getBalance(userId), api.getTransactions(userId)]);
    set({ balance, transactions, ready: true });
  },
  add: async (userId, amount, kind, description) => {
    const balance = await api.addPixos(userId, amount, kind, description);
    const transactions = await api.getTransactions(userId);
    set({ balance, transactions });
  },
  spend: async (userId, amount, kind, description) => {
    const balance = await api.spendPixos(userId, amount, kind, description);
    const transactions = await api.getTransactions(userId);
    set({ balance, transactions });
  },
  claimDaily: async (userId) => {
    const balance = await api.claimDailyReward(userId);
    const transactions = await api.getTransactions(userId);
    set({ balance, transactions });
  },
}));
