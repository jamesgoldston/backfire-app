import type { BaitToolCatalogItem } from "./types";

export const FAKE_INSTITUTION_TOOL_ID = "fake-institution";
export const BAIT_WEBMAIL_TOOL_ID = "bait-webmail";
export const BAIT_SUPPORT_TOOL_ID = "bait-support";

export const BAIT_TOOL_CATALOG: BaitToolCatalogItem[] = [
  {
    id: FAKE_INSTITUTION_TOOL_ID,
    name: "Fake institution",
    summary: "Fictional portals for Hearthwell Credit Union, Coppervale Credit Union, and Wispwell Bank. Sign-in uses the session username and password.",
    availability: "available",
  },
  {
    id: "bait-sites",
    name: "Bait sites",
    summary: "Fictional member inbox and support desk on the session institution hosts. They use the same username and password as the portal.",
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
    summary: "Inbound bait numbers answered from the console. Not available in this console yet.",
    availability: "unavailable",
  },
  {
    id: "machine",
    name: "Bait machine",
    summary: "Isolated Windows host the operator controls. Not available in this console yet.",
    availability: "unavailable",
  },
];

export function getCatalogTool(id: string): BaitToolCatalogItem | null {
  return BAIT_TOOL_CATALOG.find((item) => item.id === id) ?? null;
}
