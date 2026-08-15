// ---------------------------------------------------------------------------
// PIXO core domain types.
// These mirror the database schema (section 17) and are shared between the
// client and the (future) server. Keep them serializable.
// ---------------------------------------------------------------------------

export type ID = string;

export type ExperienceVisibility = "public" | "private" | "draft" | "under_review";

export type ItemCategory =
  | "clothing"
  | "accessories"
  | "avatar"
  | "animations"
  | "emotes"
  | "gear"
  | "game_assets";

export type ItemSlot =
  | "shirt"
  | "pants"
  | "shoes"
  | "hair"
  | "hat"
  | "face"
  | "accessory"
  | "animation"
  | "emote"
  | "gear";

export type NotificationType =
  | "friend_request"
  | "friend_accepted"
  | "experience_update"
  | "marketplace_purchase"
  | "creator_revenue"
  | "system";

export type ReportTarget = "user" | "experience" | "item" | "chat";
export type ReportStatus = "pending" | "reviewing" | "resolved" | "rejected";

export type TransactionKind =
  | "daily_reward"
  | "marketplace_purchase"
  | "marketplace_sale"
  | "creator_revenue"
  | "game_pass"
  | "pixos_purchase"
  | "refund"
  | "system";

export interface User {
  id: ID;
  username: string;
  displayName: string;
  email: string;
  bio: string;
  joinDate: string;
  isCreator: boolean;
  isAdmin: boolean;
  followersCount: number;
  followingCount: number;
  friendsCount: number;
  status: "online" | "offline" | "playing";
  currentlyPlaying?: string;
  // NEVER store passwords in the frontend in production. The local adapter
  // keeps a salted hash only for the demo. A real backend never ships secrets.
  passwordHash?: string;
}

export interface AvatarConfig {
  skinColor: string;
  headShape: "round" | "blocky" | "slim";
  hairId: ID;
  hairColor: string;
  faceId: ID;
  shirtId: ID;
  pantsId: ID;
  shoesId: ID;
  hatId: ID | null;
  accessoryIds: ID[];
  animationId: ID;
  emoteId: ID;
}

export interface Profile {
  userId: ID;
  badges: string[];
  joinDate: string;
  favoriteExperiences: ID[];
  featuredItemIds: ID[];
}

export interface Item {
  id: ID;
  name: string;
  description: string;
  category: ItemCategory;
  slot: ItemSlot;
  price: number; // Pixos
  creatorId: ID;
  likes: number;
  sales: number;
  createdAt: string;
  // Styling hints for the procedural 3D/2D renderer.
  style: {
    color: string;
    accent: string;
    icon: string;
    rarity: "common" | "limited";
    /** Optional data-URL texture for custom clothing designs. */
    texture?: string;
  };
}

export interface InventoryItem {
  itemId: ID;
  acquiredAt: string;
  equipped: boolean;
}

export interface Experience {
  id: ID;
  slug: string;
  name: string;
  description: string;
  creatorId: ID;
  category: string;
  thumbnail: ThumbnailSpec;
  currentPlayers: number;
  maxPlayers: number;
  likes: number;
  dislikes: number;
  favorites: number;
  visits: number;
  publishedAt: string;
  version: string;
  ageRating: string;
  visibility: ExperienceVisibility;
  tags: string[];
  genre: string;
  // Playable WebGL demo?
  playable: boolean;
  // Which engine world to boot.
  world?: "urbania" | "arena" | "obby";
  servers: ExperienceServer[];
  updates: ExperienceUpdate[];
  storeItems: ID[];
  passes: GamePass[];
  /** Back-reference to the Studio project it was published from. */
  projectId?: ID;
}

export interface GamePass {
  id: ID;
  name: string;
  description: string;
  price: number; // Pixos
  icon: string;
}

export interface ThumbnailSpec {
  from: string;
  to: string;
  icon: string;
  // Optional accent geometry flavour used by the procedural thumbnail.
  flavor?: "city" | "racing" | "arena" | "island" | "zombie" | "obby" | "pets";
}

export interface ExperienceServer {
  id: ID;
  name: string;
  region: string;
  players: number;
  maxPlayers: number;
  ping: number;
}

export interface ExperienceUpdate {
  id: ID;
  version: string;
  date: string;
  notes: string;
}

export interface Friendship {
  id: ID;
  userA: ID;
  userB: ID;
  status: "pending" | "accepted";
  requestedBy: ID;
  since: string;
}

export interface Follow {
  id: ID;
  followerId: ID;
  followingId: ID;
  since: string;
}

export interface Notification {
  id: ID;
  userId: ID;
  type: NotificationType;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  actorId?: ID;
  link?: string;
}

export interface PixosTransaction {
  id: ID;
  userId: ID;
  amount: number; // + / -
  kind: TransactionKind;
  description: string;
  createdAt: string;
}

export interface Wallet {
  userId: ID;
  balance: number;
}

export interface CreatorRevenue {
  id: ID;
  creatorId: ID;
  amount: number;
  source: string;
  createdAt: string;
}

export interface Report {
  id: ID;
  reporterId: ID;
  targetType: ReportTarget;
  targetId: ID;
  reason: string;
  details: string;
  status: ReportStatus;
  createdAt: string;
}

export interface Achievement {
  id: ID;
  name: string;
  description: string;
  icon: string;
  awarded: boolean;
}

// ---------------------------------------------------------------------------
// PIXO Studio
// ---------------------------------------------------------------------------

export interface StudioProject {
  id: ID;
  ownerId: ID;
  name: string;
  description: string;
  visibility: ExperienceVisibility;
  createdAt: string;
  updatedAt: string;
  scene: SceneNode[];
  /** Optional game script authored with the AI assistant / script editor. */
  script?: string;
  /** Configured storefront thumbnail (set when publishing). */
  thumbnail?: ThumbnailSpec;
  /** Developer products configured for this experience. */
  developerProducts?: { id: ID; name: string; price: number; description: string }[];
}

export type StudioPrimitive = "cube" | "sphere" | "cylinder" | "plane" | "spawn" | "light" | "camera" | "terrain" | "model";

export interface SceneNode {
  id: ID;
  name: string;
  kind: StudioPrimitive;
  parentId: ID | null;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  color: string;
  // Extra per-kind data.
  props?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Database shape (the whole persisted graph for the local adapter).
// ---------------------------------------------------------------------------

export interface Database {
  users: User[];
  avatars: Record<ID, AvatarConfig>;
  profiles: Profile[];
  items: Item[];
  inventory: Record<ID, InventoryItem[]>; // userId -> items
  experiences: Experience[];
  friends: Friendship[];
  follows: Follow[];
  notifications: Notification[];
  wallets: Record<ID, number>;
  pixosTransactions: PixosTransaction[];
  creatorRevenues: CreatorRevenue[];
  reports: Report[];
  achievements: Record<ID, Achievement[]>;
  projects: StudioProject[];
  ownedPasses: Record<ID, ID[]>;
  sessionUserId: ID | null;
}
