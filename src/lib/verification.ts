import { createClient } from '@/lib/supabase/client';

const PENDING_PHOTO = 'pending-student-photos';
const PHOTO = 'student-photos';

/**
 * Called after a student enters an email code. Unlocks their pass if it was waiting for approval,
 * and moves a photo submitted without an account into the student bucket. Returns an error message or null.
 */
export async function claimPass(): Promise<string | null> {
  const sb = createClient();
  const { error } = await sb.rpc('claim_pass');
  if (error) return error.message;
  const { data: auth } = await sb.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return null;
  const path = `${uid}/photo.jpg`;
  const pending = await sb.storage.from(PENDING_PHOTO).download(path);
  if (pending.data) {
    const up = await sb.storage.from(PHOTO).upload(path, pending.data, { upsert: true, contentType: 'image/jpeg' });
    if (!up.error) {
      await sb.from('students').update({ photo_path: path }).eq('user_id', uid);
      await sb.storage.from(PENDING_PHOTO).remove([path]);
    }
  }
  return null;
}

/** Admin: approve a pending student. Copies their submitted photo, then unlocks the pass. Returns an error message or null. */
export async function approveStudent(student: { id: string; user_id: string }): Promise<string | null> {
  const sb = createClient();
  const path = `${student.user_id}/photo.jpg`;
  let photoPath: string | null = null;
  const pending = await sb.storage.from(PENDING_PHOTO).download(path);
  if (pending.data) {
    const up = await sb.storage.from(PHOTO).upload(path, pending.data, { upsert: true, contentType: 'image/jpeg' });
    if (up.error) return `Could not copy the submitted photo: ${up.error.message}`;
    photoPath = path;
  }
  const { error } = await sb.rpc('approve_student', { p_student: student.id, p_photo_path: photoPath });
  if (error) return error.message;
  if (photoPath) await sb.storage.from(PENDING_PHOTO).remove([path]);
  return null;
}
