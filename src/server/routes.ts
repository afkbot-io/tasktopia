import { linkKeycloakAfterPassword, registerKeycloakRoutes } from "./keycloak";
import { ATTENTION_REASONS, BOARD_LANES, REPORT_PAGE_SIZE } from "../shared/city-report";
import { cityCreation, countryCreation, countryTerrainProfile, projectLifecycle, sprintCreation } from "./project-lifecycle";
import { readCityAlbum } from "./city-album-read";
import { acceptsCompactCityScene, encodeCitySceneWire } from "../shared/city-scene-wire";
import { issueRecoveryCodes, recoverAccount } from "./account-recovery";
import { createCountryInvitation, acceptCountryInvitation } from "./country-invitations";
import { readCityReport } from "./city-report-read";
import { CITY_NEWS_KINDS } from "../shared/city-news";
import { readCityNews, readNewsCards } from "./city-news-read";
import { readWorldDigest } from "./world-digest-read";
import { registerTaskShareRoutes } from "./task-share-routes";
import { readMapAttention } from "./map-attention-read";
import { MAP_ATTENTION_DEFAULT_PAGE_SIZE, MAP_ATTENTION_MAX_PAGE_SIZE } from "../shared/map-attention";
import type { FastifyInstance } from "fastify";
import { createReadStream } from "node:fs";
import type { AppService } from "./app-service";
import { DomainError } from "./domain-error";
import { transaction, type Db } from "./db";
import {
  countryRole,
  changeAccountPassword,
  createCountry,
  deleteOwnedCountry,
  createMcpToken,
  rotateMcpToken,
  parseMcpScopes,
  EmailAlreadyRegisteredError,
  getSessionUser,
  inviteCountryMember,
  listAccessibleCountries,
  listCountryMembers,
  loginUser,
  logout,
  renameCountry,
  removeCountryMember,
  requireUser,
  SESSION_COOKIE,
  setSessionCookie,
  setActiveCountry,
  updateAccountName,
} from "./auth";
import { BUILDING_CATALOG } from "../shared/catalog";
import { MCP_SCOPES, type ViewportPayloadDto } from "../shared/contracts";
import { SAFE_HTTP_ERROR_MESSAGES } from "../shared/http-errors";
import { config } from "./config";
import { APP_VERSION } from "./version";
import { GenerationPendingError, getWorldGenerationJob } from "./world-generation-jobs";
import { z } from "zod";
import { TASK_COLLECTIONS } from "./task-collection-read";
import { taskListPageSchema } from "./task-read-schemas";
import { hasPushSubscription, removePushSubscription, savePushSubscription } from "./push-subscriptions";

const registerSchema = z.object({
  email: z.string().trim().email({ message: "Введите корректный email" }).max(254, { message: "Email слишком длинный" }),
  name: z.string().trim().min(2, { message: "Имя должно содержать минимум 2 символа" }).max(60, { message: "Имя слишком длинное" }),
  password: z.string().min(8, { message: "Пароль должен содержать минимум 8 символов" }).max(128, { message: "Пароль слишком длинный" }),
  passwordConfirmation: z.string({ error: "Повторите пароль" }).min(8, { message: "Повторите пароль" }).max(128, { message: "Пароль слишком длинный" }),
  countryName: z.string({ error: "Введите название первой страны" }).trim().min(2, { message: "Название страны должно содержать минимум 2 символа" }).max(100, { message: "Название страны слишком длинное" }),
  cityName: z.string({ error: "Введите название первого города" }).trim().min(2, { message: "Название города должно содержать минимум 2 символа" }).max(100, { message: "Название города слишком длинное" }),
}).strict().refine((input) => input.password === input.passwordConfirmation, {
  message: "Пароли не совпадают",
  path: ["passwordConfirmation"],
});

const loginSchema = z.object({
  email: z.string().trim().email({ message: "Введите корректный email" }).max(254, { message: "Email слишком длинный" }),
  password: z.string().min(1, { message: "Введите пароль" }).max(128, { message: "Пароль слишком длинный" }),
  linkKeycloak: z.boolean().optional(),
}).strict();
const tokenLifetime = z.union([z.literal(30), z.literal(90), z.literal(365)]).optional();
const tokenSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  scopes: z.array(z.enum(MCP_SCOPES)).min(1).max(MCP_SCOPES.length).optional(),
  expiresInDays: tokenLifetime,
  countryId: z.string().uuid().optional(),
}).strict();
const countrySchema = z.object(countryCreation).partial({ idempotencyKey: true }).strict();
const countryProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(), description: z.string().max(8000).optional(), goal: z.string().max(4000).optional(),
  productContext: z.string().max(8000).optional(), successCriteria: z.string().max(8000).optional(), constraints: z.string().max(8000).optional(),
  idempotencyKey: z.string().min(4).max(160).optional(),
}).strict();
const cityUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(), description: z.string().max(8000).optional(), goal: z.string().max(4000).optional(),
  acceptanceCriteria: z.string().max(8000).optional(), deadline: z.string().datetime().nullable().optional(), idempotencyKey: z.string().min(4).max(160),
}).strict();
const districtUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(), goal: z.string().max(4000).optional(), description: z.string().max(8000).optional(),
  deadline: z.string().datetime().nullable().optional(), capacitySp: z.number().int().positive().optional(), idempotencyKey: z.string().min(4).max(160),
}).strict();
const taskFieldsSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(), description: z.string().max(8000).optional(),
  workItemType: z.enum(["TASK", "BUG", "RELEASE", "HOTFIX"]).optional(), acceptanceCriteria: z.string().max(8000).optional(),
  systemAnalysis: z.string().max(16000).optional(), architecture: z.string().max(16000).optional(), designSystem: z.string().max(16000).optional(),
  implementationPlan: z.string().max(16000).optional(), estimate: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(6)]).optional(),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "CRITICAL"]).optional(), dueAt: z.string().datetime().nullable().optional(),
  assigneeRole: z.string().trim().max(80).optional(),
  forUserId: z.string().uuid().optional(),
  idempotencyKey: z.string().min(4).max(160),
}).strict();
const defectCreateSchema = z.object({
  title: z.string().trim().min(2).max(160), description: z.string().max(8000).optional(), reproductionSteps: z.string().min(1).max(12000),
  actualResult: z.string().min(1).max(8000), expectedResult: z.string().min(1).max(8000), idempotencyKey: z.string().min(4).max(160),
}).strict();
const defectUpdateSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(), description: z.string().max(8000).optional(), reproductionSteps: z.string().trim().min(1).max(12000).optional(),
  actualResult: z.string().trim().min(1).max(8000).optional(), expectedResult: z.string().trim().min(1).max(8000).optional(), status: z.enum(["OPEN", "IN_PROGRESS", "VERIFYING", "FIXED"]).optional(),
  idempotencyKey: z.string().min(4).max(160),
}).strict();
const accountSchema = z.object({ name: z.string().trim().min(2).max(60) }).strict();
const invitationSchema = z.object({ email: z.string().trim().email().max(254), role: z.enum(["MEMBER", "VIEWER"]).default("MEMBER") }).strict();
const deleteCitySchema = z.object({ confirmName: z.string().trim().min(1).max(100), idempotencyKey: z.string().min(1).max(160) }).strict();
const deleteDistrictSchema = z.object({ confirmName: z.string().trim().min(1).max(100), idempotencyKey: z.string().min(1).max(160) }).strict();
const deleteTaskSchema = z.object({ confirmTitle: z.string().trim().min(1).max(160), idempotencyKey: z.string().min(1).max(160) }).strict();
const transferTaskSchema = z.object({ targetDistrictId: z.string().uuid(), comment: z.string().trim().max(4000).optional(),
  idempotencyKey: z.string().min(4).max(160) }).strict();
