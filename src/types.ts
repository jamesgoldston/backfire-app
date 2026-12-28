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
  bankUsername: string;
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

export type TimelineKind =
  | "session_created"
  | "credentials_updated"
  | "portal_login"
  | "ledger_edit"
  | "persona_edit"
  | "evidence_added"
  | "number_assigned"
  | "machine_requested"
  | "session_expired"
  | "session_revoked";

export type InviteStatus = "unused" | "used" | "revoked";

export type InviteRecord = {
  inviteId: string;
  codePrefix: string;
  status: InviteStatus;
  createdAt: number;
  createdBy: string;
  usedAt: number | null;
  usedByEmail: string | null;
  note: string;
};

export type AuditEvent = {
  eventId: string;
  createdAt: number;
  actorUserId: string;
  actorEmail: string;
  action: string;
  target: string;
  detail: string;
};

export type SessionPersona = {
  displayName: string;
  address: string;
  occupation: string;
  memberNumber: string;
  phoneAlias: string;
};

export type BaitDocumentKind = "welcome" | "statement" | "invoice" | "shipping";

export type BaitDocumentItem = {
  kind: BaitDocumentKind;
  title: string;
  filename: string;
  contentType: "application/pdf";
  fictional: true;
};

export type EvidenceKind = "upload" | "portal_event";

export type PortalEventKind =
  | "login"
  | "login_failed"
  | "page_view"
  | "transfer_failed"
  | "logout";

export type EvidenceItem = {
  evidenceId: string;
  kind: EvidenceKind;
  createdAt: number;
  contentType: string;
  byteSize: number;
  filename: string;
  summary: string;
};

export type PortalEvent = {
  eventId: string;
  createdAt: number;
  kind: PortalEventKind;
  path: string;
  summary: string;
};

export type SessionNote = {
  noteId: string;
  createdAt: number;
  body: string;
};

export type TimelineEvent = {
  eventId: string;
  createdAt: number;
  kind: TimelineKind;
  summary: string;
};

export type SessionToolStatus = "attached" | "revoked" | "not_setup";

export type SessionTool = {
  toolId: string;
  kind: string;
  status: SessionToolStatus;
  config: Record<string, unknown>;
};

export type ToolAvailability = "available" | "unavailable";

export type BaitToolCatalogItem = {
  id: string;
  name: string;
  summary: string;
  availability: ToolAvailability;
};

export type SeedLedger = BaitLedger;

export type OwnedPhoneNumber = {
  numberId: string;
  e164: string;
  displayNumber: string;
  status: "assigned" | "released";
  sessionId: string | null;
  createdAt: number;
};

export type SmsDirection = "outbound" | "inbound";

export type SmsMessageStatus = "blocked" | "queued" | "sent" | "received" | "failed";

export type SmsMessage = {
  messageId: string;
  createdAt: number;
  direction: SmsDirection;
  fromNumber: string;
  toNumber: string;
  body: string;
  status: SmsMessageStatus;
};

export type NumberProviderStatus = {
  connected: boolean;
  providerId: string | null;
  message: string;
};

export type AppEnv = Env & {
  ASSETS?: R2Bucket;
  BULKVS_API_USERNAME?: string;
  BULKVS_API_PASSWORD?: string;
  BULKVS_API_KEY?: string;
  LIVEKIT_API_KEY?: string;
  LIVEKIT_API_SECRET?: string;
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  NUMBER_PROVIDER?: string;
};
