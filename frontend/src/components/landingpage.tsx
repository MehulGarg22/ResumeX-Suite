import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './loginAuth/authContext';
import type { Challenge } from './loginAuth/auth';
import * as accounts from './loginAuth/auth';
import { Screen } from './resumes/WorkspaceLayout';
import { development, errorText } from '../services/api';
import { ArrowUpRight, FileText, GitBranch, History } from 'lucide-react';
import { LoadingMark, LoadingState } from './resumes/LoadingState';

export default function LandingPage() {
  const auth = useAuth();
  const location = useLocation();
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup' | 'verify' | 'forgot' | 'reset'>('signin');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [resendAfter, setResendAfter] = useState(0);
  function changeMode(next: typeof mode) { setMode(next); setChallenge(null); setFailure(''); setMessage(''); }
  const destination = location.state?.from;
  if (auth.owner) return <Navigate replace to={typeof destination === 'string' && /^\/resume\/[\w-]+$/.test(destination) ? destination : '/dashboard'} />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '');
    setBusy(true); setFailure('');
    try {
      if (!challenge && mode === 'signup') {
        if (value('password') !== value('confirm')) throw new Error('The passwords must match.');
        const confirmed = await accounts.signUp(value('name'), email, value('password'));
        setMode(confirmed ? 'signin' : 'verify'); setResendAfter(Date.now() + 60_000);
        setMessage(confirmed ? 'Account created. Sign in to open your private workspace.' : 'Check your email for the verification code.');
      } else if (!challenge && mode === 'verify') {
        await accounts.confirmSignUp(email, value('code')); setMode('signin'); setMessage('Email verified. You can now sign in.');
      } else if (!challenge && mode === 'forgot') {
        await accounts.forgotPassword(email); setMode('reset'); setMessage('If this account can be recovered, a reset code will arrive at its verified address.');
      } else if (!challenge && mode === 'reset') {
        if (value('password') !== value('confirm')) throw new Error('The passwords must match.');
        await accounts.resetPassword(email, value('code'), value('password')); setMode('signin'); setMessage('Password updated. Sign in with your new password.');
      } else if (!challenge) setChallenge(await auth.signIn(email, value('password')));
      else if (challenge.kind === 'password') {
        if (value('password') !== value('confirm')) throw new Error('The new passwords must match.');
        const fields = Object.fromEntries(challenge.fields.map(name => [name, value('attribute-' + name)]));
        setChallenge(await auth.completeNewPassword(challenge, value('password'), fields));
      } else setChallenge(await auth.completeMfa(challenge, value('code')));
    } catch (e) {
      if (e instanceof Error && e.name === 'UserNotConfirmedException') { setMode('verify'); setMessage('Verify your email to finish setting up your account.'); }
      else setFailure(errorText(e));
    }
    finally { setBusy(false); }
  }

  const title = !challenge ? ({ signin: 'Welcome to your studio', signup: 'Make room for your next chapter', verify: 'Verify your email', forgot: 'Let’s get you back in', reset: 'Choose a new password' })[mode] : challenge.kind === 'password' ? 'Set your new password' : 'Verify your sign-in';
  return <Screen title={title} introduction={<>
    <span className="eyebrow">A WORKSPACE FOR WHAT COMES NEXT</span>
    <h2>One career.<br /><span>Every possibility.</span></h2>
    <p>Bring your experience together. Shape a resume for every opportunity. Keep the story yours.</p>
    <div className="auth-document-art" aria-hidden="true">
      <div className="art-note"><ArrowUpRight /> YOUR NEXT CHAPTER</div>
      <div className="art-sheet"><div className="art-monogram">R<span>X</span></div><b>Your experience,<br />beautifully composed.</b><i /><i /><i /><em>EXPERIENCE</em><i /><i /><i /><em>EDUCATION & CREDENTIALS</em><i /><i /></div>
      <div className="art-caption"><span /> One master. Unlimited possibilities.</div>
    </div>
    <div className="auth-value-list"><span><FileText /> Build a master</span><span><GitBranch /> Tailor each application</span><span><History /> Keep every version</span></div>
  </>}>
    <p className="auth-description">Your resumes, tailored applications and saved versions, all in one private workspace.</p>
    {!challenge && (mode === 'signin' || mode === 'signup') && <div className="account-tabs" role="group" aria-label="Account access">
      <button type="button" disabled={busy} aria-pressed={mode === 'signin'} onClick={() => changeMode('signin')}>Existing account</button>
      <button type="button" disabled={busy} aria-pressed={mode === 'signup'} onClick={() => changeMode('signup')}>Create account</button>
    </div>}
    {development && <button className="local-workspace" onClick={() => { setBusy(true); void auth.openLocalWorkspace().catch(e => setFailure(errorText(e))).finally(() => setBusy(false)); }} disabled={busy}>Open local workspace</button>}
    <form key={challenge?.kind || mode} onSubmit={submit} className="login-form">
      {mode === 'signup' && !challenge && <label className="field">Full name<input name="name" autoComplete="name" maxLength={128} required /></label>}
      {!challenge && <label className="field">Email<input name="email" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required readOnly={mode === 'verify' || mode === 'reset'} /></label>}
      {((!challenge && ['signin', 'signup', 'reset'].includes(mode)) || challenge?.kind === 'password') && <label className="field">{challenge || mode === 'reset' ? 'New password' : 'Password'}
        <input name="password" type="password" autoComplete={!challenge && mode === 'signin' ? 'current-password' : 'new-password'} minLength={mode === 'signup' || mode === 'reset' ? 6 : undefined} required /></label>}
      {!challenge && (mode === 'signup' || mode === 'reset') && <label className="field">Confirm password<input name="confirm" type="password" autoComplete="new-password" required /></label>}
      {!challenge && (mode === 'verify' || mode === 'reset') && <label className="field">{mode === 'verify' ? 'Email verification code' : 'Password reset code'}<input name="code" autoComplete="one-time-code" inputMode="numeric" required /></label>}
      {challenge?.kind === 'password' && <>
        <label className="field">Confirm new password<input name="confirm" type="password" autoComplete="new-password" required /></label>
        {challenge.fields.map(name => <label className="field" key={name}>{name}<input name={'attribute-' + name} required /></label>)}
      </>}
      {challenge && challenge.kind !== 'password' && <label className="field">
        {challenge.kind === 'SMS_MFA' ? 'Text message code' : 'Authenticator code'}
        <input name="code" autoComplete="one-time-code" inputMode="numeric" required /></label>}
      {(failure || auth.error) && <p className="notice error" role="alert">{failure || auth.error}</p>}
      {message && <p className="notice" role="status">{message}</p>}
      <button className="primary" disabled={busy} aria-busy={busy}>{busy && <LoadingMark />}{challenge ? 'Continue' : ({ signin: 'Sign in', signup: 'Create my account', verify: 'Verify email', forgot: 'Send reset code', reset: 'Update password' })[mode]}</button>
      {busy && <LoadingState inline title="Connecting securely…" />}
      {!challenge && mode === 'signin' && <button type="button" className="quiet" disabled={busy} onClick={() => changeMode('forgot')}>Forgot password?</button>}
      {!challenge && mode === 'verify' && <button type="button" disabled={busy} onClick={async () => {
        if (Date.now() < resendAfter) { setMessage('Please wait a minute before requesting another code.'); return; }
        setBusy(true); setFailure('');
        try { await accounts.resendConfirmation(email); setResendAfter(Date.now() + 60_000); setMessage('A new verification code has been requested. Check your email.'); }
        catch (e) { setFailure(errorText(e)); } finally { setBusy(false); }
      }}>Resend verification code</button>}
      {(challenge || mode !== 'signin') && <button type="button" disabled={busy} onClick={() => changeMode('signin')}>Back to sign in</button>}
    </form>
    <p className="auth-footnote">Already use CloudXSuite or InvoiceLedger? Sign in with your existing account. Your DDG resumes stay private to you.</p>
  </Screen>;
}