const regenerateCountrySchema = z.object({ confirmName: z.string().trim().min(1).max(100), idempotencyKey: z.string().min(1).max(160) }).strict();
const taskLinkSchema = z.object({
  url: z.string().trim().min(8).max(2000), title: z.string().trim().max(200).optional(), idempotencyKey: z.string().min(4).max(160),
}).strict();
const taskLinkRemoveSchema = z.object({
  url: z.string().trim().min(8).max(2000), idempotencyKey: z.string().min(4).max(160),
}).strict();
const attachmentSchema = z.object({
  fileName: z.string().trim().min(1).max(200), mimeType: z.string().trim().max(120).optional(),
  contentBase64: z.string().min(1), idempotencyKey: z.string().min(4).max(160),
}).strict();
const attachmentDeleteSchema = z.object({ idempotencyKey: z.string().min(4).max(160) }).strict();
const pushDeleteSchema = z.object({ endpoint: z.string().max(2048) }).strict();

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new DomainError("INVALID_INPUT", result.error.issues[0]?.message ?? "Некорректные данные");
  return result.data;
}

export function requestErrorStatus(error: unknown): number {
  const uniqueConflict = (error as { code?: string }).code === "23505";
  const middlewareStatus = Number((error as { statusCode?: number }).statusCode);
  if (error instanceof DomainError) {
    if (error.code === "GENERATION_PENDING") return 202;
    if (error.code === "NOT_FOUND") return 404;
    if (error.code === "CONFLICT") return 409;
    if (error.code === "UNAUTHENTICATED") return 401;
    if (error.code === "FORBIDDEN") return 403;
    return 400;
  }
  if (uniqueConflict) return 409;
  if (Number.isInteger(middlewareStatus) && middlewareStatus >= 400 && middlewareStatus <= 599) return middlewareStatus;
  return 500;
}

export type RouteRuntimeHooks = {
  onCountryAccessRevoked?: (countryId: string, userId: string) => Promise<void> | void;
  onUserSessionRevoked?: (userId: string) => Promise<void> | void;
  registrationEnabled?: boolean;
  worldOperationsEnabled?: boolean;
  pushPublicKey?: string;
};

