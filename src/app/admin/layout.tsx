import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminNav } from '@/components/admin/AdminNav';
import { getViewer } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, role } = await getViewer();
  if (!user) redirect('/login?next=/admin');
  if (!role) {
    return (
      <main className="mx-auto max-w-lg px-6 py-32 text-center">
        <h1 className="display text-4xl">Admins only</h1>
        <p className="mt-4 text-silver">{user.email} does not have admin access. Ask the super-admin to add this email.</p>
        <Link href="/" className="btn-ghost mt-8">Back to the site</Link>
      </main>
    );
  }
  // Admins must have passed a second factor this session; otherwise send them to set up or enter a code.
  const { data: aal } = await createClient()!.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== 'aal2') redirect('/mfa');

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 sm:px-5 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8 lg:py-8">
      <AdminNav superAdmin={role === 'super_admin'} roleLabel={role === 'super_admin' ? 'Super-admin' : 'Admin'} email={user.email} />
      <section className="min-w-0 py-6 lg:py-0">{children}</section>
    </div>
  );
}
