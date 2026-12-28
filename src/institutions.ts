import type { SeedLedger } from "./types";

export type Institution = {
  id: string;
  name: string;
  hostnames: string[];
  primaryHostname: string;
};

export const HEARTHWELL: Institution = {
  id: "hearthwell",
  name: "Hearthwell Credit Union",
  hostnames: ["hearthwellcu.com", "www.hearthwellcu.com", "online.hearthwellcu.com"],
  primaryHostname: "online.hearthwellcu.com",
};

const INSTITUTIONS = new Map<string, Institution>([[HEARTHWELL.id, HEARTHWELL]]);

export function getInstitution(id: string): Institution | null {
  return INSTITUTIONS.get(id) ?? null;
}

export function seedHearthwellLedger(now: number): SeedLedger {
  const day = 24 * 60 * 60 * 1000;
  return {
    member: {
      displayName: "Avery Chen",
      memberNumber: "HW-10482",
    },
    accounts: [
      {
        accountId: "chk-1001",
        kind: "checking",
        nickname: "Everyday Checking",
        balanceCents: 248_317,
      },
      {
        accountId: "sav-2001",
        kind: "savings",
        nickname: "Rainy Day Savings",
        balanceCents: 1_025_000,
      },
    ],
    transactions: [
      {
        txId: "tx-1001",
        accountId: "chk-1001",
        postedAt: now - 6 * day,
        description: "Payroll deposit",
        amountCents: 186_400,
        balanceAfterCents: 241_882,
      },
      {
        txId: "tx-1002",
        accountId: "chk-1001",
        postedAt: now - 4 * day,
        description: "Neighborhood Market",
        amountCents: -6_428,
        balanceAfterCents: 235_454,
      },
      {
        txId: "tx-1003",
        accountId: "chk-1001",
        postedAt: now - 2 * day,
        description: "Transfer from Rainy Day Savings",
        amountCents: 20_000,
        balanceAfterCents: 255_454,
      },
      {
        txId: "tx-1004",
        accountId: "chk-1001",
        postedAt: now - day,
        description: "City Utilities",
        amountCents: -7_137,
        balanceAfterCents: 248_317,
      },
      {
        txId: "tx-2001",
        accountId: "sav-2001",
        postedAt: now - 8 * day,
        description: "Opening deposit",
        amountCents: 1_045_000,
        balanceAfterCents: 1_045_000,
      },
      {
        txId: "tx-2002",
        accountId: "sav-2001",
        postedAt: now - 2 * day,
        description: "Transfer to Everyday Checking",
        amountCents: -20_000,
        balanceAfterCents: 1_025_000,
      },
    ],
  };
}
