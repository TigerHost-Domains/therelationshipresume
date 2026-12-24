import { S as SOCIAL_MATCH_API, B as SOCIAL_MATCH_SITE } from "./auth-BKxrscZ4.js";
class SocialMatchError extends Error {
}
async function invalidateSocialMatchIdentity(memberId) {
  const secret = process.env.RESUME_INTEGRATION_SECRET;
  if (!secret) throw new SocialMatchError("The Social Match Game handshake isn't set up yet. Please try again later.");
  let response;
  try {
    response = await fetch(`${SOCIAL_MATCH_API}/api/integrations/relationship-resume/invalidate`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-integration-secret": secret },
      body: JSON.stringify({ memberId }),
      signal: AbortSignal.timeout(45e3)
    });
  } catch (error) {
    console.error("Unable to invalidate Social Match identity:", error);
    throw new SocialMatchError("Your information could not be updated across both sites. Please try again.");
  }
  if (!response.ok) {
    console.error(`Social Match identity invalidation failed (${response.status}).`);
    throw new SocialMatchError("Your information could not be updated across both sites. Please try again.");
  }
}
async function createSocialMatchInvite(slug, member) {
  const secret = process.env.RESUME_INTEGRATION_SECRET;
  if (!secret) {
    console.error("RESUME_INTEGRATION_SECRET is not set; Social Match invites are disabled.");
    throw new SocialMatchError("The Social Match Game handshake isn't set up yet. Please try again later.");
  }
  let res;
  try {
    res = await fetch(`${SOCIAL_MATCH_API}/api/integrations/relationship-resume/invites`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-integration-secret": secret },
      body: JSON.stringify({
        slug,
        name: member.name,
        dateOfBirth: member.dateOfBirth,
        sex: member.sex,
        memberId: member.memberId,
        provider: member.provider,
        subject: member.subject
      }),
      // Their backend naps when idle and can take most of a minute to wake; the dialog nudges it on open.
      signal: AbortSignal.timeout(45e3)
    });
  } catch {
    throw new SocialMatchError("The Social Match Game is still waking up. Give it a few seconds and try again.");
  }
  const body = await res.json().catch(() => null);
  if (res.status === 401 || res.status === 403) {
    console.error(`Social Match Game rejected the integration secret (${res.status}).`);
    throw new SocialMatchError("The Social Match Game didn't accept our handshake. Please try again later.");
  }
  if (!res.ok) {
    throw new SocialMatchError(
      typeof body?.message === "string" ? body.message : "The Social Match Game couldn't take your resume just now."
    );
  }
  const invite = typeof body?.invite === "string" ? body.invite : void 0;
  const joinUrl = typeof body?.joinUrl === "string" ? body.joinUrl : invite ? `${SOCIAL_MATCH_SITE}/join?invite=${encodeURIComponent(invite)}` : void 0;
  if (!joinUrl || new URL(joinUrl).origin !== SOCIAL_MATCH_SITE) {
    throw new SocialMatchError("The Social Match Game couldn't take your resume just now.");
  }
  return { joinUrl, expiresAt: typeof body?.expiresAt === "string" ? body.expiresAt : void 0 };
}
export {
  SocialMatchError as S,
  createSocialMatchInvite as c,
  invalidateSocialMatchIdentity as i
};