export async function registerRoutes(app: FastifyInstance, db: Db, service: AppService, hooks: RouteRuntimeHooks = {}): Promise<void> {
  await registerTaskShareRoutes(app,db);
  app.addHook("onSend", async (request, reply, payload) => {
    if (request.url.split("?")[0] === "/api/bootstrap") reply.header("Cache-Control", "private, no-store");
    if (request.url.startsWith("/api/") && reply.statusCode < 400 && String(reply.getHeader("cache-control") ?? "").includes("no-store"))
      reply.header("X-Tasktopia-Server-Time", String(Date.now()));
    return payload;
  });
  app.addHook("onRequest", async (request, reply) => {
    if (!["POST", "PUT", "PATCH", "DELETE"].includes(request.method) || !request.url.startsWith("/api/")) return;
    const origin = request.headers.origin;
    if (!origin) return;
    // APP_ORIGIN is the only trusted browser origin. Raw forwarding headers are
    // client-controlled unless the proxy chain has already been authenticated;
    // accepting them here allowed a caller to make an arbitrary Origin appear
    // same-site by sending the same X-Forwarded-Host value.
    if (origin !== config.APP_ORIGIN) {
      await reply.code(403).send({ error: "INVALID_ORIGIN", message: "Запрос отправлен с недоверенного origin" });
    }
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof GenerationPendingError) {
      return reply.code(202).send({ status: "accepted", job: error.job });
    }
    const uniqueConflict = (error as { code?: string }).code === "23505";
    const status = requestErrorStatus(error);
    const message = error instanceof DomainError ? error.message
      : status === 500 ? "Внутренняя ошибка сервера"
        : uniqueConflict ? "Такая запись уже существует"
          : SAFE_HTTP_ERROR_MESSAGES[status] ?? "Ошибка запроса";
    if (status === 500) request.log.error({ err: error }, "Unhandled request error");
    reply.code(status).send({ error: error instanceof DomainError ? error.code : "REQUEST_FAILED", message });
  });

  app.get("/health", async () => {
            await db.prepare("SELECT 1").get();
            return { status: "ok", version: APP_VERSION, uptime: Math.round(process.uptime()) };
          });

  const registrationEnabled = hooks.registrationEnabled ?? config.registrationEnabled;
  app.get("/api/auth/config", async (_request, reply) => {
    return reply.header("Cache-Control", "no-store").send({ registrationEnabled, ...(config.KEYCLOAK_ISSUER && { keycloakEnabled: true }) });
  });

  registerKeycloakRoutes(app, db);

  app.post("/api/auth/register", { config: { rateLimit: { max: config.authRateLimitMax, timeWindow: "1 minute" } } }, async (request, reply) => {
    if (!registrationEnabled) {
      return reply.code(403).send({
        error: "REGISTRATION_DISABLED",
        message: "Публичная регистрация отключена администратором",
      });
    }
    const parsed = parse(registerSchema, request.body);
    const body = {
      email: parsed.email,
      name: parsed.name,
      password: parsed.password,
      countryName: parsed.countryName,
      cityName: parsed.cityName,
    };
    let result;
    try {
      result = await service.onboardUser(body);
    } catch (error) {
      if (error instanceof EmailAlreadyRegisteredError) throw new DomainError("CONFLICT", error.message);
      throw error;
    }
    setSessionCookie(reply, result.session);
    return { user: result.user };
  });

  app.post("/api/auth/login", { config: { rateLimit: { max: config.authRateLimitMax, timeWindow: "1 minute" } } }, async (request, reply) => {
    const body = parse(loginSchema, request.body);
    let result;
    try {
      result = await loginUser(db, body.email, body.password, body.linkKeycloak
        ? (userId) => linkKeycloakAfterPassword(db, request, reply, userId)
        : undefined);
    } catch (error) {
      if (error instanceof Error && error.message === "Неверный email или пароль") throw new DomainError("UNAUTHENTICATED", error.message);
      throw error;
    }
    setSessionCookie(reply, result.session);
    return { user: result.user };
  });

  app.post("/api/account/recovery-codes", { config: { rateLimit: { max: 5, timeWindow: "1 minute" } } }, async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const body = parse(z.object({ password: z.string().min(1).max(128) }).strict(), request.body);
    const codes = await issueRecoveryCodes(db, user.id, body.password);
    if (!codes) throw new DomainError("INVALID_INPUT", "Текущий пароль неверен");
    return reply.header("Cache-Control", "no-store").send({ codes });
  });
  app.post("/api/auth/recover", { config: { rateLimit: { max: 5, timeWindow: "1 minute" } } }, async (request, reply) => {
    const body = parse(z.object({ email: z.string().trim().email().max(254), code: z.string().trim().min(1).max(64), password: z.string().min(8).max(128), passwordConfirmation: z.string().min(8).max(128) }).strict().refine(value => value.password === value.passwordConfirmation, { message: "Пароли не совпадают" }), request.body);
    const userId = await recoverAccount(db, body.email, body.code, body.password);
    if (!userId) throw new DomainError("INVALID_INPUT", "Email или резервный код неверен. Код мог быть использован или заменён.");
    await hooks.onUserSessionRevoked?.(userId);
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    return reply.header("Cache-Control", "no-store").send({ ok: true });
  });

  app.post("/api/account/password", { config: { rateLimit: { max: 5, timeWindow: "1 minute" } } }, async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const body = parse(z.object({ currentPassword: z.string().min(1).max(128), password: z.string().min(8).max(128), passwordConfirmation: z.string().min(8).max(128) }).strict().refine(value => value.password === value.passwordConfirmation, { message: "Пароли не совпадают" }), request.body);
    if (!await changeAccountPassword(db, user.id, body.currentPassword, body.password)) throw new DomainError("INVALID_INPUT", "Текущий пароль неверен");
    await hooks.onUserSessionRevoked?.(user.id);
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    return reply.header("Cache-Control", "no-store").send({ ok: true });
  });

  app.post("/api/auth/logout", async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE];
    const user = await getSessionUser(db, token);
    await logout(db, token);
    if (user) await hooks.onUserSessionRevoked?.(user.id);
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    return { ok: true };
  });

  app.get("/api/push/status", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    return reply.header("Cache-Control", "no-store").send({
      configured: Boolean(hooks.pushPublicKey),
      publicKey: hooks.pushPublicKey ?? null,
      subscribed: await hasPushSubscription(db, user.id),
    });
  });

  app.post("/api/push/subscriptions", { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (!hooks.pushPublicKey) return reply.code(503).send({ error: "PUSH_NOT_CONFIGURED", message: "Push-уведомления временно недоступны" });
    try {
      await savePushSubscription(db, user.id, request.body);
    } catch (error) {
      if (error instanceof Error && error.message === "PUSH_ENDPOINT_OWNED") {
        throw new DomainError("CONFLICT", "Эта push-подписка уже связана с другим аккаунтом");
      }
      throw new DomainError("INVALID_INPUT", error instanceof Error ? error.message : "Некорректная push-подписка");
    }
    return reply.code(201).send({ subscribed: true });
  });

  app.delete("/api/push/subscriptions", { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const body = parse(pushDeleteSchema, request.body);
    try { await removePushSubscription(db, user.id, body.endpoint); }
    catch (error) { throw new DomainError("INVALID_INPUT", error instanceof Error ? error.message : "Некорректный push endpoint"); }
    return { subscribed: false };
  });

  app.get("/api/countries/:countryId/cities/:cityId/album", async (request, reply) => {
    const user = await requireUser(db, request, reply); if (!user) return reply;
    const params = parse(z.object({ countryId: z.string().uuid(), cityId: z.string().uuid() }).strict(), request.params);
    const query = parse(z.object({ cursor: z.string().min(1).max(2048).optional(), limit: z.coerce.number().int().min(1).max(50).optional() }).strict(), request.query);
    return reply.header("Cache-Control", "private, no-store").send(await readCityAlbum(db, user.id, params.countryId, params.cityId, query));
  });

  app.get("/api/city-development", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const query = parse(z.object({ countryId: z.string().uuid(), cityId: z.string().uuid() }).strict(), request.query);
    reply.header("Cache-Control", "private, no-store");
    return service.getCityDevelopment(user.id, query.countryId, query.cityId);
  });

  app.get("/api/city-report", async (request, reply) => {
    const user = await requireUser(db, request, reply); if (!user) return reply;
    const q = parse(z.strictObject({
      countryId: z.string().uuid(), cityId: z.string().uuid().optional(), districtId: z.string().uuid().optional(),
      mode: z.enum(["board", "dashboard"]).optional(), attention: z.enum(["true", "false"]).optional(),
      lane: z.enum(BOARD_LANES).optional(), reason: z.enum(ATTENTION_REASONS).optional(),
      offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
      limit: z.coerce.number().int().min(1).max(REPORT_PAGE_SIZE).optional(),
      days: z.coerce.number().int().min(1).max(90).default(7),
    }), request.query);
    if ((q.lane && q.mode !== "board") || (q.reason && q.mode !== "dashboard") || (q.mode === "board" && !q.lane && (q.offset || q.limit))) {
      throw new DomainError("INVALID_INPUT", "Недопустимый фильтр или страница отчёта");
    }
    reply.header("Cache-Control", "private, no-store");
    return await readCityReport(db, user.id, q.countryId, q.cityId ?? null, q.districtId ?? null, q.attention === "true", q.offset, q.days, q)
      ?? reply.code(403).send({ message: "Нет доступа к стране" });
  });
  app.get("/api/city-news", async (request,reply) => {
    const user=await requireUser(db,request,reply);if(!user)return reply;
    const q=parse(z.object({countryId:z.string().uuid(),history:z.enum(["true","false"]).optional(),before:z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),cursor:z.string().min(1).max(2048).optional(),limit:z.coerce.number().int().min(1).max(50).optional(),kind:z.enum(CITY_NEWS_KINDS).optional()}).strict(),request.query);
    reply.header("Cache-Control","private, no-store");
    return await readCityNews(db,user.id,q.countryId,q.history==="true",q.before??null,q) ?? reply.code(403).send({message:"Нет доступа к стране"});
  });
  app.post("/api/city-news/read",async(request,reply)=>{
    const user=await requireUser(db,request,reply);if(!user)return reply;
    const q=parse(z.object({countryId:z.string().uuid(),eventIds:z.array(z.number().int().positive().max(Number.MAX_SAFE_INTEGER)).max(50)}).strict(),request.body);
    if(!await countryRole(db,user.id,q.countryId))return reply.code(403).send({message:"Нет доступа к стране"});
    await readNewsCards(db,user.id,q.countryId,q.eventIds);return {ok:true};
  });

  app.get("/api/world-digest", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const query = parse(z.object({ countryId: z.string().uuid(), after: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional() }).strict(), request.query);
    reply.header("Cache-Control", "private, no-store");
    const digest = await readWorldDigest(db, user.id, query.countryId, query.after ?? null);
    return digest ?? reply.code(403).send({ error: "FORBIDDEN", message: "Нет доступа к стране" });
  });

  app.get("/api/map-attention", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const query = parse(z.object({ countryId: z.string().uuid(), cityId: z.string().uuid(),
      after: z.string().uuid().optional(), revision: z.coerce.number().int().nonnegative().optional(),
      limit: z.coerce.number().int().min(1).max(MAP_ATTENTION_MAX_PAGE_SIZE).default(MAP_ATTENTION_DEFAULT_PAGE_SIZE),
    }).strict(), request.query);
    const page = await readMapAttention(db, user.id, query.countryId, query.cityId, query.after ?? null, query.limit);
    reply.header("Cache-Control", "private, no-store");
    if (!page) return reply.code(403).send({ error: "FORBIDDEN", message: "Нет доступа к городу" });
    if (query.revision !== undefined && query.revision !== page.revision)
      return reply.code(409).send({ error: "SNAPSHOT_CHANGED", message: "Данные изменились. Обновите подсветку." });
    return page;
  });

  app.get("/api/bootstrap", async (request, reply) => {
            const user = await requireUser(db, request, reply);
            return user ? await service.getBootstrap(user) : reply;
          });

  app.get("/api/world-manifest", async (request, reply) => {
            const user = await requireUser(db, request, reply);
            return user ? await service.getWorldManifest(user) : reply;
          });

  app.get("/api/country-overview", async (request, reply) => {
            const user = await requireUser(db, request, reply);
            if (!user) return reply;
            const overview = await service.getCountryOverview(user.id, user.countryId);
            const etag = `"${overview.revision}-country-overview-${overview.schemaVersion}"`;
            reply.header("Vary", "Accept");
            if (request.headers["if-none-match"] === etag) return reply.code(304).send();
            return reply.header("ETag", etag)
              .header("Cache-Control", "private, max-age=60, stale-while-revalidate=600")
              .send(overview);
          });

  app.get("/api/countries/:countryId/overview", async (request, reply) => {
            const user = await requireUser(db, request, reply);
            if (!user) return reply;
            const countryId = parse(z.string().uuid(), (request.params as { countryId: string }).countryId);
            if (!await countryRole(db, user.id, countryId)) throw new DomainError("FORBIDDEN", "У вас нет доступа к этой стране");
            const overview = await service.getCountryOverview(user.id, countryId);
            const etag = `"${overview.revision}-country-overview-${overview.schemaVersion}"`;
            reply.header("Vary", "Accept");
            if (request.headers["if-none-match"] === etag) return reply.code(304).send();
            return reply.header("ETag", etag)
              .header("Cache-Control", "private, max-age=60, stale-while-revalidate=600")
              .header("X-Country-Id", countryId)
              .send(overview);
          });

  app.get("/api/cities/:cityId/scene", {
            config: { rateLimit: { max: config.citySceneRateLimitMax, timeWindow: "1 minute", groupId: "city-scene" } },
          }, async (request, reply) => {
            const user = await requireUser(db, request, reply);
            if (!user) return reply;
            const cityId = parse(z.string().uuid(), (request.params as { cityId: string }).cityId);
            const scene = await service.getCitySceneForUser(user.id, user.countryId, cityId);
            const compact = acceptsCompactCityScene(request.headers.accept);
            const etag = `"${scene.sceneRevision}-city-scene-${scene.schemaVersion}${compact ? "-compact1" : ""}"`;
            reply.header("Vary", "Accept");
            if (request.headers["if-none-match"] === etag) return reply.code(304).send();
            return reply.header("ETag", etag)
              .header("Cache-Control", "private, no-cache, must-revalidate")
              .header("X-World-Version", String(Math.max(0, ...scene.chunks.map((chunk) => chunk.publishedVersion))))
              .header("Content-Type", compact ? "application/vnd.tasktopia.city-scene+json; charset=utf-8" : "application/json; charset=utf-8")
              .send(compact ? encodeCitySceneWire(scene) : scene);
          });

  app.get("/api/countries/:countryId/cities/:cityId/scene", {
            config: { rateLimit: { max: config.citySceneRateLimitMax, timeWindow: "1 minute", groupId: "country-city-scene" } },
          }, async (request, reply) => {
            const user = await requireUser(db, request, reply);
            if (!user) return reply;
            const params = parse(z.object({ countryId: z.string().uuid(), cityId: z.string().uuid() }).strict(), request.params);
            if (!await countryRole(db, user.id, params.countryId)) throw new DomainError("FORBIDDEN", "У вас нет доступа к этой стране");
            const scene = await service.getCitySceneForUser(user.id, params.countryId, params.cityId);
            const compact = acceptsCompactCityScene(request.headers.accept);
            const etag = `"${scene.sceneRevision}-city-scene-${scene.schemaVersion}${compact ? "-compact1" : ""}"`;
            reply.header("Vary", "Accept");
            if (request.headers["if-none-match"] === etag) return reply.code(304).send();
            return reply.header("ETag", etag)
              .header("Cache-Control", "private, no-cache, must-revalidate")
              .header("X-Country-Id", params.countryId)
              .header("X-World-Version", String(Math.max(0, ...scene.chunks.map((chunk) => chunk.publishedVersion))))
              .header("Content-Type", compact ? "application/vnd.tasktopia.city-scene+json; charset=utf-8" : "application/json; charset=utf-8")
              .send(compact ? encodeCitySceneWire(scene) : scene);
          });

  app.get("/api/planet-atlas", async (request, reply) => {
            const user = await requireUser(db, request, reply);
            if (!user) return reply;
            const atlas = await service.getPlanetAtlas(user.id);
            const etag = `"${atlas.revision}-planet-${atlas.schemaVersion}"`;
            reply.header("Cache-Control", "private, no-cache");
            if (request.headers["if-none-match"] === etag) return reply.code(304).send();
            return reply.header("ETag", etag).send(atlas);
          });

  app.get("/api/plan/cities", async (request, reply) => {
            const user = await requireUser(db, request, reply);
            return user ? await service.listPlanCities(user.countryId) : reply;
          });

  app.get("/api/plan/cities-page", async (request, reply) => {
            const user = await requireUser(db, request, reply);
            if (!user) return reply;
            const query = parse(z.object({
              countryId: z.string().uuid().optional(),
              cursor: z.string().min(1).max(500).optional(),
              limit: z.coerce.number().int().min(1).max(100).default(50),
            }).strict(), request.query);
            const countryId = query.countryId ?? user.countryId;
            if (query.countryId && !await countryRole(db, user.id, countryId)) throw new DomainError("FORBIDDEN", "Нет доступа к стране");
            return await service.listPlanCitiesPage(countryId, query.cursor, query.limit);
          });

  app.get("/api/plan/cities/:cityId/districts", async (request, reply) => {
            const user = await requireUser(db, request, reply);
            if (!user) return reply;
            const cityId = parse(z.string().uuid(), (request.params as { cityId: string }).cityId);
            const query = parse(z.object({ countryId: z.string().uuid().optional() }).strict(), request.query);
    const countryId = query.countryId ?? user.countryId;
    if (query.countryId && !await countryRole(db, user.id, countryId)) throw new DomainError("FORBIDDEN", "Нет доступа к стране");
    return await service.listPlanDistricts(countryId, cityId);
          });

  app.get("/api/plan/districts/:districtId/tasks", async (request, reply) => {
            const user = await requireUser(db, request, reply);
            if (!user) return reply;
            const districtId = parse(z.string().uuid(), (request.params as { districtId: string }).districtId);
            return await service.listPlanTasks(user.countryId, districtId);
          });

  app.patch("/api/account", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const body = parse(accountSchema, request.body);
    await updateAccountName(db, user.id, body.name);
    return { user: { id: user.id, email: user.email, name: body.name } };
  });

  app.get("/api/countries", async (request, reply) => {
            const user = await requireUser(db, request, reply);
            if (!user) return reply;
            return Promise.all((await listAccessibleCountries(db, user.id)).map(async (access) => ({
                                                  ...await service.getCountry(access.id), role: access.role, memberCount: access.memberCount,
                                                })));
          });

  app.post("/api/countries", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const body = parse(countrySchema, request.body);
    const countryId = await createCountry(db, user.id, body.name, countryTerrainProfile(body.landscape), { idempotencyKey: body.idempotencyKey ?? crypto.randomUUID(), select: true });
    return { ...await service.getCountry(countryId), role: "OWNER", memberCount: 1 };
  });

  app.post("/api/countries/:countryId/select", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const countryId = parse(z.string().uuid(), (request.params as { countryId: string }).countryId);
    const role = await setActiveCountry(db, user.id, countryId);
    if (!role) throw new DomainError("FORBIDDEN", "У вас нет доступа к этой стране");
    return await service.getBootstrap({ ...user, countryId, countryRole: role });
  });

  app.patch("/api/countries/:countryId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const countryId = parse(z.string().uuid(), (request.params as { countryId: string }).countryId);
    const body = parse(countryProfileSchema, request.body);
    if (await countryRole(db, user.id, countryId) !== "OWNER") throw new DomainError("FORBIDDEN", "Изменять страну может только её глава");
    const hasProfile = [body.description, body.goal, body.productContext, body.successCriteria, body.constraints].some((value) => value !== undefined);
    return await transaction(db, async () => {
      if (body.name && !await renameCountry(db, user.id, countryId, body.name)) throw new DomainError("FORBIDDEN", "Переименовать страну может только её глава");
      return hasProfile
        ? await service.updateCountryProfile(countryId, { ...body, idempotencyKey: body.idempotencyKey ?? crypto.randomUUID() })
        : await service.getCountry(countryId);
    });
  });

  if (hooks.worldOperationsEnabled !== false) app.post("/api/countries/:countryId/regenerate", { config: { rateLimit: { max: 2, timeWindow: "1 hour" } } }, async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const countryId = parse(z.string().uuid(), (request.params as { countryId: string }).countryId);
    if (countryId !== user.countryId || await countryRole(db, user.id, countryId) !== "OWNER") {
      throw new DomainError("FORBIDDEN", "Перегенерировать мир может только глава выбранной страны");
    }
    return await service.regenerateCountry(countryId, parse(regenerateCountrySchema, request.body));
  });

  app.get("/api/world-generation-jobs/:jobId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const jobId = parse(z.string().uuid(), (request.params as { jobId: string }).jobId);
    const job = await getWorldGenerationJob(db, jobId);
    if (!job || !await countryRole(db, user.id, job.countryId)) throw new DomainError("NOT_FOUND", "Операция генерации не найдена");
    return job.status === "COMPLETED" ? { ...job, result: await service.rehydrateGenerationResult(job.countryId, job.operation, job.result) } : job;
  });

  app.delete("/api/countries/:countryId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const countryId = parse(z.string().uuid(), (request.params as { countryId: string }).countryId);
    if (await countryRole(db, user.id, countryId) !== "OWNER") throw new DomainError("FORBIDDEN", "Удалять страну может только её глава");
    const confirmation = parse(z.object({ confirmName: z.string().min(2).max(100) }).strict(), request.body);
    return deleteOwnedCountry(db, user.id, countryId, confirmation.confirmName);
  });

  app.patch("/api/countries/:countryId/lifecycle", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const {countryId} = parse(z.object({countryId: z.string().uuid()}), request.params);
    return service.updateProjectLifecycle(countryId, null, user.id, parse(z.object(projectLifecycle).strict(), request.body));
  });

  app.post("/api/countries/:countryId/cities", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const {countryId} = parse(z.object({countryId: z.string().uuid()}), request.params);
    const role = await countryRole(db, user.id, countryId);
    if (!role || role === "VIEWER") throw new DomainError("FORBIDDEN", "Нет прав на создание города");
    return service.createCity(countryId, parse(z.object(cityCreation).strict(), request.body));
  });

  app.post("/api/countries/:countryId/cities/:cityId/sprints", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const {countryId,cityId} = parse(z.object({countryId: z.string().uuid(), cityId: z.string().uuid()}), request.params);
    const role = await countryRole(db, user.id, countryId);
    if (!role || role === "VIEWER") throw new DomainError("FORBIDDEN", "Нет прав на создание спринта");
    return service.createDistrict(countryId, {cityId, ...parse(z.object(sprintCreation).strict(), request.body)});
  });

  app.patch("/api/countries/:countryId/cities/:cityId/lifecycle", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const {countryId,cityId} = parse(z.object({countryId: z.string().uuid(), cityId: z.string().uuid()}), request.params);
    return service.updateProjectLifecycle(countryId, cityId, user.id, parse(z.object(projectLifecycle).strict(), request.body));
  });

  app.get("/api/countries/:countryId/members", async (request, reply) => {
            const user = await requireUser(db, request, reply);
            if (!user) return reply;
            const countryId = parse(z.string().uuid(), (request.params as { countryId: string }).countryId);
            if (!await countryRole(db, user.id, countryId)) throw new DomainError("FORBIDDEN", "У вас нет доступа к правительству этой страны");
            return await listCountryMembers(db, countryId);
          });

  app.post("/api/countries/:countryId/members", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const countryId = parse(z.string().uuid(), (request.params as { countryId: string }).countryId);
    if (await countryRole(db, user.id, countryId) !== "OWNER") throw new DomainError("FORBIDDEN", "Состав правительства меняет только глава страны");
    const body = parse(invitationSchema, request.body);
    const memberBefore = (await listCountryMembers(db, countryId)).find((entry) => entry.email === body.email.toLowerCase());
    if (memberBefore) throw new DomainError("CONFLICT", "Этот человек уже состоит в правительстве");
    const member = await inviteCountryMember(db, countryId, user.id, body.email, body.role);
    if (!member) throw new DomainError("NOT_FOUND", "Пользователь с таким email ещё не зарегистрирован");
    return member;
  });

  app.post("/api/countries/:countryId/invitations", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const countryId = parse(z.string().uuid(), (request.params as { countryId: string }).countryId);
    if (await countryRole(db, user.id, countryId) !== "OWNER") throw new DomainError("FORBIDDEN", "Приглашения создаёт только глава страны");
    const body = parse(invitationSchema, request.body);
    return reply.header("Cache-Control", "no-store").send(await createCountryInvitation(db, countryId, user.id, body.email, body.role));
  });
  app.get("/api/countries/:countryId/invitations", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const countryId = parse(z.string().uuid(), (request.params as { countryId: string }).countryId);
    if (await countryRole(db, user.id, countryId) !== "OWNER") throw new DomainError("FORBIDDEN", "Приглашения доступны только главе страны");
    return reply.header("Cache-Control", "no-store").send(await db.prepare("SELECT id,email,role,expires_at AS \"expiresAt\" FROM country_invitations WHERE country_id = ? AND revoked_at IS NULL AND consumed_at IS NULL AND expires_at > now() ORDER BY created_at DESC").all(countryId));
  });
  app.delete("/api/countries/:countryId/invitations/:invitationId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const params = parse(z.object({ countryId: z.string().uuid(), invitationId: z.string().uuid() }), request.params);
    if (await countryRole(db, user.id, params.countryId) !== "OWNER") throw new DomainError("FORBIDDEN", "Приглашения отзывает только глава страны");
    await db.prepare("UPDATE country_invitations SET revoked_at = now() WHERE id = ? AND country_id = ? AND consumed_at IS NULL").run(params.invitationId, params.countryId);
    return { ok: true };
  });
  app.post("/api/invitations/accept", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const body = parse(z.object({ token: z.string().min(40).max(64) }).strict(), request.body);
    const countryId = await acceptCountryInvitation(db, body.token, user.id, user.email);
    if (!countryId) throw new DomainError("INVALID_INPUT", "Приглашение истекло, отозвано или предназначено для другого email");
    return { countryId };
  });

  app.patch("/api/countries/:countryId/members/:userId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const params = parse(z.object({ countryId: z.string().uuid(), userId: z.string().uuid() }), request.params);
    if (await countryRole(db, user.id, params.countryId) !== "OWNER") throw new DomainError("FORBIDDEN", "Полномочия меняет только глава страны");
    const body = parse(z.object({ role: z.enum(["MEMBER", "VIEWER"]) }).strict(), request.body);
    const changed = await db.prepare("UPDATE country_members SET role = ? WHERE country_id = ? AND user_id = ? AND role IN ('MEMBER','VIEWER')").run(body.role, params.countryId, params.userId);
    if (!changed.changes) throw new DomainError("NOT_FOUND", "Участник не найден или является главой страны");
    await hooks.onCountryAccessRevoked?.(params.countryId, params.userId);
    return (await listCountryMembers(db, params.countryId)).find(member => member.userId === params.userId);
  });

  app.delete("/api/countries/:countryId/members/:userId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const params = request.params as { countryId: string; userId: string };
    const countryId = parse(z.string().uuid(), params.countryId);
    const userId = parse(z.string().uuid(), params.userId);
    if (await countryRole(db, user.id, countryId) !== "OWNER") throw new DomainError("FORBIDDEN", "Состав правительства меняет только глава страны");
    if (!await removeCountryMember(db, countryId, userId)) throw new DomainError("NOT_FOUND", "Участник правительства не найден");
    await hooks.onCountryAccessRevoked?.(countryId, userId);
    return { ok: true };
  });

  // One camera action legitimately fetches dozens of immutable/read-only
  // chunks. Keep their budget separate so ordinary panning cannot lock out
  // bootstrap, token and task requests, while still bounding abusive traffic.
  app.get("/api/world/viewport", {
    config: { rateLimit: { max: 120, timeWindow: "1 minute", groupId: "world-viewport" } },
  }, async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const query = request.query as Record<string, string | undefined>;
    const minChunkX = Number(query.minChunkX);
    const minChunkY = Number(query.minChunkY);
    const maxChunkX = Number(query.maxChunkX);
    const maxChunkY = Number(query.maxChunkY);
    const coordinates = [minChunkX, minChunkY, maxChunkX, maxChunkY];
    const width = maxChunkX - minChunkX + 1;
    const height = maxChunkY - minChunkY + 1;
    if (coordinates.some((value) => !Number.isInteger(value) || Math.abs(value) > 10000)
      || width < 1 || height < 1 || width > 12 || height > 12 || width * height > 100) {
      throw new DomainError("INVALID_INPUT", "Некорректная область карты");
    }
    const lod = parse(z.enum(["detail", "overview"]).default("detail"), query.lod);
    const chunkLod = lod === "overview" ? "OVERVIEW" : "DETAIL";
    const chunks = await service.getViewportPayloads(
      user.countryId, minChunkX, minChunkY, maxChunkX, maxChunkY, chunkLod,
    );
    const result: ViewportPayloadDto = { payloadVersion: 1, lod: chunkLod, chunks };
    reply.header("Cache-Control", "private, no-cache, must-revalidate")
      .header("Vary", "Accept")
      .header("X-World-Version", String(Math.max(0, ...chunks.map((chunk) => chunk.publishedVersion))));
    return result;
  });

  app.get("/api/chunks/:chunkX/:chunkY", {
            config: { rateLimit: { max: 600, timeWindow: "1 minute", groupId: "world-chunks" } },
          }, async (request, reply) => {
            const user = await requireUser(db, request, reply);
            if (!user) return reply;
            const params = request.params as { chunkX: string; chunkY: string };
            const chunkX = Number(params.chunkX);
            const chunkY = Number(params.chunkY);
            if (!Number.isInteger(chunkX) || !Number.isInteger(chunkY) || Math.abs(chunkX) > 10000 || Math.abs(chunkY) > 10000) {
              throw new DomainError("INVALID_INPUT", "Некорректные координаты чанка");
            }
            const lod = parse(z.enum(["detail", "overview"]).default("detail"), (request.query as { lod?: string }).lod);
            const chunk = await service.getChunkPayload(user.countryId, chunkX, chunkY, lod === "overview" ? "OVERVIEW" : "DETAIL");
            // One current compact representation; no full-cell compatibility body.
            const etag = `W/"${user.countryId}-${chunk.contentHash}-v2"`;
            reply.header("ETag", etag)
              .header("Cache-Control", "private, no-cache, must-revalidate")
              .header("Vary", "Accept")
              .header("X-World-Version", String(chunk.publishedVersion));
            if (request.headers["if-none-match"] === etag) {
              return reply.code(304).send();
            }
            return reply.send(chunk);
          });

  const archiveRecordSchema = z.object({
    kind: z.enum(["PROJECT", "REPOSITORY", "ARCHITECTURE", "CONVENTION", "ENVIRONMENT", "TEMPLATE"]),
    title: z.string().trim().min(2).max(160), body: z.string().max(32000).optional(),
    sourceUrl: z.string().url().max(2000).optional(), tags: z.array(z.string().max(40)).max(10).optional(),
    idempotencyKey: z.string().min(4).max(160),
  }).strict();
  const archiveRecordUpdateSchema = z.object({
    kind: z.enum(["PROJECT", "REPOSITORY", "ARCHITECTURE", "CONVENTION", "ENVIRONMENT", "TEMPLATE"]).optional(),
    title: z.string().trim().min(2).max(160).optional(), body: z.string().max(32000).optional(), sourceUrl: z.string().url().max(2000).nullable().optional(),
    tags: z.array(z.string().max(40)).max(10).optional(), idempotencyKey: z.string().min(4).max(160),
  }).strict();
  const archiveRecordDeleteSchema = z.object({ confirmTitle: z.string().trim().min(1).max(160), idempotencyKey: z.string().min(4).max(160) }).strict();

  app.get("/api/archive", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    return await service.getArchive(user.countryId);
  });

  app.get("/api/archive/records", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const query = parse(z.object({ countryId: z.string().uuid().optional() }).strict(), request.query);
    const countryId = query.countryId ?? user.countryId;
    if (query.countryId && !await countryRole(db, user.id, countryId)) throw new DomainError("FORBIDDEN", "Нет доступа к стране");
    return await service.listArchiveRecords(countryId);
  });

  app.get("/api/archive/records/:recordId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const recordId = parse(z.string().uuid(), (request.params as { recordId: string }).recordId);
    return await service.getArchiveRecord(user.countryId, recordId);
  });

  app.post("/api/archive/records", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может изменять Государственный архив");
    return service.createArchiveRecord(user.countryId, parse(archiveRecordSchema, request.body));
  });

  app.patch("/api/archive/records/:recordId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может изменять Государственный архив");
    const recordId = parse(z.string().uuid(), (request.params as { recordId: string }).recordId);
    return service.updateArchiveRecord(user.countryId, { recordId, ...parse(archiveRecordUpdateSchema, request.body) });
  });

  app.delete("/api/archive/records/:recordId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может удалять записи Государственного архива");
    const recordId = parse(z.string().uuid(), (request.params as { recordId: string }).recordId);
    return service.deleteArchiveRecord(user.countryId, { recordId, ...parse(archiveRecordDeleteSchema, request.body) });
  });

  app.get("/api/tasks/list-page", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const query = parse(taskListPageSchema, request.query);
    if (!await countryRole(db, user.id, query.countryId)) throw new DomainError("FORBIDDEN", "У вас нет доступа к этой стране");
    return reply.header("Cache-Control", "private, no-store").send(await service.listTaskPage(query.countryId, query));
  });

  app.get("/api/tasks/search", async (request, reply) => {
            const user = await requireUser(db, request, reply);
            if (!user) return reply;
            const query = parse(z.object({
              q: z.string().trim().min(1).max(160),
              limit: z.coerce.number().int().min(1).max(25).default(10),
            }).strict(), request.query);
            return await service.searchTasks(user.countryId, query.q, query.limit);
          });

  app.get("/api/tasks/resolve", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const query = parse(z.union([
      z.object({ id: z.string().uuid() }).strict(),
      z.object({ number: z.coerce.number().int().min(1).max(999_999_999), countryId: z.string().uuid().optional() }).strict(),
    ]), request.query);
    if ("id" in query) return reply.header("Cache-Control", "private, no-store").send(await service.resolveTask(user.id, query));
    const countryId = query.countryId ?? user.countryId;
    if (!await countryRole(db, user.id, countryId)) throw new DomainError("FORBIDDEN", "У вас нет доступа к этой стране");
    return reply.header("Cache-Control", "private, no-store").send(await service.resolveTask(user.id, { number: query.number, countryId }));
  });

  const taskReadCountryQuery = z.object({ countryId: z.string().uuid() }).strict();
  app.get("/api/tasks/:taskId/sprints",async(request,reply)=>{
    const user=await requireUser(db,request,reply);
    if(!user)return reply;
    const query=parse(taskReadCountryQuery.extend({limit:z.coerce.number().int().min(1).max(100).default(50),cursor:z.string().min(1).max(8192).optional()}),request.query);
    if(!await countryRole(db,user.id,query.countryId))throw new DomainError("FORBIDDEN","У вас нет доступа к этой стране");
    const taskId=parse(z.string().uuid(),(request.params as {taskId:string}).taskId);
    return reply.header("Cache-Control","private, no-store").send(await service.listTaskSprints(query.countryId,taskId,query));
  });
  app.get("/api/tasks/:taskId/card", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const { countryId } = parse(taskReadCountryQuery, request.query);
    if (!await countryRole(db, user.id, countryId)) throw new DomainError("FORBIDDEN", "У вас нет доступа к этой стране");
    const taskId = parse(z.string().uuid(), (request.params as { taskId: string }).taskId);
    return reply.header("Cache-Control", "private, no-store").send(await service.getTaskCard(countryId, taskId));
  });

  app.get("/api/tasks/:taskId/collections/:collection", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const query = parse(taskReadCountryQuery.extend({ limit: z.coerce.number().int().min(1).max(100).default(50),
      cursor: z.string().min(1).max(8192).optional(), order: z.enum(["asc", "desc"]).optional() }), request.query);
    if (!await countryRole(db, user.id, query.countryId)) throw new DomainError("FORBIDDEN", "У вас нет доступа к этой стране");
    const params = parse(z.object({ taskId: z.string().uuid(), collection: z.enum(TASK_COLLECTIONS) }), request.params);
    return reply.header("Cache-Control", "private, no-store").send(await service.getTaskCollection(query.countryId, params.taskId, params.collection, query));
  });

  app.get("/api/tasks/:taskId/documents/:documentId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const { countryId } = parse(taskReadCountryQuery, request.query);
    if (!await countryRole(db, user.id, countryId)) throw new DomainError("FORBIDDEN", "У вас нет доступа к этой стране");
    const params = parse(z.object({ taskId: z.string().uuid(), documentId: z.string().uuid() }), request.params);
    return reply.header("Cache-Control", "private, no-store").send(await service.getTaskDocument(countryId, params.taskId, params.documentId));
  });

  app.get("/api/tasks/:taskId", async (request, reply) => {
            const user = await requireUser(db, request, reply);
            if (!user) return reply;
            const taskId = parse(z.string().uuid(), (request.params as { taskId: string }).taskId);
            return await service.getTask(user.countryId, taskId);
          });

  app.get("/api/tasks/:taskId/activity", async (request, reply) => {
            const user = await requireUser(db, request, reply);
            if (!user) return reply;
            const taskId = parse(z.string().uuid(), (request.params as { taskId: string }).taskId);
            return await service.getTaskActivity(user.countryId, taskId);
          });

  const dependencySchema = z.object({ dependsOnTaskId: z.string().uuid(), idempotencyKey: z.string().min(4).max(160) }).strict();

  app.post("/api/tasks/:taskId/dependencies", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может изменять задачи");
    const taskId = parse(z.string().uuid(), (request.params as { taskId: string }).taskId);
    return service.addTaskDependency(user.countryId, { taskId, ...parse(dependencySchema, request.body), actor: user.name, actorUserId: user.id });
  });

  app.delete("/api/tasks/:taskId/dependencies/:dependsOnTaskId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может изменять задачи");
    const params = request.params as { taskId: string; dependsOnTaskId: string };
    const taskId = parse(z.string().uuid(), params.taskId);
    const dependsOnTaskId = parse(z.string().uuid(), params.dependsOnTaskId);
    const body = parse(z.object({ idempotencyKey: z.string().min(4).max(160) }).strict(), request.body);
    return service.removeTaskDependency(user.countryId, { taskId, dependsOnTaskId, ...body, actor: user.name, actorUserId: user.id });
  });

  app.post("/api/tasks/:taskId/links", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может изменять задачи");
    const taskId = parse(z.string().uuid(), (request.params as { taskId: string }).taskId);
    return service.addTaskLink(user.countryId, { taskId, ...parse(taskLinkSchema, request.body), actor: user.name, actorUserId: user.id });
  });

  app.delete("/api/tasks/:taskId/links", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может изменять задачи");
    const taskId = parse(z.string().uuid(), (request.params as { taskId: string }).taskId);
    return service.removeTaskLink(user.countryId, { taskId, ...parse(taskLinkRemoveSchema, request.body), actor: user.name, actorUserId: user.id });
  });

  app.post("/api/tasks/:taskId/attachments", {
    // Attachment payloads are base64 JSON: allow up to ~1.4× the byte cap.
    bodyLimit: Math.ceil(config.maxAttachmentBytes * 1.5),
    config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
  }, async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может изменять задачи");
    const taskId = parse(z.string().uuid(), (request.params as { taskId: string }).taskId);
    const body = parse(attachmentSchema, request.body);
    const content = Buffer.from(body.contentBase64, "base64");
    return service.addTaskAttachment(user.countryId, {
      taskId, fileName: body.fileName, mimeType: body.mimeType, content,
      actor: user.name, actorUserId: user.id, idempotencyKey: body.idempotencyKey,
    });
  });

  app.get("/api/attachments/:attachmentId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const attachmentId = parse(z.string().uuid(), (request.params as { attachmentId: string }).attachmentId);
    const { attachment, absolutePath } = await service.getTaskAttachment(user.countryId, attachmentId);
    const encoded = encodeURIComponent(attachment.fileName).replaceAll("'", "%27");
    reply.header("content-type", attachment.mimeType);
    reply.header("content-disposition", `attachment; filename="attachment"; filename*=UTF-8''${encoded}`);
    return reply.send(createReadStream(absolutePath));
  });

  app.delete("/api/attachments/:attachmentId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может удалять файлы");
    const attachmentId = parse(z.string().uuid(), (request.params as { attachmentId: string }).attachmentId);
    return service.deleteTaskAttachment(user.countryId, { attachmentId, ...parse(attachmentDeleteSchema, request.body) });
  });

  app.patch("/api/cities/:cityId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может изменять города");
    const cityId = parse(z.string().uuid(), (request.params as { cityId: string }).cityId);
    return service.updateCity(user.countryId, { cityId, ...parse(cityUpdateSchema, request.body) });
  });

  app.patch("/api/districts/:districtId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может изменять районы");
    const districtId = parse(z.string().uuid(), (request.params as { districtId: string }).districtId);
    return service.updateDistrict(user.countryId, { districtId, ...parse(districtUpdateSchema, request.body) });
  });

  app.patch("/api/tasks/:taskId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может изменять задачи");
    const taskId = parse(z.string().uuid(), (request.params as { taskId: string }).taskId);
    return service.updateTaskFields(user.countryId, { taskId, ...parse(taskFieldsSchema, request.body), actor: user.name, actorUserId: user.id });
  });

  app.post("/api/tasks/:taskId/defects", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может добавлять дефекты");
    const taskId = parse(z.string().uuid(), (request.params as { taskId: string }).taskId);
    return service.createTaskDefect(user.countryId, { taskId, ...parse(defectCreateSchema, request.body), actor: user.name, actorUserId: user.id });
  });

  app.patch("/api/defects/:defectId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может изменять дефекты");
    const defectId = parse(z.string().uuid(), (request.params as { defectId: string }).defectId);
    return service.updateTaskDefect(user.countryId, { defectId, ...parse(defectUpdateSchema, request.body), actor: user.name, actorUserId: user.id });
  });

  app.delete("/api/cities/:cityId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может удалять города");
    const cityId = parse(z.string().uuid(), (request.params as { cityId: string }).cityId);
    return await service.deleteCity(user.countryId, { cityId, ...parse(deleteCitySchema, request.body) });
  });

  app.delete("/api/districts/:districtId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может удалять районы");
    const districtId = parse(z.string().uuid(), (request.params as { districtId: string }).districtId);
    return await service.deleteDistrict(user.countryId, { districtId, ...parse(deleteDistrictSchema, request.body) });
  });

  app.post("/api/tasks/:taskId/transfer", async (request, reply) => {
    const user = await requireUser(db,request,reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN","Наблюдатель не может переносить задачи");
    const taskId = parse(z.string().uuid(),(request.params as {taskId:string}).taskId);
    return service.transferTask(user.countryId,{taskId,...parse(transferTaskSchema,request.body),actor:user.name,actorUserId:user.id});
  });

  app.delete("/api/tasks/:taskId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    if (user.countryRole === "VIEWER") throw new DomainError("FORBIDDEN", "Наблюдатель не может удалять задачи");
    const taskId = parse(z.string().uuid(), (request.params as { taskId: string }).taskId);
    return await service.deleteTask(user.countryId, { taskId, ...parse(deleteTaskSchema, request.body) });
  });

  app.get("/api/events", async (request, reply) => {
            const user = await requireUser(db, request, reply);
            if (!user) return reply;
            const after = Number((request.query as { after?: string }).after ?? 0);
            return await service.listEvents(user.countryId, Number.isFinite(after) ? after : 0);
          });

  app.get("/api/catalog", async (request, reply) => {
            const user = await requireUser(db, request, reply);
            return user ? BUILDING_CATALOG : reply;
          });

  app.get("/api/tokens", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    reply.header("Cache-Control", "private, no-store");
    const rows = await db.prepare(`SELECT t.id, t.name, t.token_prefix, t.scopes_json, t.expires_at, t.last_used_at,
      t.revoked_at, t.created_at, t.restricted_to_country, t.country_id, c.name AS country_name,
      COALESCE(t.expires_at <= now(),false) AS expired
      FROM mcp_tokens t
      LEFT JOIN country_members m ON m.country_id = t.country_id AND m.user_id = t.user_id
      LEFT JOIN countries c ON c.id = m.country_id
      WHERE t.user_id = ? AND t.revoked_at IS NULL ORDER BY t.created_at DESC, t.id`).all(user.id);
    return rows.flatMap(row => {
      const scopes = parseMcpScopes(row.scopes_json);
      return scopes ? [{
        id: row.id, name: row.name, prefix: row.token_prefix, scopes,
        countryId: row.restricted_to_country ? row.country_id : null,
        countryName: row.restricted_to_country ? row.country_name : null,
        expiresAt: row.expires_at, expired: row.expired, lastUsedAt: row.last_used_at,
        revokedAt: row.revoked_at, createdAt: row.created_at,
      }] : [];
    });
  });

  async function withSessionLock<T>(userId: string, session: string | undefined, operation: () => Promise<T>): Promise<T> {
    return transaction(db, async () => {
      // Password changes use the same lock before revoking sessions and keys.
      await db.prepare("SELECT id FROM users WHERE id = ? FOR UPDATE").get(userId);
      if ((await getSessionUser(db, session))?.id !== userId) {
        throw new DomainError("FORBIDDEN", "Сессия завершена. Войдите заново");
      }
      return operation();
    });
  }

  const tokenRateLimit = { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } };
  app.post("/api/tokens", tokenRateLimit, async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    reply.header("Cache-Control", "private, no-store");
    const body = parse(tokenSchema, request.body ?? {});
    return withSessionLock(user.id, request.cookies[SESSION_COOKIE], () =>
      createMcpToken(db, body.countryId ?? user.countryId, body.name ?? "Персональный MCP", user.id, {
        scopes: body.scopes, expiresInDays: body.expiresInDays, restrictToCountry: body.countryId !== undefined,
      }));
  });

  app.post("/api/tokens/:tokenId/rotate", tokenRateLimit, async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    reply.header("Cache-Control", "private, no-store");
    const tokenId = parse(z.string().uuid(), (request.params as { tokenId: string }).tokenId);
    const { expiresInDays } = parse(z.object({ expiresInDays: tokenLifetime }).strict(), request.body ?? {});
    return withSessionLock(user.id, request.cookies[SESSION_COOKIE], () => rotateMcpToken(db, user.id, tokenId, expiresInDays));
  });

  app.delete("/api/tokens/:tokenId", async (request, reply) => {
    const user = await requireUser(db, request, reply);
    if (!user) return reply;
    const tokenId = parse(z.string().uuid(), (request.params as { tokenId: string }).tokenId);
    await db.prepare("UPDATE mcp_tokens SET revoked_at = now() WHERE id = ? AND user_id = ? AND revoked_at IS NULL").run(tokenId, user.id);
    return { ok: true };
  });
}
