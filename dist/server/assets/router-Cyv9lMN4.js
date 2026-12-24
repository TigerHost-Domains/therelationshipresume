import { createRootRoute, HeadContent, Scripts, createFileRoute, lazyRouteComponent, redirect, notFound, createRouter } from "@tanstack/react-router";
import { jsx, jsxs } from "react/jsx-runtime";
import { useState, useCallback, useEffect, createContext, useContext } from "react";
import { T as TSS_SERVER_FUNCTION, g as getServerFnById, c as createServerFn } from "../server.js";
import { z } from "zod";
import { i as identityMiddleware, r as requireSignInMiddleware, a as requireAuthMiddleware } from "./identity-FhvYNoQy.js";
import { i as identityInputSchema } from "./auth-BKxrscZ4.js";
import { r as resumeInputSchema } from "./resume-CkdulpAZ.js";
var createSsrRpc = (functionId) => {
  const url = "/_serverFn/" + functionId;
  const serverFnMeta = { id: functionId };
  const fn = async (...args) => {
    return (await getServerFnById(functionId))(...args);
  };
  return Object.assign(fn, {
    url,
    serverFnMeta,
    [TSS_SERVER_FUNCTION]: true
  });
};
const redirectSchema = z.string().max(2048).regex(/^\/(?!\/)/, "Invalid return path.");
const getCurrentUser = createServerFn({
  method: "GET"
}).handler(createSsrRpc("51b5113f26b5f16b9ca1c9c95453e8d186c9f09fc052b63bfd85659cca6afd31"));
const getSocialProviders = createServerFn({
  method: "GET"
}).handler(createSsrRpc("cbcdb04a45756a2df6b22630c55e2d09db283fefb4c1d74758271e8d9a56eafc"));
const completeSocialLogin = createServerFn({
  method: "POST"
}).validator(z.object({
  code: z.string().regex(/^[A-Za-z0-9_-]{40,50}$/)
})).handler(createSsrRpc("5f78ac1634e7f9341888f66e779b3ed4079bae7de7d1c22fda16e65e38a16ad3"));
const getNextStepAfterSignIn = createServerFn({
  method: "GET"
}).validator(z.object({
  redirect: redirectSchema
})).handler(createSsrRpc("95e5b34e66dcf03bcf8dad457849f32c4b64aa00199e7aad7b9da19e64080d6c"));
const signOut = createServerFn({
  method: "POST"
}).handler(createSsrRpc("b3f497d8a4691d5e1c3d850825e98e6af61a48877512ba288afadd236c6896bb"));
const codeInput = z.object({
  code: z.string().regex(/^\s*\d{3}\s?\d{3}\s*$/, "Enter the 6-digit code.")
});
const getMfaStatus = createServerFn({
  method: "GET"
}).middleware([identityMiddleware]).handler(createSsrRpc("1d7260af46ee4b747c72a4e1609b88398e53457c88cc597746f69ad8ea60941f"));
const startMfaSetup = createServerFn({
  method: "POST"
}).middleware([requireSignInMiddleware]).handler(createSsrRpc("5d5e29c5e8d28924550dca071dda6deab560fed3a333c54bddedefdf2c271921"));
const confirmMfaSetup = createServerFn({
  method: "POST"
}).middleware([requireSignInMiddleware]).inputValidator(codeInput).handler(createSsrRpc("52e94b6cf2afb1cdefdfd0dd85fd0d54a1a680ad51a45a6f561c1c82ebab572e"));
const verifyMfa = createServerFn({
  method: "POST"
}).middleware([requireSignInMiddleware]).inputValidator(codeInput).handler(createSsrRpc("235a37bca34da7e78f607716dd21e5ad982fef73252b4484c0158523fa8da5db"));
const disableMfa = createServerFn({
  method: "POST"
}).middleware([requireSignInMiddleware]).inputValidator(codeInput).handler(createSsrRpc("b84c4546e609d137558ee1e0c18b6e311efdf476c61dfc7313548e25450d3910"));
const endMfaSession = createServerFn({
  method: "POST"
}).handler(createSsrRpc("f89b33be52cee6122199993091904eba0cfedf2e362f3f3652edf7773de46614"));
const IdentityContext = createContext(null);
function IdentityProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const refresh = useCallback(async () => {
    try {
      setUser(await getCurrentUser());
    } catch (error) {
      console.error("Unable to restore the member session:", error);
      setUser(null);
    } finally {
      setReady(true);
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const logout = async () => {
    await endMfaSession();
    await signOut();
    setUser(null);
  };
  return /* @__PURE__ */ jsx(IdentityContext.Provider, { value: { user, ready, refresh, logout }, children });
}
function useIdentity() {
  const ctx = useContext(IdentityContext);
  if (!ctx) throw new Error("useIdentity must be used within an IdentityProvider");
  return ctx;
}
const siteName = "The Relationship Resume";
const siteDescription = "Build a one-page resume for your love life — your qualities, likes, dislikes, dealbreakers and references — and share it with someone worth meeting.";
const Route$8 = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: siteName },
      { name: "description", content: siteDescription },
      { property: "og:title", content: siteName },
      { property: "og:description", content: siteDescription },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" }
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..700&family=IBM+Plex+Mono:wght@400;500&family=Instrument+Sans:wght@400..700&display=swap"
      },
      { rel: "icon", href: "/favicon.ico" }
    ]
  }),
  shellComponent: RootDocument
});
function RootDocument({ children }) {
  return /* @__PURE__ */ jsxs("html", { lang: "en", children: [
    /* @__PURE__ */ jsx("head", { children: /* @__PURE__ */ jsx(HeadContent, {}) }),
    /* @__PURE__ */ jsxs("body", { className: "grain min-h-screen", children: [
      /* @__PURE__ */ jsx(IdentityProvider, { children }),
      /* @__PURE__ */ jsx(Scripts, {})
    ] })
  ] });
}
const $$splitComponentImporter$7 = () => import("./routes-B0JRonub.js");
const Route$7 = createFileRoute("/")({
  component: lazyRouteComponent($$splitComponentImporter$7, "component")
});
const getMyIdentity = createServerFn({
  method: "GET"
}).middleware([requireSignInMiddleware]).handler(createSsrRpc("9c2f77572ad60d31a23e34a959b34a6873d7baf274743fc07c5588fb83d5f1f8"));
const submitIdentity = createServerFn({
  method: "POST"
}).middleware([requireAuthMiddleware]).inputValidator(identityInputSchema).handler(createSsrRpc("d30c38c4a115b52d82d85894ad1b82b63262bb9f19bbe363fad265c0a97f7635"));
const correctIdentity = createServerFn({
  method: "POST"
}).middleware([requireAuthMiddleware]).inputValidator(identityInputSchema).handler(createSsrRpc("84769af86ec4a49f8a740f8f6b9d87f4a41d6d2a82d9d0ed92665906857d776d"));
const getResume = createServerFn({
  method: "GET"
}).inputValidator(z.object({
  slug: z.string().min(1).max(60)
})).handler(createSsrRpc("54a68125e5f762cbe731cd6992c5e8d8e61d6e25a492390513ed256f9f19a42f"));
const createResume = createServerFn({
  method: "POST"
}).middleware([requireAuthMiddleware]).inputValidator(resumeInputSchema).handler(createSsrRpc("8b916d9325d5aa8fb91d66dafb2383ef3abb599e4de818e9c51c521f6817c0f7"));
const slugInput = z.string().min(1).max(60);
const openResumeForEditing = createServerFn({
  method: "POST"
}).middleware([requireAuthMiddleware]).inputValidator(z.object({
  slug: slugInput,
  editToken: z.string().max(64).optional()
})).handler(createSsrRpc("fad0a2752dff549dc95771c1f7c040a35ba4a9c2b8aa57c285db4f6a91919eda"));
const updateResume = createServerFn({
  method: "POST"
}).middleware([requireAuthMiddleware]).inputValidator(z.object({
  slug: slugInput,
  resume: resumeInputSchema
})).handler(createSsrRpc("26612a0a5d42a315747d45b4781fd2d6066e7ba0f6a13451e784604f3c26cf50"));
const updateEditors = createServerFn({
  method: "POST"
}).middleware([requireAuthMiddleware]).inputValidator(z.object({
  slug: slugInput,
  emails: z.array(z.email().max(254)).max(20)
})).handler(createSsrRpc("52969441072aa7fff7648f39f784918e2cb2ae38214fa152894f156c6d1fcc14"));
const getEditAccess = createServerFn({
  method: "GET"
}).middleware([identityMiddleware]).inputValidator(z.object({
  slug: slugInput
})).handler(createSsrRpc("2a1b86c197518a91f412a30013ec467a63184e4e600d0f0a57e6ae40084241c2"));
const listMyResumes = createServerFn({
  method: "GET"
}).middleware([requireSignInMiddleware]).handler(createSsrRpc("c4d680e62f771c38faac16ace2293d0420c17e86ab417bfa47844203ef3f9e19"));
const sendToSocialMatch = createServerFn({
  method: "POST"
}).middleware([requireAuthMiddleware]).inputValidator(z.object({
  slug: slugInput
})).handler(createSsrRpc("5d52de2e542e85c8322a26c7a89c80d32b9eb229e40e5cd0d02e91835759eda3"));
const $$splitComponentImporter$6 = () => import("./account-DW8TyWmw.js");
const Route$6 = createFileRoute("/account")({
  beforeLoad: async ({
    location
  }) => {
    const user = await getCurrentUser();
    if (!user) throw redirect({
      to: "/login",
      search: {
        redirect: location.href
      }
    });
    return {
      user
    };
  },
  loader: async () => {
    const [status, myResumes, identity] = await Promise.all([getMfaStatus(), listMyResumes(), getMyIdentity()]);
    return {
      status,
      myResumes,
      identity
    };
  },
  head: () => ({
    meta: [{
      title: "Your Account · The Relationship Resume"
    }, {
      name: "robots",
      content: "noindex"
    }]
  }),
  component: lazyRouteComponent($$splitComponentImporter$6, "component")
});
const $$splitComponentImporter$5 = () => import("./create-gJuAtDTP.js");
const Route$5 = createFileRoute("/create")({
  validateSearch: z.object({
    draft: z.union([z.literal(1), z.literal(2)]).optional().catch(void 0)
  }),
  head: () => ({
    meta: [{
      title: "Write Your Relationship Resume"
    }]
  }),
  component: lazyRouteComponent($$splitComponentImporter$5, "component")
});
const $$splitComponentImporter$4 = () => import("./login-BoKtDsj8.js");
const modes = ["signin", "mfa"];
const Route$4 = createFileRoute("/login")({
  validateSearch: z.object({
    // Old links (?mode=signup, reset, invite…) fall back to the sign-in screen.
    mode: z.enum(modes).optional().catch(void 0),
    // Only same-site paths, so the redirect can't be used to bounce people elsewhere.
    redirect: z.string().regex(/^\/(?!\/)/).optional().catch(void 0),
    oauthError: z.string().max(300).optional().catch(void 0)
  }),
  head: () => ({
    meta: [{
      title: "Sign In · The Relationship Resume"
    }, {
      name: "robots",
      content: "noindex"
    }]
  }),
  component: lazyRouteComponent($$splitComponentImporter$4, "component")
});
const $$splitComponentImporter$3 = () => import("./verify-CRUJPMPx.js");
const Route$3 = createFileRoute("/verify")({
  validateSearch: z.object({
    redirect: z.string().regex(/^\/(?!\/)/).optional().catch(void 0)
  }),
  beforeLoad: async ({
    location
  }) => {
    const user = await getCurrentUser();
    if (!user) throw redirect({
      to: "/login",
      search: {
        redirect: location.href
      }
    });
    if (user.mfaPending) throw redirect({
      to: "/login",
      search: {
        mode: "mfa",
        redirect: location.href
      }
    });
  },
  loader: () => getMyIdentity(),
  head: () => ({
    meta: [{
      title: "Identity Check · The Relationship Resume"
    }, {
      name: "robots",
      content: "noindex"
    }]
  }),
  component: lazyRouteComponent($$splitComponentImporter$3, "component")
});
const $$splitComponentImporter$2 = () => import("./auth.callback-DXOBd8Dr.js");
const Route$2 = createFileRoute("/auth/callback")({
  head: () => ({
    meta: [{
      title: "Finishing Sign-In · The Relationship Resume"
    }, {
      name: "robots",
      content: "noindex"
    }]
  }),
  component: lazyRouteComponent($$splitComponentImporter$2, "component")
});
const $$splitComponentImporter$1 = () => import("./_slug-D5dhs15q.js");
const $$splitNotFoundComponentImporter = () => import("./_slug-ttvIrT5a.js");
const Route$1 = createFileRoute("/r/$slug/")({
  validateSearch: z.object({
    published: z.boolean().optional()
  }),
  loader: async ({
    params
  }) => {
    const resume = await getResume({
      data: {
        slug: params.slug
      }
    });
    if (!resume) throw notFound();
    return resume;
  },
  head: ({
    loaderData
  }) => ({
    meta: loaderData ? [{
      title: `${loaderData.name} — Relationship Resume`
    }, {
      name: "description",
      content: loaderData.headline || loaderData.objective.slice(0, 150)
    }, {
      property: "og:title",
      content: `${loaderData.name}'s Relationship Resume`
    }, {
      property: "og:description",
      content: loaderData.headline || loaderData.objective.slice(0, 150)
    }] : []
  }),
  notFoundComponent: lazyRouteComponent($$splitNotFoundComponentImporter, "notFoundComponent"),
  component: lazyRouteComponent($$splitComponentImporter$1, "component")
});
const $$splitComponentImporter = () => import("./edit-0eMziPLG.js");
const Route = createFileRoute("/r/$slug/edit")({
  validateSearch: z.object({
    key: z.string().optional()
  }),
  beforeLoad: async ({
    location
  }) => {
    const user = await getCurrentUser();
    if (!user) throw redirect({
      to: "/login",
      search: {
        redirect: location.href
      }
    });
    if (user.mfaPending) throw redirect({
      to: "/login",
      search: {
        mode: "mfa",
        redirect: location.href
      }
    });
    if (user.identity !== "verified") throw redirect({
      to: "/verify",
      search: {
        redirect: location.href
      }
    });
    return {
      user
    };
  },
  loaderDeps: ({
    search
  }) => ({
    key: search.key
  }),
  loader: ({
    params,
    deps
  }) => openResumeForEditing({
    data: {
      slug: params.slug,
      editToken: deps.key
    }
  }),
  head: () => ({
    meta: [{
      title: "Edit Your Relationship Resume"
    }, {
      name: "robots",
      content: "noindex"
    }]
  }),
  component: lazyRouteComponent($$splitComponentImporter, "component")
});
const IndexRoute = Route$7.update({
  id: "/",
  path: "/",
  getParentRoute: () => Route$8
});
const AccountRoute = Route$6.update({
  id: "/account",
  path: "/account",
  getParentRoute: () => Route$8
});
const CreateRoute = Route$5.update({
  id: "/create",
  path: "/create",
  getParentRoute: () => Route$8
});
const LoginRoute = Route$4.update({
  id: "/login",
  path: "/login",
  getParentRoute: () => Route$8
});
const VerifyRoute = Route$3.update({
  id: "/verify",
  path: "/verify",
  getParentRoute: () => Route$8
});
const AuthCallbackRoute = Route$2.update({
  id: "/auth/callback",
  path: "/auth/callback",
  getParentRoute: () => Route$8
});
const RSlugIndexRoute = Route$1.update({
  id: "/r/$slug/",
  path: "/r/$slug/",
  getParentRoute: () => Route$8
});
const RSlugEditRoute = Route.update({
  id: "/r/$slug/edit",
  path: "/r/$slug/edit",
  getParentRoute: () => Route$8
});
const rootRouteChildren = {
  IndexRoute,
  AccountRoute,
  CreateRoute,
  LoginRoute,
  VerifyRoute,
  AuthCallbackRoute,
  RSlugEditRoute,
  RSlugIndexRoute
};
const routeTree = Route$8._addFileChildren(rootRouteChildren)._addFileTypes();
const getRouter = () => {
  const router2 = createRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreloadStaleTime: 0
  });
  return router2;
};
const router = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  getRouter
}, Symbol.toStringTag, { value: "Module" }));
export {
  Route$6 as R,
  Route$5 as a,
  createResume as b,
  confirmMfaSetup as c,
  disableMfa as d,
  Route$4 as e,
  getSocialProviders as f,
  getMyIdentity as g,
  getNextStepAfterSignIn as h,
  Route$3 as i,
  correctIdentity as j,
  submitIdentity as k,
  completeSocialLogin as l,
  Route$1 as m,
  getEditAccess as n,
  sendToSocialMatch as o,
  Route as p,
  updateResume as q,
  updateEditors as r,
  startMfaSetup as s,
  router as t,
  useIdentity as u,
  verifyMfa as v
};
