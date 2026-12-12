import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
  type AuthenticationResponseJSON, type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import {
  CHALLENGE_COOKIE, CHALLENGE_SECONDS, challengeBinding, setChallengeCookie,
} from "@/lib/admin-auth";
import { readPasskey, savePasskey, type PasskeyState } from "@/lib/admin-passkey-store";

export function passkeyOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  if (process.env.NODE_ENV === "production" || process.env.VERCEL) {
    return origin === "https://www.wowmindz.com" ? origin : null;
  }
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ? origin : null;
}

export async function beginPasskey(origin: string, username: string) {
  const { state, etag } = await readPasskey();
  const rpID = new URL(origin).hostname;
  const step = state.credential ? {
    kind: "verify",
    options: await generateAuthenticationOptions({
      rpID, allowCredentials: [{ id: state.credential.id }], userVerification: "required",
    }),
  } : {
    kind: "register",
    options: await generateRegistrationOptions({
      rpID, rpName: "WowMindz Admin", userName: username,
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
    }),
  };
  const nonce = randomBytes(32).toString("base64url");
  const pending = {
    challenge: step.options.challenge, binding: challengeBinding(nonce),
    expires: Date.now() + CHALLENGE_SECONDS * 1000,
  };
  if (!await savePasskey(etag, { ...state, pending })) return null;
  await setChallengeCookie(nonce);
  return step;
}

export async function completePasskey(origin: string, response: RegistrationResponseJSON | AuthenticationResponseJSON) {
  const nonce = (await cookies()).get(CHALLENGE_COOKIE)?.value;
  if (!nonce || !/^[\w-]{43}$/.test(nonce)) return false;
  const { state, etag } = await readPasskey();
  const { pending, credential } = state;
  if (!pending || pending.expires <= Date.now() || pending.binding !== challengeBinding(nonce)) return false;
  const checks = {
    expectedOrigin: origin, expectedRPID: new URL(origin).hostname,
    expectedChallenge: pending.challenge, requireUserVerification: true,
  };

  let next: PasskeyState["credential"];
  try {
    if (credential) {
      if (response.id !== credential.id || !("signature" in response.response)) return false;
      const result = await verifyAuthenticationResponse({
        ...checks, response: response as AuthenticationResponseJSON,
        credential: { ...credential, publicKey: isoBase64URL.toBuffer(credential.publicKey) },
      });
      if (!result.verified) return false;
      next = { ...credential, counter: result.authenticationInfo.newCounter };
    } else {
      if (!("attestationObject" in response.response)) return false;
      const result = await verifyRegistrationResponse({ ...checks, response: response as RegistrationResponseJSON });
      if (!result.verified) return false;
      const { id, publicKey, counter } = result.registrationInfo.credential;
      next = { id, publicKey: isoBase64URL.fromBuffer(publicKey), counter };
    }
  } catch {
    return false;
  }
  return pending.expires > Date.now() && await savePasskey(etag, { credential: next });
}
