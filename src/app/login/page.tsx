import Link from 'next/link';
import { PageShell } from '@/components/common/PageShell';
import { LoginForm } from '@/components/auth/LoginForm';

export default function Login({ searchParams }: { searchParams: { next?: string } }) {
  const next = searchParams.next?.startsWith('/') ? searchParams.next : undefined;
  return (
    <PageShell coord="ACCESS // LOGIN" title="Log in" intro="Sign in with your email and password. Forgot it, or never set one? We will email you a code.">
      <LoginForm next={next} />
      <p className="mt-6 text-center text-silver">New here? <Link href="/register" className="text-glacial underline underline-offset-4">Register for CodeBite</Link></p>
    </PageShell>
  );
}
