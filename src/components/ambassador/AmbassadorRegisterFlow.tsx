'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import { ambCodeError, normalizeAmbCode } from '@/lib/ambassadors';
import { PhotoCropper } from '@/components/register/PhotoCropper';
import { OtpVerify } from '@/components/auth/OtpVerify';
import { passwordError } from '@/lib/password';

type Form = {
  full_name: string; institution: string; department: string; phone: string; email: string;
  bio: string; amb_code: string; consent: boolean; password: string; password_confirm: string;
};
const EMPTY: Form = { full_name: '', institution: '', department: '', phone: '', email: '', bio: '', amb_code: '', consent: false, password: '', password_confirm: '' };
const STEPS = ['identity', 'campus', 'photo', 'verify'] as const;
type Step = (typeof STEPS)[number];

const COPY: Record<Step, [string, string]> = {
  identity: ['Who are you?', 'Your name, phone and email — the same details we will use to reach you.'],
  campus: ['Where are you based?', 'Your institution, department, your own referral code and a short line about why you want to represent CodeBite.'],
  photo: ['Your ambassador photo', 'Mandatory. This appears on the public ambassadors page and in the leaderboard.'],
  verify: ['Verify your email', 'One last step — then an admin reviews your application.'],
};

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRe = /^\+?[0-9\s-]{7,16}$/;

function validate(step: Step, f: Form, hasPhoto: boolean): Record<string, string> {
  const e: Record<string, string> = {};
  if (step === 'identity') {
    if (f.full_name.trim().length < 2) e.full_name = 'Enter your full name.';
    if (!phoneRe.test(f.phone.trim())) e.phone = 'Enter a valid phone number (7–15 digits).';
    if (!emailRe.test(f.email.trim())) e.email = 'Enter a valid email address.';
    const pw = passwordError(f.password, f.password_confirm);
    if (pw) e.password = pw;
  }
  if (step === 'campus') {
    if (f.institution.trim().length < 2) e.institution = 'Enter your institution name.';
    if (!f.department.trim()) e.department = 'Enter your department or year.';
    if (!f.bio.trim()) e.bio = 'Tell us why you want to represent CodeBite.';
    const codeErr = ambCodeError(f.amb_code);
    if (codeErr) e.amb_code = codeErr;
  }
  if (step === 'photo' && !hasPhoto) e.photo = 'An ambassador photo is required.';
  if (step === 'verify' && !f.consent) e.consent = 'You need to agree before continuing.';
  return e;
}

