import { DurableObject } from "cloudflare:workers";
import type {
  AuthSessionRecord,
  OwnedPhoneNumber,
  SessionIndexEntry,
  SessionStatus,
  UserProfile,
  UserRole,
  UserStatus,
} from "./types";

type ProfileRow = {
  user_id: string;
  email: string;
  password_hash: string;
  role: UserRole;
  status: UserStatus;
  created_at: number;
};

type AuthRow = {
  token_hash: string;
  expires_at: number;
};

type SessionRow = {
  session_id: string;
  institution_id: string;
  status: SessionStatus;
  created_at: number;
  expires_at: number;
};

type NumberRow = {
  number_id: string;
  e164: string;
  display_number: string;
  status: "assigned" | "released";
  session_id: string | null;
  created_at: number;
};

function mapNumber(row: NumberRow): OwnedPhoneNumber {
  return {
    numberId: row.number_id,
    e164: row.e164,
    displayNumber: row.display_number,
    status: row.status,
    sessionId: row.session_id,
    createdAt: row.created_at,
  };
}

function mapProfile(row: ProfileRow): UserProfile {
  return {
    userId: row.user_id,
    email: row.email,
    role: row.role,
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapSession(row: SessionRow): SessionIndexEntry {
  return {
    sessionId: row.session_id,
    institutionId: row.institution_id,
    status: row.status,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

export class UserAccount extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS profile (
          user_id TEXT PRIMARY KEY,
          email TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL,
          status TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sessions_index (
          session_id TEXT PRIMARY KEY,
          institution_id TEXT NOT NULL,
          status TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          expires_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS auth_sessions (
          token_hash TEXT PRIMARY KEY,
          expires_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS usage (
          storage_bytes INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS numbers_index (
          number_id TEXT PRIMARY KEY,
          e164 TEXT NOT NULL UNIQUE,
          display_number TEXT NOT NULL,
          status TEXT NOT NULL,
          session_id TEXT,
          created_at INTEGER NOT NULL
        );
      `);
    });
  }

  async create(input: {
    userId: string;
    email: string;
    passwordHash: string;
    role: UserRole;
    createdAt: number;
  }): Promise<UserProfile> {
    this.ctx.storage.sql.exec(
      `INSERT INTO profile (user_id, email, password_hash, role, status, created_at)
       VALUES (?, ?, ?, ?, 'active', ?)`,
      input.userId,
      input.email,
      input.passwordHash,
      input.role,
      input.createdAt,
    );
    return {
      userId: input.userId,
      email: input.email,
      role: input.role,
      status: "active",
      createdAt: input.createdAt,
    };
  }

  async getProfile(): Promise<UserProfile | null> {
    const row = this.ctx.storage.sql
      .exec<ProfileRow>(
        "SELECT user_id, email, password_hash, role, status, created_at FROM profile LIMIT 1",
      )
      .toArray()[0];
    return row ? mapProfile(row) : null;
  }

  async getPasswordHash(): Promise<string | null> {
    const row = this.ctx.storage.sql
      .exec<{ password_hash: string }>("SELECT password_hash FROM profile LIMIT 1")
      .toArray()[0];
    return row?.password_hash ?? null;
  }

  async setRole(role: UserRole): Promise<UserProfile | null> {
    this.ctx.storage.sql.exec("UPDATE profile SET role = ?", role);
    return this.getProfile();
  }

  async setStatus(status: UserStatus): Promise<UserProfile | null> {
    this.ctx.storage.sql.exec("UPDATE profile SET status = ?", status);
    if (status === "disabled") {
      this.ctx.storage.sql.exec("DELETE FROM auth_sessions");
    }
    return this.getProfile();
  }

  async createAuthSession(tokenHash: string, expiresAt: number): Promise<void> {
    this.ctx.storage.sql.exec(
      "INSERT INTO auth_sessions (token_hash, expires_at) VALUES (?, ?)",
      tokenHash,
      expiresAt,
    );
  }

  async getAuthSession(tokenHash: string): Promise<AuthSessionRecord | null> {
    const row = this.ctx.storage.sql
      .exec<AuthRow>("SELECT token_hash, expires_at FROM auth_sessions WHERE token_hash = ?", tokenHash)
      .toArray()[0];
    if (!row) {
      return null;
    }
    if (row.expires_at <= Date.now()) {
      this.ctx.storage.sql.exec("DELETE FROM auth_sessions WHERE token_hash = ?", tokenHash);
      return null;
    }
    return { tokenHash: row.token_hash, expiresAt: row.expires_at };
  }

  async revokeAuthSession(tokenHash: string): Promise<void> {
    this.ctx.storage.sql.exec("DELETE FROM auth_sessions WHERE token_hash = ?", tokenHash);
  }

  async getStorageBytes(): Promise<number> {
    const row = this.ctx.storage.sql
      .exec<{ storage_bytes: number }>("SELECT storage_bytes FROM usage LIMIT 1")
      .toArray()[0];
    return row?.storage_bytes ?? 0;
  }

  async addStorageBytes(byteSize: number): Promise<number> {
    const next = Math.max(0, (await this.getStorageBytes()) + Math.max(0, byteSize));
    this.ctx.storage.sql.exec("DELETE FROM usage");
    this.ctx.storage.sql.exec("INSERT INTO usage (storage_bytes) VALUES (?)", next);
    return next;
  }

  async countActiveSessions(): Promise<number> {
    const sessions = await this.listSessions();
    return sessions.filter((session) => session.status === "active").length;
  }

  async addSession(entry: SessionIndexEntry): Promise<void> {
    this.ctx.storage.sql.exec(
      `INSERT INTO sessions_index (session_id, institution_id, status, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
      entry.sessionId,
      entry.institutionId,
      entry.status,
      entry.createdAt,
      entry.expiresAt,
    );
  }

  async listSessions(): Promise<SessionIndexEntry[]> {
    const now = Date.now();
    const rows = this.ctx.storage.sql
      .exec<SessionRow>(
        "SELECT session_id, institution_id, status, created_at, expires_at FROM sessions_index ORDER BY created_at DESC",
      )
      .toArray();
    const sessions: SessionIndexEntry[] = [];
    for (const row of rows) {
      if (row.status === "active" && row.expires_at <= now) {
        this.ctx.storage.sql.exec(
          "UPDATE sessions_index SET status = 'expired' WHERE session_id = ?",
          row.session_id,
        );
        sessions.push(mapSession({ ...row, status: "expired" }));
      } else {
        sessions.push(mapSession(row));
      }
    }
    return sessions;
  }

  async getSession(sessionId: string): Promise<SessionIndexEntry | null> {
    const row = this.ctx.storage.sql
      .exec<SessionRow>(
        "SELECT session_id, institution_id, status, created_at, expires_at FROM sessions_index WHERE session_id = ?",
        sessionId,
      )
      .toArray()[0];
    if (!row) {
      return null;
    }
    if (row.status === "active" && row.expires_at <= Date.now()) {
      this.ctx.storage.sql.exec(
        "UPDATE sessions_index SET status = 'expired' WHERE session_id = ?",
        sessionId,
      );
      return mapSession({ ...row, status: "expired" });
    }
    return mapSession(row);
  }

  async setSessionStatus(sessionId: string, status: SessionStatus): Promise<SessionIndexEntry | null> {
    this.ctx.storage.sql.exec("UPDATE sessions_index SET status = ? WHERE session_id = ?", status, sessionId);
    return this.getSession(sessionId);
  }

  async addNumber(entry: OwnedPhoneNumber): Promise<OwnedPhoneNumber> {
    this.ctx.storage.sql.exec(
      `INSERT INTO numbers_index (number_id, e164, display_number, status, session_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      entry.numberId,
      entry.e164,
      entry.displayNumber,
      entry.status,
      entry.sessionId,
      entry.createdAt,
    );
    return entry;
  }

  async listNumbers(): Promise<OwnedPhoneNumber[]> {
    return this.ctx.storage.sql
      .exec<NumberRow>(
        `SELECT number_id, e164, display_number, status, session_id, created_at
         FROM numbers_index ORDER BY created_at DESC`,
      )
      .toArray()
      .map(mapNumber);
  }

  async getNumber(numberId: string): Promise<OwnedPhoneNumber | null> {
    const row = this.ctx.storage.sql
      .exec<NumberRow>(
        `SELECT number_id, e164, display_number, status, session_id, created_at
         FROM numbers_index WHERE number_id = ?`,
        numberId,
      )
      .toArray()[0];
    return row ? mapNumber(row) : null;
  }

  async countNumbers(): Promise<number> {
    return (
      this.ctx.storage.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM numbers_index").toArray()[0]?.n ?? 0
    );
  }

  async assignNumberToSession(numberId: string, sessionId: string): Promise<OwnedPhoneNumber | null> {
    const current = await this.getNumber(numberId);
    if (!current) {
      return null;
    }
    this.ctx.storage.sql.exec(
      "UPDATE numbers_index SET session_id = ?, status = 'assigned' WHERE number_id = ?",
      sessionId,
      numberId,
    );
    return this.getNumber(numberId);
  }

  async releaseNumberFromSession(sessionId: string): Promise<void> {
    this.ctx.storage.sql.exec(
      "UPDATE numbers_index SET session_id = NULL WHERE session_id = ?",
      sessionId,
    );
  }
}
