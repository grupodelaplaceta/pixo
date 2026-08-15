// ---------------------------------------------------------------------------
// PIXO data layer.
//
// The client talks to `api` (an async, typed facade). Today it is backed by a
// local adapter that persists a JSON graph in localStorage. The adapter mimics
// a real API (async, idempotent, server-side validation of economy ops).
//
// To move to production, implement the same `PixoDataAdapter` interface with
// Supabase/PostgreSQL and swap it in `getAdapter()`.
// ---------------------------------------------------------------------------

import type {
  AvatarConfig,
  Database,
  Experience,
  Friendship,
  Follow,
  GamePass,
  InventoryItem,
  Item,
  Notification,
  PixosTransaction,
  Report,
  ReportStatus,
  ReportTarget,
  StudioProject,
  ThumbnailSpec,
  TransactionKind,
  User,
} from "@/types";
import { buildSeedDatabase } from "@/lib/data/seed";
import { slugify } from "@/lib/utils/format";

export interface PixoDataAdapter {
  getDb(): Promise<Database>;
  saveDb(db: Database): Promise<void>;
}

// ---------------------------------------------------------------------------
// Local adapter
// ---------------------------------------------------------------------------

const DB_KEY = "pixo.db.v1";

const localAdapter: PixoDataAdapter = {
  async getDb(): Promise<Database> {
    if (typeof window === "undefined") return buildSeedDatabase();
    const raw = window.localStorage.getItem(DB_KEY);
    if (!raw) {
      const db = buildSeedDatabase();
      window.localStorage.setItem(DB_KEY, JSON.stringify(db));
      return db;
    }
    try {
      const parsed = JSON.parse(raw) as Database;
      // Merge with seed to pick up newly added seed fields across versions.
      const seed = buildSeedDatabase();
      const db: Database = { ...seed, ...parsed, users: parsed.users ?? seed.users };
      // Normalize fields added in later versions so older localStorage data
      // still satisfies the current type shape.
      db.experiences = db.experiences.map((e) => ({ ...e, passes: e.passes ?? [] }));
      db.ownedPasses = db.ownedPasses ?? {};
      return db;
    } catch {
      const db = buildSeedDatabase();
      window.localStorage.setItem(DB_KEY, JSON.stringify(db));
      return db;
    }
  },
  async saveDb(db: Database): Promise<void> {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(DB_KEY, JSON.stringify(db));
  },
};

let adapter: PixoDataAdapter = localAdapter;

