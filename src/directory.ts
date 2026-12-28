import { DurableObject } from "cloudflare:workers";
import type { DirectoryUser, HostnameRecord, UserRole, UserStatus } from "./types";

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

type RateLimitRow = {
  key: string;
  window_start: number;
  count: number;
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

  async hasAdmin(): Promise<boolean> {
    const row = this.ctx.storage.sql
      .exec<{ count: number }>("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'")
      .one();
    return row.count > 0;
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
