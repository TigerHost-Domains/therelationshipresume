import { jsxs, Fragment, jsx } from "react/jsx-runtime";
import { useState, useRef, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { S as SiteHeader, a as SiteFooter } from "./SiteHeader-DZ-rCIp2.js";
import { u as useIdentity, l as completeSocialLogin, h as getNextStepAfterSignIn } from "./router-Cyv9lMN4.js";
import { O as OAUTH_REDIRECT_KEY } from "./oauth-BuYQI8Ac.js";
import "clsx";
import "tailwind-merge";
import "../server.js";
import "node:async_hooks";
import "h3-v2";
import "@tanstack/router-core";
import "@tanstack/router-core/ssr/client";
import "@tanstack/router-core/ssr/server";
import "seroval";
import "@tanstack/history";
import "@tanstack/react-router/ssr/server";
import "zod";
import "./identity-FhvYNoQy.js";
import "./auth-BKxrscZ4.js";
import "node:crypto";
import "drizzle-orm";
import "otpauth";
import "drizzle-orm/mysql2";
import "mysql2/promise";
import "drizzle-orm/mysql-core";
import "./resume-CkdulpAZ.js";
function OAuthCallbackPage() {
  const {
    refresh
  } = useIdentity();
  const [error, setError] = useState("");
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = new URLSearchParams(window.location.hash.slice(1)).get("code");
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
    if (!code) {
      setError("This sign-in link is missing or expired. Please start again.");
      return;
    }
    void (async () => {
      try {
        await completeSocialLogin({
          data: {
            code
          }
        });
        await refresh();
        const stored = window.sessionStorage.getItem(OAUTH_REDIRECT_KEY);
        window.sessionStorage.removeItem(OAUTH_REDIRECT_KEY);
        const redirect = stored && /^\/(?!\/)/.test(stored) ? stored : "/";
        const next = await getNextStepAfterSignIn({
          data: {
            redirect
          }
        });
        window.location.replace(next ?? "/login");
      } catch (callbackError) {
        console.error("Relationship Resume OAuth handoff failed:", callbackError);
        setError(callbackError instanceof Error ? callbackError.message : "Social sign-in could not be completed.");
      }
    })();
  }, [refresh]);
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsx(SiteHeader, {}),
    /* @__PURE__ */ jsxs("main", { className: "mx-auto max-w-md px-6 py-16", children: [
      /* @__PURE__ */ jsx("p", { className: "label text-rose", children: "Members Only" }),
      /* @__PURE__ */ jsx("h1", { className: "mt-3 font-display text-4xl font-medium tracking-tight", children: "Finishing Sign-In" }),
      /* @__PURE__ */ jsx("div", { className: "sheet mt-8 rounded-lg p-6", children: error ? /* @__PURE__ */ jsxs(Fragment, { children: [
        /* @__PURE__ */ jsx("p", { role: "alert", className: "text-sm text-rose", children: error }),
        /* @__PURE__ */ jsx(Link, { to: "/login", className: "btn-primary mt-5", children: "Return to Sign-In" })
      ] }) : /* @__PURE__ */ jsx("p", { className: "text-sm text-ink-soft", children: "Please wait while we finish signing you in." }) })
    ] }),
    /* @__PURE__ */ jsx(SiteFooter, {})
  ] });
}
export {
  OAuthCallbackPage as component
};
