"use client";

import { useEffect } from "react";
import { useSession } from "@/lib/store/session";
import { useWallet } from "@/lib/store/wallet";
import { useInventory } from "@/lib/store/inventory";
import { useAvatar } from "@/lib/store/avatar";

// Boots client stores from the data layer once on mount.
export function Providers({ children }: { children: React.ReactNode }) {
  const refresh = useSession((s) => s.refresh);

  useEffect(() => {
    (async () => {
      await refresh();
      const user = useSession.getState().user;
      if (user) {
        await Promise.all([
          useWallet.getState().load(user.id),
          useInventory.getState().load(user.id),
          useAvatar.getState().load(user.id),
        ]);
      }
    })();
  }, [refresh]);

  return <>{children}</>;
}