export function AmbassadorRegisterFlow() {
  const router = useRouter();
  const [i, setI] = useState(0);
  const [f, setF] = useState<Form>(EMPTY);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [stage, setStage] = useState<'consent' | 'otp' | 'saving'>('consent');
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [fatal, setFatal] = useState('');
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeTaken, setCodeTaken] = useState('');

  const step = STEPS[i];
  const copy = COPY[step];
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    if (step !== 'verify') return;
    createClient().auth.getUser().then(({ data }) => setSessionEmail(data.user?.email ?? null));
  }, [step]);

  async function checkCode() {
    const code = normalizeAmbCode(f.amb_code);
    setCodeTaken('');
    if (ambCodeError(code)) return;
    setCodeBusy(true);
    try {
      const sb = createClient();
      const { data } = await sb.rpc('amb_code_taken', { code });
      if (data === true) setCodeTaken('That code is already taken. Try another.');
    } catch {
      /* Network hiccup: the unique index still rejects it on submit. */
    } finally {
      setCodeBusy(false);
    }
  }

  function next() {
    if (step === 'campus' && codeTaken) { setErrors({ amb_code: codeTaken }); return; }
    const e = validate(step, f, Boolean(photo));
    setErrors(e);
    if (Object.keys(e).length) return;
    setI((x) => Math.min(STEPS.length - 1, x + 1));
  }

  async function finalize() {
    setStage('saving'); setFatal('');
    const sb = createClient();
    const { data } = await sb.auth.getUser();
    const user = data.user;
    if (!user || !user.email) { setFatal('Your session expired. Please verify your email again.'); setStage('consent'); return; }
    const pwSet = await sb.auth.updateUser({ password: f.password });
    if (pwSet.error) { setFatal(`Could not save your password: ${pwSet.error.message}`); setStage('consent'); return; }
    const path = `${user.id}/photo.jpg`;
    const up = await sb.storage.from('ambassadors').upload(path, photo!, { upsert: true, contentType: 'image/jpeg' });
    if (up.error) { setFatal(`Photo upload failed: ${up.error.message}`); setStage('otp'); return; }
    const { error } = await sb.from('ambassadors').insert({
      user_id: user.id, email: user.email, full_name: f.full_name.trim(), institution: f.institution.trim(),
      department: f.department.trim(), phone: f.phone.trim(), bio: f.bio.trim(), photo_path: path,
      amb_code: normalizeAmbCode(f.amb_code), consent: true,
    });
    if (error) {
      const codeClash = error.code === '23505' && (error.message.includes('amb_code') || error.details?.includes('amb_code'));
      setFatal(error.code === '23505'
        ? (codeClash ? 'That referral code is already taken. Go back and pick another.' : 'This email is already registered as an ambassador. Log in to open your dashboard.')
        : `Could not save your application: ${error.message}`);
      setStage('otp'); return;
    }
    router.push('/ambassador');
    router.refresh();
  }

  const progress = ((i + 1) / STEPS.length) * 100;
  const err = (k: string) => errors[k] && <p role="alert" className="mt-1 text-sm text-sunlight">{errors[k]}</p>;

  return (
    <div className="glass mx-auto max-w-3xl p-6 sm:p-10">
      <div className="relative mb-8">
        <div className="h-px w-full bg-white/10"><motion.div className="h-px bg-ember" animate={{ width: `${progress}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} /></div>
        <p className="micro tnum mt-3">Step {i + 1} / {STEPS.length}</p>
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.28 }} className="relative space-y-6">
          <div>
            <h2 className="display text-3xl sm:text-4xl">{copy[0]}</h2>
            <p className="mt-2 text-silver">{copy[1]}</p>
          </div>

          {step === 'identity' && (<>
            <div><label className="micro mb-2 block">Full name</label><input className="input" value={f.full_name} onChange={(e) => set('full_name', e.target.value)} autoComplete="name" />{err('full_name')}</div>
            <div><label className="micro mb-2 block">Phone number</label><input className="input" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} autoComplete="tel" placeholder="+880 1XXX-XXXXXX" />{err('phone')}</div>
            <div><label className="micro mb-2 block">Email address</label><input className="input" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" />{err('email')}</div>
            <div><label className="micro mb-2 block">Choose a password</label><input className="input" type="password" value={f.password} onChange={(e) => set('password', e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" />{err('password')}</div>
            <div><label className="micro mb-2 block">Confirm password</label><input className="input" type="password" value={f.password_confirm} onChange={(e) => set('password_confirm', e.target.value)} autoComplete="new-password" />{err('password_confirm')}</div>
          </>)}

          {step === 'campus' && (<>
            <div><label className="micro mb-2 block">Institution name</label><input className="input" value={f.institution} onChange={(e) => set('institution', e.target.value)} placeholder="School, college or university" />{err('institution')}</div>
            <div>
              <label htmlFor="amb-code" className="micro mb-2 block">Your referral code</label>
              <div className="flex items-stretch">
                <span className="tnum flex items-center rounded-l-xl border border-r-0 border-white/15 bg-white/5 px-3 font-mono text-sm text-silver" aria-hidden>CA-</span>
                <input
                  id="amb-code" className="input rounded-l-none font-mono uppercase tracking-wider" value={f.amb_code.replace(/^CA-/, '')}
                  onChange={(e) => { set('amb_code', normalizeAmbCode(e.target.value)); setCodeTaken(''); }}
                  onBlur={checkCode} placeholder="K7M3" autoCapitalize="characters" spellCheck={false} maxLength={8}
                />
              </div>
              <p className="mt-2 text-sm text-silver">
                Students use this to credit you when they register — <span className="break-all font-mono text-glacial">/register?ref=CA-{f.amb_code.replace(/^CA-/, '') || 'K7M3'}</span>. 4–8 letters or digits.
              </p>
              {codeBusy && <p className="micro mt-1">Checking availability…</p>}
              {(codeTaken || errors.amb_code) && <p role="alert" className="mt-1 text-sm text-sunlight">{errors.amb_code || codeTaken}</p>}
            </div>
            <div><label className="micro mb-2 block">Department / year</label><input className="input" value={f.department} onChange={(e) => set('department', e.target.value)} placeholder="e.g. CSE, 2nd year" />{err('department')}</div>
            <div><label className="micro mb-2 block">Why you want to represent CodeBite</label><textarea className="input min-h-24" value={f.bio} onChange={(e) => set('bio', e.target.value)} />{err('bio')}</div>
          </>)}

          {step === 'photo' && <div><PhotoCropper onChange={setPhoto} />{err('photo')}</div>}

          {step === 'verify' && (
            <div className="space-y-5">
              {fatal && <p role="alert" className="text-sunlight">{fatal} {fatal.includes('already registered') && <Link href="/login" className="underline">Log in</Link>}</p>}
              {stage === 'consent' && (<>
                <label className="flex items-start gap-3 text-sm text-silver">
                  <input type="checkbox" className="mt-1 h-4 w-4 accent-[rgb(var(--accent-cyan))]" checked={f.consent} onChange={(e) => set('consent', e.target.checked)} />
                  <span>I confirm the details are correct and agree to Codezy Academy storing them, including my photo, to run the Campus Ambassador programme. If I am under 18, my parent or guardian has agreed.</span>
                </label>
                {err('consent')}
                {sessionEmail ? (
                  <button className="btn-primary" disabled={!f.consent} onClick={finalize}>Submit my application ({sessionEmail})</button>
                ) : (
                  <button className="btn-primary" disabled={!f.consent} onClick={() => setStage('otp')}>Send verification code</button>
                )}
              </>)}
              {stage === 'otp' && <OtpVerify email={f.email.trim()} onVerified={finalize} />}
              {stage === 'saving' && <p className="micro flex items-center gap-2"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ember" />Saving your application…</p>}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {step !== 'verify' && (
        <div className="relative mt-10 flex items-center justify-between">
          <button className="btn-ghost" onClick={() => setI((x) => Math.max(0, x - 1))} disabled={i === 0} style={{ visibility: i === 0 ? 'hidden' : 'visible' }}>Back</button>
          <button className="btn-primary" onClick={next}>Continue</button>
        </div>
      )}
      {step === 'verify' && stage !== 'saving' && <button className="btn-ghost relative mt-8" onClick={() => { setStage('consent'); setI(i - 1); }}>Back</button>}
    </div>
  );
}
