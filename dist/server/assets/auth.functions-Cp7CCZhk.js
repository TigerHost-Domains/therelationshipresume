import { c as createServerRpc } from "./createServerRpc-D_-6bKnO.js";
import { c as createServerFn } from "../server.js";
import { z } from "zod";
import { p as getServerUser, q as getConfiguredSocialProviders, u as completeOAuthHandoff, m as mfaState, k as getProfile, v as statusOf, w as clearResumeSession } from "./auth-BKxrscZ4.js";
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
import "drizzle-orm";
import "otpauth";
import "drizzle-orm/mysql2";
import "mysql2/promise";
import "drizzle-orm/mysql-core";
const redirectSchema = z.string().max(2048).regex(/^\/(?!\/)/, "Invalid return path.");
const getCurrentUser_createServerFn_handler = createServerRpc({
  id: "51b5113f26b5f16b9ca1c9c95453e8d186c9f09fc052b63bfd85659cca6afd31",
  name: "getCurrentUser",
  filename: "src/server/auth.functions.ts"
}, (opts) => getCurrentUser.__executeServer(opts));
const getCurrentUser = createServerFn({
  method: "GET"
}).handler(getCurrentUser_createServerFn_handler, async () => {
  const user = await getServerUser();
  if (!user) return null;
  const {
    subject: _subject,
    ...publicUser
  } = user;
  return publicUser;
});
const getSocialProviders_createServerFn_handler = createServerRpc({
  id: "cbcdb04a45756a2df6b22630c55e2d09db283fefb4c1d74758271e8d9a56eafc",
  name: "getSocialProviders",
  filename: "src/server/auth.functions.ts"
}, (opts) => getSocialProviders.__executeServer(opts));
const getSocialProviders = createServerFn({
  method: "GET"
}).handler(getSocialProviders_createServerFn_handler, async () => getConfiguredSocialProviders());
const completeSocialLogin_createServerFn_handler = createServerRpc({
  id: "5f78ac1634e7f9341888f66e779b3ed4079bae7de7d1c22fda16e65e38a16ad3",
  name: "completeSocialLogin",
  filename: "src/server/auth.functions.ts"
}, (opts) => completeSocialLogin.__executeServer(opts));
const completeSocialLogin = createServerFn({
  method: "POST"
}).validator(z.object({
  code: z.string().regex(/^[A-Za-z0-9_-]{40,50}$/)
})).handler(completeSocialLogin_createServerFn_handler, async ({
  data
}) => {
  await completeOAuthHandoff(data.code);
  return {
    ok: true
  };
});
const getNextStepAfterSignIn_createServerFn_handler = createServerRpc({
  id: "95e5b34e66dcf03bcf8dad457849f32c4b64aa00199e7aad7b9da19e64080d6c",
  name: "getNextStepAfterSignIn",
  filename: "src/server/auth.functions.ts"
}, (opts) => getNextStepAfterSignIn.__executeServer(opts));
const getNextStepAfterSignIn = createServerFn({
  method: "GET"
}).validator(z.object({
  redirect: redirectSchema
})).handler(getNextStepAfterSignIn_createServerFn_handler, async ({
  data
}) => {
  const user = await getServerUser();
  if (!user) return null;
  const mfa = await mfaState(user.id);
  if (!mfa.verified) return `/login?mode=mfa&redirect=${encodeURIComponent(data.redirect)}`;
  const profile = await getProfile(user.id);
  if (statusOf(profile) === "missing") return `/verify?redirect=${encodeURIComponent(data.redirect)}`;
  return data.redirect;
});
const signOut_createServerFn_handler = createServerRpc({
  id: "b3f497d8a4691d5e1c3d850825e98e6af61a48877512ba288afadd236c6896bb",
  name: "signOut",
  filename: "src/server/auth.functions.ts"
}, (opts) => signOut.__executeServer(opts));
const signOut = createServerFn({
  method: "POST"
}).handler(signOut_createServerFn_handler, async () => {
  clearResumeSession();
  return {
    ok: true
  };
});
export {
  completeSocialLogin_createServerFn_handler,
  getCurrentUser_createServerFn_handler,
  getNextStepAfterSignIn_createServerFn_handler,
  getSocialProviders_createServerFn_handler,
  signOut_createServerFn_handler
};
