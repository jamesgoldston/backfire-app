import type { SeedLedger } from "./types";

export type InstitutionKind = "credit-union" | "bank";

export type Institution = {
  id: string;
  name: string;
  shortName: string;
  kind: InstitutionKind;
  summary: string;
  hostnames: string[];
  currentHostnames: string[];
  futureHostnames: string[];
  portalHostnames: string[];
  mailHostname: string;
  helpHostname: string;
  futureMailHostname: string;
  futureHelpHostname: string;
  primaryHostname: string;
  cookieDomain: string;
  futureCookieDomain: string;
  memberNoun: string;
  idLabel: string;
};

function defineInstitution(
  institution: Pick<
    Institution,
    "id" | "name" | "shortName" | "kind" | "summary" | "memberNoun" | "idLabel"
  > & { label: string; futureApex: string },
): Institution {
  const primaryHostname = `${institution.label}.backfire.app`;
  const mailHostname = `mail.${institution.label}.backfire.app`;
  const helpHostname = `help.${institution.label}.backfire.app`;
  const futureApex = institution.futureApex;
  const futureHostnames = [
    futureApex,
    `www.${futureApex}`,
    `mail.${futureApex}`,
    `help.${futureApex}`,
  ];
  const currentHostnames = [primaryHostname, mailHostname, helpHostname];
  return {
    id: institution.id,
    name: institution.name,
    shortName: institution.shortName,
    kind: institution.kind,
    summary: institution.summary,
    currentHostnames,
    futureHostnames,
    hostnames: [...currentHostnames, ...futureHostnames],
    portalHostnames: [primaryHostname, futureApex, `www.${futureApex}`],
    mailHostname,
    helpHostname,
    futureMailHostname: `mail.${futureApex}`,
    futureHelpHostname: `help.${futureApex}`,
    primaryHostname,
    cookieDomain: primaryHostname,
    futureCookieDomain: futureApex,
    memberNoun: institution.memberNoun,
    idLabel: institution.idLabel,
  };
}

export const HEARTHWELL: Institution = defineInstitution({
  id: "hearthwell",
  name: "Hearthwell Credit Union",
  shortName: "Hearthwell",
  kind: "credit-union",
  summary: "Fictional credit union portal with accounts, activity, and a transfer screen.",
  label: "hearthwell",
  futureApex: "hearthwellcu.com",
  memberNoun: "member",
  idLabel: "Member number",
});

export const COPPERVALE: Institution = defineInstitution({
  id: "coppervale",
  name: "Coppervale Credit Union",
  shortName: "Coppervale",
  kind: "credit-union",
  summary: "Fictional credit union portal with a copper-and-teal layout, accounts, and a transfer screen.",
  label: "coppervale",
  futureApex: "coppervalecu.com",
  memberNoun: "member",
  idLabel: "Member number",
});

export const WISPWELL: Institution = defineInstitution({
  id: "wispwell",
  name: "Wispwell Bank",
  shortName: "Wispwell",
  kind: "bank",
  summary: "Fictional bank portal with a navy layout, accounts, activity, and a transfer screen.",
  label: "wispwell",
  futureApex: "wispwellbank.com",
  memberNoun: "customer",
  idLabel: "Customer number",
});

const INSTITUTIONS = new Map<string, Institution>([
  [HEARTHWELL.id, HEARTHWELL],
  [COPPERVALE.id, COPPERVALE],
  [WISPWELL.id, WISPWELL],
]);

const INSTITUTION_BY_HOST = new Map<string, Institution>();
for (const institution of INSTITUTIONS.values()) {
  for (const hostname of institution.hostnames) {
    INSTITUTION_BY_HOST.set(hostname, institution);
  }
}

export function listInstitutions(): Institution[] {
  return [HEARTHWELL, COPPERVALE, WISPWELL];
}

export function getInstitution(id: string): Institution | null {
  return INSTITUTIONS.get(id) ?? null;
}

export function institutionForHost(host: string): Institution | null {
  return INSTITUTION_BY_HOST.get(host.toLowerCase()) ?? null;
}

export function baitSiteKind(host: string): "portal" | "mail" | "help" | null {
  const institution = institutionForHost(host);
  if (!institution) {
    return null;
  }
  const hostname = host.toLowerCase();
  if (hostname === institution.mailHostname || hostname === institution.futureMailHostname) {
    return "mail";
  }
  if (hostname === institution.helpHostname || hostname === institution.futureHelpHostname) {
    return "help";
  }
  return "portal";
}

export function allBaitHostnames(): string[] {
  return listInstitutions().flatMap((institution) => institution.hostnames);
}

export function allCurrentBaitHostnames(): string[] {
  return listInstitutions().flatMap((institution) => institution.currentHostnames);
}

export function portalCookieDomain(host: string): string | undefined {
  const institution = institutionForHost(host);
  if (!institution) {
    return undefined;
  }
  const hostname = host.toLowerCase();
  if (institution.futureHostnames.includes(hostname)) {
    return institution.futureCookieDomain;
  }
  return institution.cookieDomain;
}

export function publicInstitution(institution: Institution) {
  return {
    id: institution.id,
    name: institution.name,
    hostname: institution.primaryHostname,
    hostnames: institution.currentHostnames,
    mailHostname: institution.mailHostname,
    helpHostname: institution.helpHostname,
    kind: institution.kind,
    summary: institution.summary,
  };
}

function daysAgo(now: number, days: number): number {
  return now - days * 24 * 60 * 60 * 1000;
}

