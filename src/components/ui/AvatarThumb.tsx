"use client";

import { useAvatar } from "@/lib/store/avatar";
import { useSession } from "@/lib/store/session";
import { AvatarCanvas } from "@/components/three/AvatarCanvas";

// Small head-and-torso render of the current user, used as the profile icon.
export function AvatarThumb({ className }: { className?: string }) {
  const config = useAvatar((s) => s.config);
  const user = useSession((s) => s.user);

  if (!config) {
    return (
      <span className={`grid place-items-center bg-brand-gradient font-display font-bold text-white ${className ?? "h-9 w-9"}`}>
        {user?.displayName.charAt(0).toUpperCase() ?? "?"}
      </span>
    );
  }

  return (
    <AvatarCanvas
      config={config}
      autoRotate={false}
      framing="bust"
      interactive={false}
      className={className ?? "h-9 w-9"}
    />
  );
}
