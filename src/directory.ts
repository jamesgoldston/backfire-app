import { DurableObject } from "cloudflare:workers";
import type {
  AuditEvent,
  DirectoryUser,
  HostnameRecord,
  InviteRecord,
  InviteStatus,
  UserRole,
  UserStatus,
} from "./types";

type UserRow = {
  email: string;
  user_id: string;
  role: UserRole;
  status: UserStatus;
  created_at: number;
};

type HostnameRow = {
  hostname: string;
  institution_id: string;
  session_id: string;
  user_id: string;
};

type NumberMapRow = {
  number_id: string;
  e164: string;
  user_id: string;
  created_at: number;
};

export type DirectoryNumberRecord = {
  numberId: string;
  e164: string;
  userId: string;
  createdAt: number;
};

type RateLimitRow = {
  key: string;
  window_start: number;
  count: number;
};

type InviteRow = {
  invite_id: string;
  code_hash: string;
  code_prefix: string;
  status: InviteStatus;
  created_at: number;
  created_by: string;
  used_at: number | null;
  used_by_email: string | null;
  note: string;
};

type AuditRow = {
  event_id: string;
  created_at: number;
  actor_user_id: string;
  actor_email: string;
  action: string;
  target: string;
  detail: string;
};

function mapUser(row: UserRow): DirectoryUser {
  return {
    email: row.email,
    userId: row.user_id,
    role: row.role,
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapInvite(row: InviteRow): InviteRecord {
  return {
    inviteId: row.invite_id,
    codePrefix: row.code_prefix,
    status: row.status,
    createdAt: row.created_at,
    createdBy: row.created_by,
    usedAt: row.used_at,
    usedByEmail: row.used_by_email,
    note: row.note,
  };
}

function mapAudit(row: AuditRow): AuditEvent {
  return {
    eventId: row.event_id,
    createdAt: row.created_at,
    actorUserId: row.actor_user_id,
    actorEmail: row.actor_email,
    action: row.action,
    target: row.target,
    detail: row.detail,
  };
}

export class Directory extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS users (
          email TEXT PRIMARY KEY,
          user_id TEXT NOT NULL UNIQUE,
          role TEXT NOT NULL,
          status TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS hostnames (
          hostname TEXT PRIMARY KEY,
          institution_id TEXT NOT NULL,
          session_id TEXT NOT NULL,
          user_id TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS rate_limits (
          key TEXT PRIMARY KEY,
          window_start INTEGER NOT NULL,
          count INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS invites (
          invite_id TEXT PRIMARY KEY,
          code_hash TEXT NOT NULL UNIQUE,
          code_prefix TEXT NOT NULL,
          status TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          created_by TEXT NOT NULL,
          used_at INTEGER,
          used_by_email TEXT,
          note TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS audit_log (
          event_id TEXT PRIMARY KEY,
          created_at INTEGER NOT NULL,
          actor_user_id TEXT NOT NULL,
          actor_email TEXT NOT NULL,
          action TEXT NOT NULL,
          target TEXT NOT NULL,
          detail TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS phone_numbers (
          number_id TEXT PRIMARY KEY,
          e164 TEXT NOT NULL UNIQUE,
          user_id TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
      `);
    });
  }

  async registerUser(user: DirectoryUser): Promise<{ ok: true } | { ok: false; reason: "email_taken" }> {
    try {
      this.ctx.storage.sql.exec(
        "INSERT INTO users (email, user_id, role, status, created_at) VALUES (?, ?, ?, ?, ?)",
        user.email,
        user.userId,
        user.role,
        user.status,
        user.createdAt,
      );
      return { ok: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes("UNIQUE") || message.includes("constraint")) {
        return { ok: false, reason: "email_taken" };
      }
      throw error;
    }
  }

  async lookupUserByEmail(email: string): Promise<DirectoryUser | null> {
    const row = this.ctx.storage.sql
      .exec<UserRow>("SELECT email, user_id, role, status, created_at FROM users WHERE email = ?", email)
      .toArray()[0];
    return row ? mapUser(row) : null;
  }

  async lookupUserById(userId: string): Promise<DirectoryUser | null> {
    const row = this.ctx.storage.sql
      .exec<UserRow>(
        "SELECT email, user_id, role, status, created_at FROM users WHERE user_id = ?",
        userId,
      )
      .toArray()[0];
    return row ? mapUser(row) : null;
  }

  async listUsers(): Promise<DirectoryUser[]> {
    return this.ctx.storage.sql
      .exec<UserRow>("SELECT email, user_id, role, status, created_at FROM users ORDER BY created_at ASC")
      .toArray()
      .map(mapUser);
  }

  async updateUser(
    userId: string,
    patch: { role?: UserRole; status?: UserStatus },
  ): Promise<DirectoryUser | null> {
    const current = await this.lookupUserById(userId);
    if (!current) {
      return null;
    }
    const role = patch.role ?? current.role;
    const status = patch.status ?? current.status;
    this.ctx.storage.sql.exec("UPDATE users SET role = ?, status = ? WHERE user_id = ?", role, status, userId);
    return { ...current, role, status };
  }

  async registerHostnames(records: HostnameRecord[]): Promise<void> {
    for (const record of records) {
      this.ctx.storage.sql.exec(
        `INSERT INTO hostnames (hostname, institution_id, session_id, user_id)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(hostname) DO UPDATE SET
           institution_id = excluded.institution_id,
           session_id = excluded.session_id,
           user_id = excluded.user_id`,
        record.hostname,
        record.institutionId,
        record.sessionId,
        record.userId,
      );
    }
  }

  async lookupHostname(hostname: string): Promise<HostnameRecord | null> {
    const row = this.ctx.storage.sql
      .exec<HostnameRow>(
        "SELECT hostname, institution_id, session_id, user_id FROM hostnames WHERE hostname = ?",
        hostname,
      )
      .toArray()[0];
    if (!row) {
      return null;
    }
    return {
      hostname: row.hostname,
      institutionId: row.institution_id,
      sessionId: row.session_id,
      userId: row.user_id,
    };
  }

  async unregisterSessionHostnames(sessionId: string): Promise<void> {
    this.ctx.storage.sql.exec("DELETE FROM hostnames WHERE session_id = ?", sessionId);
  }

  async createInvite(input: {
    inviteId: string;
    codeHash: string;
    codePrefix: string;
    createdAt: number;
    createdBy: string;
    note: string;
  }): Promise<InviteRecord> {
    this.ctx.storage.sql.exec(
      `INSERT INTO invites (
         invite_id, code_hash, code_prefix, status, created_at, created_by, used_at, used_by_email, note
       ) VALUES (?, ?, ?, 'unused', ?, ?, NULL, NULL, ?)`,
      input.inviteId,
      input.codeHash,
      input.codePrefix,
      input.createdAt,
      input.createdBy,
      input.note,
    );
    return {
      inviteId: input.inviteId,
      codePrefix: input.codePrefix,
      status: "unused",
      createdAt: input.createdAt,
      createdBy: input.createdBy,
      usedAt: null,
      usedByEmail: null,
      note: input.note,
    };
  }

  async listInvites(): Promise<InviteRecord[]> {
    return this.ctx.storage.sql
      .exec<InviteRow>(
        `SELECT invite_id, code_hash, code_prefix, status, created_at, created_by, used_at, used_by_email, note
         FROM invites ORDER BY created_at DESC`,
      )
      .toArray()
      .map(mapInvite);
  }

  async consumeInvite(
    codeHash: string,
    email: string,
  ): Promise<{ ok: true; inviteId: string } | { ok: false }> {
    const row = this.ctx.storage.sql
      .exec<InviteRow>(
        `SELECT invite_id, code_hash, code_prefix, status, created_at, created_by, used_at, used_by_email, note
         FROM invites WHERE code_hash = ?`,
        codeHash,
      )
      .toArray()[0];
    if (!row || row.status !== "unused") {
      return { ok: false };
    }
    this.ctx.storage.sql.exec(
      "UPDATE invites SET status = 'used', used_at = ?, used_by_email = ? WHERE invite_id = ? AND status = 'unused'",
      Date.now(),
      email,
      row.invite_id,
    );
    return { ok: true, inviteId: row.invite_id };
  }

  async revokeInvite(inviteId: string): Promise<InviteRecord | null> {
    const row = this.ctx.storage.sql
      .exec<InviteRow>(
        `SELECT invite_id, code_hash, code_prefix, status, created_at, created_by, used_at, used_by_email, note
         FROM invites WHERE invite_id = ?`,
        inviteId,
      )
      .toArray()[0];
    if (!row) {
      return null;
    }
    if (row.status !== "unused") {
      return mapInvite(row);
    }
    this.ctx.storage.sql.exec("UPDATE invites SET status = 'revoked' WHERE invite_id = ?", inviteId);
    return mapInvite({ ...row, status: "revoked" });
  }

  async appendAudit(event: AuditEvent): Promise<void> {
    this.ctx.storage.sql.exec(
      `INSERT INTO audit_log (
         event_id, created_at, actor_user_id, actor_email, action, target, detail
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      event.eventId,
      event.createdAt,
      event.actorUserId,
      event.actorEmail,
      event.action,
      event.target,
      event.detail,
    );
  }

  async listAudit(limit = 50): Promise<AuditEvent[]> {
    const capped = Math.max(1, Math.min(limit, 100));
    return this.ctx.storage.sql
      .exec<AuditRow>(
        `SELECT event_id, created_at, actor_user_id, actor_email, action, target, detail
         FROM audit_log ORDER BY created_at DESC LIMIT ?`,
        capped,
      )
      .toArray()
      .map(mapAudit);
  }

  async registerNumber(record: DirectoryNumberRecord): Promise<{ ok: true } | { ok: false; reason: "taken" }> {
    try {
      this.ctx.storage.sql.exec(
        "INSERT INTO phone_numbers (number_id, e164, user_id, created_at) VALUES (?, ?, ?, ?)",
        record.numberId,
        record.e164,
        record.userId,
        record.createdAt,
      );
      return { ok: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes("UNIQUE") || message.includes("constraint")) {
        return { ok: false, reason: "taken" };
      }
      throw error;
    }
  }

  async lookupNumberById(numberId: string): Promise<DirectoryNumberRecord | null> {
    const row = this.ctx.storage.sql
      .exec<NumberMapRow>(
        "SELECT number_id, e164, user_id, created_at FROM phone_numbers WHERE number_id = ?",
        numberId,
      )
      .toArray()[0];
    if (!row) {
      return null;
    }
    return {
      numberId: row.number_id,
      e164: row.e164,
      userId: row.user_id,
      createdAt: row.created_at,
    };
  }

  async lookupNumberByE164(e164: string): Promise<DirectoryNumberRecord | null> {
    const row = this.ctx.storage.sql
      .exec<NumberMapRow>(
        "SELECT number_id, e164, user_id, created_at FROM phone_numbers WHERE e164 = ?",
        e164,
      )
      .toArray()[0];
    if (!row) {
      return null;
    }
    return {
      numberId: row.number_id,
      e164: row.e164,
      userId: row.user_id,
      createdAt: row.created_at,
    };
  }

  async consumeRateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
    const now = Date.now();
    const row = this.ctx.storage.sql
      .exec<RateLimitRow>("SELECT key, window_start, count FROM rate_limits WHERE key = ?", key)
      .toArray()[0];
    if (!row || now - row.window_start >= windowMs) {
      this.ctx.storage.sql.exec(
        `INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
         ON CONFLICT(key) DO UPDATE SET window_start = excluded.window_start, count = 1`,
        key,
        now,
      );
      return true;
    }
    if (row.count >= limit) {
      return false;
    }
    this.ctx.storage.sql.exec("UPDATE rate_limits SET count = count + 1 WHERE key = ?", key);
    return true;
  }
}
