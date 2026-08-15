"use client";

import { useEffect, useState } from "react";
import type { Experience, Item, User } from "@/types";
import { api } from "@/lib/db";

export interface Catalog {
  experiences: Experience[];
  users: User[];
  items: Item[];
  userMap: Map<string, User>;
  loading: boolean;
}

// Loads the shared catalog snapshot used by most browse pages.
export function useCatalog(): Catalog {
  const [state, setState] = useState<Catalog>({
    experiences: [],
    users: [],
    items: [],
    userMap: new Map(),
    loading: true,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [experiences, users, items] = await Promise.all([
        api.getExperiences(),
        api.getUsers(),
        api.getItems(),
      ]);
      if (cancelled) return;
      setState({
        experiences,
        users,
        items,
        userMap: new Map(users.map((u) => [u.id, u])),
        loading: false,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}

export function creatorOf(catalog: Catalog, experience: Experience): User | null {
  return catalog.userMap.get(experience.creatorId) ?? null;
}
