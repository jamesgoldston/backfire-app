import { DurableObject } from "cloudflare:workers";
import { tokensMatch } from "./crypto";
import type {
  BaitLedger,
  BaitSessionMeta,
  LedgerAccount,
  LedgerMember,
  LedgerTransaction,
  SeedLedger,
  SessionStatus,
} from "./types";

type MetaRow = {
  session_id: string;
  user_id: string;
  institution_id: string;
  hostname: string;
  portal_token_hash: string;
  unlock_token_hash: string;
  unlock_consumed: number;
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
    unlockConsumed: row.unlock_consumed === 1,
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
      `);
    });
  }

  private readMetaRow(): MetaRow | null {
    return (
      this.ctx.storage.sql
        .exec<MetaRow>(
          `SELECT session_id, user_id, institution_id, hostname, portal_token_hash, unlock_token_hash,
                  unlock_consumed, status, created_at, expires_at
           FROM meta LIMIT 1`,
        )
        .toArray()[0] ?? null
    );
  }

  private expireIfNeeded(row: MetaRow): MetaRow {
    if (row.status === "active" && row.expires_at <= Date.now()) {
      this.ctx.storage.sql.exec("UPDATE meta SET status = 'expired' WHERE session_id = ?", row.session_id);
      return { ...row, status: "expired" };
    }
    return row;
  }

  async create(input: {
    sessionId: string;
    userId: string;
    institutionId: string;
    hostname: string;
    portalTokenHash: string;
    unlockTokenHash: string;
    createdAt: number;
    expiresAt: number;
    ledger: SeedLedger;
  }): Promise<BaitSessionMeta> {
    this.ctx.storage.sql.exec(
      `INSERT INTO meta (
         session_id, user_id, institution_id, hostname, portal_token_hash, unlock_token_hash,
         unlock_consumed, status, created_at, expires_at
       ) VALUES (?, ?, ?, ?, ?, ?, 0, 'active', ?, ?)`,
      input.sessionId,
      input.userId,
      input.institutionId,
      input.hostname,
      input.portalTokenHash,
      input.unlockTokenHash,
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
    return {
      sessionId: input.sessionId,
      userId: input.userId,
      institutionId: input.institutionId,
      hostname: input.hostname,
      status: "active",
      createdAt: input.createdAt,
      expiresAt: input.expiresAt,
      unlockConsumed: false,
    };
  }

  async getMeta(): Promise<BaitSessionMeta | null> {
    const row = this.readMetaRow();
    if (!row) {
      return null;
    }
    return mapMeta(this.expireIfNeeded(row));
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

  async consumeUnlockToken(token: string): Promise<{ portalTokenNeeded: true; expiresAt: number } | null> {
    const row = this.readMetaRow();
    if (!row) {
      return null;
    }
    const current = this.expireIfNeeded(row);
    if (current.status !== "active" || current.unlock_consumed === 1) {
      return null;
    }
    if (!(await tokensMatch(token, current.unlock_token_hash))) {
      return null;
    }
    this.ctx.storage.sql.exec("UPDATE meta SET unlock_consumed = 1 WHERE session_id = ?", current.session_id);
    return { portalTokenNeeded: true, expiresAt: current.expires_at };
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
    this.ctx.storage.sql.exec("UPDATE meta SET status = 'revoked' WHERE session_id = ?", row.session_id);
    this.ctx.storage.sql.exec("UPDATE portal_ui SET signed_in = 0");
    return mapMeta({ ...row, status: "revoked" });
  }

  async remintUnlockToken(unlockTokenHash: string): Promise<BaitSessionMeta | null> {
    const row = this.readMetaRow();
    if (!row) {
      return null;
    }
    const current = this.expireIfNeeded(row);
    if (current.status !== "active") {
      return null;
    }
    this.ctx.storage.sql.exec(
      "UPDATE meta SET unlock_token_hash = ?, unlock_consumed = 0 WHERE session_id = ?",
      unlockTokenHash,
      current.session_id,
    );
    return mapMeta({ ...current, unlock_consumed: 0 });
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
    return this.getLedger();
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
