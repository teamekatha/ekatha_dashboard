"use client";

import type { ComparisonMatrix } from "@/lib/types";
import { MATCH_LABEL, MATCH_PRINT_COLOR } from "./matchStatus";

/**
 * The comparison table, on paper.
 *
 * A reviewer takes this table into a meeting, and what they need there is the
 * table itself — one fact per row, one document per column — not the whole
 * review screen around it. So this renders *only* the matrix into a detached
 * document and hands it to the browser's print dialog, where "Save as PDF" is
 * the export. Nothing is asked of the server: the matrix is derived on read
 * from the extracts and corrections, so the sheet always says exactly what the
 * screen behind it says, including a correction saved a second ago.
 *
 * It is deliberately not the printable record in `pdf.ts`. That document states
 * facts about a decided application; this one is working material — verdicts,
 * disagreements, the things still to be checked — and it is available while the
 * application is still unreviewed, which the record is not.
 */

export interface ComparisonPrintMeta {
  /** Who the application is for; the heading of the sheet. */
  applicant: string;
  /** Application reference, printed under the name. */
  reference?: string;
  /** ISO timestamp of submission. */
  submittedAt?: string;
}

export function printComparisonMatrix(matrix: ComparisonMatrix, meta: ComparisonPrintMeta) {
  if (typeof window === "undefined" || matrix.columns.length === 0) return;

  const fileName = buildFileName(meta);

  // Off-screen rather than hidden: a `display:none` frame does not print in
  // several browsers, and a zero-sized one lays its content out at zero width.
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText =
    "position:fixed;left:-10000px;top:0;width:1200px;height:900px;border:0;opacity:0;pointer-events:none;";
  frame.srcdoc = buildComparisonPrintDocument(matrix, meta, fileName);

  const previousTitle = document.title;
  let finished = false;
  const cleanup = () => {
    if (finished) return;
    finished = true;
    document.title = previousTitle;
    // Detach on the next tick: `afterprint` fires while `print()` is still on
    // the stack, and pulling the document out from under it cancels the job.
    window.setTimeout(() => frame.remove(), 0);
  };

  frame.onload = () => {
    const win = frame.contentWindow;
    if (!win) {
      cleanup();
      return;
    }
    // Browsers name the saved PDF after the document title — the top document's
    // in some, the frame's in others. Set both, and put this page's back after.
    document.title = fileName;
    win.addEventListener("afterprint", cleanup);
    win.focus();
    win.print();
    // Safari never fires `afterprint` from a detached frame; don't leak the node.
    window.setTimeout(cleanup, 60_000);
  };

  document.body.appendChild(frame);
}

function buildFileName(meta: ComparisonPrintMeta): string {
  const who = meta.applicant.trim().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-");
  return ["Document-comparison", who || null, meta.reference || null].filter(Boolean).join("_");
}

