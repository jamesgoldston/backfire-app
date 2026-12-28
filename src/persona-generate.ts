import type { SessionPersona } from "./types";

const FIRST_NAMES = [
  "Avery",
  "Blair",
  "Casey",
  "Drew",
  "Eden",
  "Finley",
  "Gray",
  "Harper",
  "Indigo",
  "Jules",
  "Kai",
  "Logan",
  "Marlow",
  "Noel",
  "Oakley",
  "Parker",
  "Quinn",
  "Reese",
  "Sawyer",
  "Tatum",
];

const LAST_NAMES = [
  "Alden",
  "Bennett",
  "Calder",
  "Dorian",
  "Ellison",
  "Frost",
  "Glen",
  "Hale",
  "Ives",
  "Keene",
  "Lang",
  "Moss",
  "Nash",
  "Owen",
  "Pell",
  "Quill",
  "Rowe",
  "Shaw",
  "Tolliver",
  "Voss",
];

const STREETS = [
  "Willow Court",
  "Cedar Lane",
  "Maple Street",
  "Harbor Road",
  "Orchard Way",
  "Pine Terrace",
  "Mill Road",
  "Lakeview Drive",
];

const CITIES = [
  { city: "Millhaven", region: "OR", postal: "97000" },
  { city: "Redfern", region: "WA", postal: "98000" },
  { city: "Larkspur", region: "ID", postal: "83000" },
  { city: "Westbridge", region: "MT", postal: "59000" },
];

const OCCUPATIONS = [
  "Library clerk",
  "Night baker",
  "Bicycle mechanic",
  "Museum attendant",
  "Garden center cashier",
  "Radio dispatcher",
  "Print shop clerk",
  "Community choir director",
];

function randomIndex(length: number): number {
  const bytes = crypto.getRandomValues(new Uint8Array(1));
  return bytes[0]! % length;
}

function pick<T>(items: T[]): T {
  return items[randomIndex(items.length)]!;
}

function randomDigits(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return [...bytes].map((byte) => String(byte % 10)).join("");
}

export function institutionMemberPrefix(institutionId: string): string {
  if (institutionId === "coppervale") return "CV";
  if (institutionId === "wispwell") return "WW";
  return "HW";
}

export function generateSessionPersona(institutionId: string): SessionPersona {
  const place = pick(CITIES);
  const house = 100 + randomIndex(800);
  return {
    displayName: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
    address: `${house} ${pick(STREETS)}, ${place.city}, ${place.region} ${place.postal}`,
    occupation: pick(OCCUPATIONS),
    memberNumber: `${institutionMemberPrefix(institutionId)}-${randomDigits(5)}`,
    phoneAlias: `555-01${randomDigits(2)}`,
  };
}

export function generateConsolePhoneNumber(): { e164: string; displayNumber: string } {
  const line = randomDigits(4);
  return {
    e164: `+155501${line}`,
    displayNumber: `555-01${line.slice(0, 2)}-${line.slice(2)}`,
  };
}