export function seedHearthwellLedger(now: number): SeedLedger {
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
        postedAt: daysAgo(now, 6),
        description: "Payroll deposit",
        amountCents: 186_400,
        balanceAfterCents: 241_882,
      },
      {
        txId: "tx-1002",
        accountId: "chk-1001",
        postedAt: daysAgo(now, 4),
        description: "Neighborhood Market",
        amountCents: -6_428,
        balanceAfterCents: 235_454,
      },
      {
        txId: "tx-1003",
        accountId: "chk-1001",
        postedAt: daysAgo(now, 2),
        description: "Transfer from Rainy Day Savings",
        amountCents: 20_000,
        balanceAfterCents: 255_454,
      },
      {
        txId: "tx-1004",
        accountId: "chk-1001",
        postedAt: daysAgo(now, 1),
        description: "City Utilities",
        amountCents: -7_137,
        balanceAfterCents: 248_317,
      },
      {
        txId: "tx-2001",
        accountId: "sav-2001",
        postedAt: daysAgo(now, 8),
        description: "Opening deposit",
        amountCents: 1_045_000,
        balanceAfterCents: 1_045_000,
      },
      {
        txId: "tx-2002",
        accountId: "sav-2001",
        postedAt: daysAgo(now, 2),
        description: "Transfer to Everyday Checking",
        amountCents: -20_000,
        balanceAfterCents: 1_025_000,
      },
    ],
  };
}

export function seedCoppervaleLedger(now: number): SeedLedger {
  return {
    member: {
      displayName: "Jordan Hale",
      memberNumber: "CV-22017",
    },
    accounts: [
      {
        accountId: "chk-3101",
        kind: "checking",
        nickname: "Copper Checking",
        balanceCents: 412_880,
      },
      {
        accountId: "sav-3201",
        kind: "savings",
        nickname: "Valley Savings",
        balanceCents: 875_250,
      },
    ],
    transactions: [
      {
        txId: "tx-3101",
        accountId: "chk-3101",
        postedAt: daysAgo(now, 5),
        description: "Workshop payroll",
        amountCents: 214_600,
        balanceAfterCents: 398_140,
      },
      {
        txId: "tx-3102",
        accountId: "chk-3101",
        postedAt: daysAgo(now, 3),
        description: "Ridgeway Grocers",
        amountCents: -8_215,
        balanceAfterCents: 389_925,
      },
      {
        txId: "tx-3103",
        accountId: "chk-3101",
        postedAt: daysAgo(now, 2),
        description: "Transfer from Valley Savings",
        amountCents: 35_000,
        balanceAfterCents: 424_925,
      },
      {
        txId: "tx-3104",
        accountId: "chk-3101",
        postedAt: daysAgo(now, 1),
        description: "Coppervale Power",
        amountCents: -12_045,
        balanceAfterCents: 412_880,
      },
      {
        txId: "tx-3201",
        accountId: "sav-3201",
        postedAt: daysAgo(now, 9),
        description: "Opening deposit",
        amountCents: 910_250,
        balanceAfterCents: 910_250,
      },
      {
        txId: "tx-3202",
        accountId: "sav-3201",
        postedAt: daysAgo(now, 2),
        description: "Transfer to Copper Checking",
        amountCents: -35_000,
        balanceAfterCents: 875_250,
      },
    ],
  };
}

export function seedWispwellLedger(now: number): SeedLedger {
  return {
    member: {
      displayName: "Morgan Ellis",
      memberNumber: "WB-44190",
    },
    accounts: [
      {
        accountId: "chk-5101",
        kind: "checking",
        nickname: "Primary Checking",
        balanceCents: 186_440,
      },
      {
        accountId: "sav-5201",
        kind: "savings",
        nickname: "Reserve Savings",
        balanceCents: 2_140_000,
      },
    ],
    transactions: [
      {
        txId: "tx-5101",
        accountId: "chk-5101",
        postedAt: daysAgo(now, 7),
        description: "Salary credit",
        amountCents: 242_000,
        balanceAfterCents: 251_180,
      },
      {
        txId: "tx-5102",
        accountId: "chk-5101",
        postedAt: daysAgo(now, 4),
        description: "Harbor Pharmacy",
        amountCents: -3_860,
        balanceAfterCents: 247_320,
      },
      {
        txId: "tx-5103",
        accountId: "chk-5101",
        postedAt: daysAgo(now, 2),
        description: "Transfer from Reserve Savings",
        amountCents: 15_000,
        balanceAfterCents: 262_320,
      },
      {
        txId: "tx-5104",
        accountId: "chk-5101",
        postedAt: daysAgo(now, 1),
        description: "Wispwell Mortgage draft",
        amountCents: -75_880,
        balanceAfterCents: 186_440,
      },
      {
        txId: "tx-5201",
        accountId: "sav-5201",
        postedAt: daysAgo(now, 10),
        description: "Opening deposit",
        amountCents: 2_155_000,
        balanceAfterCents: 2_155_000,
      },
      {
        txId: "tx-5202",
        accountId: "sav-5201",
        postedAt: daysAgo(now, 2),
        description: "Transfer to Primary Checking",
        amountCents: -15_000,
        balanceAfterCents: 2_140_000,
      },
    ],
  };
}

export function seedInstitutionLedger(institutionId: string, now: number): SeedLedger {
  if (institutionId === COPPERVALE.id) {
    return seedCoppervaleLedger(now);
  }
  if (institutionId === WISPWELL.id) {
    return seedWispwellLedger(now);
  }
  return seedHearthwellLedger(now);
}
