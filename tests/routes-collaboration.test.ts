import fastifyCookie from "@fastify/cookie";
import Fastify, { type FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { authenticateMcpToken } from "../src/server/auth";
import { AppService } from "../src/server/app-service";
import { createTestDb, type Db } from "../src/server/db";
import { registerRoutes } from "../src/server/routes";

describe("country collaboration HTTP boundary", () => {
  let db: Db;
  let app: FastifyInstance;

  beforeEach(async () => {
    db = await createTestDb();
    app = Fastify();
    await app.register(fastifyCookie);
    await registerRoutes(app, db, new AppService(db));
    await app.ready();
  });

  afterEach(async () => { await app.close(); await db.close(); });

  async function register(email: string, name: string): Promise<string> {
    const response = await app.inject({ method: "POST", url: "/api/auth/register", payload: {
      email, name, password: "password-123", passwordConfirmation: "password-123", countryName: `${name} country`, cityName: `${name} city`,
    } });
    expect(response.statusCode).toBe(200);
    const setCookie = response.headers["set-cookie"]!;
    return (Array.isArray(setCookie) ? setCookie[0]! : setCookie).split(";")[0]!;
  }

  it("lets an owner invite a registered person while denying member deletion", async () => {
    const ownerCookie = await register("route-owner@example.com", "Route Owner");
    const memberCookie = await register("route-member@example.com", "Route Member");
    const created = await app.inject({ method: "POST", url: "/api/countries", headers: { cookie: ownerCookie }, payload: { name: "Shared route country" } });
    expect(created.statusCode).toBe(200);
    const countryId = created.json().id as string;

    const missing = await app.inject({ method: "POST", url: `/api/countries/${countryId}/members`, headers: { cookie: ownerCookie }, payload: { email: "not-registered@example.com" } });
    expect(missing.statusCode).toBe(404);
    const invited = await app.inject({ method: "POST", url: `/api/countries/${countryId}/members`, headers: { cookie: ownerCookie }, payload: { email: "route-member@example.com" } });
    expect(invited.statusCode).toBe(200);
    expect(invited.json().role).toBe("MEMBER");
    const memberId = invited.json().userId as string;
    const duplicate = await app.inject({ method: "POST", url: `/api/countries/${countryId}/members`, headers: { cookie: ownerCookie }, payload: { email: "ROUTE-MEMBER@example.com", role: "VIEWER" } });
    expect(duplicate.statusCode).toBe(409);
    const forbiddenInvite = await app.inject({ method: "POST", url: `/api/countries/${countryId}/members`, headers: { cookie: memberCookie }, payload: { email: "route-owner@example.com" } });
    expect(forbiddenInvite.statusCode).toBe(403);
    const forbiddenRemoval = await app.inject({ method: "DELETE", url: `/api/countries/${countryId}/members/${memberId}`, headers: { cookie: memberCookie } });
    expect(forbiddenRemoval.statusCode).toBe(403);
    const ownerId = (await app.inject({ method: "GET", url: "/api/bootstrap", headers: { cookie: ownerCookie } })).json().user.id;
    const selfRemoval = await app.inject({ method: "DELETE", url: `/api/countries/${countryId}/members/${ownerId}`, headers: { cookie: ownerCookie } });
    expect(selfRemoval.statusCode).toBe(404);
    const escalation = await app.inject({ method: "POST", url: `/api/countries/${countryId}/members`, headers: { cookie: ownerCookie }, payload: { email: "route-member@example.com", role: "OWNER" } });
    expect(escalation.statusCode).toBe(400);


    const selected = await app.inject({ method: "POST", url: `/api/countries/${countryId}/select`, headers: { cookie: memberCookie } });
    expect(selected.statusCode).toBe(200);
    expect(selected.json()).toMatchObject({ country: { id: countryId }, countryRole: "MEMBER" });
    const forbiddenDelete = await app.inject({ method: "DELETE", url: `/api/countries/${countryId}`, headers: { cookie: memberCookie } });
    expect(forbiddenDelete.statusCode).toBe(403);

    const personalKey = await app.inject({ method: "POST", url: "/api/tokens", headers: { cookie: ownerCookie }, payload: { name: "Route personal key" } });
    expect(personalKey.statusCode).toBe(200);
    const keyId = personalKey.json().id as string;
    const deleted = await app.inject({ method: "DELETE", url: `/api/countries/${countryId}`, headers: { cookie: ownerCookie }, payload: { confirmName: "Shared route country" } });
    expect(deleted.statusCode).toBe(200);
    expect(await db.prepare("SELECT country_id FROM mcp_tokens WHERE id = ?").get(keyId)).toBeDefined();

    const renamed = await app.inject({ method: "PATCH", url: "/api/account", headers: { cookie: memberCookie }, payload: { name: "Updated Member Name" } });
    expect(renamed.statusCode).toBe(200);
    expect(renamed.json().user.name).toBe("Updated Member Name");
  }, 60_000);

  it("changes roles without allowing ownership escalation and binds invitations to the country owner", async () => {
    const owner = await register("roles-owner@example.com", "Owner");
    const member = await register("roles-member@example.com", "Member");
    const countryId = (await app.inject({ method: "GET", url: "/api/bootstrap", headers: { cookie: owner } })).json().country.id;
    const invited = (await app.inject({ method: "POST", url: `/api/countries/${countryId}/members`, headers: { cookie: owner }, payload: { email: "roles-member@example.com" } })).json();
    const url = `/api/countries/${countryId}/members/${invited.userId}`;
    expect((await app.inject({ method: "PATCH", url, headers: { cookie: member }, payload: { role: "VIEWER" } })).statusCode).toBe(403);
    expect((await app.inject({ method: "PATCH", url, headers: { cookie: owner }, payload: { role: "OWNER" } })).statusCode).toBe(400);
    expect((await app.inject({ method: "PATCH", url, headers: { cookie: owner }, payload: { role: "VIEWER" } })).json().role).toBe("VIEWER");
    const inviteUrl = `/api/countries/${countryId}/invitations`;
    expect((await app.inject({ method: "POST", url: inviteUrl, headers: { cookie: member }, payload: { email: "future@example.test" } })).statusCode).toBe(403);
    const link = await app.inject({ method: "POST", url: inviteUrl, headers: { cookie: owner }, payload: { email: "future@example.test" } });
    expect(link.statusCode).toBe(200);
    expect(link.headers["cache-control"]).toBe("no-store");
    const list = await app.inject({ method: "GET", url: inviteUrl, headers: { cookie: owner } });
    expect(list.body).not.toContain(link.json().token);
    expect((await app.inject({ method: "DELETE", url: `${inviteUrl}/${link.json().id}`, headers: { cookie: member } })).statusCode).toBe(403);
    expect((await app.inject({ method: "DELETE", url: `${inviteUrl}/${link.json().id}`, headers: { cookie: owner } })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: inviteUrl, headers: { cookie: owner } })).json()).toEqual([]);
  }, 60_000);

  it("lets only the owner rename a country", async () => {
    const ownerCookie = await register("rename-owner@example.com", "Rename Owner");
    const memberCookie = await register("rename-member@example.com", "Rename Member");
    const created = await app.inject({ method: "POST", url: "/api/countries", headers: { cookie: ownerCookie }, payload: { name: "Old name" } });
    const countryId = created.json().id as string;
    await app.inject({ method: "POST", url: `/api/countries/${countryId}/members`, headers: { cookie: ownerCookie }, payload: { email: "rename-member@example.com" } });

    const forbidden = await app.inject({ method: "PATCH", url: `/api/countries/${countryId}`, headers: { cookie: memberCookie }, payload: { name: "Hacked name" } });
    expect(forbidden.statusCode).toBe(403);

    const renamed = await app.inject({ method: "PATCH", url: `/api/countries/${countryId}`, headers: { cookie: ownerCookie }, payload: { name: "New product name" } });
    expect(renamed.statusCode).toBe(200);
    expect(renamed.json()).toMatchObject({ id: countryId, name: "New product name" });
  }, 60_000);

  it("notifies the realtime boundary when country access is revoked", async () => {
    const revoked: Array<{ countryId: string; userId: string }> = [];
    await app.close();
    app = Fastify();
    await app.register(fastifyCookie);
    await registerRoutes(app, db, new AppService(db), {
                              onCountryAccessRevoked: (countryId, userId) => { revoked.push({ countryId, userId }); },
                            });
    await app.ready();

    const ownerCookie = await register("socket-owner@example.com", "Socket Owner");
    const memberCookie = await register("socket-member@example.com", "Socket Member");
    const memberId = (await app.inject({ method: "GET", url: "/api/bootstrap", headers: { cookie: memberCookie } })).json().user.id as string;
    const created = await app.inject({ method: "POST", url: "/api/countries", headers: { cookie: ownerCookie }, payload: { name: "Realtime country" } });
    const countryId = created.json().id as string;
    await app.inject({ method: "POST", url: `/api/countries/${countryId}/members`, headers: { cookie: ownerCookie }, payload: { email: "socket-member@example.com" } });

    const removed = await app.inject({ method: "DELETE", url: `/api/countries/${countryId}/members/${memberId}`, headers: { cookie: ownerCookie } });
    expect(removed.statusCode).toBe(200);
    expect(revoked).toEqual([{ countryId, userId: memberId }]);
  }, 60_000);

  it("manages multiple keys independently, including concurrent rotation and owner-only deletion", async () => {
    const cookie = await register("key-owner@example.test", "Key owner");
    const outsider = await register("key-outsider@example.test", "Key outsider");
    const headers = { cookie };
    const bootstrap = await app.inject({ method: "GET", url: "/api/bootstrap", headers });
    const countryId = bootstrap.json().country.id as string;
    const created = await Promise.all([
      app.inject({ method: "POST", url: "/api/tokens", headers, payload: { name: "Koko", countryId, scopes: ["country:read", "tasks:read"], expiresInDays: 30 } }),
      app.inject({ method: "POST", url: "/api/tokens", headers, payload: { name: "Agent", scopes: ["tasks:create"] } }),
    ]);
    expect(created.map(response => response.statusCode)).toEqual([200, 200]);
    const [reader, agent] = created.map(response => response.json<{ id: string; token: string }>());
    expect(await authenticateMcpToken(db, `Bearer ${reader!.token}`)).toMatchObject({ countryId, scopes: ["country:read", "tasks:read"] });
    expect(await authenticateMcpToken(db, `Bearer ${agent!.token}`)).toMatchObject({ scopes: ["tasks:create"] });
    const rotateUrl = `/api/tokens/${reader!.id}/rotate`;
    const foreign = { cookie: outsider };
    expect((await app.inject({ method: "POST", url: rotateUrl, headers: foreign })).statusCode).toBe(404);
    await app.inject({ method: "DELETE", url: `/api/tokens/${agent!.id}`, headers: foreign });
    expect(await authenticateMcpToken(db, `Bearer ${agent!.token}`)).not.toBeNull();

    const attempts = await Promise.all(Array.from({ length: 2 }, () => app.inject({ method: "POST", url: rotateUrl, headers })));
    expect(attempts.map(response => response.statusCode).sort()).toEqual([200, 409]);
    const rotated = attempts.find(response => response.statusCode === 200)!.json<{ id: string; token: string; expiresAt: string; createdAt: string }>();
    expect(Date.parse(rotated.expiresAt) - Date.parse(rotated.createdAt)).toBe(30 * 86_400_000);
    expect(await authenticateMcpToken(db, `Bearer ${reader!.token}`)).toBeNull();
    expect(await authenticateMcpToken(db, `Bearer ${rotated.token}`)).toMatchObject({ countryId, scopes: ["country:read", "tasks:read"] });
    expect(await authenticateMcpToken(db, `Bearer ${agent!.token}`)).not.toBeNull();
    expect((await app.inject({ method: "DELETE", url: `/api/tokens/${rotated.id}`, headers })).statusCode).toBe(200);
    expect(await authenticateMcpToken(db, `Bearer ${rotated.token}`)).toBeNull();
    const list = await app.inject({ method: "GET", url: "/api/tokens", headers });
    expect(list.json()).toMatchObject([{ id: agent!.id, countryId: null }]);
    expect(list.body).not.toContain(agent!.token);
    expect(list.headers["cache-control"]).toContain("no-store");
    await db.prepare("UPDATE mcp_tokens SET expires_at=now()-interval '1 minute' WHERE id=?").run(agent!.id);
    const expired = await app.inject({ method: "GET", url: "/api/tokens", headers });
    expect(expired.json()).toMatchObject([{ id: agent!.id, expired: true }]);
    expect(await authenticateMcpToken(db, `Bearer ${agent!.token}`)).toBeNull();
  }, 60_000);

  it("enforces read-only viewer scopes at the token HTTP boundary", async () => {
    const ownerCookie = await register("viewer-owner@example.com", "Viewer Owner");
    const viewerCookie = await register("viewer-user@example.com", "Viewer User");
    const created = await app.inject({ method: "POST", url: "/api/countries", headers: { cookie: ownerCookie }, payload: { name: "Viewer country" } });
    const countryId = created.json().id as string;
    const invited = await app.inject({
      method: "POST", url: `/api/countries/${countryId}/members`, headers: { cookie: ownerCookie },
      payload: { email: "viewer-user@example.com", role: "VIEWER" },
    });
    expect(invited.json().role).toBe("VIEWER");
    await app.inject({ method: "POST", url: `/api/countries/${countryId}/select`, headers: { cookie: viewerCookie } });

    const readToken = await app.inject({
      method: "POST", url: "/api/tokens", headers: { cookie: viewerCookie },
      payload: { name: "Viewer read", scopes: ["country:read", "tasks:read"], expiresInDays: 30 },
    });
    expect(readToken.statusCode).toBe(200);
    expect(readToken.json()).toMatchObject({ scopes: ["country:read", "tasks:read"] });
    expect(readToken.json().expiresAt).toBeTruthy();

    const writeToken = await app.inject({
      method: "POST", url: "/api/tokens", headers: { cookie: viewerCookie },
      payload: { name: "Viewer write", scopes: ["country:read", "tasks:write"], expiresInDays: 30 },
    });
    expect(writeToken.statusCode).toBe(403);
  }, 60_000);
});
