import type { User } from '@supabase/supabase-js';
import { createClient } from './supabase/server';
import type { AdminRole, Ambassador, Student } from './types';

export type Viewer = { user: User | null; role: AdminRole; student: Student | null; ambassador: Ambassador | null; isAmbassador: boolean };

export async function getViewer(): Promise<Viewer> {
  const sb = createClient();
  const empty: Viewer = { user: null, role: null, student: null, ambassador: null, isAmbassador: false };
  if (!sb) return empty;
  try {
    const { data } = await sb.auth.getUser();
    const user = data.user;
    if (!user) return empty;
    const [roleRes, studentRes, ambRes] = await Promise.all([
      sb.rpc('admin_role'),
      sb.from('students').select('*').eq('user_id', user.id).maybeSingle(),
      sb.from('ambassadors').select('*').eq('user_id', user.id).maybeSingle(),
    ]);
    const ambassador = (ambRes.data as Ambassador | null) ?? null;
    return {
      user,
      role: (roleRes.data as AdminRole) ?? null,
      student: (studentRes.data as Student | null) ?? null,
      ambassador,
      isAmbassador: ambassador?.status === 'approved',
    };
  } catch {
    return empty;
  }
}
