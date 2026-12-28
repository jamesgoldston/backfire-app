import { formatDate, formatUsd } from "./html";
import type { BaitDocumentKind, BaitLedger, SessionPersona } from "./types";

export type DocumentSource = {
  persona: SessionPersona;
  ledger: BaitLedger | null;
  institutionName: string;
  sessionId: string;
  generatedAt: number;
};

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const LEFT = 54;
const RIGHT = 558;

export function documentFilename(kind: BaitDocumentKind): string {
  if (kind === "welcome") {
    return "fictional-welcome-letter.pdf";
  }
  if (kind === "statement") {
    return "fictional-statement.pdf";
  }
  if (kind === "invoice") {
    return "fictional-invoice.pdf";
  }
  return "fictional-shipping-notice.pdf";
}

function pdfSafe(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("(", "\\(")
    .replaceAll(")", "\\)")
    .replace(/[^\x20-\x7E]/g, "?");
}

function wrapText(value: string, width: number): string[] {
  const words = value.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [""];
  }
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > width && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

class PdfCanvas {
  private readonly ops: string[] = [];
  y = 700;

  fill(r: number, g: number, b: number): void {
    this.ops.push(`${r} ${g} ${b} rg`);
  }

  stroke(r: number, g: number, b: number): void {
    this.ops.push(`${r} ${g} ${b} RG`);
  }

  rect(x: number, y: number, w: number, h: number, fill = true): void {
    this.ops.push(`${x} ${y} ${w} ${h} re ${fill ? "f" : "S"}`);
  }

  line(x1: number, y1: number, x2: number, y2: number): void {
    this.ops.push(`${x1} ${y1} m ${x2} ${y2} l S`);
  }

  text(value: string, x: number, y: number, size: number, bold = false): void {
    this.ops.push("BT");
    this.ops.push(`/${bold ? "F2" : "F1"} ${size} Tf`);
    this.ops.push(`${x} ${y} Td`);
    this.ops.push(`(${pdfSafe(value)}) Tj`);
    this.ops.push("ET");
  }

  paragraph(value: string, size = 11, bold = false, width = 78): void {
    for (const line of wrapText(value, width)) {
      this.text(line, LEFT, this.y, size, bold);
      this.y -= size + 5;
    }
  }

  gap(amount = 12): void {
    this.y -= amount;
  }

  stream(): string {
    return this.ops.join("\n");
  }
}

function banner(page: PdfCanvas, kicker: string): void {
  page.fill(0.11, 0.26, 0.2);
  page.rect(0, 736, PAGE_WIDTH, 56, true);
  page.fill(1, 1, 1);
  page.text("FICTIONAL BAIT DOCUMENT", LEFT, 762, 11, true);
  page.text(kicker, LEFT, 746, 10, false);
  page.fill(0.55, 0.18, 0.12);
  page.rect(0, 712, PAGE_WIDTH, 24, true);
  page.fill(1, 1, 1);
  page.text("Not a valid identity document. Session use only.", LEFT, 720, 10, true);
  page.fill(0.14, 0.16, 0.15);
  page.y = 688;
}

function footer(page: PdfCanvas, sessionId: string, generatedAt: number): void {
  page.stroke(0.75, 0.72, 0.68);
  page.line(LEFT, 48, RIGHT, 48);
  page.fill(0.35, 0.33, 0.31);
  page.text(
    `Backfire session ${sessionId.slice(0, 8)}  ·  ${formatDate(generatedAt)}  ·  Original fictional layout`,
    LEFT,
    32,
    9,
  );
  page.text("This paper is not issued by a real bank, agency, or employer.", LEFT, 20, 9);
}

