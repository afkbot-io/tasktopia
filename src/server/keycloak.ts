import { createHash, randomBytes } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import * as oidc from "openid-client";
import { z } from "zod";
import { createSession, setSessionCookie } from "./auth";
import { config } from "./config";
import type { Db } from "./db";
import { DomainError } from "./domain-error";

const callbackPath = "/api/auth/keycloak/callback";
const flowCookie = "tasktopia_keycloak_flow";
const linkCookie = "tasktopia_keycloak_link";
const cookiePath = "/api/auth";
const lifetime = 600;
const querySchema = z.object({
  state: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  code: z.string().min(1).max(2048).optional(),
  iss: z.string().max(512).optional(),
});

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const random = () => randomBytes(32).toString("base64url");
const expiry = () => new Date(Date.now() + lifetime * 1000).toISOString();
const policy = () => hash([config.KEYCLOAK_ISSUER, config.KEYCLOAK_CLIENT_ID, config.APP_ORIGIN].join("\n"));
const callbackUrl = () => new URL(callbackPath, config.APP_ORIGIN);
const cookieOptions = () => ({ path: cookiePath, httpOnly: true, secure: config.secureCookie, sameSite: "lax" as const, maxAge: lifetime });

function relyingParty() {
  const issuer = config.KEYCLOAK_ISSUER;
  const endpoint = issuer + "/protocol/openid-connect/";
  const rp = new oidc.Configuration(
    { issuer, authorization_endpoint: endpoint + "auth", token_endpoint: endpoint + "token", jwks_uri: endpoint + "certs" },
    config.KEYCLOAK_CLIENT_ID,
    { id_token_signed_response_alg: "RS256" },
    oidc.ClientSecretBasic(config.KEYCLOAK_CLIENT_SECRET),
  );
  rp.timeout = 5;
  if (issuer.startsWith("http://")) oidc.allowInsecureRequests(rp);
  oidc.enableNonRepudiationChecks(rp);
  return rp;
}