export function configureAdapter(next: PixoDataAdapter) {
  adapter = next;
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function bumpVersion(version: string): string {
  const parts = version.split(".").map((n) => Number.parseInt(n, 10) || 0);
  while (parts.length < 3) parts.push(0);
  parts[2] += 1;
  return parts.join(".");
}

// ---------------------------------------------------------------------------
// API facade
// ---------------------------------------------------------------------------

export const api = {
  // --- session / auth -------------------------------------------------------

  async getSessionUser(): Promise<User | null> {
    const db = await adapter.getDb();
    if (!db.sessionUserId) return null;
    const user = db.users.find((u) => u.id === db.sessionUserId);
    return user ? { ...user, passwordHash: undefined } : null;
  },

  async register(username: string, displayName: string, email: string, password: string): Promise<User> {
    const db = await adapter.getDb();
    const clean = username.trim().replace(/[^a-zA-Z0-9_]/g, "");
    if (clean.length < 3) throw new Error("Username must be at least 3 characters.");
    if (password.length < 6) throw new Error("Password must be at least 6 characters.");
    if (db.users.some((u) => u.username.toLowerCase() === clean.toLowerCase())) {
      throw new Error("That username is already taken.");
    }
    const user: User = {
      id: uid("u"),
      username: clean,
      displayName: displayName.trim() || clean,
      email,
      bio: "New to PIXO.",
      joinDate: new Date().toISOString(),
      isCreator: true,
      isAdmin: false,
      followersCount: 0,
      followingCount: 0,
      friendsCount: 0,
      status: "online",
      // Demo only: never ship password hashes to clients in production.
      passwordHash: `pixo:${password.length}:demo`,
    };
    db.users.push(user);
    db.wallets[user.id] = 250;
    db.avatars[user.id] = { ...(db.avatars.u_nova ?? defaultSeedAvatar()) };
    db.profiles.push({ userId: user.id, badges: ["Newcomer"], joinDate: user.joinDate, favoriteExperiences: [], featuredItemIds: [] });
    db.inventory[user.id] = [];
    db.notifications.unshift({
      id: uid("n"),
      userId: user.id,
      type: "system",
      title: "Welcome to PIXO",
      body: "Your account is ready. Customize your avatar and explore Urbania!",
      createdAt: new Date().toISOString(),
      read: false,
      link: "/avatar",
    });
    db.pixosTransactions.push({ id: uid("t"), userId: user.id, amount: 250, kind: "system", description: "Starter Balance", createdAt: new Date().toISOString() });
    db.sessionUserId = user.id;
    await adapter.saveDb(db);
    return { ...user, passwordHash: undefined };
  },

  async login(username: string, password: string): Promise<User> {
    const db = await adapter.getDb();
    const user = db.users.find((u) => u.username.toLowerCase() === username.trim().toLowerCase());
    if (!user || password.length < 6) throw new Error("Invalid username or password.");
    // Demo check only — a real backend verifies hashes server-side.
    db.sessionUserId = user.id;
    await adapter.saveDb(db);
    return { ...user, passwordHash: undefined };
  },

  async logout(): Promise<void> {
    const db = await adapter.getDb();
    db.sessionUserId = null;
    await adapter.saveDb(db);
  },

  // --- users ----------------------------------------------------------------

  async getUsers(): Promise<User[]> {
    const db = await adapter.getDb();
    return db.users.map((u) => ({ ...u, passwordHash: undefined }));
  },

  async getUserById(id: string): Promise<User | null> {
    const db = await adapter.getDb();
    const u = db.users.find((x) => x.id === id);
    return u ? { ...u, passwordHash: undefined } : null;
  },

  async getUserByUsername(username: string): Promise<User | null> {
    const db = await adapter.getDb();
    const u = db.users.find((x) => x.username.toLowerCase() === username.toLowerCase());
    return u ? { ...u, passwordHash: undefined } : null;
  },

  async updateUser(id: string, patch: Partial<Pick<User, "displayName" | "bio" | "email">>): Promise<User> {
    const db = await adapter.getDb();
    const user = db.users.find((u) => u.id === id);
    if (!user) throw new Error("User not found.");
    Object.assign(user, patch);
    await adapter.saveDb(db);
    return { ...user, passwordHash: undefined };
  },

  // --- experiences ----------------------------------------------------------

  async getExperiences(): Promise<Experience[]> {
    const db = await adapter.getDb();
    return clone(db.experiences);
  },

  async getExperienceById(idOrSlug: string): Promise<Experience | null> {
    const db = await adapter.getDb();
    const exp =
      db.experiences.find((e) => e.id === idOrSlug) ??
      db.experiences.find((e) => e.slug === idOrSlug.toLowerCase());
    return exp ? clone(exp) : null;
  },

  async getExperiencesByCreator(creatorId: string): Promise<Experience[]> {
    const db = await adapter.getDb();
    return clone(db.experiences.filter((e) => e.creatorId === creatorId));
  },

  async toggleFavoriteExperience(userId: string, experienceId: string): Promise<boolean> {
    const db = await adapter.getDb();
    const profile = db.profiles.find((p) => p.userId === userId);
    if (!profile) return false;
    const idx = profile.favoriteExperiences.indexOf(experienceId);
    let nowFavorite: boolean;
    if (idx >= 0) {
      profile.favoriteExperiences.splice(idx, 1);
      nowFavorite = false;
    } else {
      profile.favoriteExperiences.unshift(experienceId);
      nowFavorite = true;
    }
    const exp = db.experiences.find((e) => e.id === experienceId);
    if (exp) exp.favorites = Math.max(0, exp.favorites + (nowFavorite ? 1 : -1));
    await adapter.saveDb(db);
    return nowFavorite;
  },

  async isFavorite(userId: string, experienceId: string): Promise<boolean> {
    const db = await adapter.getDb();
    return db.profiles.find((p) => p.userId === userId)?.favoriteExperiences.includes(experienceId) ?? false;
  },

  async getFavorites(userId: string): Promise<Experience[]> {
    const db = await adapter.getDb();
    const ids = db.profiles.find((p) => p.userId === userId)?.favoriteExperiences ?? [];
    return db.experiences.filter((e) => ids.includes(e.id));
  },

  async likeExperience(experienceId: string): Promise<Experience> {
    const db = await adapter.getDb();
    const exp = db.experiences.find((e) => e.id === experienceId);
    if (!exp) throw new Error("Experience not found");
    exp.likes += 1;
    await adapter.saveDb(db);
    return clone(exp);
  },

  // --- marketplace ----------------------------------------------------------

  async getItems(): Promise<Item[]> {
    const db = await adapter.getDb();
    return clone(db.items);
  },

  async getItemById(id: string): Promise<Item | null> {
    const db = await adapter.getDb();
    const item = db.items.find((i) => i.id === id);
    return item ? clone(item) : null;
  },

  async getItemsByCreator(creatorId: string): Promise<Item[]> {
    const db = await adapter.getDb();
    return clone(db.items.filter((i) => i.creatorId === creatorId));
  },

  async createItem(input: {
    creatorId: string;
    name: string;
    description: string;
    category: Item["category"];
    slot: Item["slot"];
    price: number;
    color: string;
    accent: string;
    icon: string;
    rarity: Item["style"]["rarity"];
    texture?: string;
  }): Promise<Item> {
    const db = await adapter.getDb();
    const item: Item = {
      id: uid("i"),
      name: input.name,
      description: input.description || "Designed in PIXO Studio.",
      category: input.category,
      slot: input.slot,
      price: Math.max(0, Math.floor(input.price)),
      creatorId: input.creatorId,
      likes: 0,
      sales: 0,
      createdAt: new Date().toISOString(),
      style: { color: input.color, accent: input.accent, icon: input.icon, rarity: input.rarity, texture: input.texture },
    };
    db.items.unshift(item);
    db.inventory[input.creatorId] = db.inventory[input.creatorId] ?? [];
    db.inventory[input.creatorId].push({ itemId: item.id, acquiredAt: new Date().toISOString(), equipped: false });
    await adapter.saveDb(db);
    return clone(item);
  },

  // --- wallet / economy -----------------------------------------------------
  // Economy mutations are validated server-side (in the adapter). The client
  // never passes a raw balance; it passes intents (purchase, reward, ...).

  async getBalance(userId: string): Promise<number> {
    const db = await adapter.getDb();
    return db.wallets[userId] ?? 0;
  },

  async getTransactions(userId: string): Promise<PixosTransaction[]> {
    const db = await adapter.getDb();
    return clone(db.pixosTransactions.filter((t) => t.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  },

  async addPixos(userId: string, amount: number, kind: TransactionKind, description: string): Promise<number> {
    if (amount <= 0) throw new Error("Amount must be positive.");
    const db = await adapter.getDb();
    const balance = db.wallets[userId] ?? 0;
    db.wallets[userId] = balance + amount;
    db.pixosTransactions.push({ id: uid("t"), userId, amount, kind, description, createdAt: new Date().toISOString() });
    await adapter.saveDb(db);
    return db.wallets[userId];
  },

  async spendPixos(userId: string, amount: number, kind: TransactionKind, description: string): Promise<number> {
    if (amount <= 0) throw new Error("Amount must be positive.");
    const db = await adapter.getDb();
    const balance = db.wallets[userId] ?? 0;
    if (balance < amount) throw new Error("Not enough Pixos.");
    db.wallets[userId] = balance - amount;
    db.pixosTransactions.push({ id: uid("t"), userId, amount: -amount, kind, description, createdAt: new Date().toISOString() });
    await adapter.saveDb(db);
    return db.wallets[userId];
  },

  async claimDailyReward(userId: string): Promise<number> {
    const db = await adapter.getDb();
    const last = db.pixosTransactions.find((t) => t.userId === userId && t.kind === "daily_reward");
    if (last && Date.now() - new Date(last.createdAt).getTime() < 86400000) {
      throw new Error("Daily reward already claimed.");
    }
    return this.addPixos(userId, 500, "daily_reward", "Daily Reward");
  },

  async buyItem(userId: string, itemId: string): Promise<{ balance: number; item: Item }> {
    const db = await adapter.getDb();
    const item = db.items.find((i) => i.id === itemId);
    if (!item) throw new Error("Item not found.");
    const owned = (db.inventory[userId] ?? []).some((inv) => inv.itemId === itemId);
    if (owned) throw new Error("You already own this item.");
    const balance = db.wallets[userId] ?? 0;
    if (balance < item.price) throw new Error("Not enough Pixos.");
    db.wallets[userId] = balance - item.price;
    db.pixosTransactions.push({
      id: uid("t"),
      userId,
      amount: -item.price,
      kind: "marketplace_purchase",
      description: `Marketplace — ${item.name}`,
      createdAt: new Date().toISOString(),
    });
    db.inventory[userId] = db.inventory[userId] ?? [];
    db.inventory[userId].push({ itemId, acquiredAt: new Date().toISOString(), equipped: false });
    item.sales += 1;
    // Simulated creator revenue split (70/30).
    const revenue = Math.floor(item.price * 0.7);
    if (revenue > 0 && item.creatorId !== userId) {
      db.wallets[item.creatorId] = (db.wallets[item.creatorId] ?? 0) + revenue;
      db.creatorRevenues.push({ id: uid("cr"), creatorId: item.creatorId, amount: revenue, source: `Sale of ${item.name}`, createdAt: new Date().toISOString() });
      db.notifications.unshift({
        id: uid("n"),
        userId: item.creatorId,
        type: "creator_revenue",
        title: "Creator revenue received",
        body: `+${revenue.toLocaleString()} Pixos from a sale of ${item.name}.`,
        createdAt: new Date().toISOString(),
        read: false,
        link: "/pixos",
      });
    }
    await adapter.saveDb(db);
    return { balance: db.wallets[userId], item: clone(item) };
  },

  // --- inventory ------------------------------------------------------------

  async getInventory(userId: string): Promise<InventoryItem[]> {
    const db = await adapter.getDb();
    return clone(db.inventory[userId] ?? []);
  },

  async equipItem(userId: string, itemId: string, equipped: boolean): Promise<void> {
    const db = await adapter.getDb();
    const inv = db.inventory[userId] ?? [];
    const entry = inv.find((i) => i.itemId === itemId);
    if (!entry) throw new Error("Item not in inventory.");
    const item = db.items.find((i) => i.id === itemId);
    entry.equipped = equipped;
    // Keep equipped state coherent with the avatar config (single-slot items).
    const avatar = db.avatars[userId];
    if (avatar && item) {
      const slot = item.slot;
      if (equipped) {
        if (slot === "shirt") avatar.shirtId = itemId;
        else if (slot === "pants") avatar.pantsId = itemId;
        else if (slot === "shoes") avatar.shoesId = itemId;
        else if (slot === "hair") avatar.hairId = itemId;
        else if (slot === "hat") avatar.hatId = itemId;
        else if (slot === "animation") avatar.animationId = itemId;
        else if (slot === "emote") avatar.emoteId = itemId;
        else if (slot === "accessory" && !avatar.accessoryIds.includes(itemId)) avatar.accessoryIds.push(itemId);
      } else {
        if (slot === "shirt" && avatar.shirtId === itemId) avatar.shirtId = "default_shirt";
        else if (slot === "pants" && avatar.pantsId === itemId) avatar.pantsId = "default_pants";
        else if (slot === "shoes" && avatar.shoesId === itemId) avatar.shoesId = "default_shoes";
        else if (slot === "hair" && avatar.hairId === itemId) avatar.hairId = "default_hair";
        else if (slot === "hat" && avatar.hatId === itemId) avatar.hatId = null;
        else if (slot === "accessory") avatar.accessoryIds = avatar.accessoryIds.filter((a) => a !== itemId);
      }
    }
    await adapter.saveDb(db);
  },

  // --- avatar ---------------------------------------------------------------

  async getAvatar(userId: string): Promise<AvatarConfig> {
    const db = await adapter.getDb();
    return clone(db.avatars[userId] ?? defaultSeedAvatar());
  },

  async updateAvatar(userId: string, patch: Partial<AvatarConfig>): Promise<AvatarConfig> {
    const db = await adapter.getDb();
    db.avatars[userId] = { ...(db.avatars[userId] ?? defaultSeedAvatar()), ...patch };
    await adapter.saveDb(db);
    return clone(db.avatars[userId]);
  },

  // --- social ---------------------------------------------------------------

  async getFriends(userId: string): Promise<{ user: User; friendship: Friendship }[]> {
    const db = await adapter.getDb();
    const pairs = db.friends
      .filter((f) => (f.userA === userId || f.userB === userId) && f.status === "accepted")
      .map((f) => {
        const otherId = f.userA === userId ? f.userB : f.userA;
        const other = db.users.find((u) => u.id === otherId);
        return other ? { user: { ...other, passwordHash: undefined }, friendship: f } : null;
      })
      .filter(Boolean) as { user: User; friendship: Friendship }[];
    return clone(pairs);
  },

  async getPendingFriendRequests(userId: string): Promise<{ user: User; friendship: Friendship }[]> {
    const db = await adapter.getDb();
    return clone(
      db.friends
        .filter((f) => f.userB === userId && f.status === "pending")
        .map((f) => {
          const other = db.users.find((u) => u.id === f.userA);
          return other ? { user: { ...other, passwordHash: undefined }, friendship: f } : null;
        })
        .filter(Boolean) as { user: User; friendship: Friendship }[],
    );
  },

  async sendFriendRequest(fromId: string, toUserId: string): Promise<void> {
    const db = await adapter.getDb();
    const exists = db.friends.find((f) => (f.userA === fromId && f.userB === toUserId) || (f.userA === toUserId && f.userB === fromId));
    if (exists) throw new Error("Already friends or request pending.");
    db.friends.push({ id: uid("f"), userA: fromId, userB: toUserId, status: "pending", requestedBy: fromId, since: new Date().toISOString() });
    db.notifications.unshift({
      id: uid("n"),
      userId: toUserId,
      type: "friend_request",
      title: "New friend request",
      body: `${db.users.find((u) => u.id === fromId)?.displayName ?? "Someone"} sent you a friend request.`,
      createdAt: new Date().toISOString(),
      read: false,
      actorId: fromId,
      link: "/friends",
    });
    await adapter.saveDb(db);
  },

  async respondFriendRequest(userId: string, friendshipId: string, accept: boolean): Promise<void> {
    const db = await adapter.getDb();
    const f = db.friends.find((x) => x.id === friendshipId);
    if (!f) throw new Error("Request not found.");
    if (accept) {
      f.status = "accepted";
      const a = db.users.find((u) => u.id === f.userA);
      const b = db.users.find((u) => u.id === f.userB);
      if (a) a.friendsCount += 1;
      if (b) b.friendsCount += 1;
      db.notifications.unshift({
        id: uid("n"),
        userId: f.requestedBy,
        type: "friend_accepted",
        title: "Friend request accepted",
        body: `${db.users.find((u) => u.id === userId)?.displayName ?? "Someone"} accepted your friend request.`,
        createdAt: new Date().toISOString(),
        read: false,
        actorId: userId,
        link: "/friends",
      });
    } else {
      db.friends = db.friends.filter((x) => x.id !== friendshipId);
    }
    await adapter.saveDb(db);
  },

  async removeFriend(userId: string, friendUserId: string): Promise<void> {
    const db = await adapter.getDb();
    db.friends = db.friends.filter(
      (f) => !((f.userA === userId && f.userB === friendUserId) || (f.userA === friendUserId && f.userB === userId)),
    );
    await adapter.saveDb(db);
  },

  async isFollowing(followerId: string, followingId: string): Promise<boolean> {
    const db = await adapter.getDb();
    return db.follows.some((f) => f.followerId === followerId && f.followingId === followingId);
  },

  async toggleFollow(followerId: string, followingId: string): Promise<boolean> {
    const db = await adapter.getDb();
    const idx = db.follows.findIndex((f) => f.followerId === followerId && f.followingId === followingId);
    let following: boolean;
    if (idx >= 0) {
      db.follows.splice(idx, 1);
      following = false;
    } else {
      db.follows.push({ id: uid("fl"), followerId, followingId, since: new Date().toISOString() });
      following = true;
    }
    const target = db.users.find((u) => u.id === followingId);
    if (target) target.followersCount = Math.max(0, target.followersCount + (following ? 1 : -1));
    await adapter.saveDb(db);
    return following;
  },

  async getFollowers(userId: string): Promise<Follow[]> {
    const db = await adapter.getDb();
    return clone(db.follows.filter((f) => f.followingId === userId));
  },

  async getFollowing(userId: string): Promise<Follow[]> {
    const db = await adapter.getDb();
    return clone(db.follows.filter((f) => f.followerId === userId));
  },

  // --- notifications --------------------------------------------------------

  async getNotifications(userId: string): Promise<Notification[]> {
    const db = await adapter.getDb();
    return clone(db.notifications.filter((n) => n.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  },

  async markNotificationRead(userId: string, id: string): Promise<void> {
    const db = await adapter.getDb();
    const n = db.notifications.find((x) => x.id === id && x.userId === userId);
    if (n) n.read = true;
    await adapter.saveDb(db);
  },

  async markAllNotificationsRead(userId: string): Promise<void> {
    const db = await adapter.getDb();
    db.notifications.forEach((n) => {
      if (n.userId === userId) n.read = true;
    });
    await adapter.saveDb(db);
  },

  // --- reports / admin ------------------------------------------------------

  async submitReport(reporterId: string, targetType: ReportTarget, targetId: string, reason: string, details: string): Promise<void> {
    const db = await adapter.getDb();
    db.reports.push({ id: uid("r"), reporterId, targetType, targetId, reason, details, status: "pending", createdAt: new Date().toISOString() });
    await adapter.saveDb(db);
  },

  async getReports(): Promise<Report[]> {
    const db = await adapter.getDb();
    return clone(db.reports);
  },

  async setReportStatus(reportId: string, status: ReportStatus): Promise<void> {
    const db = await adapter.getDb();
    const r = db.reports.find((x) => x.id === reportId);
    if (r) r.status = status;
    await adapter.saveDb(db);
  },

  async getAdminStats() {
    const db = await adapter.getDb();
    const totalPixos = Object.values(db.wallets).reduce((a, b) => a + b, 0);
    return {
      users: db.users.length,
      experiences: db.experiences.length,
      items: db.items.length,
      reports: db.reports.length,
      pendingReports: db.reports.filter((r) => r.status === "pending" || r.status === "reviewing").length,
      totalPixos,
      transactions: db.pixosTransactions.length,
    };
  },

  // --- creator hub / studio -------------------------------------------------

  async getProjects(ownerId: string): Promise<StudioProject[]> {
    const db = await adapter.getDb();
    return clone(db.projects.filter((p) => p.ownerId === ownerId));
  },

  async getProject(id: string): Promise<StudioProject | null> {
    const db = await adapter.getDb();
    const p = db.projects.find((x) => x.id === id);
    return p ? clone(p) : null;
  },

  async createProject(ownerId: string, name: string): Promise<StudioProject> {
    const db = await adapter.getDb();
    const project: StudioProject = {
      id: uid("p"),
      ownerId,
      name,
      description: "",
      visibility: "draft",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      scene: [
        { id: uid("n"), name: "Spawn", kind: "spawn", parentId: null, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], color: "#00d4ff" },
        { id: uid("n"), name: "Ground", kind: "plane", parentId: null, position: [0, -0.5, 0], rotation: [0, 0, 0], scale: [16, 1, 16], color: "#1a1a2b" },
        { id: uid("n"), name: "Sun", kind: "light", parentId: null, position: [8, 10, 4], rotation: [0, 0, 0], scale: [1, 1, 1], color: "#ffffff", props: { intensity: 1.1 } },
      ],
    };
    db.projects.push(project);
    await adapter.saveDb(db);
    return clone(project);
  },

  async saveProject(project: StudioProject): Promise<StudioProject> {
    const db = await adapter.getDb();
    const idx = db.projects.findIndex((p) => p.id === project.id);
    const next = { ...project, updatedAt: new Date().toISOString() };
    if (idx >= 0) db.projects[idx] = next;
    else db.projects.push(next);
    await adapter.saveDb(db);
    return clone(next);
  },

  async deleteProject(id: string): Promise<void> {
    const db = await adapter.getDb();
    db.projects = db.projects.filter((p) => p.id !== id);
    await adapter.saveDb(db);
  },

  async publishProject(
    projectId: string,
    meta: {
      name: string;
      description: string;
      category: string;
      ageRating: string;
      visibility: "public" | "private";
      maxPlayers: number;
      thumbnail?: ThumbnailSpec;
      developerProducts?: { id: string; name: string; price: number; description: string }[];
    },
  ): Promise<StudioProject> {
    const db = await adapter.getDb();
    const project = db.projects.find((p) => p.id === projectId);
    if (!project) throw new Error("Project not found.");
    project.name = meta.name;
    project.description = meta.description;
    project.visibility = meta.visibility === "public" ? "under_review" : "private";
    project.thumbnail = meta.thumbnail;
    project.developerProducts = meta.developerProducts;
    project.updatedAt = new Date().toISOString();

    // Detect the engine world from placed game systems so PLAY launches the
    // right demo.
    const hasObby = project.scene.some((n) => n.props?.system === "obby" || n.props?.system === "rounds");
    const world = hasObby ? "obby" : "urbania";
    const thumb = meta.thumbnail ?? { from: "#1b1035", to: "#7c5cff", icon: "🎮", flavor: "obby" };
    const passes: GamePass[] = (meta.developerProducts ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      price: Math.max(0, Math.floor(p.price)),
      icon: "🛒",
    }));

    const slug = slugify(meta.name) || project.id;
    const existing = db.experiences.find((e) => e.slug === slug || e.name.toLowerCase() === meta.name.toLowerCase());
    if (existing) {
      existing.name = meta.name;
      existing.description = meta.description;
      existing.category = meta.category || existing.category;
      existing.ageRating = meta.ageRating || existing.ageRating;
      existing.maxPlayers = meta.maxPlayers;
      existing.thumbnail = thumb;
      existing.visibility = meta.visibility === "public" ? "public" : "private";
      existing.world = world;
      existing.playable = true;
      existing.passes = passes.length ? passes : existing.passes;
      existing.projectId = project.id;
      existing.version = bumpVersion(existing.version);
      existing.updates.unshift({
        id: uid("up"),
        version: existing.version,
        date: new Date().toISOString(),
        notes: "Updated from PIXO Studio.",
      });
    } else {
      db.experiences.unshift({
        id: uid("e"),
        slug,
        name: meta.name,
        description: meta.description,
        creatorId: project.ownerId,
        category: meta.category || "Adventure",
        genre: world === "obby" ? "Platformer" : "Exploration",
        thumbnail: thumb,
        currentPlayers: 0,
        maxPlayers: meta.maxPlayers,
        likes: 0,
        dislikes: 0,
        favorites: 0,
        visits: 0,
        publishedAt: new Date().toISOString(),
        version: "1.0.0",
        ageRating: meta.ageRating || "Everyone",
        visibility: meta.visibility === "public" ? "public" : "private",
        tags: [meta.category.toLowerCase(), "studio", "pixo"],
        playable: true,
        world,
        servers: [],
        updates: [],
        storeItems: [],
        passes,
        projectId: project.id,
      });
    }
    await adapter.saveDb(db);
    return clone(project);
  },

  // --- achievements ---------------------------------------------------------

  async getAchievements(userId: string) {
    const db = await adapter.getDb();
    return clone(db.achievements[userId] ?? []);
  },

  /** Award a badge/achievement to a user (idempotent). */
  async awardAchievement(userId: string, achievementId: string) {
    const db = await adapter.getDb();
    let list = db.achievements[userId];
    if (!list) {
      // If the user has no list yet, seed it from the demo user's set so
      // every badge can be earned.
      list = clone(buildSeedDatabase().achievements.u_nova ?? []);
      db.achievements[userId] = list;
    }
    const badge = list.find((a) => a.id === achievementId);
    if (badge && !badge.awarded) {
      badge.awarded = true;
      db.notifications.unshift({
        id: uid("n"),
        userId,
        type: "system",
        title: "Badge unlocked",
        body: `${badge.icon} ${badge.name} — ${badge.description}`,
        createdAt: new Date().toISOString(),
        read: false,
        link: "/notifications",
      });
      await adapter.saveDb(db);
      return clone(badge);
    }
    return badge ? clone(badge) : null;
  },

  // --- game passes / developer products -------------------------------------

  async getOwnedPasses(userId: string): Promise<string[]> {
    const db = await adapter.getDb();
    return clone(db.ownedPasses[userId] ?? []);
  },

  async buyGamePass(userId: string, experienceId: string, passId: string): Promise<{ balance: number; passId: string }> {
    const db = await adapter.getDb();
    const exp = db.experiences.find((e) => e.id === experienceId);
    if (!exp) throw new Error("Experience not found.");
    const pass = exp.passes.find((p) => p.id === passId);
    if (!pass) throw new Error("Game pass not found.");
    const owned = db.ownedPasses[userId] ?? [];
    if (owned.includes(passId)) throw new Error("You already own this pass.");
    const balance = db.wallets[userId] ?? 0;
    if (balance < pass.price) throw new Error("Not enough Pixos.");
    db.wallets[userId] = balance - pass.price;
    db.ownedPasses[userId] = [...owned, passId];
    db.pixosTransactions.push({
      id: uid("t"),
      userId,
      amount: -pass.price,
      kind: "game_pass",
      description: `Game Pass — ${pass.name} (${exp.name})`,
      createdAt: new Date().toISOString(),
    });
    // Simulated creator revenue split (70/30) on passes.
    const revenue = Math.floor(pass.price * 0.7);
    if (revenue > 0 && exp.creatorId !== userId) {
      db.wallets[exp.creatorId] = (db.wallets[exp.creatorId] ?? 0) + revenue;
      db.creatorRevenues.push({
        id: uid("cr"),
        creatorId: exp.creatorId,
        amount: revenue,
        source: `Pass sale — ${pass.name}`,
        createdAt: new Date().toISOString(),
      });
    }
    await adapter.saveDb(db);
    return { balance: db.wallets[userId], passId };
  },

  async getCreatorRevenues(creatorId: string) {
    const db = await adapter.getDb();
    return clone(db.creatorRevenues.filter((r) => r.creatorId === creatorId));
  },

  // --- search ---------------------------------------------------------------

  async search(query: string) {
    const db = await adapter.getDb();
    const q = query.trim().toLowerCase();
    if (!q) return { experiences: [], users: [], items: [] };
    return {
      experiences: db.experiences.filter((e) => e.name.toLowerCase().includes(q) || e.tags.some((t) => t.includes(q))),
      users: db.users.filter((u) => u.username.toLowerCase().includes(q) || u.displayName.toLowerCase().includes(q)).map((u) => ({ ...u, passwordHash: undefined })),
      items: db.items.filter((i) => i.name.toLowerCase().includes(q)),
    };
  },

  async resetDemo(): Promise<void> {
    const db = buildSeedDatabase();
    await adapter.saveDb(db);
  },
};

function defaultSeedAvatar(): AvatarConfig {
  return { ...(buildSeedDatabase().avatars.u_nova as AvatarConfig) };
}
