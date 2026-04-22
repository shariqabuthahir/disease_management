function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function stringify(
  header: string[],
  rows: Array<Record<string, unknown>>,
): string {
  const lines: string[] = [];
  lines.push(header.map(csvEscape).join(","));
  for (const r of rows) {
    lines.push(header.map((h) => csvEscape(r[h])).join(","));
  }
  return lines.join("\n") + "\n";
}

