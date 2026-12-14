import Link from 'next/link';
import { PageShell } from '@/components/common/PageShell';
import { ForgotPasswordForm } from '@/components/auth/ForgotPasswordForm';

export default function ForgotPassword({ searchParams }: { searchParams: { error?: string } }) {
  return (
    <PageShell coord="ACCESS // RESET" title="Reset your password" intro="Enter the email you registered with. We will send a link that lets you choose a new password.">
      {searchParams.error === 'link' && (
        <p role="alert" className="mx-auto mb-6 max-w-md text-center text-sunlight">That link did not work. It may have expired, or it was opened in a different browser. Request a new one below.</p>
      )}
      <ForgotPasswordForm />
      <p className="mt-6 text-center text-silver">Remembered it? <Link href="/login" className="text-glacial underline underline-offset-4">Back to log in</Link></p>
    </PageShell>
  );
}
