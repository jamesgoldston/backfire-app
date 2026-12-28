import { DurableObject } from "cloudflare:workers";
import { hashToken, randomToken, tokensMatch, verifyPassword } from "./crypto";
import { BAIT_MACHINE_TOOL_ID, FAKE_INSTITUTION_TOOL_ID, PHONE_LINE_TOOL_ID } from "./tools";
import type {
  BaitLedger,
  BaitSessionMeta,
  EvidenceItem,
  EvidenceKind,
  LedgerAccount,
  LedgerMember,
  LedgerTransaction,
  PortalEvent,
  PortalEventKind,
  SeedLedger,
  SessionNote,
  SessionPersona,
  SessionStatus,
  SessionTool,
  SessionToolStatus,
  SmsDirection,
  SmsMessage,
  SmsMessageStatus,
  TimelineEvent,
  TimelineKind,
} from "./types";
import { seedSessionPersona } from "./persona";

type MetaRow = {
  session_id: string;
  user_id: string;
  institution_id: string;
  hostname: string;
  portal_token_hash: string;
  unlock_token_hash: string;
  unlock_consumed: number;
  bank_username: string;
  bank_password: string;
  bank_password_hash: string;
  status: SessionStatus;
  created_at: number;
  expires_at: number;
};

type MemberRow = {
  display_name: string;
  member_number: string;
};

type AccountRow = {
  account_id: string;
  kind: string;
  nickname: string;
  balance_cents: number;
};

type TransactionRow = {
  tx_id: string;
  account_id: string;
  posted_at: number;
  description: string;
  amount_cents: number;
  balance_after_cents: number;
};

type NoteRow = {
  note_id: string;
  created_at: number;
  body: string;
};

type TimelineRow = {
  event_id: string;
  created_at: number;
  kind: TimelineKind;
  summary: string;
};

type ToolRow = {
  tool_id: string;
  kind: string;
  status: SessionToolStatus;
  config_json: string;
};

type EvidenceRow = {
  evidence_id: string;
  kind: EvidenceKind;
  r2_key: string;
  created_at: number;
  content_type: string;
  byte_size: number;
  filename: string;
  summary: string;
};

type PortalEventRow = {
  event_id: string;
  created_at: number;
  kind: PortalEventKind;
  path: string;
  summary: string;
};

type PersonaRow = {
  display_name: string;
  address: string;
  occupation: string;
  member_number: string;
  phone_alias: string;
};

type SmsRow = {
  message_id: string;
  created_at: number;
  direction: SmsDirection;
  from_number: string;
  to_number: string;
  body: string;
  status: SmsMessageStatus;
};

export type StoredEvidence = EvidenceItem & { r2Key: string };

function mapMeta(row: MetaRow): BaitSessionMeta {
  const expired = row.status === "active" && row.expires_at <= Date.now();
  return {
    sessionId: row.session_id,
    userId: row.user_id,
    institutionId: row.institution_id,
    hostname: row.hostname,
    status: expired ? "expired" : row.status,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    bankUsername: row.bank_username ?? "",
  };
}

