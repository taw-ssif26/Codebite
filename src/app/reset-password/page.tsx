import { PageShell } from '@/components/common/PageShell';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';

export default function ResetPassword() {
  return (
    <PageShell coord="ACCESS // NEW PASSWORD" title="Choose a new password" intro="Pick something you will remember. You will use it to log in from now on.">
      <ResetPasswordForm />
    </PageShell>
  );
}
