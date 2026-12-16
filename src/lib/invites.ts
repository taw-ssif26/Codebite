import { EXPERIENCE, FIELDS, GRADES } from '@/lib/constants';

export type InviteRow = {
  kind: 'student' | 'ambassador';
  full_name: string; email: string; phone: string; institution: string; department: string;
  grade: string; address: string; experience: string; preferred_field: string;
};

export type ParsedRow = { line: number; row: InviteRow; problems: string[] };

const HEADERS: Record<keyof InviteRow, string[]> = {
  kind: ['type', 'kind', 'role'],
  full_name: ['name', 'fullname', 'studentname'],
  email: ['email', 'emailaddress'],
  phone: ['phone', 'phonenumber', 'mobile'],
  institution: ['institution', 'school', 'college', 'university'],
  department: ['department', 'dept'],
  grade: ['level', 'grade', 'class'],
  address: ['address', 'fulladdress'],
  experience: ['experience', 'codingexperience'],
  preferred_field: ['field', 'preferredfield', 'track'],
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Quote-aware split. Handles CSV and tab-separated text (copied from Google Sheets). */
export function parseDelimited(text: string, delim: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === delim) {
      row.push(cell); cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/** Matches a level, experience or field by its value or its label, ignoring case and punctuation. */
function pick(list: { value: string; label: string }[], raw: string): string {
  const v = norm(raw);
  if (!v) return '';
  const hit = list.find((x) => norm(x.value) === v || norm(x.label) === v);
  return hit ? hit.value : '';
}

/** Turns pasted text or CSV contents into rows. Missing optional fields stay blank for the invitee to complete. */
export function parseInvites(text: string): { rows: ParsedRow[]; error?: string } {
  const delim = text.split(/\r?\n/)[0]?.includes('\t') ? '\t' : ',';
  const table = parseDelimited(text.replace(/^\uFEFF/, ''), delim);
  if (table.length < 2) return { rows: [], error: 'Include a header row and at least one person.' };

  const headerKeys = table[0].map((h) => norm(h));
  const col = (field: keyof InviteRow) => headerKeys.findIndex((h) => HEADERS[field].includes(h));
  if (col('email') < 0 || col('full_name') < 0) {
    return { rows: [], error: 'The header row needs at least "name" and "email" columns.' };
  }

  const rows: ParsedRow[] = table.slice(1).map((cells, idx) => {
    const get = (field: keyof InviteRow) => (col(field) >= 0 ? (cells[col(field)] ?? '').trim() : '');
    const kindRaw = norm(get('kind'));
    const kind: InviteRow['kind'] = kindRaw === 'ambassador' || kindRaw === 'ca' ? 'ambassador' : 'student';
    const row: InviteRow = {
      kind,
      full_name: get('full_name'),
      email: get('email').toLowerCase(),
      phone: get('phone'),
      institution: get('institution'),
      department: get('department'),
      grade: pick(GRADES, get('grade')),
      address: get('address'),
      experience: pick(EXPERIENCE, get('experience')),
      preferred_field: pick(FIELDS, get('preferred_field')),
    };
    const problems: string[] = [];
    if (kindRaw && !['student', 'ambassador', 'ca'].includes(kindRaw)) problems.push('Type must be student or ambassador');
    if (row.full_name.length < 2) problems.push('Name missing');
    if (!emailRe.test(row.email)) problems.push('Email invalid');
    if (get('grade') && !row.grade) problems.push('Level not recognised (left blank)');
    if (get('experience') && !row.experience) problems.push('Experience not recognised (left blank)');
    if (get('preferred_field') && !row.preferred_field) problems.push('Field not recognised (left blank)');
    return { line: idx + 2, row, problems };
  });
  return { rows };
}

/** A row can be sent when it has a name and a valid email. Other problems only leave a field blank. */
export const isSendable = (p: ParsedRow) => !p.problems.some((x) => /missing|invalid|Type must/.test(x));