/** Exported so the sheet can be rendered and looked at without a print dialog. */
export function buildComparisonPrintDocument(
  matrix: ComparisonMatrix,
  meta: ComparisonPrintMeta,
  title = buildFileName(meta),
): string {
  // Each document adds a column, and past two of them the row no longer fits
  // across a portrait page without the values wrapping to unreadable slivers.
  const landscape = matrix.columns.length > 2;
  const fontSize = matrix.columns.length > 3 ? "8.5pt" : "9.5pt";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<style>
  @page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 12mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body {
    margin: 0;
    font-family: ui-sans-serif, system-ui, "Segoe UI", Roboto, Arial, sans-serif;
    font-size: ${fontSize};
    color: #1c1917;
  }
  header { border-bottom: 1.5pt solid #1c1917; padding-bottom: 6pt; margin-bottom: 10pt; }
  h1 { font-size: 14pt; margin: 0; letter-spacing: -0.01em; }
  .applicant { font-size: 11pt; font-weight: 600; margin: 3pt 0 0; }
  .meta { font-size: 8pt; color: #57534e; margin: 2pt 0 0; }
  .summary { margin: 0 0 8pt; font-size: 8.5pt; color: #44403c; }
  .summary b { color: #1c1917; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th, td {
    border: 0.5pt solid #d6d3d1;
    padding: 5pt 6pt;
    text-align: left;
    vertical-align: top;
    word-wrap: break-word;
    overflow-wrap: anywhere;
  }
  thead th {
    background: #f5f5f4;
    font-size: 7.5pt;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #57534e;
  }
  tbody th { background: #fafaf9; font-weight: 600; }
  .form-value { display: block; margin-top: 2pt; font-weight: 400; font-size: 7.5pt; color: #57534e; }
  .na { color: #a8a29e; font-style: italic; }
  .verdict {
    display: inline-block;
    border-radius: 8pt;
    padding: 1.5pt 5pt;
    font-size: 7.5pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }
  .detail { margin: 3pt 0 0; font-size: 7.5pt; line-height: 1.35; color: #57534e; }
  footer { margin-top: 8pt; font-size: 7.5pt; color: #57534e; }
</style>
</head>
<body>
<header>
  <h1>Document comparison</h1>
  <p class="applicant">${esc(meta.applicant || "Application")}</p>
  <p class="meta">${esc(metaLine(meta))}</p>
</header>

<p class="summary">${summaryLine(matrix)}</p>

<table>
  <thead>
    <tr>
      <th style="width:16%">Parameter</th>
      ${matrix.columns.map((c) => `<th>${esc(c.label)}</th>`).join("")}
      <th style="width:16%">Verification</th>
    </tr>
  </thead>
  <tbody>
    ${matrix.rows.map((row) => renderRow(row, matrix)).join("\n")}
  </tbody>
</table>

<footer>
  Read across each row. Anything marked <b>Mismatch</b> or <b>Check</b> needs the scans looked at
  before this application is approved. <span class="na">N/A</span> means that document does not
  state this value &mdash; it is not a disagreement.
</footer>
</body>
</html>`;
}

function renderRow(row: ComparisonMatrix["rows"][number], matrix: ComparisonMatrix): string {
  const cells = matrix.columns
    .map((c) => {
      const value = row.cells[c.docType];
      return `<td>${value ? esc(value) : '<span class="na">N/A</span>'}</td>`;
    })
    .join("");

  const colour = MATCH_PRINT_COLOR[row.status] ?? MATCH_PRINT_COLOR.NA;

  return `<tr>
      <th>${esc(row.label)}${
        row.formValue
          ? `<span class="form-value">On the form: ${esc(row.formValue)}</span>`
          : ""
      }</th>
      ${cells}
      <td>
        <span class="verdict" style="color:${colour.fg};background:${colour.bg}">${esc(
          MATCH_LABEL[row.status] ?? row.status,
        )}</span>
        ${row.detail ? `<p class="detail">${esc(row.detail)}</p>` : ""}
      </td>
    </tr>`;
}

function metaLine(meta: ComparisonPrintMeta): string {
  const parts: string[] = [];
  if (meta.reference) parts.push(`Reference ${meta.reference}`);
  if (meta.submittedAt) {
    parts.push(`Submitted ${new Date(meta.submittedAt).toLocaleString("en-IN")}`);
  }
  parts.push(`Printed ${new Date().toLocaleString("en-IN")}`);
  return parts.join(" · ");
}

function summaryLine(matrix: ComparisonMatrix): string {
  const s = matrix.summary;
  const counts: Array<[number, string]> = [
    [s.matched, "matched"],
    [s.mismatched, "mismatch"],
    [s.review, "to check"],
    [s.missing, "not found"],
  ];
  const body = counts
    .filter(([n]) => n > 0)
    .map(([n, label]) => `<b>${n}</b> ${label}`)
    .join(" · ");
  return `${matrix.rows.length} parameters across ${matrix.columns.length} document${
    matrix.columns.length === 1 ? "" : "s"
  }${body ? ` — ${body}` : ""}`;
}

/**
 * Values come off a scan of someone's Aadhaar card and are pasted into markup
 * here; a stray `<` in an OCR read would otherwise eat the rest of the row.
 */
function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
