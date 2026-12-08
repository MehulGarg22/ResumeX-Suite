import { AuthenticationDetails, CognitoUser, CognitoUserAttribute, CognitoUserPool, type CognitoUserSession, type IAuthenticationCallback } from 'amazon-cognito-identity-js';

const poolId = process.env.REACT_APP_USER_POOL_ID;
const clientId = process.env.REACT_APP_CLIENT_ID;
let pool: CognitoUserPool | undefined;
function userPool() {
  if (!poolId || !clientId) throw new Error('Configure the DDG Cognito user pool and app client.');
  return pool ??= new CognitoUserPool({ UserPoolId: poolId, ClientId: clientId, Storage: sessionStorage });
}
export const getCurrentUser = () => userPool().getCurrentUser();

const account = (email: string) => new CognitoUser({ Username: email.trim(), Pool: userPool(), Storage: sessionStorage });
export function signUp(name: string, email: string, password: string) {
  return new Promise<boolean>((resolve, reject) => userPool().signUp(email.trim(), password, [
    new CognitoUserAttribute({ Name: 'email', Value: email.trim() }),
    new CognitoUserAttribute({ Name: 'name', Value: name.trim() }),
  ], [], (error, result) => error ? reject(error) : resolve(result?.userConfirmed ?? false)));
}
export function confirmSignUp(email: string, code: string) {
  return new Promise<void>((resolve, reject) => account(email).confirmRegistration(code.trim(), false,
    error => error ? reject(error) : resolve()));
}
export function resendConfirmation(email: string) {
  return new Promise<void>((resolve, reject) => account(email).resendConfirmationCode(error => error ? reject(error) : resolve()));
}
export function forgotPassword(email: string) {
  return new Promise<void>((resolve, reject) => account(email).forgotPassword({ onSuccess: () => resolve(), onFailure: reject,
    inputVerificationCode: () => resolve() }));
}
export function resetPassword(email: string, code: string, password: string) {
  return new Promise<void>((resolve, reject) => account(email).confirmPassword(code.trim(), password,
    { onSuccess: () => resolve(), onFailure: reject }));
}

export type Challenge =
  | { kind: 'password'; fields: string[]; user: CognitoUser }
  | { kind: 'SMS_MFA' | 'SOFTWARE_TOKEN_MFA'; user: CognitoUser };

function authenticate(user: CognitoUser, run: (callbacks: IAuthenticationCallback) => void) {
  return new Promise<Challenge | null>((resolve, reject) => {
    const unsupported = () => reject(new Error('This Cognito sign-in challenge is unavailable in DDG.'));
    run({
      onSuccess: () => resolve(null), onFailure: reject,
      newPasswordRequired: (attributes, required: string[]) => resolve({
        kind: 'password', user, fields: required.filter(name => !attributes[name]),
      }),
      mfaRequired: () => resolve({ kind: 'SMS_MFA', user }),
      totpRequired: () => resolve({ kind: 'SOFTWARE_TOKEN_MFA', user }),
      customChallenge: unsupported, selectMFAType: unsupported, mfaSetup: unsupported,
    });
  });
}

export function signIn(email: string, password: string) {
  const user = new CognitoUser({ Username: email.trim(), Pool: userPool(), Storage: sessionStorage });
  user.setAuthenticationFlowType('USER_SRP_AUTH');
  const details = new AuthenticationDetails({ Username: user.getUsername(), Password: password });
  return authenticate(user, callbacks => user.authenticateUser(details, callbacks));
}

export function completeNewPassword(challenge: Extract<Challenge, { kind: 'password' }>, password: string, values: Record<string, string>) {
  const required = Object.fromEntries(challenge.fields.map(name => [name, values[name]]));
  return authenticate(challenge.user, callbacks => challenge.user.completeNewPasswordChallenge(password, required, callbacks));
}

export function completeMfa(challenge: Exclude<Challenge, { kind: 'password' }>, code: string) {
  return authenticate(challenge.user, callbacks => challenge.user.sendMFACode(code, callbacks, challenge.kind));
}

let pending: Promise<CognitoUserSession | null> | undefined;
export function getSession(): Promise<CognitoUserSession | null> {
  if (pending) return pending;
  const user = getCurrentUser();
  if (!user) return Promise.resolve(null);
  // The SDK refreshes expired sessions. Concurrent API calls share the same refresh.
  pending = new Promise<CognitoUserSession | null>((resolve, reject) => {
    user.getSession((error: Error | null, session: CognitoUserSession | null) => {
      if (error) { reject(error); return; }
      if (session && session.getAccessToken().getExpiration() <= Date.now() / 1000 + 60) {
        user.refreshSession(session.getRefreshToken(), (failure, refreshed) => {
          if (failure) reject(failure);
          else resolve(refreshed);
        });
      } else resolve(session);
    });
  }).finally(() => { pending = undefined; });
  return pending;
}

export async function signOut(owner?: string) {
  if (owner) {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('ddg:draft:' + owner + ':')) localStorage.removeItem(key);
    }
  }
  try {
    await pending?.catch(() => undefined);
    const user = getCurrentUser();
    if (user) await new Promise<void>(resolve => user.signOut(resolve));
  } finally {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith('CognitoIdentityServiceProvider.' + clientId + '.') ||
          /^ddg:(session|verifier|state):/.test(key)) sessionStorage.removeItem(key);
    }
  }
}