function identityBlock(page: PdfCanvas, persona: SessionPersona): void {
  page.fill(0.14, 0.16, 0.15);
  page.paragraph(persona.displayName, 16, true, 48);
  page.fill(0.28, 0.3, 0.29);
  page.paragraph(persona.address, 11, false, 72);
  page.paragraph(`${persona.occupation}  ·  ${persona.phoneAlias}`, 11, false, 72);
  page.paragraph(`Member ${persona.memberNumber}`, 11, true, 48);
  page.gap(8);
}

function welcomeLetter(source: DocumentSource): PdfCanvas {
  const page = new PdfCanvas();
  banner(page, source.institutionName);
  footer(page, source.sessionId, source.generatedAt);
  page.fill(0.14, 0.16, 0.15);
  page.paragraph("Welcome letter", 20, true, 40);
  page.gap(6);
  identityBlock(page, source.persona);
  page.paragraph(`Dear ${source.persona.displayName},`, 12, false, 72);
  page.gap(4);
  page.paragraph(
    `Welcome to ${source.institutionName}. This letter is a fictional bait paper for one operator session. It uses the persona kit on that session so the name, address, occupation, member number, and phone alias stay consistent.`,
    11,
    false,
    78,
  );
  page.gap(4);
  page.paragraph(
    "Keep this letter on the bait machine. It is not a government ID, not a bank-issued original, and not proof of employment.",
    11,
    false,
    78,
  );
  page.gap(10);
  page.paragraph("Member services desk", 11, true, 40);
  page.paragraph(source.institutionName, 11, false, 40);
  page.paragraph("Fictional correspondence, Millhaven branch", 11, false, 48);
  return page;
}

function statementPdf(source: DocumentSource): PdfCanvas {
  const page = new PdfCanvas();
  banner(page, `${source.institutionName} statement`);
  footer(page, source.sessionId, source.generatedAt);
  page.fill(0.14, 0.16, 0.15);
  page.paragraph("Account statement", 20, true, 40);
  page.gap(4);
  identityBlock(page, source.persona);
  const ledger = source.ledger;
  if (!ledger) {
    page.paragraph("The session ledger is closed. This statement lists the persona only.", 11, false, 78);
    return page;
  }
  page.paragraph("Accounts", 13, true, 40);
  page.gap(2);
  for (const account of ledger.accounts) {
    page.fill(0.14, 0.16, 0.15);
    page.text(account.nickname, LEFT, page.y, 11, true);
    page.text(formatUsd(account.balanceCents), 430, page.y, 11, true);
    page.y -= 16;
    page.fill(0.35, 0.33, 0.31);
    page.text(`${account.kind}  ·  ${account.accountId}`, LEFT, page.y, 10, false);
    page.y -= 18;
  }
  page.gap(6);
  page.fill(0.14, 0.16, 0.15);
  page.paragraph("Recent activity", 13, true, 40);
  page.gap(2);
  const recent = ledger.transactions.slice(-8);
  if (recent.length === 0) {
    page.paragraph("No transactions on this fictional ledger.", 11, false, 72);
  }
  for (const tx of recent) {
    page.fill(0.14, 0.16, 0.15);
    page.text(formatDate(tx.postedAt), LEFT, page.y, 10, false);
    page.text(tx.description.slice(0, 42), 140, page.y, 10, false);
    page.text(formatUsd(tx.amountCents), 430, page.y, 10, true);
    page.y -= 16;
  }
  page.gap(8);
  page.fill(0.28, 0.3, 0.29);
  page.paragraph(
    "Balances are integer cents inside this bait session. No money moves on real payment rails.",
    10,
    false,
    82,
  );
  return page;
}