export class BaitSession extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS meta (
          session_id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          institution_id TEXT NOT NULL,
          hostname TEXT NOT NULL,
          portal_token_hash TEXT NOT NULL,
          unlock_token_hash TEXT NOT NULL,
          unlock_consumed INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          expires_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS member (
          display_name TEXT NOT NULL,
          member_number TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS accounts (
          account_id TEXT PRIMARY KEY,
          kind TEXT NOT NULL,
          nickname TEXT NOT NULL,
          balance_cents INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS transactions (
          tx_id TEXT PRIMARY KEY,
          account_id TEXT NOT NULL,
          posted_at INTEGER NOT NULL,
          description TEXT NOT NULL,
          amount_cents INTEGER NOT NULL,
          balance_after_cents INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS portal_ui (
          signed_in INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS notes (
          note_id TEXT PRIMARY KEY,
          created_at INTEGER NOT NULL,
          body TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS timeline (
          event_id TEXT PRIMARY KEY,
          created_at INTEGER NOT NULL,
          kind TEXT NOT NULL,
          summary TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS tools (
          tool_id TEXT PRIMARY KEY,
          kind TEXT NOT NULL,
          status TEXT NOT NULL,
          config_json TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS evidence_index (
          evidence_id TEXT PRIMARY KEY,
          kind TEXT NOT NULL,
          r2_key TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          content_type TEXT NOT NULL,
          byte_size INTEGER NOT NULL,
          filename TEXT NOT NULL,
          summary TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS portal_events (
          event_id TEXT PRIMARY KEY,
          created_at INTEGER NOT NULL,
          kind TEXT NOT NULL,
          path TEXT NOT NULL,
          summary TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS persona (
          display_name TEXT NOT NULL,
          address TEXT NOT NULL,
          occupation TEXT NOT NULL,
          member_number TEXT NOT NULL,
          phone_alias TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sms_messages (
          message_id TEXT PRIMARY KEY,
          created_at INTEGER NOT NULL,
          direction TEXT NOT NULL,
          from_number TEXT NOT NULL,
          to_number TEXT NOT NULL,
          body TEXT NOT NULL,
          status TEXT NOT NULL
        );
      `);
      this.ensureCredentialColumns();
    });
  }

  private ensureCredentialColumns(): void {
    const columns = this.ctx.storage.sql
      .exec<{ name: string }>("PRAGMA table_info(meta)")
      .toArray()
      .map((column) => column.name);
    if (!columns.includes("bank_username")) {
      this.ctx.storage.sql.exec("ALTER TABLE meta ADD COLUMN bank_username TEXT NOT NULL DEFAULT ''");
    }
    if (!columns.includes("bank_password")) {
      this.ctx.storage.sql.exec("ALTER TABLE meta ADD COLUMN bank_password TEXT NOT NULL DEFAULT ''");
    }
    if (!columns.includes("bank_password_hash")) {
      this.ctx.storage.sql.exec("ALTER TABLE meta ADD COLUMN bank_password_hash TEXT NOT NULL DEFAULT ''");
    }
  }

  private readMetaRow(): MetaRow | null {
    return (
      this.ctx.storage.sql
        .exec<MetaRow>(
          `SELECT session_id, user_id, institution_id, hostname, portal_token_hash, unlock_token_hash,
                  unlock_consumed, bank_username, bank_password, bank_password_hash, status, created_at, expires_at
           FROM meta LIMIT 1`,
        )
        .toArray()[0] ?? null
    );
  }

  private expireIfNeeded(row: MetaRow): MetaRow {
    if (row.status === "active" && row.expires_at <= Date.now()) {
      this.ctx.storage.sql.exec("UPDATE meta SET status = 'expired' WHERE session_id = ?", row.session_id);
      this.ctx.storage.sql.exec("UPDATE tools SET status = 'revoked'");
      const expiredCount =
        this.ctx.storage.sql
          .exec<{ n: number }>("SELECT COUNT(*) AS n FROM timeline WHERE kind = 'session_expired'")
          .toArray()[0]?.n ?? 0;
      if (expiredCount === 0) {
        this.appendTimeline("session_expired", "Session expired");
      }
      return { ...row, status: "expired" };
    }
    return row;
  }

  private parseToolConfig(raw: string): Record<string, unknown> {
    try {
      const value: unknown = JSON.parse(raw);
      if (value && typeof value === "object" && !Array.isArray(value)) {
        return value as Record<string, unknown>;
      }
    } catch {
      // Keep a broken config from hiding the rest of the workspace.
    }
    return {};
  }

  private appendTimeline(kind: TimelineKind, summary: string, createdAt = Date.now()): void {
    this.ctx.storage.sql.exec(
      "INSERT INTO timeline (event_id, created_at, kind, summary) VALUES (?, ?, ?, ?)",
      crypto.randomUUID(),
      createdAt,
      kind,
      summary,
    );
  }

  private attachInstitutionTool(institutionId: string, hostname: string, status: SessionToolStatus): void {
    this.ctx.storage.sql.exec(
      `INSERT OR REPLACE INTO tools (tool_id, kind, status, config_json)
       VALUES (?, ?, ?, ?)`,
      FAKE_INSTITUTION_TOOL_ID,
      FAKE_INSTITUTION_TOOL_ID,
      status,
      JSON.stringify({ institutionId, hostname }),
    );
  }

  private attachMachineTool(status: SessionToolStatus): void {
    this.ctx.storage.sql.exec(
      `INSERT OR REPLACE INTO tools (tool_id, kind, status, config_json)
       VALUES (?, ?, ?, ?)`,
      BAIT_MACHINE_TOOL_ID,
      BAIT_MACHINE_TOOL_ID,
      status,
      JSON.stringify({
        requested: true,
        running: false,
        setup: "not_configured",
        summary: "Windows bait machine is not set up. No machine is running.",
      }),
    );
  }

  private attachPhoneTool(
    numberId: string,
    e164: string,
    displayNumber: string,
    status: SessionToolStatus,
  ): void {
    this.ctx.storage.sql.exec(
      `INSERT OR REPLACE INTO tools (tool_id, kind, status, config_json)
       VALUES (?, ?, ?, ?)`,
      PHONE_LINE_TOOL_ID,
      PHONE_LINE_TOOL_ID,
      status,
      JSON.stringify({ numberId, e164, displayNumber }),
    );
  }

  private ensureWorkspace(row: MetaRow): void {
    const toolCount =
      this.ctx.storage.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM tools").toArray()[0]?.n ?? 0;
    if (toolCount === 0) {
      this.attachInstitutionTool(
        row.institution_id,
        row.hostname,
        row.status === "revoked" || row.status === "expired" ? "revoked" : "attached",
      );
    }
    const createdCount =
      this.ctx.storage.sql
        .exec<{ n: number }>("SELECT COUNT(*) AS n FROM timeline WHERE kind = 'session_created'")
        .toArray()[0]?.n ?? 0;
    if (createdCount === 0) {
      this.appendTimeline("session_created", "Session created", row.created_at);
    }
    if (row.status === "revoked") {
      const revokedCount =
        this.ctx.storage.sql
          .exec<{ n: number }>("SELECT COUNT(*) AS n FROM timeline WHERE kind = 'session_revoked'")
          .toArray()[0]?.n ?? 0;
      if (revokedCount === 0) {
        this.appendTimeline("session_revoked", "Session revoked");
      }
      this.ctx.storage.sql.exec("UPDATE tools SET status = 'revoked'");
    }
    if (row.status === "expired") {
      this.ctx.storage.sql.exec("UPDATE tools SET status = 'revoked'");
    }
  }

  async create(input: {
    sessionId: string;
    userId: string;
    institutionId: string;
    hostname: string;
    portalTokenHash: string;
    bankUsername: string;
    bankPassword: string;
    bankPasswordHash: string;
    createdAt: number;
    expiresAt: number;
    ledger: SeedLedger;
    persona?: SessionPersona;
    useMachine?: boolean;
    phoneNumber?: { numberId: string; e164: string; displayNumber: string };
  }): Promise<BaitSessionMeta> {
    this.ctx.storage.sql.exec(
      `INSERT INTO meta (
         session_id, user_id, institution_id, hostname, portal_token_hash, unlock_token_hash,
         unlock_consumed, bank_username, bank_password, bank_password_hash, status, created_at, expires_at
       ) VALUES (?, ?, ?, ?, ?, '', 1, ?, ?, ?, 'active', ?, ?)`,
      input.sessionId,
      input.userId,
      input.institutionId,
      input.hostname,
      input.portalTokenHash,
      input.bankUsername,
      input.bankPassword,
      input.bankPasswordHash,
      input.createdAt,
      input.expiresAt,
    );
    this.ctx.storage.sql.exec(
      "INSERT INTO member (display_name, member_number) VALUES (?, ?)",
      input.ledger.member.displayName,
      input.ledger.member.memberNumber,
    );
    for (const account of input.ledger.accounts) {
      this.ctx.storage.sql.exec(
        "INSERT INTO accounts (account_id, kind, nickname, balance_cents) VALUES (?, ?, ?, ?)",
        account.accountId,
        account.kind,
        account.nickname,
        account.balanceCents,
      );
    }
    for (const tx of input.ledger.transactions) {
      this.ctx.storage.sql.exec(
        `INSERT INTO transactions (tx_id, account_id, posted_at, description, amount_cents, balance_after_cents)
         VALUES (?, ?, ?, ?, ?, ?)`,
        tx.txId,
        tx.accountId,
        tx.postedAt,
        tx.description,
        tx.amountCents,
        tx.balanceAfterCents,
      );
    }
    const persona = input.persona ?? seedSessionPersona(input.ledger.member);
    this.writePersona(persona);
    this.syncLedgerIdentity(persona.displayName, persona.memberNumber);
    this.attachInstitutionTool(input.institutionId, input.hostname, "attached");
    this.appendTimeline("session_created", "Session created", input.createdAt);
    if (input.useMachine) {
      this.attachMachineTool("not_setup");
      this.appendTimeline("machine_requested", "Windows bait machine requested. No machine is running.", input.createdAt);
    }
    if (input.phoneNumber) {
      this.attachPhoneTool(
        input.phoneNumber.numberId,
        input.phoneNumber.e164,
        input.phoneNumber.displayNumber,
        "attached",
      );
      this.appendTimeline(
        "number_assigned",
        `Phone number ${input.phoneNumber.displayNumber} assigned to this session`,
        input.createdAt,
      );
    }
    await this.ctx.storage.setAlarm(input.expiresAt);
    return {
      sessionId: input.sessionId,
      userId: input.userId,
      institutionId: input.institutionId,
      hostname: input.hostname,
      status: "active",
      createdAt: input.createdAt,
      expiresAt: input.expiresAt,
      bankUsername: input.bankUsername,
    };
  }

  async getMeta(): Promise<BaitSessionMeta | null> {
    const row = this.readMetaRow();
    if (!row) {
      return null;
    }
    const current = this.expireIfNeeded(row);
    this.ensureWorkspace(current);
    return mapMeta(current);
  }

  async getLedger(): Promise<BaitLedger | null> {
    const meta = await this.getMeta();
    if (!meta) {
      return null;
    }
    const memberRow = this.ctx.storage.sql
      .exec<MemberRow>("SELECT display_name, member_number FROM member LIMIT 1")
      .toArray()[0];
    if (!memberRow) {
      return null;
    }
    const member: LedgerMember = {
      displayName: memberRow.display_name,
      memberNumber: memberRow.member_number,
    };
    const accounts: LedgerAccount[] = this.ctx.storage.sql
      .exec<AccountRow>("SELECT account_id, kind, nickname, balance_cents FROM accounts ORDER BY account_id")
      .toArray()
      .map((row) => ({
        accountId: row.account_id,
        kind: row.kind,
        nickname: row.nickname,
        balanceCents: row.balance_cents,
      }));
    const transactions: LedgerTransaction[] = this.ctx.storage.sql
      .exec<TransactionRow>(
        `SELECT tx_id, account_id, posted_at, description, amount_cents, balance_after_cents
         FROM transactions ORDER BY posted_at ASC`,
      )
      .toArray()
      .map((row) => ({
        txId: row.tx_id,
        accountId: row.account_id,
        postedAt: row.posted_at,
        description: row.description,
        amountCents: row.amount_cents,
        balanceAfterCents: row.balance_after_cents,
      }));
    return { member, accounts, transactions };
  }

  async getBankCredentials(): Promise<{ username: string; password: string } | null> {
    const row = this.readMetaRow();
    if (!row) {
      return null;
    }
    return {
      username: row.bank_username ?? "",
      password: row.bank_password ?? "",
    };
  }

  async verifyBankLogin(username: string, password: string): Promise<boolean> {
    const row = this.readMetaRow();
    if (!row) {
      return false;
    }
    const current = this.expireIfNeeded(row);
    if (current.status !== "active" || !current.bank_username || !current.bank_password_hash) {
      return false;
    }
    if (username !== current.bank_username) {
      return false;
    }
    return verifyPassword(password, current.bank_password_hash);
  }

  async setBankCredentials(
    username: string,
    password: string,
    passwordHash: string,
  ): Promise<BaitSessionMeta | null> {
    const row = this.readMetaRow();
    if (!row) {
      return null;
    }
    const current = this.expireIfNeeded(row);
    if (current.status !== "active") {
      return null;
    }
    this.ctx.storage.sql.exec(
      `UPDATE meta
       SET bank_username = ?, bank_password = ?, bank_password_hash = ?, portal_token_hash = ?
       WHERE session_id = ?`,
      username,
      password,
      passwordHash,
      await hashToken(randomToken()),
      current.session_id,
    );
    this.ctx.storage.sql.exec("UPDATE portal_ui SET signed_in = 0");
    this.appendTimeline("credentials_updated", "Bank username and password updated");
    return mapMeta({
      ...current,
      bank_username: username,
      bank_password: password,
      bank_password_hash: passwordHash,
    });
  }

  async portalTokenHash(): Promise<string | null> {
    return this.readMetaRow()?.portal_token_hash ?? null;
  }

  async validatePortalToken(token: string): Promise<BaitSessionMeta | null> {
    const row = this.readMetaRow();
    if (!row) {
      return null;
    }
    const current = this.expireIfNeeded(row);
    if (current.status !== "active") {
      return null;
    }
    if (!(await tokensMatch(token, current.portal_token_hash))) {
      return null;
    }
    return mapMeta(current);
  }

  async setPortalTokenHash(portalTokenHash: string): Promise<void> {
    this.ctx.storage.sql.exec("UPDATE meta SET portal_token_hash = ?", portalTokenHash);
  }

  async revoke(): Promise<BaitSessionMeta | null> {
    const row = this.readMetaRow();
    if (!row) {
      return null;
    }
    const alreadyRevoked = row.status === "revoked";
    this.ctx.storage.sql.exec("UPDATE meta SET status = 'revoked' WHERE session_id = ?", row.session_id);
    this.ctx.storage.sql.exec("UPDATE portal_ui SET signed_in = 0");
    this.ctx.storage.sql.exec("UPDATE tools SET status = 'revoked'");
    if (!alreadyRevoked) {
      this.appendTimeline("session_revoked", "Session revoked");
    }
    await this.ctx.storage.deleteAlarm();
    return mapMeta({ ...row, status: "revoked" });
  }

  async alarm(): Promise<void> {
    const row = this.readMetaRow();
    if (!row) {
      return;
    }
    const current = this.expireIfNeeded(row);
    if (current.status !== "expired") {
      return;
    }
    await this.env.DIRECTORY.getByName("global").unregisterSessionHostnames(current.session_id);
    await this.env.USER_ACCOUNT.getByName(current.user_id).setSessionStatus(current.session_id, "expired");
    await this.env.USER_ACCOUNT.getByName(current.user_id).releaseNumberFromSession(current.session_id);
  }

  async updateLedger(ledger: BaitLedger): Promise<BaitLedger | null> {
    const meta = await this.getMeta();
    if (!meta || meta.status !== "active") {
      return null;
    }
    this.ctx.storage.sql.exec("DELETE FROM member");
    this.ctx.storage.sql.exec("DELETE FROM accounts");
    this.ctx.storage.sql.exec("DELETE FROM transactions");
    this.ctx.storage.sql.exec(
      "INSERT INTO member (display_name, member_number) VALUES (?, ?)",
      ledger.member.displayName,
      ledger.member.memberNumber,
    );
    for (const account of ledger.accounts) {
      this.ctx.storage.sql.exec(
        "INSERT INTO accounts (account_id, kind, nickname, balance_cents) VALUES (?, ?, ?, ?)",
        account.accountId,
        account.kind,
        account.nickname,
        account.balanceCents,
      );
    }
    for (const tx of ledger.transactions) {
      this.ctx.storage.sql.exec(
        `INSERT INTO transactions (tx_id, account_id, posted_at, description, amount_cents, balance_after_cents)
         VALUES (?, ?, ?, ?, ?, ?)`,
        tx.txId,
        tx.accountId,
        tx.postedAt,
        tx.description,
        tx.amountCents,
        tx.balanceAfterCents,
      );
    }
    this.syncPersonaIdentity(ledger.member.displayName, ledger.member.memberNumber);
    this.appendTimeline("ledger_edit", "Ledger saved");
    return this.getLedger();
  }

  private mapPersona(row: PersonaRow): SessionPersona {
    return {
      displayName: row.display_name,
      address: row.address,
      occupation: row.occupation,
      memberNumber: row.member_number,
      phoneAlias: row.phone_alias,
    };
  }

  private readPersonaRow(): PersonaRow | null {
    return (
      this.ctx.storage.sql
        .exec<PersonaRow>(
          `SELECT display_name, address, occupation, member_number, phone_alias
           FROM persona LIMIT 1`,
        )
        .toArray()[0] ?? null
    );
  }

  private writePersona(persona: SessionPersona): void {
    this.ctx.storage.sql.exec("DELETE FROM persona");
    this.ctx.storage.sql.exec(
      `INSERT INTO persona (display_name, address, occupation, member_number, phone_alias)
       VALUES (?, ?, ?, ?, ?)`,
      persona.displayName,
      persona.address,
      persona.occupation,
      persona.memberNumber,
      persona.phoneAlias,
    );
  }

  private syncPersonaIdentity(displayName: string, memberNumber: string): void {
    const current = this.readPersonaRow();
    if (!current) {
      this.writePersona(seedSessionPersona({ displayName, memberNumber }));
      return;
    }
    this.ctx.storage.sql.exec(
      "UPDATE persona SET display_name = ?, member_number = ?",
      displayName,
      memberNumber,
    );
  }

  private syncLedgerIdentity(displayName: string, memberNumber: string): void {
    const member = this.ctx.storage.sql
      .exec<MemberRow>("SELECT display_name, member_number FROM member LIMIT 1")
      .toArray()[0];
    if (!member) {
      return;
    }
    this.ctx.storage.sql.exec(
      "UPDATE member SET display_name = ?, member_number = ?",
      displayName,
      memberNumber,
    );
  }

  async getPersona(): Promise<SessionPersona | null> {
    const meta = await this.getMeta();
    if (!meta) {
      return null;
    }
    const row = this.readPersonaRow();
    if (row) {
      return this.mapPersona(row);
    }
    const member = this.ctx.storage.sql
      .exec<MemberRow>("SELECT display_name, member_number FROM member LIMIT 1")
      .toArray()[0];
    if (!member) {
      return null;
    }
    const seeded = seedSessionPersona({
      displayName: member.display_name,
      memberNumber: member.member_number,
    });
    this.writePersona(seeded);
    return seeded;
  }

  async updatePersona(persona: SessionPersona): Promise<SessionPersona | null> {
    const meta = await this.getMeta();
    if (!meta || meta.status !== "active") {
      return null;
    }
    this.writePersona(persona);
    this.syncLedgerIdentity(persona.displayName, persona.memberNumber);
    this.appendTimeline("persona_edit", "Persona saved");
    return this.getPersona();
  }

  async isPortalSignedIn(): Promise<boolean> {
    const row = this.ctx.storage.sql
      .exec<{ signed_in: number }>("SELECT signed_in FROM portal_ui LIMIT 1")
      .toArray()[0];
    return row?.signed_in === 1;
  }

  async setPortalSignedIn(signedIn: boolean): Promise<void> {
    this.ctx.storage.sql.exec("DELETE FROM portal_ui");
    this.ctx.storage.sql.exec("INSERT INTO portal_ui (signed_in) VALUES (?)", signedIn ? 1 : 0);
    if (signedIn) {
      this.appendTimeline("portal_login", "Portal login");
    }
  }

  async listNotes(): Promise<SessionNote[]> {
    return this.ctx.storage.sql
      .exec<NoteRow>("SELECT note_id, created_at, body FROM notes ORDER BY created_at DESC")
      .toArray()
      .map((row) => ({
        noteId: row.note_id,
        createdAt: row.created_at,
        body: row.body,
      }));
  }

  async addNote(body: string): Promise<SessionNote | null> {
    const meta = await this.getMeta();
    if (!meta) {
      return null;
    }
    const note: SessionNote = {
      noteId: crypto.randomUUID(),
      createdAt: Date.now(),
      body,
    };
    this.ctx.storage.sql.exec(
      "INSERT INTO notes (note_id, created_at, body) VALUES (?, ?, ?)",
      note.noteId,
      note.createdAt,
      note.body,
    );
    return note;
  }

  async listTimeline(): Promise<TimelineEvent[]> {
    const meta = await this.getMeta();
    if (!meta) {
      return [];
    }
    return this.ctx.storage.sql
      .exec<TimelineRow>(
        "SELECT event_id, created_at, kind, summary FROM timeline ORDER BY created_at ASC, event_id ASC",
      )
      .toArray()
      .map((row) => ({
        eventId: row.event_id,
        createdAt: row.created_at,
        kind: row.kind,
        summary: row.summary,
      }));
  }

  async listTools(): Promise<SessionTool[]> {
    const meta = await this.getMeta();
    if (!meta) {
      return [];
    }
    return this.ctx.storage.sql
      .exec<ToolRow>("SELECT tool_id, kind, status, config_json FROM tools ORDER BY tool_id")
      .toArray()
      .filter((row) => row.kind !== "bait-webmail" && row.kind !== "bait-support")
      .map((row) => ({
        toolId: row.tool_id,
        kind: row.kind,
        status: row.status,
        config: this.parseToolConfig(row.config_json),
      }));
  }

  private mapEvidence(row: EvidenceRow): StoredEvidence {
    return {
      evidenceId: row.evidence_id,
      kind: row.kind,
      r2Key: row.r2_key,
      createdAt: row.created_at,
      contentType: row.content_type,
      byteSize: row.byte_size,
      filename: row.filename,
      summary: row.summary,
    };
  }

  async listEvidence(): Promise<StoredEvidence[]> {
    const meta = await this.getMeta();
    if (!meta) {
      return [];
    }
    return this.ctx.storage.sql
      .exec<EvidenceRow>(
        `SELECT evidence_id, kind, r2_key, created_at, content_type, byte_size, filename, summary
         FROM evidence_index ORDER BY created_at DESC, evidence_id DESC`,
      )
      .toArray()
      .map((row) => this.mapEvidence(row));
  }

  async getEvidence(evidenceId: string): Promise<StoredEvidence | null> {
    const meta = await this.getMeta();
    if (!meta) {
      return null;
    }
    const row = this.ctx.storage.sql
      .exec<EvidenceRow>(
        `SELECT evidence_id, kind, r2_key, created_at, content_type, byte_size, filename, summary
         FROM evidence_index WHERE evidence_id = ?`,
        evidenceId,
      )
      .toArray()[0];
    return row ? this.mapEvidence(row) : null;
  }

  async addEvidence(input: {
    evidenceId: string;
    kind: EvidenceKind;
    r2Key: string;
    createdAt: number;
    contentType: string;
    byteSize: number;
    filename: string;
    summary: string;
    timelineSummary?: string;
  }): Promise<StoredEvidence | null> {
    const meta = await this.getMeta();
    if (!meta) {
      return null;
    }
    this.ctx.storage.sql.exec(
      `INSERT INTO evidence_index (
         evidence_id, kind, r2_key, created_at, content_type, byte_size, filename, summary
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      input.evidenceId,
      input.kind,
      input.r2Key,
      input.createdAt,
      input.contentType,
      input.byteSize,
      input.filename,
      input.summary,
    );
    if (input.timelineSummary) {
      this.appendTimeline("evidence_added", input.timelineSummary, input.createdAt);
    }
    return this.getEvidence(input.evidenceId);
  }

  async listPortalEvents(): Promise<PortalEvent[]> {
    const meta = await this.getMeta();
    if (!meta) {
      return [];
    }
    return this.ctx.storage.sql
      .exec<PortalEventRow>(
        "SELECT event_id, created_at, kind, path, summary FROM portal_events ORDER BY created_at ASC, event_id ASC",
      )
      .toArray()
      .map((row) => ({
        eventId: row.event_id,
        createdAt: row.created_at,
        kind: row.kind,
        path: row.path,
        summary: row.summary,
      }));
  }

  async recordPortalEvent(input: {
    eventId: string;
    createdAt: number;
    kind: PortalEventKind;
    path: string;
    summary: string;
  }): Promise<PortalEvent | null> {
    const meta = await this.getMeta();
    if (!meta) {
      return null;
    }
    this.ctx.storage.sql.exec(
      "INSERT INTO portal_events (event_id, created_at, kind, path, summary) VALUES (?, ?, ?, ?, ?)",
      input.eventId,
      input.createdAt,
      input.kind,
      input.path,
      input.summary,
    );
    return {
      eventId: input.eventId,
      createdAt: input.createdAt,
      kind: input.kind,
      path: input.path,
      summary: input.summary,
    };
  }

  async listSms(): Promise<SmsMessage[]> {
    const meta = await this.getMeta();
    if (!meta) {
      return [];
    }
    return this.ctx.storage.sql
      .exec<SmsRow>(
        `SELECT message_id, created_at, direction, from_number, to_number, body, status
         FROM sms_messages ORDER BY created_at ASC, message_id ASC`,
      )
      .toArray()
      .map((row) => ({
        messageId: row.message_id,
        createdAt: row.created_at,
        direction: row.direction,
        fromNumber: row.from_number,
        toNumber: row.to_number,
        body: row.body,
        status: row.status,
      }));
  }

  async addSms(input: {
    direction: SmsDirection;
    fromNumber: string;
    toNumber: string;
    body: string;
    status: SmsMessageStatus;
  }): Promise<SmsMessage | null> {
    const meta = await this.getMeta();
    if (!meta) {
      return null;
    }
    const message: SmsMessage = {
      messageId: crypto.randomUUID(),
      createdAt: Date.now(),
      direction: input.direction,
      fromNumber: input.fromNumber,
      toNumber: input.toNumber,
      body: input.body,
      status: input.status,
    };
    this.ctx.storage.sql.exec(
      `INSERT INTO sms_messages (message_id, created_at, direction, from_number, to_number, body, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      message.messageId,
      message.createdAt,
      message.direction,
      message.fromNumber,
      message.toNumber,
      message.body,
      message.status,
    );
    return message;
  }

  async assignedPhone(): Promise<{ numberId: string; e164: string; displayNumber: string } | null> {
    const tools = await this.listTools();
    const phone = tools.find((tool) => tool.kind === PHONE_LINE_TOOL_ID);
    if (!phone) {
      return null;
    }
    const numberId = typeof phone.config.numberId === "string" ? phone.config.numberId : "";
    const e164 = typeof phone.config.e164 === "string" ? phone.config.e164 : "";
    const displayNumber = typeof phone.config.displayNumber === "string" ? phone.config.displayNumber : "";
    if (!numberId || !e164) {
      return null;
    }
    return { numberId, e164, displayNumber: displayNumber || e164 };
  }

  async recordFailedTransfer(accountId: string, description: string): Promise<BaitLedger | null> {
    const ledger = await this.getLedger();
    if (!ledger) {
      return null;
    }
    const account = ledger.accounts.find((item) => item.accountId === accountId) ?? ledger.accounts[0];
    if (!account) {
      return ledger;
    }
    const txId = `tx-hold-${crypto.randomUUID().slice(0, 8)}`;
    this.ctx.storage.sql.exec(
      `INSERT INTO transactions (tx_id, account_id, posted_at, description, amount_cents, balance_after_cents)
       VALUES (?, ?, ?, ?, ?, ?)`,
      txId,
      account.accountId,
      Date.now(),
      description,
      0,
      account.balanceCents,
    );
    return this.getLedger();
  }
}
