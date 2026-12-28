import type { BaitToolCatalogItem } from "./types";

export const FAKE_INSTITUTION_TOOL_ID = "fake-institution";
export const BAIT_MACHINE_TOOL_ID = "machine";
export const PHONE_LINE_TOOL_ID = "phone-line";

export const BAIT_TOOL_CATALOG: BaitToolCatalogItem[] = [
  {
    id: FAKE_INSTITUTION_TOOL_ID,
    name: "Fake institution",
    summary: "Fictional portals for Hearthwell Credit Union, Coppervale Credit Union, and Wispwell Bank. Sign-in uses the session username and password.",
    availability: "available",
  },
  {
    id: "evidence",
    name: "Evidence capture",
    summary: "Upload screenshots, chat logs, and PDFs. Portal login, page views, and failed transfers are logged automatically.",
    availability: "available",
  },
  {
    id: "persona",
    name: "Persona kit",
    summary: "Fictional bait identity and generated documents for this session. Not valid identity papers.",
    availability: "available",
  },
  {
    id: "calls",
    name: "Call handling",
    summary: "Inbound bait numbers answered from the console. Voice calling is not available yet.",
    availability: "unavailable",
  },
  {
    id: PHONE_LINE_TOOL_ID,
    name: "Phone number",
    summary: "Assign a number this account owns, then keep SMS history on the session. Live send and receive stay blocked until a number provider is connected.",
    availability: "available",
  },
  {
    id: BAIT_MACHINE_TOOL_ID,
    name: "Bait machine",
    summary: "Optional Windows host for this session. The machine is not set up yet, and choosing it does not start a computer.",
    availability: "unavailable",
  },
];

export function getCatalogTool(id: string): BaitToolCatalogItem | null {
  return BAIT_TOOL_CATALOG.find((item) => item.id === id) ?? null;
}