function returnPath(raw: unknown) {
  if (typeof raw !== "string" || raw.length > 4000 || !raw.startsWith("/")) return "/";
  try {
    const decoded = decodeURIComponent(raw);
    const path = decoded.split(/[?#]/, 1)[0] ?? "/";
    if (path.startsWith("//") || path.startsWith("/api/") || path === "/api" || path.includes("\\") ||
        Array.from(path).some(char => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127) ||
        path.split("/").some(part => part === "." || part === "..")) return "/";
    const url = new URL(raw, config.APP_ORIGIN);
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}

function statusPath(target: string, status: string) {
  const url = new URL(target, config.APP_ORIGIN);
  url.searchParams.set("keycloak", status);
  return url.pathname + url.search + url.hash;
}

async function takeFlow(db: Db, state: string, browser: string, phase: string) {
  return db.prepare(`DELETE FROM keycloak_flows
    WHERE id = ? AND browser = ? AND policy = ? AND phase = ? AND expires_at > NOW()
    RETURNING target, nonce, verifier, subject`)
    .get<{ target: string; nonce: string; verifier: string; subject: string | null }>(
      hash(state), hash(browser), policy(), phase,
    );
}

export function registerKeycloakRoutes(app: FastifyInstance, db: Db) {
  const options = { config: { rateLimit: { max: config.authRateLimitMax, timeWindow: "1 minute" } } };
  app.get<{ Querystring: { returnTo?: string } }>("/api/auth/keycloak/login", options, async (request, reply) => {
    if (!config.KEYCLOAK_ISSUER) return reply.code(404).send();
    reply.header("Cache-Control", "no-store").header("Referrer-Policy", "no-referrer");
    const state = random(), browser = random(), nonce = random(), verifier = oidc.randomPKCECodeVerifier();
    const target = returnPath(request.query.returnTo);
    const started = await db.transaction(async () => {
      await db.prepare("SELECT pg_advisory_xact_lock(hashtext(?))").get("tasktopia-keycloak-login");
      await db.prepare("DELETE FROM keycloak_flows WHERE expires_at <= NOW()").run();
      const count = await db.prepare("SELECT COUNT(*) AS count FROM keycloak_flows").get();
      if (Number(count?.count) >= 1000) return false;
      await db.prepare(`INSERT INTO keycloak_flows (id, browser, policy, phase, target, nonce, verifier, expires_at)
        VALUES (?, ?, ?, 'auth', ?, ?, ?, ?)`).run(hash(state), hash(browser), policy(), target, nonce, verifier, expiry());
      return true;
    });
    if (!started) return reply.redirect(statusPath(target, "failed"), 303);
    const url = oidc.buildAuthorizationUrl(relyingParty(), {
      redirect_uri: callbackUrl().href, response_type: "code", scope: "openid",
      state, nonce, code_challenge_method: "S256", code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
    });
    return reply.setCookie(flowCookie, browser, cookieOptions()).redirect(url.href, 303);
  });

  app.get(callbackPath, options, async (request, reply) => {
    if (!config.KEYCLOAK_ISSUER) return reply.code(404).send();
    reply.header("Cache-Control", "no-store").header("Referrer-Policy", "no-referrer");
    const parsed = querySchema.safeParse(request.query);
    const browser = request.cookies[flowCookie];
    const pending = parsed.success && browser?.length === 43
      ? await takeFlow(db, parsed.data.state, browser, "auth")
      : undefined;
    if (!pending) return reply.redirect("/?keycloak=failed", 303);
    reply.clearCookie(flowCookie, { path: cookiePath });
    const failure = statusPath(pending.target, "failed");
    if (!parsed.success || !parsed.data.code || parsed.data.iss && parsed.data.iss !== config.KEYCLOAK_ISSUER)
      return reply.redirect(failure, 303);
    let subject: string | undefined;
    try {
      const current = callbackUrl();
      current.search = new URLSearchParams({ state: parsed.data.state, code: parsed.data.code }).toString();
      const tokens = await oidc.authorizationCodeGrant(relyingParty(), current, {
        expectedNonce: pending.nonce, expectedState: parsed.data.state, pkceCodeVerifier: pending.verifier,
      });
      subject = tokens.claims()?.sub;
    } catch {
      return reply.redirect(failure, 303);
    }
    if (!subject || !/^[!-~]{1,255}$/.test(subject)) return reply.redirect(failure, 303);
    const binding = await db.prepare("SELECT user_id FROM keycloak_bindings WHERE issuer = ? AND subject = ?")
      .get<{ user_id: string }>(config.KEYCLOAK_ISSUER, subject);
    if (binding) {
      const raw = await createSession(db, binding.user_id);
      setSessionCookie(reply, raw);
      return reply.redirect(pending.target, 303);
    }
    const proof = random();
    await db.prepare(`INSERT INTO keycloak_flows (id, browser, policy, phase, subject, expires_at)
      VALUES (?, ?, ?, 'link', ?, ?)`).run(hash(proof), hash(proof), policy(), subject, expiry());
    return reply.setCookie(linkCookie, proof, cookieOptions()).redirect(statusPath(pending.target, "link"), 303);
  });
}

export async function linkKeycloakAfterPassword(db: Db, request: FastifyRequest, reply: FastifyReply, userId: string) {
  if (request.headers.origin !== config.APP_ORIGIN)
    throw new DomainError("FORBIDDEN", "Источник запроса не разрешён");
  const proof = request.cookies[linkCookie];
  const pending = config.KEYCLOAK_ISSUER && proof?.length === 43 ? await takeFlow(db, proof, proof, "link") : null;
  if (!pending?.subject) throw new DomainError("CONFLICT", "Начните вход через Keycloak заново");
  await db.prepare(`INSERT INTO keycloak_bindings (issuer, subject, user_id)
    VALUES (?, ?, ?) ON CONFLICT DO NOTHING`).run(config.KEYCLOAK_ISSUER, pending.subject, userId);
  const binding = await db.prepare("SELECT user_id FROM keycloak_bindings WHERE issuer = ? AND subject = ?")
    .get<{ user_id: string }>(config.KEYCLOAK_ISSUER, pending.subject);
  if (binding?.user_id !== userId)
    throw new DomainError("CONFLICT", "Этот аккаунт уже связан с другой учётной записью");
  reply.clearCookie(linkCookie, { path: cookiePath });
}
