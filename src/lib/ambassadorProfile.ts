/** The details every ambassador must have on file before the dashboard opens. Used by sign-in, the dashboard gate and registration. */
export type AmbProfileFields = {
  full_name: string; phone: string; institution: string; department: string; bio: string; photo_path: string | null;
};

export type AmbField = keyof AmbProfileFields;

export const AMB_LABELS: Record<AmbField, string> = {
  full_name: 'Full name',
  phone: 'Phone number',
  institution: 'Institution',
  department: 'Department / year',
  bio: 'Why you want to represent CodeBite',
  photo_path: 'Ambassador photo',
};

const phoneRe = /^\+?[0-9\s-]{7,16}$/;

export function missingAmbFields(a: AmbProfileFields): AmbField[] {
  const out: AmbField[] = [];
  if ((a.full_name ?? '').trim().length < 2) out.push('full_name');
  if (!phoneRe.test((a.phone ?? '').trim())) out.push('phone');
  if ((a.institution ?? '').trim().length < 2) out.push('institution');
  if (!(a.department ?? '').trim()) out.push('department');
  if (!(a.bio ?? '').trim()) out.push('bio');
  if (!a.photo_path) out.push('photo_path');
  return out;
}
