import { PageShell } from '@/components/common/PageShell';
import { JoinFlow } from '@/components/invite/JoinFlow';

export default function Join() {
  return (
    <PageShell coord="JOIN // ACTIVATE" title="Activate your account" intro="Your campus team added you. Use the email address from your invitation." >
      <JoinFlow />
    </PageShell>
  );
}
