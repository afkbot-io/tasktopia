import fastifyCookie from "@fastify/cookie";
import Fastify from "fastify";
import { createHash, randomBytes } from "node:crypto";
import { expect, it } from "vitest";
import { AppService } from "../src/server/app-service";
import { registerUser } from "../src/server/auth";
import { config } from "../src/server/config";
import { createTestDb } from "../src/server/db";
import { registerRoutes } from "../src/server/routes";

const digest = (raw: string) => createHash("sha256").update(raw).digest("hex");

it("requires a fresh Keycloak proof and the existing password, then preserves the original user and country", async () => {
  const db = await createTestDb();
  const app = Fastify();
  await app.register(fastifyCookie);
  await registerRoutes(app, db, new AppService(db));
  const issuer = "https://id.example.test/auth/realms/gitmora";
  const configBefore = { ...config };
  Object.assign(config, { KEYCLOAK_ISSUER: issuer, KEYCLOAK_CLIENT_ID: "tasktopia", KEYCLOAK_CLIENT_SECRET: "fixture" });
  try {
    await app.ready();
    expect((await app.inject("/api/auth/config")).json().keycloakEnabled).toBe(true);
    const credentials = { email: "keycloak-user@example.test", name: "SSO user", password: "synthetic-password" };
    const { user } = await registerUser(db, credentials);
    const prove = randomBytes(32).toString("base64url");
    const policy = digest([issuer, config.KEYCLOAK_CLIENT_ID, config.APP_ORIGIN].join("\n"));
    await db.prepare(`INSERT INTO keycloak_flows (id, browser, policy, phase, subject, expires_at)
      VALUES (?, ?, ?, 'link', 'test-subject', NOW() + INTERVAL '5 minutes')`).run(digest(prove), digest(prove), policy);
    const payload = { email: credentials.email, password: credentials.password, linkKeycloak: true };
    const headers = { origin: config.APP_ORIGIN, cookie: "tasktopia_keycloak_link=" + prove };
    const start = await app.inject("/api/auth/keycloak/login?returnTo=%2F%2Fexample.test");
    expect(start.statusCode).toBe(303);
    const auth = new URL(String(start.headers.location));
    expect(auth.searchParams.get("code_challenge_method")).toBe("S256");
    expect((await app.inject("/api/auth/keycloak/callback?state=" + auth.searchParams.get("state"))).headers.location)
      .toBe("/?keycloak=failed");

    const login = async (json = payload, requestHeaders = headers) =>
      app.inject({ method: "POST", url: "/api/auth/login", payload: json, headers: requestHeaders });
    expect((await login({ ...payload, password: "wrong" })).statusCode).toBe(401);
    expect((await login(payload, { ...headers, origin: "https://example.test" })).statusCode).toBe(403);
    const linked = await login();
    expect(linked.statusCode).toBe(200);
    expect(linked.json().user).toEqual(user);
    expect(await db.prepare("SELECT user_id FROM keycloak_bindings WHERE issuer = ? AND subject = ?")
      .get(issuer, "test-subject")).toEqual({ user_id: user.id });
    expect((await login()).statusCode).toBe(409);
  } finally {
    Object.assign(config, configBefore);
    await app.close();
    await db.close();
  }
}, 30_000);
