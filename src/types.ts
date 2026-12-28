export type UserRole = "user" | "admin";
export type UserStatus = "active" | "disabled";
export type SessionStatus = "active" | "revoked" | "expired";

export type DirectoryUser = {
  email: string;
  userId: string;
  role: UserRole;
  status: UserStatus;
  createdAt: number;
};

export type HostnameRecord = {
  hostname: string;
  institutionId: string;
  sessionId: string;
  userId: string;
};

export type UserProfile = {
  userId: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: number;
};

export type AuthSessionRecord = {
  tokenHash: string;
  expiresAt: number;
};

export type SessionIndexEntry = {
  sessionId: string;
  institutionId: string;
  status: SessionStatus;
  createdAt: number;
  expiresAt: number;
};

export type BaitSessionMeta = {
  sessionId: string;
  userId: string;
  institutionId: string;
  hostname: string;
  status: SessionStatus;
  createdAt: number;
  expiresAt: number;
  unlockConsumed: boolean;
};

export type LedgerMember = {
  displayName: string;
  memberNumber: string;
};

export type LedgerAccount = {
  accountId: string;
  kind: string;
  nickname: string;
  balanceCents: number;
};

export type LedgerTransaction = {
  txId: string;
  accountId: string;
  postedAt: number;
  description: string;
  amountCents: number;
  balanceAfterCents: number;
};

export type BaitLedger = {
  member: LedgerMember;
  accounts: LedgerAccount[];
  transactions: LedgerTransaction[];
};

export type SeedLedger = BaitLedger;

export type AppEnv = Env & {
  ADMIN_BOOTSTRAP_EMAIL?: string;
  ADMIN_BOOTSTRAP_PASSWORD?: string;
};