function invoicePdf(source: DocumentSource): PdfCanvas {
  const page = new PdfCanvas();
  banner(page, "Millhaven Hardware Co.");
  footer(page, source.sessionId, source.generatedAt);
  page.fill(0.14, 0.16, 0.15);
  page.paragraph("Invoice", 20, true, 40);
  page.paragraph("Millhaven Hardware Co.  ·  fictional merchant", 11, false, 56);
  page.gap(6);
  page.paragraph("Bill to", 11, true, 20);
  identityBlock(page, source.persona);
  page.paragraph(`Invoice MH-${source.persona.memberNumber.replaceAll(/[^A-Za-z0-9]/g, "")}`, 11, true, 40);
  page.paragraph(`Issued ${formatDate(source.generatedAt)}`, 11, false, 40);
  page.gap(8);
  const rows = [
    { item: "Porch lantern", amount: "$24.00" },
    { item: "Garden twine", amount: "$6.50" },
    { item: "Delivery to Willow Court", amount: "$8.00" },
  ];
  page.fill(0.14, 0.16, 0.15);
  page.text("Item", LEFT, page.y, 11, true);
  page.text("Amount", 470, page.y, 11, true);
  page.y -= 10;
  page.stroke(0.75, 0.72, 0.68);
  page.line(LEFT, page.y, RIGHT, page.y);
  page.y -= 18;
  for (const row of rows) {
    page.fill(0.14, 0.16, 0.15);
    page.text(row.item, LEFT, page.y, 11, false);
    page.text(row.amount, 470, page.y, 11, false);
    page.y -= 18;
  }
  page.stroke(0.75, 0.72, 0.68);
  page.line(LEFT, page.y + 8, RIGHT, page.y + 8);
  page.text("Total due", LEFT, page.y - 8, 12, true);
  page.text("$38.50", 470, page.y - 8, 12, true);
  page.y -= 36;
  page.fill(0.28, 0.3, 0.29);
  page.paragraph(
    "This invoice is a fictional bait document. Millhaven Hardware Co. is not a real employer or merchant of record.",
    10,
    false,
    82,
  );
  return page;
}

function shippingPdf(source: DocumentSource): PdfCanvas {
  const page = new PdfCanvas();
  banner(page, "Millhaven Parcel Desk");
  footer(page, source.sessionId, source.generatedAt);
  page.fill(0.14, 0.16, 0.15);
  page.paragraph("Shipping notice", 20, true, 40);
  page.paragraph("Millhaven Parcel Desk  ·  fictional courier", 11, false, 56);
  page.gap(6);
  page.paragraph("Ship to", 11, true, 20);
  identityBlock(page, source.persona);
  const tracking = `MP-${source.persona.memberNumber.replaceAll(/[^A-Za-z0-9]/g, "")}-A`;
  page.paragraph(`Tracking alias ${tracking}`, 12, true, 40);
  page.paragraph(`Notice date ${formatDate(source.generatedAt)}`, 11, false, 40);
  page.gap(8);
  page.paragraph("Parcel", 13, true, 20);
  page.paragraph("1 carton  ·  porch lantern and garden twine", 11, false, 56);
  page.paragraph("Status: held at the Millhaven desk for pickup", 11, false, 56);
  page.gap(8);
  page.paragraph(
    "Use this notice on the bait machine when a caller asks about a delivery. It is not a real carrier label and it is not a valid identity document.",
    11,
    false,
    78,
  );
  return page;
}

function assemblePdf(content: string): Uint8Array {
  const encoder = new TextEncoder();
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>`,
    `<< /Length ${encoder.encode(content).byteLength} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets = [0];
  for (let index = 0; index < objects.length; index += 1) {
    offsets.push(encoder.encode(body).byteLength);
    body += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xrefAt = encoder.encode(body).byteLength;
  body += `xref\n0 ${objects.length + 1}\n`;
  body += "0000000000 65535 f \n";
  for (let index = 1; index < offsets.length; index += 1) {
    body += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return encoder.encode(body);
}

export function buildBaitDocumentPdf(kind: BaitDocumentKind, source: DocumentSource): Uint8Array {
  const page =
    kind === "welcome"
      ? welcomeLetter(source)
      : kind === "statement"
        ? statementPdf(source)
        : kind === "invoice"
          ? invoicePdf(source)
          : shippingPdf(source);
  return assemblePdf(page.stream());
}
