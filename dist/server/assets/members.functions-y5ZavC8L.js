import { c as createServerRpc } from "./createServerRpc-D_-6bKnO.js";
import { c as createServerFn } from "../server.js";
import { k as getProfile, v as statusOf, x as socialProviderOf, y as ageOn, M as MIN_AGE_SOCIAL_MATCH, o as MIN_AGE_RESUME, i as identityInputSchema, d as db, f as memberProfiles, z as IDENTITY_POLICY_VERSION, A as legalNameSchema } from "./auth-BKxrscZ4.js";
import { eq } from "drizzle-orm";
import { r as requireSignInMiddleware, a as requireAuthMiddleware } from "./identity-FhvYNoQy.js";
import { i as invalidateSocialMatchIdentity } from "./social-match-DdXX2ZBg.js";
import "node:async_hooks";
import "h3-v2";
import "@tanstack/router-core";
import "@tanstack/router-core/ssr/client";
import "@tanstack/router-core/ssr/server";
import "seroval";
import "@tanstack/history";
import "react";
import "@tanstack/react-router";
import "react/jsx-runtime";
import "@tanstack/react-router/ssr/server";
import "node:crypto";
import "zod";
import "otpauth";
import "drizzle-orm/mysql2";
import "mysql2/promise";
import "drizzle-orm/mysql-core";
function providerName(name) {
  const parsed = legalNameSchema.safeParse(name ?? "");
  return parsed.success ? parsed.data.replace(/\s+/g, " ") : null;
}
const getMyIdentity_createServerFn_handler = createServerRpc({
  id: "9c2f77572ad60d31a23e34a959b34a6873d7baf274743fc07c5588fb83d5f1f8",
  name: "getMyIdentity",
  filename: "src/server/members.functions.ts"
}, (opts) => getMyIdentity.__executeServer(opts));
const getMyIdentity = createServerFn({
  method: "GET"
}).middleware([requireSignInMiddleware]).handler(getMyIdentity_createServerFn_handler, async ({
  context
}) => {
  const {
    user
  } = context;
  const row = await getProfile(user.id);
  const status = statusOf(row);
  const provider = row?.provider ?? socialProviderOf(user);
  const age = status === "verified" && row?.birthDate ? ageOn(row.birthDate) : null;
  return {
    status,
    provider,
    email: row?.providerEmail ?? user.email ?? null,
    // Before the check, this is what Google/GitHub sent; afterwards, what's on file.
    legalName: row?.legalName ?? providerName(user.name),
    providerName: providerName(user.name),
    nameSource: row?.nameSource ?? (providerName(user.name) ? "provider" : "attested"),
    birthDate: status === "verified" ? row?.birthDate ?? null : null,
    sex: status === "verified" ? row?.sex ?? null : null,
    age,
    attestedAt: row?.attestedAt?.toISOString() ?? null,
    canPublish: age !== null && age >= MIN_AGE_RESUME,
    canSendToSocialMatch: age !== null && age >= MIN_AGE_SOCIAL_MATCH
  };
});
const submitIdentity_createServerFn_handler = createServerRpc({
  id: "d30c38c4a115b52d82d85894ad1b82b63262bb9f19bbe363fad265c0a97f7635",
  name: "submitIdentity",
  filename: "src/server/members.functions.ts"
}, (opts) => submitIdentity.__executeServer(opts));
const submitIdentity = createServerFn({
  method: "POST"
}).middleware([requireAuthMiddleware]).inputValidator(identityInputSchema).handler(submitIdentity_createServerFn_handler, async ({
  data,
  context
}) => {
  const {
    user
  } = context;
  const provider = socialProviderOf(user);
  const now = /* @__PURE__ */ new Date();
  return db.transaction(async (tx) => {
    await tx.insert(memberProfiles).values({
      userId: user.id,
      provider
    }).onDuplicateKeyUpdate({
      set: {
        userId: user.id
      }
    });
    const [existing] = await tx.select().from(memberProfiles).where(eq(memberProfiles.userId, user.id)).for("update");
    if (statusOf(existing) === "refused") {
      throw new Error("Relationship Resumes are for members 18 and over.");
    }
    if (ageOn(data.birthDate, now) < MIN_AGE_RESUME) {
      await invalidateSocialMatchIdentity(user.id);
      await tx.update(memberProfiles).set({
        legalName: null,
        birthDate: null,
        sex: null,
        nameSource: null,
        providerEmail: null,
        policyVersion: null,
        attestedAt: null,
        refusedAt: now,
        updatedAt: now
      }).where(eq(memberProfiles.userId, user.id));
      return {
        status: "refused"
      };
    }
    if (statusOf(existing) === "verified") {
      throw new Error("Your identity is already on file. Correct it on your account page.");
    }
    const fromProvider = providerName(user.name);
    const legalName = fromProvider ?? data.legalName;
    if (!legalName) throw new Error("Enter your full legal name.");
    await tx.update(memberProfiles).set({
      providerEmail: user.email?.toLowerCase() ?? null,
      legalName,
      nameSource: fromProvider ? "provider" : "attested",
      birthDate: data.birthDate,
      sex: data.sex,
      policyVersion: IDENTITY_POLICY_VERSION,
      attestedAt: now
    }).where(eq(memberProfiles.userId, user.id));
    return {
      status: "verified"
    };
  });
});
const correctIdentity_createServerFn_handler = createServerRpc({
  id: "84769af86ec4a49f8a740f8f6b9d87f4a41d6d2a82d9d0ed92665906857d776d",
  name: "correctIdentity",
  filename: "src/server/members.functions.ts"
}, (opts) => correctIdentity.__executeServer(opts));
const correctIdentity = createServerFn({
  method: "POST"
}).middleware([requireAuthMiddleware]).inputValidator(identityInputSchema).handler(correctIdentity_createServerFn_handler, async ({
  data,
  context
}) => {
  const now = /* @__PURE__ */ new Date();
  return db.transaction(async (tx) => {
    const [existing] = await tx.select().from(memberProfiles).where(eq(memberProfiles.userId, context.user.id)).for("update");
    if (statusOf(existing) !== "verified" || !existing) {
      throw new Error("Your identity cannot be corrected from this account.");
    }
    const fromProvider = existing.nameSource === "provider" ? providerName(context.user.name) : null;
    const legalName = fromProvider ?? data.legalName;
    if (!legalName) throw new Error("Enter your full legal name.");
    await invalidateSocialMatchIdentity(context.user.id);
    const underage = ageOn(data.birthDate, now) < MIN_AGE_RESUME;
    await tx.update(memberProfiles).set(underage ? {
      legalName: null,
      birthDate: null,
      sex: null,
      nameSource: null,
      providerEmail: null,
      policyVersion: null,
      attestedAt: null,
      refusedAt: now,
      updatedAt: now
    } : {
      legalName,
      nameSource: fromProvider ? "provider" : "attested",
      birthDate: data.birthDate,
      sex: data.sex,
      policyVersion: IDENTITY_POLICY_VERSION,
      attestedAt: now,
      updatedAt: now
    }).where(eq(memberProfiles.userId, context.user.id));
    return {
      status: underage ? "refused" : "verified"
    };
  });
});
export {
  correctIdentity_createServerFn_handler,
  getMyIdentity_createServerFn_handler,
  submitIdentity_createServerFn_handler
};
