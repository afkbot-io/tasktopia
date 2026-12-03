import { DomainError } from "./domain-error";
import { projectLifecycleDto, type LifecycleInput } from "./project-lifecycle";
import type { AppServiceRuntimeStats, CacheCounters } from "./runtime-stat-contracts";
import { setImmediate as yieldToEventLoop } from "node:timers/promises";
import { createSceneSpatialIndex, type ViewportSpatialSnapshot } from "./world/scene-spatial-index";
import { CITY_SCENE_MAX_CHUNKS, citySceneChunkRange } from "../shared/city-capacity";
import { capturesCityMilestone, milestoneCityBefore, readCityDevelopmentFacts } from "./city-album-read";
import { taskScalarChanges } from "../shared/task-scalar-history";
import { readPersonalTransportRenderSnapshot } from "./world/personal-transport-render-snapshot";
import { railPolyline } from "../shared/rail-convoy";
import { transportSchedule } from "../shared/transport-schedule";
import { CitySceneSnapshotStore } from './world/city-scene-snapshot-store';
import { localTransportLegMs } from "../shared/transport-local-leg";
import { countryAirportReservations, readCountryAirportSites } from "./world/city-airport-site-store";
import { readCountryTransportNetworks, synchronizeCountryTransportNetworks } from "./world/country-transport-network-store";
import { buildPlanetSeaRoutes } from "../shared/planet-port-transport";
import { projectForeignSea, projectForeignRail } from "./world/country-foreign-rail";
import { internationalAirConnections } from "./world/international-air-connections";
import { transportOffmapPoint } from "../shared/transport-offmap-point";
import { cityDevelopment } from "./city-development-read";
import { cityTransportDevelopment } from "./city-transport-development";
import { buildPlanetRailways } from "../shared/planet-surface-transport";
import { freezeMissingCountryRailways } from "./world/active-block-layout";
import { intercityRoadCorridors as railwayRoadObstacles } from "../shared/intercity-roads";
import { countryPortReservations } from "./world/port-reservations";
import { readCityRailway, railwayForLayout, countryRailwayReservations } from "./world/city-railway-store";
import { countryAirNetwork } from "../shared/air-network";
import { readOrExtendPersonalPlanet } from "./personal-planet-geography";
import { visiblePersonalPlanet } from "../shared/planet-geography";
import { readPlanetMiniatures } from "./planet-miniature-read";
import { createHash,randomUUID } from "node:crypto";
import { mkdir,readFile,unlink,writeFile } from "node:fs/promises";
import { join } from "node:path";
import { blockSlots } from "../shared/block-templates";
import { blockTaskRange } from "../shared/block-plaque";
import { isTaskParkVariant } from "../shared/task-park-catalog";
import type { CompiledBlockLayoutV1 } from "../shared/block-world";
import {
ASSET_REVISION,
BUILDING_CATALOG
} from "../shared/catalog";
import { CITY_SCENE_SCHEMA_VERSION,type CitySceneDto } from "../shared/city-scene-contract";
import { cityTransitStopFeatures, countryTransitStopReservations, freezeMissingCountryTransitStops, readCityTransitStopPlan, readCityTransitStopFeatures } from './world/city-transit-stop-store';
import { transportEndpointFromPlacementRow, readCityAirportConnections } from "./world/city-airport-connections";
import {
STATUS_PROGRESS_RANGE,
TASK_STAGE,
type ArchiveRecordDto,
type ArchiveRecordKind,
type BootstrapDto,
type BuildingEventContext,
type Cell,
type ChunkDto,
type ChunkLod,
type ChunkPayloadDto,
type ChunkPayloadV2Dto,
type ChunkTaskDto,
type CityDto,
type CityMorphology,
type CountryArchiveDto,
type CountryDto,
type DistrictArchetype,
type DistrictDto,
type DistrictStatus,
type Estimate,
type PlanCityDto,
type PlanCityPageDto,
type PlanDistrictDto,
type PlanTaskDto,
type RealtimeEvent,
type Rect,
type RoadCellDto,
type SurfaceCellDto,
type TaskAttachmentDto,
type TaskChecklistItemDto,
type TaskCommentDto,
type TaskDefectDto,
type TaskDocumentDto,
type TaskDto,
type TaskEventDto,
type TaskLinkDto,
type TaskPriority,
type TaskResolutionDto,
type TaskSearchResultDto,
type TaskStatus,
type WorkItemType,
type WorldFeatureDto
} from "../shared/contracts";
import { COUNTRY_OVERVIEW_SCHEMA_VERSION,encodeCountryTerrain,type CountryOverviewDistrictDto,type CountryOverviewDto } from "../shared/country-overview-contract";
import { countryOverviewEventImpact } from "../shared/country-overview-events";
import { eventInvalidation, mapInvalidationAffectsCity, mapInvalidationImpact } from "../shared/map-invalidation";
import { greenAreaPathCells } from "../shared/green-area";
import { projectPlanetAtlas } from "../shared/planet-atlas";
import { PLANET_ATLAS_SCHEMA_VERSION,type PlanetAtlasDto } from "../shared/planet-atlas-contract";
import { compactCellRuns,compactRoadRuns,compactSurfaceRuns } from "../shared/world-cell-runs";
import { materializeChunkPayload } from "../shared/world-chunk-payload";
import { hashCoordinate,isBuildableTerrain,terrainAt } from "../shared/world-terrain";
import { parseWorldTerrainProfile } from "../shared/world-terrain-profile";
import { findCompactCitySite } from "./world/compact-city-site";
import { freezePermanentSiteGeometry, permanentSiteBounds, readPermanentSiteFeatures } from "./world/permanent-task-sites";
import { listAccessibleCountries,registerUser,type AuthUser,type RegistrationInput } from "./auth";
import { config } from "./config";
import type { Db } from "./db";
import type { WorldGenerationOperation } from "./world-generation-jobs";
import { isTransactionActive,now,onTransactionCommit,onTransactionRollback,transaction } from "./db";
import type { SharedWorldCache } from "./optional-redis-cache";
import { readTaskCardRow,readTaskCoreRow,readTaskDetailRow,taskDetailRows } from "./task-detail-read";
import { readTaskListPageRows, type TaskListFilters } from "./task-list-read";
import { readTaskSprints } from "./task-sprints";
import { collectionCursor, readTaskCollectionRows, type CollectionOrder } from "./task-collection-read";
import type { TaskListPageDto,TaskCardDto,TaskCollection,TaskCollectionItems,TaskCollectionPageDto,TaskCollectionCounts,TaskCommandResultDto,TaskDocumentMetadataDto,TaskMutationResult,TaskResultMode } from "../shared/task-read-contracts";
import { readTaskBlockGeometry,readActiveBlockLayout,readActiveBlockLayouts,synchronizeCityBlocks,CitySceneCapacityError } from "./world/active-block-layout";
import { readCountryRoads, synchronizeCountryRoads } from "./world/intercity-road-store";
import { readPlanetGroundRoads } from '../shared/planet-ground-roads';
import { citySceneIntercityRoads, intercityRoadCorridors, intercityRoadRasterNetwork } from "../shared/intercity-roads";
import { projectCountryRoads } from "./world/country-road-projection";
import { rasterizeBlockRoads,BlockPlacementError,BlockReservationConflictError,UniqueBuildingConflictError,PortPlacementError } from "./world/block-layout-compiler";
import { chunkPayloadContentHash } from "./world/chunk-payload-hash";
import { buildDecorationHardHalo } from "./world/decoration-halo";
import {
buildSurfaceMap,
buildingApronCells,
buildingGapPaths,
chooseDistrictArchetype,
entranceOutside
} from "./world/city-generation";
import { buildCountryGeography,countryMacroContext,createCountryWorldProjection } from "./world/country-geography";
import { projectCountryCityMiniature,projectCountryOverview } from "./world/country-overview";
import {
boundsOf,
cellKey,
contains,
expandRect,
floorDiv,
intersects,
neighbors4,
rectangleFootprint
} from "./world/grid";

export const CHUNK_SIZE = 64;
const COUNTRY_VIEW_MARGIN = 54;
const SPRINT_COLORS = ["#52a8d8", "#dfa94b", "#9877c7", "#69ad67", "#c86f67", "#4fb49f", "#d585b4"];
// Whitelist only operations whose result is a spatial entity DTO. Documents,
// attachments, checklist items, defects and deletion receipts retain their
// original result shapes even when they contain an id or taskId.
const SPATIAL_RESULT_KINDS = new Map<string, "city" | "district" | "task">([
  ...["city.create", "city.create.v3", "city.rename.v1", "city.update.v18"].map(operation => [operation, "city"] as const),
  ...["district.create", "district.create.v3", "district.rename.v1", "district.update.v18", "district.activate.v3", "district.complete", "district.complete.v3"]
    .map(operation => [operation, "district"] as const),
  ...["task.create", "task.create.v3", "task.link.add.v1", "task.link.remove.v1", "task.rename.v1", "task.fields.v18",
    "task.set_status", "task.status.v3", "task.comment.v3", "task.assign.v7", "task.dependency.add.v1", "task.dependency.remove.v1", "task.transfer", "task.transfer.v1", "task.continue", "task.continue.v1"]
    .map(operation => [operation, "task"] as const),
]);

type Row = Record<string, unknown>;
type GrowthDirection = DistrictDto["growthDirection"];
type DistrictWorkload = {
  districtId: string; targetSp: number; plannedSp: number; openSp: number; taskCount: number; overTargetBySp: number;
  completedSp: number; carriedOutCount: number;
};

export { DomainError } from "./domain-error";

class StaleChunkBuildError extends Error {}

function json<T>(value: unknown): T {
  return (typeof value === "string" ? JSON.parse(value) : value) as T;
}

function stableHash(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function cityDto(row: Row): CityDto {
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description),
    goal: String(row.goal ?? ""),
    acceptanceCriteria: String(row.acceptance_criteria ?? ""),
    deadline: row.deadline ? String(row.deadline) : null,
    ...projectLifecycleDto(row),
    status: String(row.status) as CityDto["status"],
    center: { x: Number(row.center_x), y: Number(row.center_y) },
    bounds: json<Rect>(row.bounds_json),
    styleId: String(row.style_id),
    morphology: String(row.morphology ?? "BALANCED") as CityMorphology,
    createdAt: String(row.created_at),
  };
}

function districtDto(row: Row): DistrictDto {
  return {
    id: String(row.id),
    cityId: String(row.city_id),
    name: String(row.name),
    goal: String(row.goal),
    description: String(row.description ?? ""),
    deadline: row.deadline ? String(row.deadline) : null,
    status: String(row.status) as DistrictStatus,
    capacitySp: Number(row.capacity_sp),
    cells: [],
    lots: [],
    growthDirection: String(row.growth_direction) as GrowthDirection,
    archetype: String(row.archetype ?? "MIXED_URBAN") as DistrictArchetype,
    color: String(row.color),
    createdAt: String(row.created_at),
  };
}

function taskDto(row: Row): TaskDto {
  const status = String(row.status) as TaskStatus;
  const origin = { x: Number(row.origin_x), y: Number(row.origin_y) };
  const buildingType = String(row.building_type);
  const entry = BUILDING_CATALOG.find((candidate) => candidate.key === buildingType);
  const configuredEntrance = entry?.entrances[0];
  const fallbackEntrance = entry && configuredEntrance
    ? entranceOutside(origin, entry, configuredEntrance.side, configuredEntrance.offset)
    : origin;
  return {
    id: String(row.id),
    taskNumber: Number(row.task_number ?? 0),
    cityId: String(row.city_id),
    districtId: String(row.district_id),
    ...(row.work_district_id && row.work_district_id !== row.district_id ? { currentDistrictId: String(row.work_district_id) } : {}),
    title: String(row.title),
    description: String(row.description),
    workItemType: String(row.work_item_type ?? "TASK") as WorkItemType,
    acceptanceCriteria: String(row.acceptance_criteria ?? ""),
    systemAnalysis: String(row.system_analysis ?? ""),
    architecture: String(row.architecture ?? ""),
    designSystem: String(row.design_system ?? ""),
    implementationPlan: String(row.implementation_plan ?? ""),
    estimate: Number(row.estimate) as Estimate,
    priority: String(row.priority) as TaskPriority,
    status,
    progress: Number(row.progress),
    dueAt: row.due_at ? String(row.due_at) : null,
    buildingType,
    serviceRole: row.service_role as TaskDto["serviceRole"],
    visualKind: String(row.visual_kind ?? "BUILDING") as TaskDto["visualKind"],
    visualAssetKey: String(row.visual_asset_key ?? buildingType),
    platformType: String(row.platform_type) as TaskDto["platformType"],
    origin,
    footprint: json<Cell[]>(row.footprint_json),
    ...(row.site_bounds_json ? { siteBounds: json<Rect>(row.site_bounds_json) } : {}),
    entrance: row.entrance_x == null || row.entrance_y == null
      ? fallbackEntrance
      : { x: Number(row.entrance_x), y: Number(row.entrance_y) },
    accessPath: row.access_json ? json<Cell[]>(row.access_json) : [],
    accessKind: String(row.access_kind ?? "PATH") as TaskDto["accessKind"],
    stage: TASK_STAGE[status],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    mergeRequests: json<TaskLinkDto[]>(row.merge_requests_json ?? []),
    assigneeRole: row.assignee_role ? String(row.assignee_role) : null,
  };
}

function archiveStage(recordCount: number): CountryArchiveDto["stage"] {
  if (recordCount >= 10) return 4;
  if (recordCount >= 6) return 3;
  if (recordCount >= 3) return 2;
  return 1;
}

function archiveDto(row: Row): CountryArchiveDto {
  const recordCount = Number(row.record_count ?? 0);
  return {
    id: String(row.id),
    countryId: String(row.country_id),
    name: "Государственный архив",
    stage: archiveStage(recordCount),
    recordCount,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function archiveRecordDto(row: Row): ArchiveRecordDto {
  return {
    id: String(row.id),
    archiveId: String(row.archive_id),
    countryId: String(row.country_id),
    kind: String(row.kind) as ArchiveRecordKind,
    title: String(row.title),
    body: String(row.body ?? ""),
    sourceUrl: row.source_url ? String(row.source_url) : null,
    tags: json<string[]>(row.tags_json ?? []),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function attachmentDto(row: Row): TaskAttachmentDto {
  return {
    id: String(row.id), taskId: String(row.task_id), fileName: String(row.file_name),
    mimeType: String(row.mime_type), sizeBytes: Number(row.size_bytes),
    actor: String(row.actor), createdAt: String(row.created_at),
  };
}

function taskDocumentDto(row: Row): TaskDocumentDto {
  return {
    id: String(row.id), taskId: String(row.task_id), fileName: String(row.file_name), title: String(row.title),
    content: String(row.content ?? ""), isDefault: Boolean(row.is_default), position: Number(row.position),
    actor: String(row.actor), updatedAt: String(row.updated_at),
  };
}

function taskChecklistItemDto(row: Row): TaskChecklistItemDto {
  return {
    id: String(row.id), taskId: String(row.task_id), title: String(row.title), done: Boolean(row.done),
    position: Number(row.position), createdAt: String(row.created_at), updatedAt: String(row.updated_at),
  };
}

function taskDefectDto(row: Row): TaskDefectDto {
  return { id: String(row.id), taskId: String(row.task_id), title: String(row.title), description: String(row.description),
    reproductionSteps: String(row.reproduction_steps), actualResult: String(row.actual_result), expectedResult: String(row.expected_result),
    status: String(row.status) as TaskDefectDto["status"], fixedAt: row.fixed_at ? String(row.fixed_at) : null,
    createdAt: String(row.created_at), updatedAt: String(row.updated_at) };
}


type TaskCoreDto = Omit<TaskCardDto, "kind" | "version" | "countryId" | "counts" | "documentMetadata" | "documentsNextCursor">;
function documentMetadataDto(row: Row): TaskDocumentMetadataDto {
  return { id: String(row.id), taskId: String(row.task_id), fileName: String(row.file_name), title: String(row.title),
    isDefault: Boolean(row.is_default), position: Number(row.position), actor: String(row.actor), updatedAt: String(row.updated_at),
    isFilled: Boolean(row.is_filled), contentLength: Number(row.content_length) };
}
function collectionItemDto(collection: TaskCollection, row: Row, taskId: string): TaskCollectionItems[TaskCollection] {
  switch (collection) {
    case "comments": return { id: String(row.id), taskId, body: String(row.body), actor: String(row.actor), createdAt: String(row.created_at) };
    case "events": return { id: Number(row.id), taskId, type: String(row.event_type) as TaskEventDto["type"],
      actor: String(row.actor_label), actorUserId: row.actor_user_id ? String(row.actor_user_id) : null,
      details: json<Record<string, unknown>>(row.details_json), createdAt: String(row.created_at) };
    case "defects": return taskDefectDto(row);
    case "attachments": return attachmentDto(row);
    case "documents": return documentMetadataDto(row);
    case "checklist": return taskChecklistItemDto(row);
    case "dependencies": return { id: String(row.id), taskNumber: Number(row.task_number), title: String(row.title), status: String(row.status) as TaskStatus };
    case "mergeRequests": return { url: String(row.url), title: String(row.title), actor: String(row.actor), addedAt: String(row.created_at) };
  }
}

const DEFAULT_TASK_DOCUMENTS = [
  { fileName: "system-analysis.md", title: "Системный анализ", position: 0, legacyField: "system_analysis" },
  { fileName: "architecture.md", title: "Архитектура", position: 1, legacyField: "architecture" },
  { fileName: "design-system.md", title: "Дизайн-система", position: 2, legacyField: "design_system" },
  { fileName: "implementation-plan.md", title: "План реализации", position: 3, legacyField: "implementation_plan" },
] as const;

function markdownFileName(raw: string): string {
  const value = raw.trim().toLowerCase();
  if (value.length > 82 || !/^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.test(value)) {
    throw new DomainError("INVALID_INPUT", "Имя документа должно быть в kebab-case и заканчиваться на .md");
  }
  return value;
}

function normalizeLinkUrl(raw: string): string {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw new DomainError("INVALID_INPUT", "Ссылка должна быть полным URL, например https://gitlab.example.com/repo/-/merge_requests/1");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new DomainError("INVALID_INPUT", "Допустимы только http/https-ссылки");
  return parsed.toString();
}

function sanitizeFileName(raw: string): string {
  const cleaned = raw.trim().replaceAll("\\", "/").split("/").pop()!.replaceAll(/[^\p{L}\p{N}._() -]/gu, "_").slice(0, 160);
  if (!cleaned) throw new DomainError("INVALID_INPUT", "Некорректное имя файла");
  return cleaned;
}

const DEFECT_TRANSITIONS: Record<TaskDefectDto["status"], ReadonlySet<TaskDefectDto["status"]>> = {
  OPEN: new Set(["OPEN", "IN_PROGRESS", "FIXED"]),
  IN_PROGRESS: new Set(["IN_PROGRESS", "VERIFYING"]),
  VERIFYING: new Set(["VERIFYING", "IN_PROGRESS", "FIXED"]),
  FIXED: new Set(["FIXED", "OPEN"]),
};


function unionRect(a: Rect, b: Rect): Rect {
  return { minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) };
}

type ChunkDefectSummary = NonNullable<ChunkTaskDto["defectSummary"]>;

export interface WorldGenerationDispatcher {
  execute<T>(
    countryId: string,
    operation: WorldGenerationOperation,
    idempotencyKey: string,
    payload: Record<string, unknown>,
  ): Promise<T>;
}

export class AppService {
  private readonly cacheCounters: Record<"layouts" | "chunks" | "countryOverviews" | "cityScenes", CacheCounters> = {
    layouts: { hits: 0, misses: 0, builds: 0, bypasses: 0 }, chunks: { hits: 0, misses: 0, builds: 0, bypasses: 0 },
    countryOverviews: { hits: 0, misses: 0, builds: 0, bypasses: 0 }, cityScenes: { hits: 0, misses: 0, builds: 0, bypasses: 0 },
  };
  private readonly blockLayouts = new Map<string, { revision: number; promise: Promise<CompiledBlockLayoutV1 | undefined> }>();
  private readonly chunkCache = new Map<string, ChunkPayloadDto>();
  private readonly pendingChunkBuilds = new Map<string, Promise<ChunkPayloadDto>>();
  private readonly knownWorldVersions = new Map<string, number>();
  private readonly countryOverviewCache = new Map<string, CountryOverviewDto>();
  private readonly citySceneCache = new Map<string, CitySceneDto>();
  // A desktop viewport can hold a few dozen chunks in two LODs. Keeping only
  // 64 entries caused one user's zoom to evict the previous level and denied
  // concurrent viewers any cache reuse. 512 remains a small bounded footprint
  // while covering several active viewports.
  private static readonly CHUNK_CACHE_LIMIT = 512;
  private static readonly PUBLISHED_CHUNK_LIMIT_PER_COUNTRY = 2048;

  constructor(
    private readonly db: Db,
    private readonly onEvent?: (event: RealtimeEvent) => void,
    private readonly uploadDir: string = config.uploadDir,
    private readonly generationDispatcher?: WorldGenerationDispatcher,
    private readonly sharedWorldCache?: SharedWorldCache,
    private readonly sceneSnapshots = new CitySceneSnapshotStore(db),
  ) {}

  /** Operator metadata only: never enumerate keys or execute SQL. */
  runtimeStats(): AppServiceRuntimeStats {
    return { kind: "app-service.runtime-stats", version: 1, caches: {
      layouts: { ...this.cacheCounters.layouts, entries: this.blockLayouts.size, maxEntries: 32 },
      chunks: { ...this.cacheCounters.chunks, entries: this.chunkCache.size, maxEntries: AppService.CHUNK_CACHE_LIMIT },
      countryOverviews: { ...this.cacheCounters.countryOverviews, entries: this.countryOverviewCache.size, maxEntries: 128 },
      cityScenes: { ...this.cacheCounters.cityScenes, entries: this.citySceneCache.size, maxEntries: 8 },
    }, pendingChunkBuilds: this.pendingChunkBuilds.size, knownCountryVersions: this.knownWorldVersions.size };
  }

  private async activeLayout(cityId: string): Promise<CompiledBlockLayoutV1 | undefined> {
    if (isTransactionActive()) { this.cacheCounters.layouts.bypasses++; this.cacheCounters.layouts.builds++; return readActiveBlockLayout(this.db,cityId); }
    const head=await this.db.prepare("SELECT revision FROM city_layouts_v1 WHERE city_id=? AND status='ACTIVE'").get<{revision:number}>(cityId);
    if(!head){this.cacheCounters.layouts.misses++;this.blockLayouts.delete(cityId);return undefined;}
    const cached=this.blockLayouts.get(cityId);
    if(cached?.revision===Number(head.revision)) { this.cacheCounters.layouts.hits++; return cached.promise; }
    this.cacheCounters.layouts.misses++; this.cacheCounters.layouts.builds++;
    const promise=readActiveBlockLayout(this.db,cityId).catch(error=>{this.blockLayouts.delete(cityId);throw error;});
    this.blockLayouts.set(cityId,{revision:Number(head.revision),promise});
    while(this.blockLayouts.size>32) this.blockLayouts.delete(this.blockLayouts.keys().next().value!);
    return promise;
  }

  private async synchronizeBlocks(countryId: string, cityId: string, reset = false): Promise<CompiledBlockLayoutV1> {
    let layout: CompiledBlockLayoutV1;
    try {
      layout = await synchronizeCityBlocks(this.db, countryId, cityId, reset);
    } catch (error) {
      if (error instanceof UniqueBuildingConflictError) throw new DomainError("INVALID_INPUT", error.message);
      if (error instanceof BlockReservationConflictError) throw new DomainError("INFRASTRUCTURE_RESERVATION_CONFLICT", error.message);
      if (error instanceof PortPlacementError) throw new DomainError("PORT_UNAVAILABLE", error.message);
      if (error instanceof BlockPlacementError) throw new DomainError("PLACEMENT_UNAVAILABLE", "Для нового квартала нет связанной свободной площадки. Создайте другой город или пересоберите планировку.");
      if (error instanceof CitySceneCapacityError) throw new DomainError("CAPACITY_EXCEEDED", "Город достиг предела размера карты. Создайте новый город для дальнейшего строительства.");
      throw error;
    }
    this.blockLayouts.delete(cityId);
    onTransactionRollback(() => { this.blockLayouts.delete(cityId); });
    return layout;
  }

  private async projectTasks(rows: Row[]): Promise<TaskDto[]> {
    const geometry = await readTaskBlockGeometry(this.db, rows.map(row => ({ id: String(row.id), cityId: String(row.city_id) })));
    return rows.map((row) => {
      const slot = geometry.get(String(row.id));
      if (!slot) throw new DomainError("WORLD_REGENERATION_REQUIRED", "Геометрия города ещё не пересобрана. Требуется перегенерация мира.");
      return taskDto({ ...row, building_type: slot.buildingFamily ?? row.building_type,
        service_role: slot.serviceRole,
        visual_asset_key: row.visual_kind === "BUILDING" ? slot.buildingFamily ?? row.building_type : row.visual_asset_key,
        origin_x: slot.origin.x, origin_y: slot.origin.y,
        footprint_json: slot.footprint, site_bounds_json: slot.siteBounds, entrance_x: slot.entrance.x, entrance_y: slot.entrance.y,
        access_json: slot.accessPath, access_kind: "PATH" });
    });
  }

  private async layoutsInBounds(countryId: string, bounds?: Rect): Promise<CompiledBlockLayoutV1[]> {
    const cities = bounds ? await this.citiesInBounds(countryId, bounds) : await this.listCities(countryId);
    const layouts = await Promise.all(cities.map((city) => this.activeLayout(city.id)));
    return layouts.filter((layout): layout is CompiledBlockLayoutV1 => Boolean(layout));
  }

  private sharedChunkKey(cacheKey: string, worldVersion: number): string {
    return `chunk:${cacheKey}:${worldVersion}`;
  }

  private validChunkIdentity(payload: ChunkPayloadDto | undefined, chunkX: number, chunkY: number, lod: ChunkLod): payload is ChunkPayloadDto {
    return Boolean(payload
      && payload.chunkX === chunkX && payload.chunkY === chunkY && payload.lod === lod
      && payload.payloadVersion === 2 && payload.generatorVersion === "block-v1"
      && Array.isArray(payload.blockPlaques)
      && payload.tasks.every(task => Boolean(task.siteBounds))
      && payload.decorationContext?.treeGeometryVersion === 7
      && payload.decorationContext.lightingVersion === 1
      && Array.isArray(payload.decorationContext.surfaceHaloRuns));
  }

  private validSharedChunk(payload: ChunkPayloadDto | undefined, chunkX: number, chunkY: number, lod: ChunkLod, worldVersion: number): payload is ChunkPayloadDto {
    return this.validChunkIdentity(payload, chunkX, chunkY, lod) && payload.publishedVersion === worldVersion;
  }

  async onboardUser(input: RegistrationInput): Promise<Awaited<ReturnType<typeof registerUser>>> {
    return transaction(this.db, async () => {
      const registered = await registerUser(this.db, input);
      if (input.cityName) {
        // The first city is part of the registration invariant: either the
        // account, country, session and city all commit, or none do. A queued
        // worker cannot observe a job inside this uncommitted transaction, so
        // onboarding intentionally uses the canonical implementation directly.
        // Every post-onboarding generation command still goes through the
        // durable dispatcher in web/MCP runtimes.
        const onboardingService = this.generationDispatcher
          ? new AppService(this.db, this.onEvent, this.uploadDir, undefined, this.sharedWorldCache)
          : this;
        await onboardingService.createCity(registered.user.countryId, {
          name: input.cityName,
          idempotencyKey: `onboarding:${registered.user.id}`,
        });
      }
      return registered;
    });
  }

  private cachedChunk(key: string): ChunkPayloadDto | undefined {
    const cached = this.chunkCache.get(key);
    if (!cached) return undefined;
    // Refresh insertion order so the bounded map behaves as an LRU. Published
    // payloads have their own content validator and survive unrelated events.
    this.chunkCache.delete(key);
    this.chunkCache.set(key, cached);
    return cached;
  }

  private storeChunk(key: string, chunk: ChunkPayloadDto): ChunkPayloadDto {
    onTransactionCommit(() => {
      const countryId = key.split(":")[0]!;
      if ((this.knownWorldVersions.get(countryId) ?? 0) > chunk.publishedVersion) return;
      this.chunkCache.set(key, chunk);
      while (this.chunkCache.size > AppService.CHUNK_CACHE_LIMIT) {
        const oldest = this.chunkCache.keys().next().value as string | undefined;
        if (!oldest) break;
        this.chunkCache.delete(oldest);
      }
    });
    return chunk;
  }

  private chunkInvalidationScope(event: RealtimeEvent): "NONE" | "ALL" | Rect {
    if (mapInvalidationImpact(eventInvalidation(event)) === "NONE") return "NONE";
    if (event.payload.transportTopologyChanged===true || event.payload.groundRoadTopologyChanged===true) return 'ALL';
    const candidate = event.payload.affectedBounds as Partial<Rect> | undefined;
    const hasBounds = candidate
      && [candidate.minX, candidate.minY, candidate.maxX, candidate.maxY].every(Number.isFinite);
    // Road and district generation can touch connectors beyond the published
    // entity envelope, so structural mutations conservatively clear this
    // country. Metadata, status and defect changes remain chunk-local.
    const boundedMutation = new Set([
      "task.status_changed", "task.fields_updated", "task.defect_created", "task.defect_updated",
      "task.renamed", "city.updated", "city.lifecycle_updated", "city.renamed", "district.updated", "district.renamed",
      "district.activated", "district.completed",
      "archive.record_created", "archive.record_deleted",
    ]).has(event.type);
    return boundedMutation && hasBounds ? candidate as Rect : "ALL";
  }

  private invalidateChunkCache(countryId: string, event: RealtimeEvent): void {
    const scope = this.chunkInvalidationScope(event);
    if (scope === "NONE") return;
    if (scope === "ALL") {
      for (const key of this.chunkCache.keys()) if (key.startsWith(`${countryId}:`)) this.chunkCache.delete(key);
      return;
    }
    const bounds = scope;
    const minChunkX = floorDiv(bounds.minX, CHUNK_SIZE);
    const maxChunkX = floorDiv(bounds.maxX, CHUNK_SIZE);
    const minChunkY = floorDiv(bounds.minY, CHUNK_SIZE);
    const maxChunkY = floorDiv(bounds.maxY, CHUNK_SIZE);
    for (const key of this.chunkCache.keys()) {
      const [keyCountry, rawX, rawY] = key.split(":");
      const chunkX = Number(rawX);
      const chunkY = Number(rawY);
      if (keyCountry === countryId && chunkX >= minChunkX && chunkX <= maxChunkX && chunkY >= minChunkY && chunkY <= maxChunkY) {
        this.chunkCache.delete(key);
      }
    }
  }

  private async invalidatePublishedChunkPayloads(countryId: string, event: RealtimeEvent): Promise<void> {
    const scope = this.chunkInvalidationScope(event);
    if (scope === "NONE") return;
    if (scope === "ALL") {
      await this.db.prepare("DELETE FROM world_chunk_payloads_v1 WHERE country_id = ?").run(countryId);
      return;
    }
    await this.db.prepare(`DELETE FROM world_chunk_payloads_v1 WHERE country_id = ?
      AND chunk_x BETWEEN ? AND ? AND chunk_y BETWEEN ? AND ?`).run(
      countryId,
      floorDiv(scope.minX, CHUNK_SIZE), floorDiv(scope.maxX, CHUNK_SIZE),
      floorDiv(scope.minY, CHUNK_SIZE), floorDiv(scope.maxY, CHUNK_SIZE),
    );
  }

  /**
   * Applies a durable event committed by another runtime. PostgreSQL remains
   * canonical; the event only advances the local version fence and evicts
   * disposable projections that could otherwise mix old roads with new tasks.
   */
  acceptExternalEvent(event: RealtimeEvent): void {
    if (countryOverviewEventImpact(event) !== "NONE") {
      for (const key of this.countryOverviewCache.keys()) if (key.includes(`:${event.countryId}:`)) this.countryOverviewCache.delete(key);
    }
    const invalidation = eventInvalidation(event);
    const visual = mapInvalidationImpact(invalidation) !== "NONE";
    for (const [key, scene] of this.citySceneCache) {
      const [countryId, cityId, version] = key.split(":");
      if (countryId !== event.countryId || Number(version) >= event.worldVersion) continue;
      this.citySceneCache.delete(key);
      // A missing intermediate event could contain a physical change. Only
      // advance a projection after every country-local publication is known.
      if (Number(version) + 1 !== event.worldVersion || (visual && mapInvalidationAffectsCity(invalidation, cityId))) continue;
      const nextKey = `${countryId}:${cityId}:${event.worldVersion}`;
      if (!this.citySceneCache.has(nextKey)) this.citySceneCache.set(nextKey, {
        ...scene,
        chunks: scene.chunks.map(chunk => ({ ...chunk, publishedVersion: event.worldVersion })),
      });
    }
    const knownVersion = this.knownWorldVersions.get(event.countryId) ?? 0;
    if (event.worldVersion <= knownVersion) return;
    this.knownWorldVersions.set(event.countryId, event.worldVersion);
    // activeLayout checks the canonical revision before reuse. Clearing every
    // country's immutable layout after a local task change discards safe work.
    this.invalidateChunkCache(event.countryId, event);

  }

  private async countryRow(countryId: string): Promise<Row> {
    const row = await this.db.prepare("SELECT * FROM countries WHERE id = ?").get(countryId) as Row | undefined;
    if (!row) throw new DomainError("NOT_FOUND", "Страна не найдена");
    return row;
  }

  private async createEvent(countryId: string, type: string, payload: Record<string, unknown>): Promise<RealtimeEvent> {
    let eventPayload = payload;
    const taskId = typeof payload.taskId === "string" ? payload.taskId : undefined;
    if (type.startsWith("task.") && type !== "task.comment_added" && taskId && !payload.building) {
      const building = await this.buildingEventContext(countryId, taskId);
      if (building) eventPayload = { ...payload, building };
    }
    await this.db.prepare("UPDATE countries SET world_version = world_version + 1 WHERE id = ?").run(countryId);
    const country = await this.countryRow(countryId);
    const createdAt = now();
    const version = Number(country.world_version);
    const result = await this.db.prepare("INSERT INTO events (country_id, type, world_version, payload_json, created_at) VALUES (?, ?, ?, ?, ?) RETURNING id")
                      .run(countryId, type, version, JSON.stringify(eventPayload), createdAt);
    return { id: Number(result.rows[0]?.id), countryId, type, worldVersion: version, payload: eventPayload, createdAt };
  }

  private async buildingEventContext(countryId: string, taskId: string): Promise<BuildingEventContext | undefined> {
    const row = await this.db.prepare(`SELECT
      task.id, task.task_number, task.title, task.visual_kind, task.status, task.progress,
      country.id AS country_id, country.name AS country_name,
      city.id AS city_id, city.name AS city_name, city.center_x AS city_center_x, city.center_y AS city_center_y, city.bounds_json AS city_bounds_json,
      district.id AS district_id, district.name AS district_name
      FROM tasks_v3 task
      JOIN cities_v3 city ON city.id = task.city_id
      JOIN countries country ON country.id = city.country_id
      JOIN districts_v3 district ON district.id = task.district_id
      WHERE task.id = ? AND city.country_id = ?`).get(taskId, countryId) as Row | undefined;
    if (!row) return undefined;
    const status = String(row.status) as TaskStatus;
    const origin = (await readTaskBlockGeometry(this.db, [{ id: taskId, cityId: String(row.city_id) }])).get(taskId)?.origin;
    if (!origin) return undefined;
    return {
      id: String(row.id),
      taskNumber: Number(row.task_number),
      title: String(row.title),
      visualKind: String(row.visual_kind ?? "BUILDING") as BuildingEventContext["visualKind"],
      status,
      progress: Number(row.progress),
      stage: TASK_STAGE[status],
      origin,
      country: { id: String(row.country_id), name: String(row.country_name) },
      city: {
        id: String(row.city_id),
        name: String(row.city_name),
        center: { x: Number(row.city_center_x), y: Number(row.city_center_y) },
        bounds: json<Rect>(row.city_bounds_json),
      },
      district: { id: String(row.district_id), name: String(row.district_name) },
    };
  }

  /** Command identity survives renderer migrations; only its read projection changes. */
  async rehydrateGenerationResult<T>(countryId: string, operation: string, result: T, resultMode?: "full"): Promise<T>;
  async rehydrateGenerationResult<T>(countryId: string, operation: string, result: T, resultMode: TaskResultMode): Promise<T | TaskCommandResultDto>;
  async rehydrateGenerationResult<T>(countryId: string, operation: string, result: T, resultMode: TaskResultMode = "full"): Promise<T | TaskCommandResultDto> {
    const kind = SPATIAL_RESULT_KINDS.get(operation);
    if (!kind) return result;
    const id = result && typeof result === "object" && "id" in result ? result.id : undefined;
    if (typeof id !== "string") throw new DomainError("NOT_FOUND", "Сохранённый результат операции больше недоступен");
    if (result && typeof result === "object" && "receiptVersion" in result && result.receiptVersion === 2
      && (!("entityKind" in result) || result.entityKind !== kind || !("entityId" in result) || result.entityId !== id)) {
      throw new DomainError("CONFLICT", "Сохранённая ссылка результата не соответствует операции");
    }
    if (kind === "task" && resultMode === "compact") return this.taskCommandResult(countryId, await this.getTaskCore(countryId, id));
    if (kind === "task") return await this.getTask(countryId, id) as T;
    if (kind === "city") {
      const row = await this.db.prepare("SELECT * FROM cities_v3 WHERE id=? AND country_id=?").get<Row>(id, countryId);
      if (!row) throw new DomainError("NOT_FOUND", "Созданный город удалён");
      return cityDto(row) as T;
    }
    const row = await this.db.prepare("SELECT d.city_id FROM districts_v3 d JOIN cities_v3 c ON c.id=d.city_id WHERE d.id=? AND c.country_id=?")
      .get<Row>(id, countryId);
    if (!row) throw new DomainError("NOT_FOUND", "Созданный район удалён");
    const district = (await this.listDistricts(countryId, String(row.city_id))).find(value => value.id === id);
    if (!district) throw new DomainError("NOT_FOUND", "Созданный район удалён");
    return district as T;
  }

  private async mutate<T>(countryId: string, operation: string, idempotencyKey: string, payload: unknown, callback: () => Promise<{ data: T; eventType: string; eventPayload: Record<string, unknown> }> | { data: T; eventType: string; eventPayload: Record<string, unknown> }, resultMode: TaskResultMode = "full"): Promise<T> {
    if (!idempotencyKey || idempotencyKey.length > 160) throw new DomainError("INVALID_INPUT", "Нужен корректный idempotencyKey");
    const requestHash = stableHash(payload);
    const existing = await this.db.prepare("SELECT request_hash, response_json FROM idempotency WHERE country_id = ? AND operation = ? AND idempotency_key = ?")
                      .get(countryId, operation, idempotencyKey) as Row | undefined;
    if (existing) {
      if (existing.request_hash !== requestHash) throw new DomainError("CONFLICT", "Этот idempotencyKey уже использован с другими данными");
      return await this.rehydrateGenerationResult(countryId, operation, json<T>(existing.response_json), resultMode) as T;
    }
    let emitted: RealtimeEvent | undefined;
    const data = await transaction(this.db, async () => {
                                await this.db.prepare("SELECT id FROM countries WHERE id = ? FOR UPDATE").get(countryId);
                                const raced = await this.db.prepare("SELECT request_hash, response_json FROM idempotency WHERE country_id = ? AND operation = ? AND idempotency_key = ?")
                                                                                                      .get(countryId, operation, idempotencyKey) as Row | undefined;
                                if (raced) {
                                  if (raced.request_hash !== requestHash) throw new DomainError("CONFLICT", "Этот idempotencyKey уже использован с другими данными");
                                  return await this.rehydrateGenerationResult(countryId, operation, json<T>(raced.response_json), resultMode) as T;
                                }
                                const transportMutation=/^(?:task\.(?:create|delete|transfer|status)|city\.(?:create|delete)|district\.delete|country\.regenerate)\.v\d+$/.test(operation);
                                const transportBefore=transportMutation?await readCountryTransportNetworks(this.db,countryId):null;
                                const captureMilestone = capturesCityMilestone(operation, payload);
                                const previousCityId = captureMilestone ? await milestoneCityBefore(this.db, countryId, payload) : undefined;
                                const beforeDevelopment = previousCityId ? await readCityDevelopmentFacts(this.db, countryId, previousCityId) : undefined;
                                const result = await callback();
                                if (captureMilestone) {
                                  const data = result.data && typeof result.data === "object" ? result.data as Record<string, unknown> : undefined;
                                  const cityId = typeof result.eventPayload.cityId === "string" ? result.eventPayload.cityId
                                    : typeof data?.cityId === "string" ? data.cityId : result.eventType === "city.created" && typeof data?.id === "string" ? data.id : previousCityId;
                                  if (cityId) result.eventPayload.development = { version: 1, cityId, before: beforeDevelopment ?? null,
                                    after: await readCityDevelopmentFacts(this.db, countryId, cityId) ?? null };
                                }
                                if(transportBefore && await synchronizeCountryTransportNetworks(this.db,countryId,transportBefore))result.eventPayload.transportTopologyChanged=true;
                                if (transportMutation || result.eventType==='district.created') {
                                  const changedStops = await this.db.prepare(`SELECT 1 FROM city_transit_stop_plans_v1 s
                                    JOIN city_layouts_v1 l ON l.id=s.layout_id WHERE l.country_id=? AND s.updated_at=transaction_timestamp() LIMIT 1`).get(countryId);
                                  if (changedStops) result.eventPayload.transportTopologyChanged = true;
                                }
                                if (["city.created", "city.deleted", "district.created", "district.deleted", "task.created", "task.deleted", "task.transferred", "task.continued", "country.regenerated"].includes(result.eventType)) {
                                  // A newly connected remote city also needs a
                                  // fresh scene. Ordinary task changes must not
                                  // evict unrelated cities' retained canvases.
                                  const changed = await this.db.prepare(`SELECT revision FROM country_road_snapshots_v1
                                    WHERE country_id=? AND updated_at=transaction_timestamp()`).get(countryId);
                                  if (changed) result.eventPayload.groundRoadTopologyChanged = true;
                                }
                                emitted = await this.createEvent(countryId, result.eventType, result.eventPayload);
                                // Published payloads are disposable projections.
                                // Invalidate them in the same transaction as the
                                // canonical mutation so a restart cannot revive
                                // geometry that is already stale.
                                await this.invalidatePublishedChunkPayloads(countryId, emitted);
                                const kind = SPATIAL_RESULT_KINDS.get(operation);
                                const entity = result.data && typeof result.data === "object" ? result.data as Record<string,unknown> : undefined;
                                const receipt = kind && typeof entity?.id === "string"
                                  ? { receiptVersion: 2, entityKind: kind, entityId: entity.id, id: entity.id,
                                    ...(kind === "task" && typeof entity.taskNumber === "number" ? { taskNumber: entity.taskNumber } : {}) }
                                  : result.data;
                                await this.db.prepare("INSERT INTO idempotency (country_id, operation, idempotency_key, request_hash, response_json, created_at) VALUES (?, ?, ?, ?, ?, ?)")
                                                                          .run(countryId, operation, idempotencyKey, requestHash, JSON.stringify(receipt), now());
                                return result.data;
                              });
    if (emitted) {
      const committedEvent = emitted;
      onTransactionCommit(() => {
        this.acceptExternalEvent(committedEvent);
        this.onEvent?.(committedEvent);
      });
    }
    return data;
  }

  async getBootstrap(user: AuthUser): Promise<BootstrapDto> {
    const stats = await this.db.prepare(`SELECT
      (SELECT COUNT(*) FROM cities_v3 WHERE country_id = ?) AS cities,
      (SELECT COUNT(*) FROM districts_v3 d JOIN cities_v3 c ON c.id = d.city_id WHERE c.country_id = ?) AS districts,
      (SELECT COUNT(*) FROM tasks_v3 t JOIN cities_v3 c ON c.id = t.city_id WHERE c.country_id = ?) AS tasks,
      (SELECT COUNT(*) FROM districts_v3 d JOIN cities_v3 c ON c.id = d.city_id WHERE c.country_id = ? AND d.status = 'ACTIVE') AS active_districts,
      (SELECT COUNT(*) FROM tasks_v3 t JOIN cities_v3 c ON c.id = t.city_id WHERE c.country_id = ? AND t.status <> 'COMPLETED') AS unfinished_buildings,
      (SELECT COALESCE(MAX(id), 0) FROM events WHERE country_id = ?) AS event_cursor`)
                      .get(user.countryId, user.countryId, user.countryId, user.countryId, user.countryId, user.countryId) as Row;
    const initialCityRow = await this.db.prepare("SELECT * FROM cities_v3 WHERE country_id = ? ORDER BY (status = 'ACTIVE') DESC, created_at, id LIMIT 1").get(user.countryId) as Row | undefined;
    const published = await this.db.prepare(`SELECT
      MIN((bounds_json->>'minX')::integer) AS min_x,
      MIN((bounds_json->>'minY')::integer) AS min_y,
      MAX((bounds_json->>'maxX')::integer) AS max_x,
      MAX((bounds_json->>'maxY')::integer) AS max_y
      FROM cities_v3 WHERE country_id = ?`).get(user.countryId) as Row;
    const viewBounds = Number(stats.cities) === 0
      ? { minX: -COUNTRY_VIEW_MARGIN, minY: -COUNTRY_VIEW_MARGIN, maxX: COUNTRY_VIEW_MARGIN - 1, maxY: COUNTRY_VIEW_MARGIN - 1 }
      : {
        minX: Number(published.min_x) - COUNTRY_VIEW_MARGIN,
        minY: Number(published.min_y) - COUNTRY_VIEW_MARGIN,
        maxX: Number(published.max_x) + COUNTRY_VIEW_MARGIN,
        maxY: Number(published.max_y) + COUNTRY_VIEW_MARGIN,
      };
    const country = await this.getCountry(user.countryId);
    const countryRow = await this.countryRow(user.countryId);
    const worldManifest: BootstrapDto["worldManifest"] = {
      terrainSeed: Number(countryRow.seed),
      terrainProfile: parseWorldTerrainProfile(countryRow.terrain_profile_json),
      generatorVersion: country.generatorVersion,
      assetRevision: ASSET_REVISION,
      worldRevision: country.worldVersion,
      chunkSize: CHUNK_SIZE,
      viewBounds,
    };
    return {
      user: { id: user.id, email: user.email, name: user.name },
      country,
      countries: await Promise.all((await listAccessibleCountries(this.db, user.id)).map(async (access) => ({
                                ...await this.getCountry(access.id), role: access.role, memberCount: access.memberCount,
                              }))),
      countryRole: user.countryRole,
      archive: await this.getArchive(user.countryId),
      initialCity: initialCityRow ? cityDto(initialCityRow) : null,
      viewBounds,
      worldManifest,
      eventCursor: Number(stats.event_cursor),
      stats: {
        cities: Number(stats.cities), districts: Number(stats.districts), tasks: Number(stats.tasks),
        activeDistricts: Number(stats.active_districts), unfinishedBuildings: Number(stats.unfinished_buildings),
      },
      chunkSize: CHUNK_SIZE,
      assetVersion: 4,
    };
  }

  private async readWorldSnapshot<T>(read: () => Promise<T>): Promise<T> {
    // Composed callers own their transaction; standalone reads share one MVCC
    // snapshot across geography, geometry, statistics and transport readiness.
    if (isTransactionActive()) return read();
    for (let attempt = 0; ; attempt++) {
      try {
        return await transaction(this.db, async () => {
          await this.db.exec("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
          return read();
        });
      } catch (error) {
        const stale = error instanceof StaleChunkBuildError;
        const serialization = Boolean(error && typeof error === "object" && "code" in error && error.code === "40001");
        if (attempt >= 2 || (!stale && !serialization)) throw error;
      }
    }
  }

  async getPlanetAtlas(userId: string): Promise<PlanetAtlasDto> {
    return this.readWorldSnapshot(()=>this.readPlanetAtlas(userId));
  }

  private async readPlanetAtlas(userId: string): Promise<PlanetAtlasDto> {
    const rows = await this.db.prepare(`
      WITH accessible AS (
        SELECT c.id, c.name, c.seed, c.terrain_profile_json, c.world_version, c.created_at
        FROM country_members membership
        JOIN countries c ON c.id = membership.country_id
        WHERE membership.user_id = ?
      ), city_stats AS (
        SELECT city.country_id, COUNT(*)::integer AS city_count,
          MIN((city.bounds_json->>'minX')::integer) AS min_x,
          MIN((city.bounds_json->>'minY')::integer) AS min_y,
          MAX((city.bounds_json->>'maxX')::integer) AS max_x,
          MAX((city.bounds_json->>'maxY')::integer) AS max_y
        FROM cities_v3 city
        JOIN accessible country ON country.id = city.country_id
        GROUP BY city.country_id
      ), district_stats AS (
        SELECT city.country_id, COUNT(district.id)::integer AS district_count
        FROM cities_v3 city
        JOIN accessible country ON country.id = city.country_id
        JOIN districts_v3 district ON district.city_id = city.id
        GROUP BY city.country_id
      ), task_stats AS (
        SELECT city.country_id,
          COUNT(task.id)::integer AS building_count,
          COUNT(task.id) FILTER (WHERE task.status <> 'COMPLETED')::integer AS unfinished_building_count,
          COALESCE(ROUND(AVG(task.progress)), 0)::integer AS progress
        FROM cities_v3 city
        JOIN accessible country ON country.id = city.country_id
        JOIN tasks_v3 task ON task.city_id = city.id
        GROUP BY city.country_id
      )
      SELECT country.id, country.name, country.seed, country.terrain_profile_json, country.world_version, country.created_at,
        road.revision AS road_revision, road.plan_json->'routes' AS ground_routes,
        COALESCE(city_stats.city_count, 0) AS city_count,
        city_stats.min_x, city_stats.min_y, city_stats.max_x, city_stats.max_y,
        COALESCE(district_stats.district_count, 0) AS district_count,
        COALESCE(task_stats.building_count, 0) AS building_count,
        COALESCE(task_stats.unfinished_building_count, 0) AS unfinished_building_count,
        COALESCE(task_stats.progress, 0) AS progress
      FROM accessible country
      LEFT JOIN country_road_snapshots_v1 road ON road.country_id = country.id
      LEFT JOIN city_stats ON city_stats.country_id = country.id
      LEFT JOIN district_stats ON district_stats.country_id = country.id
      LEFT JOIN task_stats ON task_stats.country_id = country.id
      ORDER BY country.created_at, country.id
    `).all(userId) as Row[];
    const clusterRows = await this.db.prepare(`SELECT city.country_id,city.id,city.name,city.center_x,city.center_y,
      (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',d.id,'center',jsonb_build_object(
        'x',site.origin_x+site.width/2,'y',site.origin_y+site.height/2)) ORDER BY d.created_at,d.id),'[]')
        FROM districts_v3 d JOIN LATERAL (
          SELECT b.origin_x,b.origin_y,b.width,b.height FROM city_layouts_v1 l
          JOIN district_layouts_v1 dl ON dl.layout_id=l.id AND dl.district_id=d.id
          JOIN city_blocks_v1 b ON b.district_layout_id=dl.id AND b.layout_id=l.id
          WHERE l.city_id=city.id AND l.country_id=city.country_id AND l.status='ACTIVE'
            AND EXISTS(SELECT 1 FROM task_placements_v1 p JOIN tasks_v3 t ON t.id=p.task_id
              WHERE p.block_id=b.id AND p.layout_id=l.id AND t.district_id=d.id)
          ORDER BY b.sequence,b.id LIMIT 1
        ) site ON true WHERE d.city_id=city.id) AS districts,
      (SELECT COALESCE(jsonb_agg(jsonb_build_object('taskId',p.task_id,'slotKey',p.slot_key,'role',b.parameters_json->'slotRoles'->>p.slot_key,'block',to_jsonb(b)) ORDER BY p.task_id),'[]')
        FROM city_layouts_v1 l JOIN city_blocks_v1 b ON b.layout_id=l.id
        JOIN task_placements_v1 p ON p.block_id=b.id AND p.layout_id=l.id
        JOIN tasks_v3 t ON t.id=p.task_id AND t.city_id=city.id AND t.status='COMPLETED'
        WHERE l.city_id=city.id AND l.country_id=city.country_id AND l.status='ACTIVE' AND p.construction_stage=5
        AND b.parameters_json->'slotRoles'->>p.slot_key IN ('AIRPORT','RAILWAY','PORT')) AS airports
      FROM cities_v3 city JOIN country_members member ON member.country_id=city.country_id
      WHERE member.user_id=? ORDER BY city.created_at,city.id`).all<Row>(userId);
    const miniatures = await readPlanetMiniatures(this.db, userId);
    const airportSitesByCountry=new Map(await Promise.all(rows.map(async row=>[String(row.id),await readCountryAirportSites(this.db,String(row.id))] as const)));
    const clusters = new Map<string, PlanetAtlasDto["countries"][number]["cities"]>();
    for (const row of clusterRows) {
      const group = clusters.get(String(row.country_id)) ?? [];
      const infrastructure = json<Array<{ taskId: string; slotKey: string; role?: "AIRPORT" | "RAILWAY" | "PORT"; block: Row }>>(row.airports);
      const endpoints = (role: "AIRPORT" | "RAILWAY") => infrastructure.filter(item => (item.role ?? "AIRPORT") === role && (role!=="AIRPORT" || airportSitesByCountry.get(String(row.country_id))?.get(String(row.id))?.some(site=>site.taskId===item.taskId&&site.plan))).map(item => ({
        taskId: item.taskId,
        center: transportEndpointFromPlacementRow({ ...item.block, task_id: item.taskId, slot_key: item.slotKey, airport_city_id: row.id }, role).point,
      }));
      const ports = infrastructure.filter(item => item.role === "PORT").flatMap(item => {
        const parameters = json<{ slotPortPlans?: Record<string, import("../shared/port-site").LocalPortSitePlan> }>(item.block.parameters_json);
        const plan = parameters.slotPortPlans?.[item.slotKey];
        return plan?.waterPath.length ? [{ taskId: item.taskId, berth: plan.berth, waterOutlet: plan.waterPath.at(-1)!, stage: 5 as const }] : [];
      });
      group.push({ports,id:String(row.id),name:String(row.name),miniature:miniatures.get(String(row.id)) ?? [],center:{x:Number(row.center_x),y:Number(row.center_y)},districts:json(row.districts),airports:endpoints("AIRPORT"),stations:endpoints("RAILWAY")});
      clusters.set(String(row.country_id),group);
    }
    const transportNetworks=new Map(await Promise.all(rows.map(async row=>[String(row.id),await readCountryTransportNetworks(this.db,String(row.id))] as const)));
    const groundRoads=readPlanetGroundRoads(rows.map(row=>({countryId:String(row.id),
      revision:row.road_revision==null?null:Number(row.road_revision),routes:row.ground_routes,
      cityIds:new Set((clusters.get(String(row.id))??[]).map(city=>city.id))})));
    const countries = rows.map((row) => ({
      groundRoads:groundRoads.get(String(row.id))!,
      transportNetworks:transportNetworks.get(String(row.id))!,
      id: String(row.id), name: String(row.name), seed: Number(row.seed), worldVersion: Number(row.world_version),
      terrainProfile: parseWorldTerrainProfile(row.terrain_profile_json),
      cityCount: Number(row.city_count), districtCount: Number(row.district_count), buildingCount: Number(row.building_count),
      unfinishedBuildingCount: Number(row.unfinished_building_count),
      progress: Math.max(0, Math.min(100, Number(row.progress))),
      cities: clusters.get(String(row.id)) ?? [],
      worldBounds: row.min_x == null ? null : {
        minX: Number(row.min_x), minY: Number(row.min_y), maxX: Number(row.max_x), maxY: Number(row.max_y),
      },
    }));
    const planetSeed = createHash("sha256").update(`tasktopia-planet:${userId}`).digest().readUInt32LE(0) & 0x7fffffff;
    const source: PlanetAtlasDto = { schemaVersion: PLANET_ATLAS_SCHEMA_VERSION, planetSeed, revision: "", countries };
    const privateGeography=await readOrExtendPersonalPlanet(this.db,userId,source);
    const geography = visiblePersonalPlanet(privateGeography,source);
    const sectors=new Set(countries.filter(country=>country.cities.some(city=>city.airports.length||city.ports?.length||city.stations?.length)).map(country=>geography.countries[country.id]?.sector??0));
    const snapshots=await Promise.all([...sectors].sort((a,b)=>a-b).map(async sector=>{
      const blocked=new Set([
        ...Object.values(privateGeography.countries).filter(country=>(country.sector??0)===sector).flatMap(country=>country.cells),
        ...privateGeography.coastCells.filter(cell=>(cell.sector??0)===sector),
      ].map(cell=>`${cell.q},${cell.r}`));
      return readPersonalTransportRenderSnapshot(this.db,userId,sector,projectPlanetAtlas({...source,geography},sector),{blocked,coastOwners:privateGeography.coastOwners});
    }));
    const airRoutes=snapshots.flatMap(snapshot=>snapshot.air),seaRoutes=snapshots.flatMap(snapshot=>snapshot.ships),railRoutes=snapshots.flatMap(snapshot=>snapshot.rails);
    const canonical = JSON.stringify({countries,geography,airRoutes,seaRoutes,railRoutes}, (_key,value: unknown) => value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map(key=>[key,(value as Record<string,unknown>)[key]])) : value);
    const revision = createHash("sha256").update(canonical).digest("hex").slice(0,16);
    return { ...source, geography, airRoutes,seaRoutes,railRoutes, revision };
  }

  async getWorldManifest(user: AuthUser): Promise<BootstrapDto["worldManifest"]> {
    const [country, row, published] = await Promise.all([
      this.getCountry(user.countryId),
      this.countryRow(user.countryId),
      this.db.prepare(`SELECT
        MIN((bounds_json->>'minX')::integer) AS min_x,
        MIN((bounds_json->>'minY')::integer) AS min_y,
        MAX((bounds_json->>'maxX')::integer) AS max_x,
        MAX((bounds_json->>'maxY')::integer) AS max_y
        FROM cities_v3 WHERE country_id = ?`).get(user.countryId) as Promise<Row>,
    ]);
    const viewBounds = published.min_x == null
      ? { minX: -COUNTRY_VIEW_MARGIN, minY: -COUNTRY_VIEW_MARGIN, maxX: COUNTRY_VIEW_MARGIN - 1, maxY: COUNTRY_VIEW_MARGIN - 1 }
      : {
        minX: Number(published.min_x) - COUNTRY_VIEW_MARGIN,
        minY: Number(published.min_y) - COUNTRY_VIEW_MARGIN,
        maxX: Number(published.max_x) + COUNTRY_VIEW_MARGIN,
        maxY: Number(published.max_y) + COUNTRY_VIEW_MARGIN,
      };
    return {
      terrainSeed: Number(row.seed), generatorVersion: country.generatorVersion,
      terrainProfile: parseWorldTerrainProfile(row.terrain_profile_json),
      assetRevision: ASSET_REVISION, worldRevision: country.worldVersion,
      chunkSize: CHUNK_SIZE, viewBounds,
    };
  }

  async getCountry(countryId: string): Promise<CountryDto> {
    const row = await this.countryRow(countryId);
    return {
      id: String(row.id), name: String(row.name), description: String(row.description ?? ""), goal: String(row.goal ?? ""),
      productContext: String(row.product_context ?? ""), successCriteria: String(row.success_criteria ?? ""), constraints: String(row.constraints ?? ""),
      ...projectLifecycleDto(row),
      worldVersion: Number(row.world_version), generatorVersion: "block-v1", createdAt: String(row.created_at),
    };
  }

  async updateProjectLifecycle(
    countryId: string, cityId: string | null, actorUserId: string, input: LifecycleInput,
  ): Promise<CountryDto | CityDto> {
    const comment = input.comment?.trim() || null;
    if (input.status === "COMPLETED" && !comment) {
      throw new DomainError("INVALID_INPUT", "Укажите итог завершённой работы");
    }
    const entity = cityId ? "city" : "country";
    const requireEditor = async () => {
      const member = await this.db.prepare("SELECT role FROM country_members WHERE country_id=? AND user_id=?").get<{role: string}>(countryId, actorUserId);
      if (!member || member.role === "VIEWER" || (!cityId && member.role !== "OWNER")) {
        throw new DomainError("FORBIDDEN", "Недостаточно прав для изменения статуса");
      }
    };
    await requireEditor();
    return this.mutate(countryId, `${entity}.lifecycle.v1`, input.idempotencyKey, { cityId, actorUserId, ...input }, async () => {
      await requireEditor();
      const changedAt = now();
      const row = cityId
        ? await this.db.prepare(`UPDATE cities_v3 SET status=?, lifecycle_comment=?, lifecycle_changed_at=?
          WHERE id=? AND country_id=? RETURNING *`).get(input.status, comment, changedAt, cityId, countryId)
        : await this.db.prepare(`UPDATE countries SET status=?, lifecycle_comment=?, lifecycle_changed_at=?
          WHERE id=? RETURNING *`).get(input.status, comment, changedAt, countryId);
      if (!row) throw new DomainError("NOT_FOUND", cityId ? "Город не найден" : "Страна не найдена");
      return {
        data: cityId ? cityDto(row) : await this.getCountry(countryId),
        eventType: `${entity}.lifecycle_updated`,
        eventPayload: { cityId, actorUserId, status: input.status, comment, changedAt,
          ...(cityId ? { affectedBounds: cityDto(row).bounds } : {}) },
      };
    });
  }

  async updateCountryProfile(countryId: string, input: {
    description?: string; goal?: string; productContext?: string; successCriteria?: string; constraints?: string; idempotencyKey: string;
  }): Promise<CountryDto> {
    return this.mutate(countryId, "country.profile.v18", input.idempotencyKey, input, async () => {
      const current = await this.getCountry(countryId);
      const description = input.description === undefined ? current.description : input.description.trim().slice(0, 8000);
      const goal = input.goal === undefined ? current.goal : input.goal.trim().slice(0, 4000);
      const productContext = input.productContext === undefined ? current.productContext : input.productContext.trim().slice(0, 8000);
      const successCriteria = input.successCriteria === undefined ? current.successCriteria : input.successCriteria.trim().slice(0, 8000);
      const constraints = input.constraints === undefined ? current.constraints : input.constraints.trim().slice(0, 8000);
      await this.db.prepare(`UPDATE countries SET description = ?, goal = ?, product_context = ?, success_criteria = ?, constraints = ? WHERE id = ?`)
        .run(description, goal, productContext, successCriteria, constraints, countryId);
      const data = await this.getCountry(countryId);
      return { data, eventType: "country.profile_updated", eventPayload: { countryId } };
    });
  }

  /** Atomically replace derived layouts; product rows, history and terrain seed stay intact. */
  async regenerateCountry(countryId: string, input: { confirmName: string; idempotencyKey: string }): Promise<{
    regenerated: true; countryId: string; seed: number; cities: number; districts: number; tasks: number;
  }> {
    if(this.generationDispatcher) return this.generationDispatcher.execute(countryId,"country.regenerate",input.idempotencyKey,input);
    return this.mutate(countryId,"country.regenerate.v1",input.idempotencyKey,input,async()=>{
      const country=await this.countryRow(countryId);
      if(input.confirmName.trim()!==String(country.name)) throw new DomainError("CONFIRMATION_MISMATCH","Для перегенерации укажите точное название страны");
      const cities=await this.listCities(countryId);
      const before=await this.db.prepare("SELECT to_jsonb(t)-ARRAY['building_type','visual_kind','visual_asset_key','visual_auto','requested_building_family','platform_type']::text[] AS business FROM tasks_v3 t JOIN cities_v3 c ON c.id=t.city_id WHERE c.country_id=? ORDER BY t.id").all(countryId);
      const counts=await this.db.prepare("SELECT COUNT(*) AS count FROM districts_v3 d JOIN cities_v3 c ON c.id=d.city_id WHERE c.country_id=?").get<{count:string}>(countryId);
      await this.db.prepare(`UPDATE tasks_v3 SET visual_auto=true,requested_building_family=NULL
        WHERE city_id IN (SELECT id FROM cities_v3 WHERE country_id=?) AND service_role IS NULL`).run(countryId);
      const rebuilt:CityDto[]=[];
      // Explicit regeneration replaces disposable routes and layouts in one
      // transaction; a failed rebuild restores both automatically.
      await this.db.prepare("DELETE FROM country_road_snapshots_v1 WHERE country_id=?").run(countryId);
      for(const city of cities) {
        const old=await readActiveBlockLayout(this.db,city.id);
        const rejected:CityDto[]=[];
        let completed=false;
        for(let attempt=0;attempt<8;attempt++) {
          const center=old && attempt===0 ? city.center : await this.nextCityCenter(countryId,Number(country.seed),[...rebuilt,...rejected],parseWorldTerrainProfile(country.terrain_profile_json));
          await this.db.prepare("UPDATE cities_v3 SET center_x=?,center_y=? WHERE id=?").run(center.x,center.y,city.id);
          try {
            const layout=await this.synchronizeBlocks(countryId,city.id,true);
            rebuilt.push({...city,center,bounds:layout.bounds});completed=true;break;
          } catch(error) {
            if(!(error instanceof DomainError) || error.code!=="PLACEMENT_UNAVAILABLE") throw error;
            rejected.push({...city,center,bounds:{minX:center.x-2,minY:center.y-2,maxX:center.x+96,maxY:center.y+96}});
          }
        }
        if(!completed) throw new DomainError("PLACEMENT_UNAVAILABLE",`Не удалось безопасно пересобрать город «${city.name}»: нужна площадка для всех кварталов`);
      }
      const after=await this.db.prepare("SELECT to_jsonb(t)-ARRAY['building_type','visual_kind','visual_asset_key','visual_auto','requested_building_family','platform_type']::text[] AS business FROM tasks_v3 t JOIN cities_v3 c ON c.id=t.city_id WHERE c.country_id=? ORDER BY t.id").all(countryId);
      if(JSON.stringify(before)!==JSON.stringify(after)) throw new DomainError("REGENERATION_FAILED","Изменились задачи при пересборке геометрии");
      await synchronizeCountryRoads(this.db, countryId);
      await this.db.prepare("DELETE FROM world_chunk_payloads_v1 WHERE country_id=?").run(countryId);
      const data={regenerated:true as const,countryId,seed:Number(country.seed),cities:cities.length,districts:Number(counts?.count??0),tasks:after.length};
      return {data,eventType:"country.regenerated",eventPayload:data};
    });
  }

  async listCities(countryId: string): Promise<CityDto[]> {
    return (await this.db.prepare("SELECT * FROM cities_v3 WHERE country_id = ? ORDER BY created_at").all(countryId) as Row[]).map(cityDto);
  }

  private async citiesInBounds(countryId: string, bounds: Rect): Promise<CityDto[]> {
    const rows = await this.db.prepare(`SELECT * FROM cities_v3 WHERE country_id = ?
      AND (bounds_json->>'minX')::integer <= ?
      AND (bounds_json->>'maxX')::integer >= ?
      AND (bounds_json->>'minY')::integer <= ?
      AND (bounds_json->>'maxY')::integer >= ?
      ORDER BY created_at`).all(countryId, bounds.maxX, bounds.minX, bounds.maxY, bounds.minY) as Row[];
    return rows.map(cityDto);
  }

  private async roadsInBounds(countryId: string, bounds: Rect): Promise<RoadCellDto[]> {
    const [layouts, snapshot] = await Promise.all([
      this.layoutsInBounds(countryId, expandRect(bounds, 2)), readCountryRoads(this.db, countryId),
    ]);
    // Rasterize one union so masks at city exits see both sides of the join.
    // Individual raster concatenation would leave a false edge across the road.
    return rasterizeBlockRoads({ schemaVersion: 1, nodes: [], segments: [
      ...layouts.flatMap(layout => layout.roadNetwork.segments),
      ...intercityRoadRasterNetwork(snapshot?.plan.routes ?? []).segments,
    ] }, bounds);
  }

  async listDistricts(countryId: string, cityId?: string, bounds?: Rect): Promise<DistrictDto[]> {
    return this.readDistricts(countryId, cityId, bounds);
  }

  private async readDistricts(countryId: string, cityId?: string, bounds?: Rect, ownedLayout?: CompiledBlockLayoutV1): Promise<DistrictDto[]> {
    if (ownedLayout && (ownedLayout.countryId !== countryId || ownedLayout.cityId !== cityId)) {
      throw new DomainError("WORLD_REGENERATION_REQUIRED", "Геометрия города не соответствует текущей сцене");
    }
    const rows=cityId?await this.db.prepare("SELECT d.* FROM districts_v3 d JOIN cities_v3 c ON c.id=d.city_id WHERE c.country_id=? AND c.id=? ORDER BY d.created_at,d.id").all<Row>(countryId,cityId):await this.db.prepare("SELECT d.* FROM districts_v3 d JOIN cities_v3 c ON c.id=d.city_id WHERE c.country_id=? ORDER BY d.created_at,d.id").all<Row>(countryId);
    const result=rows.map(districtDto);
    for(const currentCity of new Set(result.map(d=>d.cityId))) {
      const layout=ownedLayout ?? await this.activeLayout(currentCity);
      if(!layout) continue;
      const taskBySlot=new Map(layout.placements.map(p=>[p.blockId+":"+p.slotKey,p.taskId]));
      const markers=new Set(layout.siteMarkers.map(p=>p.blockId+":"+p.slotKey));
      for(const district of result.filter(d=>d.cityId===currentCity)) {
        const dl=layout.districtLayouts.find(d=>d.districtId===district.id);
        if(!dl) continue;
        const ownedBlocks=layout.blocks.filter(b=>b.districtLayoutId===dl.id);
        district.blockPlaques = ownedBlocks.flatMap(b => {
          const numbers = Array.isArray(b.summary.taskNumbers) ? b.summary.taskNumbers.filter((n): n is number => typeof n === "number") : [];
          const label = blockTaskRange(numbers);
          return label ? [{ id: b.id, origin: { x: b.origin.x + Math.floor(b.width / 2), y: b.origin.y + 2 }, label, taskCount: numbers.length }] : [];
        });
        district.cells=ownedBlocks.flatMap(b=>{
          const minX=Math.max(b.origin.x+2,bounds?.minX??-Infinity),minY=Math.max(b.origin.y+2,bounds?.minY??-Infinity);
          const maxX=Math.min(b.origin.x+b.width-2,bounds?.maxX??Infinity),maxY=Math.min(b.origin.y+b.height-2,bounds?.maxY??Infinity);
          return minX>maxX||minY>maxY?[]:rectangleFootprint({x:minX,y:minY},maxX-minX+1,maxY-minY+1);
        });
        district.lots=ownedBlocks.flatMap(b=>blockSlots(b).map(slot=>({id:b.id+":"+slot.key,origin:slot.origin,width:slot.footprintBounds.maxX-slot.footprintBounds.minX+1,height:slot.footprintBounds.maxY-slot.footprintBounds.minY+1,slotKind:slot.kind,serviceRole:slot.serviceRole,orientation:"S" as const,taskId:taskBySlot.get(b.id+":"+slot.key)??null,vacant:!taskBySlot.has(b.id+":"+slot.key)&&!markers.has(b.id+":"+slot.key),groupId:b.id,sharedAccess:slot.accessPath})));
      }
    }
    return result;
  }

  async getCountryOverview(userId: string, countryId: string): Promise<CountryOverviewDto> {
    return this.readWorldSnapshot(()=>this.readCountryOverview(userId,countryId));
  }

  private async readCountryOverview(userId: string, countryId: string): Promise<CountryOverviewDto> {
    const planetAtlas = await this.getPlanetAtlas(userId);
    const geographyRevision = createHash("sha256").update(`${planetAtlas.revision}:context-7-foreign-rail`).digest("hex").slice(0, 16);
    const cacheKey = `${userId}:${countryId}:${geographyRevision}`;
    const cached = this.countryOverviewCache.get(cacheKey);
    if (cached) {
      this.cacheCounters.countryOverviews.hits++;
      this.countryOverviewCache.delete(cacheKey);
      this.countryOverviewCache.set(cacheKey, cached);
      return cached;
    }
    this.cacheCounters.countryOverviews.misses++;
    const storedSnapshot = await this.db.prepare(`SELECT payload_json FROM country_overview_snapshots_v1
      WHERE user_id = ? AND country_id = ? AND schema_version = ? AND planet_revision = ?`)
      .get<{ payload_json: CountryOverviewDto }>(userId, countryId, COUNTRY_OVERVIEW_SCHEMA_VERSION, geographyRevision);
    const storedOverview = storedSnapshot?.payload_json;
    if (storedOverview?.schemaVersion === COUNTRY_OVERVIEW_SCHEMA_VERSION
      && storedOverview.countryId === countryId
      && storedOverview.geography.terrainCodes.length === storedOverview.geography.columns * storedOverview.geography.rows
      && storedOverview.geography.territoryCodes.length === storedOverview.geography.columns * storedOverview.geography.rows
      && storedOverview.cities.every((city) => city.miniature.cellSize === 8)) {
      onTransactionCommit(()=>{
        this.countryOverviewCache.set(cacheKey, storedOverview);
        while (this.countryOverviewCache.size > 128) this.countryOverviewCache.delete(this.countryOverviewCache.keys().next().value!);
      });
      return storedOverview;
    }
    this.cacheCounters.countryOverviews.builds++;
    const [country, cities, districtRows] = await Promise.all([
      this.countryRow(countryId),
      this.listCities(countryId),
      this.db.prepare(`SELECT d.id, d.city_id, d.name, d.status, d.color, d.spatial_bounds_json,
        COUNT(t.task_id)::integer AS task_count,
        COALESCE(ROUND(AVG(t.progress)), 0)::integer AS progress
        FROM districts_v3 d
        JOIN cities_v3 c ON c.id = d.city_id
        LEFT JOIN task_sprint_participation_v1 t ON t.district_id = d.id
        WHERE c.country_id = ?
        GROUP BY d.id, d.city_id, d.name, d.status, d.color, d.created_at
        ORDER BY d.created_at, d.id`).all(countryId) as Promise<Row[]>,
    ]);
    const projectedPlanet = projectPlanetAtlas(planetAtlas, planetAtlas.geography?.countries[countryId]?.sector ?? 0);
    const geography = buildCountryGeography({
      countryId,
      seed: Number(country.seed),
      macroCells: countryMacroContext(projectedPlanet, countryId),
    });
    const projection = projectCountryOverview(cities.map((city) => ({ id: city.id, sourceCenter: city.center })));
    const projectWorldPoint = createCountryWorldProjection(geography, projectedPlanet.countries.find(entry => entry.id === countryId)!);
    const cityAnchors = new Map(cities.map(city => {
      const projected = projectWorldPoint(city.center);
      if (!projected) throw new Error(`Canonical country projection is unavailable for city ${city.id}`);
      return [city.id, projected.point];
    }));
    const districtsByCity = new Map<string, CountryOverviewDistrictDto[]>();
    const layoutsByCity = new Map((await readActiveBlockLayouts(this.db,cities.map(city=>city.id))).map(layout=>[layout.cityId,layout]));
    for (const row of districtRows) {
      const district: CountryOverviewDistrictDto = {
        id: String(row.id), name: String(row.name), status: String(row.status) as CountryOverviewDistrictDto["status"],
        color: String(row.color), progress: Number(row.progress), taskCount: Number(row.task_count),
      };
      const cityId = String(row.city_id);
      districtsByCity.set(cityId, [...districtsByCity.get(cityId) ?? [], district]);
    }
    const railNames = new Map(projectedPlanet.countries.flatMap(country=>country.cities.map(city=>[city.id,city.name??country.name] as const)));
    const railConnections = buildPlanetRailways(projectedPlanet)
      .filter(route=>route.fromCountryId===countryId || route.toCountryId===countryId)
      .map(({id,fromStationId,toStationId,fromCityId,toCityId,fromCountryId,toCountryId,points,scheduleOffsetMs})=>{
        const segment=projectForeignRail(points,[...projectedPlanet.countries.flatMap(c=>c.cells),...projectedPlanet.coastCells],geography,projectedPlanet.hexRadius,fromCountryId===countryId);
        return {id,fromStationId,toStationId,fromCityId,toCityId,fromCountryId,toCountryId,scheduleOffsetMs,fromCityName:railNames.get(fromCityId),toCityName:railNames.get(toCityId),points:segment?.points??[],progressRange:segment?.progressRange};
      });
    const seaConnections = buildPlanetSeaRoutes(projectedPlanet)
      .filter(route => route.fromCountryId === countryId || route.toCountryId === countryId)
      .flatMap(route => {
        const segment = projectForeignSea(route.points, projectedPlanet.oceanCells.map(c => ({...c,id:`ocean:${c.q}:${c.r}`})), geography, projectedPlanet.hexRadius, route.fromCountryId === countryId);
        return [{id:route.id,fromPortId:route.fromPortId,toPortId:route.toPortId,
          fromCityId:route.fromCityId,toCityId:route.toCityId,fromCountryId:route.fromCountryId,toCountryId:route.toCountryId,fromCityName:railNames.get(route.fromCityId),toCityName:railNames.get(route.toCityId),scheduleOffsetMs:route.scheduleOffsetMs,...(segment??{points:[],progressRange:[0,0] as [number,number]})}];
      });
    const overviewWithoutRevision:Omit<CountryOverviewDto,'revision'|'groundRoads'> = {
      railConnections, seaConnections,
      schemaVersion: COUNTRY_OVERVIEW_SCHEMA_VERSION,
      countryId,
      terrainSeed: Number(country.seed),
      bounds: projection.bounds,
      geography: {
        ...geography.grid,
        terrainCodes: encodeCountryTerrain(geography.cells.map((cell) => cell.terrain)),
        territoryCodes: geography.cells.map((cell) => cell.selected ? "1" : cell.ownerCountryId ? "2" : "0").join(""),
      },
      cities: cities.map((city) => {
        const districts = districtsByCity.get(city.id) ?? [];
        return {
          id: city.id, name: city.name, status: city.status, sourceCenter: city.center, sourceBounds: city.bounds,
          atlasCenter: cityAnchors.get(city.id)!,
          progress: districts.length === 0
            ? 0
            : Math.round(districts.reduce((total, district) => total + district.progress, 0) / districts.length),
          districts,
          miniature: projectCountryCityMiniature({
            sourceBounds: city.bounds,
            layout: layoutsByCity.get(city.id) ?? null,
          }),
        };
      }),
      connections: projection.connections as CountryOverviewDto["connections"],
    };
    const transportCities=projectedPlanet.countries.flatMap(country=>country.cities);
    overviewWithoutRevision.transportPeers=Object.fromEntries(overviewWithoutRevision.cities.map(city=>[city.id,{
      AIR:transportCities.some(peer=>peer.id!==city.id&&peer.airports.length>0),
      RAIL:transportCities.some(peer=>peer.id!==city.id&&(peer.stations?.length??0)>0),
      SEA:transportCities.some(peer=>peer.id!==city.id&&(peer.ports?.length??0)>0),
    }]));
    const readyAirportIds=new Set(projectedPlanet.countries.find(country=>country.id===countryId)?.cities.flatMap(city=>city.airports.map(airport=>airport.taskId))??[]);
    for(const city of overviewWithoutRevision.cities)city.miniature.airports=city.miniature.airports.filter(airport=>readyAirportIds.has(airport.taskId));
    overviewWithoutRevision.connections = countryAirNetwork(overviewWithoutRevision.cities.flatMap(city=>
      city.miniature.airports.map(airport=>({...airport,cityId:city.id}))),projectedPlanet.countries.find(country=>country.id===countryId)?.transportNetworks?.AIR)
      .map(({from,to})=>({fromCityId:from.cityId,toCityId:to.cityId,fromCountryId:countryId,toCountryId:countryId,fromAirportId:from.taskId,toAirportId:to.taskId,scheduleOffsetMs:projectedPlanet.routes.find(route=>route.id===transportSchedule("AIR",from.taskId,to.taskId).id)?.scheduleOffsetMs}));
    for (const route of internationalAirConnections(projectedPlanet,countryId)) {
      const localFrom = route.from.countryId === countryId;
      const local = localFrom ? route.from : route.to;
      const city = overviewWithoutRevision.cities.find(city=>city.id===local.cityId);
      const airport = city?.miniature.airports.find(airport=>airport.taskId===local.taskId);
      if (!city || !airport) continue;
      const point = {x:city.atlasCenter.x+(airport.x-city.miniature.columns/2)*.72,y:city.atlasCenter.y+(airport.y-city.miniature.rows/2)*.72};
      const remote = transportOffmapPoint(point,localFrom?route.atlasFrom:route.atlasTo,localFrom?route.atlasTo:route.atlasFrom,
        {minX:0,minY:0,maxX:geography.grid.columns*geography.grid.cellSize,maxY:geography.grid.rows*geography.grid.cellSize});
      overviewWithoutRevision.connections.push({fromCityId:route.from.cityId,toCityId:route.to.cityId,fromCountryId:route.from.countryId,toCountryId:route.to.countryId,
        fromAirportId:route.from.taskId,toAirportId:route.to.taskId,
        fromCityName:route.from.cityName,toCityName:route.to.cityName,scheduleOffsetMs:route.scheduleOffsetMs,...(localFrom?{toPoint:remote}:{fromPoint:remote})});
    }
    const countryRoads = await readCountryRoads(this.db, countryId);
    if (!countryRoads && [...layoutsByCity.values()].some(layout => layout.blocks.length > 0)) {
      throw new DomainError("WORLD_REGENERATION_REQUIRED", "Межгородские дороги ещё не пересобраны. Требуется перегенерация мира.");
    }
    const roadProjection = projectCountryRoads({ routes: countryRoads?.plan.routes ?? [], geography,
      projectWorldPoint, cities: overviewWithoutRevision.cities });
    const geographyIndices = new Map(geography.cells.map(cell => [cell.id, cell.row * geography.grid.columns + cell.column]));
    const groundRoads: CountryOverviewDto["groundRoads"] = {
      revision: countryRoads?.revision ?? 0,
      routes: roadProjection.routes.map(route => ({ id: route.routeId, fromCityId: route.fromCityId, toCityId: route.toCityId,
        points: route.points, corridorCells: route.cellIds.map(id => geographyIndices.get(id)!) })),
      unavailable: [...countryRoads?.plan.unreachable ?? [], ...roadProjection.failures],
    };
    const overview: CountryOverviewDto = { ...overviewWithoutRevision, groundRoads, revision: stableHash({ ...overviewWithoutRevision, groundRoads }) };
    await this.db.prepare(`INSERT INTO country_overview_snapshots_v1
      (user_id, country_id, schema_version, planet_revision, payload_json, generated_at)
      VALUES (?, ?, ?, ?, ?::jsonb, now())
      ON CONFLICT (user_id, country_id) DO UPDATE SET
        schema_version = EXCLUDED.schema_version,
        planet_revision = EXCLUDED.planet_revision,
        payload_json = EXCLUDED.payload_json,
        generated_at = EXCLUDED.generated_at`).run(
      userId, countryId, COUNTRY_OVERVIEW_SCHEMA_VERSION, geographyRevision, JSON.stringify(overview),
    );
    onTransactionCommit(()=>{
      this.countryOverviewCache.set(cacheKey, overview);
      while (this.countryOverviewCache.size > 128) this.countryOverviewCache.delete(this.countryOverviewCache.keys().next().value!);
    });
    return overview;
  }

  async getCityDevelopment(userId: string, countryId: string, cityId: string) {
    return this.readWorldSnapshot(async () => {
      const access = await this.db.prepare("SELECT 1 FROM cities_v3 c JOIN country_members m ON m.country_id=c.country_id WHERE c.id=? AND c.country_id=? AND m.user_id=?").get(cityId,countryId,userId);
      if (!access) throw new DomainError("FORBIDDEN", "Нет доступа к городу");
      const layout = await this.activeLayout(cityId);
      const result = cityDevelopment(layout ?? undefined);
      const names = await this.db.prepare("SELECT id,name FROM districts_v3 WHERE city_id=?").all<{id:string;name:string}>(cityId);
      const nameById = new Map(names.map(d => [d.id,d.name]));
      for (const district of result.districts) district.name = nameById.get(district.id);
      const needsNetwork = result.services.some(service => (service.role === "AIRPORT" || service.role === "RAILWAY" || service.role === "PORT") && service.state === "READY");
      result.transport = cityTransportDevelopment(cityId, result.services, needsNetwork ? await this.getCountryOverview(userId,countryId) : undefined);
      if(needsNetwork&&layout?.placements.some(placement=>placement.serviceRole==="AIRPORT")){
        const sites=(await readCountryAirportSites(this.db,countryId)).get(cityId)??[];
        const air=result.transport.find(network=>network.kind==="AIR")!;
        if(sites.some(site=>site.stage===5)&&!sites.some(site=>site.stage===5&&site.plan)){air.state="NOT_READY";air.reason="NO_AIRFIELD";air.routes=[];}
      }
      return result;
    });
  }

  async getCitySceneForUser(userId: string, countryId: string, cityId: string): Promise<CitySceneDto> {
    return this.readWorldSnapshot(()=>this.readCitySceneForUser(userId,countryId,cityId));
  }

  private async readCitySceneForUser(userId: string, countryId: string, cityId: string): Promise<CitySceneDto> {
    if (!await this.db.prepare("SELECT 1 FROM country_members WHERE country_id=? AND user_id=?").get(countryId,userId))
      throw new DomainError("FORBIDDEN", "У вас нет доступа к этой стране");
    const scene = await this.getCityScene(countryId,cityId);
    // Ordinary cities must not load/project the planet just to open their scene.
    const hasAirport = [...scene.chunks.flatMap(chunk=>chunk.tasks),...scene.completedDistrictSnapshots.flatMap(snapshot=>snapshot.tasks)]
      .some(task=>task.cityId===cityId && task.serviceRole==="AIRPORT" && task.stage===5 && task.status==="COMPLETED" && scene.airports?.some(airport=>airport.taskId===task.id&&airport.plan));
    if (!scene.railway?.running && !hasAirport && !scene.ports?.some(port=>port.stage===5)) {
      // A coastal owner can develop a port without first opening PLANET. Only
      // the viewer's missing city anchor is initialized; ordinary inland scenes
      // retain the cheap path, and existing anchors never project again here.
      if(scene.chunks.some(chunk=>chunk.terrainProfile) && !await this.db.prepare(
        "SELECT 1 FROM personal_planet_geography_v1 WHERE user_id=? AND jsonb_extract_path(geography_json,'countries',?,'cities',?) IS NOT NULL"
      ).get(userId,countryId,cityId))await this.getPlanetAtlas(userId);
      return {...scene,railConnections:[],seaConnections:[]};
    }
    const atlas = await this.getPlanetAtlas(userId);
    const projected = projectPlanetAtlas(atlas,atlas.geography?.countries[countryId]?.sector??0);
    const airportConnections = [...scene.airportConnections];
    if (hasAirport) for (const route of internationalAirConnections(projected,countryId)) {
      const localFrom = route.from.countryId===countryId, local=localFrom?route.from:route.to;
      if (local.cityId!==cityId) continue;
      const remote=transportOffmapPoint(local.point,localFrom?route.atlasFrom:route.atlasTo,localFrom?route.atlasTo:route.atlasFrom,scene.city.bounds);
      const endpoint=(value:typeof route.from,point:Cell)=>({taskId:value.taskId,cityId:value.cityId,point});
      const from=endpoint(route.from,localFrom?route.from.point:remote),to=endpoint(route.to,localFrom?remote:route.to.point);
      airportConnections.push({id:`${from.taskId}:${to.taskId}`,from,to,scheduleOffsetMs:route.scheduleOffsetMs},{id:`${to.taskId}:${from.taskId}`,from:to,to:from,scheduleOffsetMs:route.scheduleOffsetMs});
    }
    const railConnections = buildPlanetRailways(projected)
      .filter(route=>(route.fromCityId===cityId || route.toCityId===cityId))
      .map(({id,fromStationId,toStationId,fromCityId,toCityId,fromCountryId,toCountryId,scheduleOffsetMs,points})=>{
        const line=scene.railway;if(!line)return {id,fromStationId,toStationId,fromCityId,toCityId,scheduleOffsetMs};
        const localFrom=fromCityId===cityId,local=localFrom?points[0]!:points.at(-1)!,remote=localFrom?points.at(-1)!:points[0]!;
        const tangent=line.axis==="horizontal"?remote.x-local.x:remote.y-local.y;
        const exit=tangent>=0?line.to:line.from;
        const distance=Math.hypot(exit.x-line.platform.x,exit.y-line.platform.y);
        return {id,fromStationId,toStationId,fromCityId,toCityId,fromCountryId,toCountryId,scheduleOffsetMs,exit,localTravelMs:localTransportLegMs("RAIL",distance,transportSchedule("RAIL",fromStationId,toStationId).travelMs)};
      });
    const seaConnections = buildPlanetSeaRoutes(projected).flatMap(route => {
      const localFrom=route.fromCityId===cityId;
      if(!localFrom && route.toCityId!==cityId)return [];
      const port=scene.ports?.find(p=>p.stage===5 && p.taskId===(localFrom?route.fromPortId:route.toPortId));
      if(!port || port.plan.waterPath.length<2)return [];
      const points=port.plan.waterPath.map(p=>({x:p.x+.5,y:p.y+.5}));
      if(!localFrom)points.reverse();
      return [{id:route.id,fromPortId:route.fromPortId,toPortId:route.toPortId,fromCityId:route.fromCityId,toCityId:route.toCityId,
        scheduleOffsetMs:route.scheduleOffsetMs,points,progressRange:(()=>{const length=railPolyline(points).length,fraction=localTransportLegMs("SEA",length,transportSchedule("SEA",route.fromPortId,route.toPortId).travelMs)/transportSchedule("SEA",route.fromPortId,route.toPortId).travelMs;return localFrom?[0,fraction]:[1-fraction,1];})() as [number,number]}];
    });
    return {...scene,airportConnections,railConnections,seaConnections,sceneRevision:stableHash({scene:scene.sceneRevision,airportConnections,railConnections,seaConnections})};
  }

  async getCityScene(countryId: string, cityId: string): Promise<CitySceneDto> {
    return this.readWorldSnapshot(()=>this.readBaseCityScene(countryId,cityId));
  }

  private async readBaseCityScene(countryId:string,cityId:string):Promise<CitySceneDto>{
    const [cityRow, country] = await Promise.all([
      this.db.prepare("SELECT * FROM cities_v3 WHERE id = ? AND country_id = ?").get(cityId, countryId) as Promise<Row | undefined>,
      this.countryRow(countryId),
    ]);
    if (!cityRow) throw new DomainError("NOT_FOUND", "Город не найден");
    const city = cityDto(cityRow);
    const cacheKey = `${countryId}:${cityId}:${Number(country.world_version)}`;
    const cached = this.citySceneCache.get(cacheKey);
    if (cached) {
      this.cacheCounters.cityScenes.hits++;
      this.citySceneCache.delete(cacheKey);
      this.citySceneCache.set(cacheKey, cached);
      return cached;
    }
    const saved=await this.sceneSnapshots.read(countryId,cityId,Number(country.world_version),CHUNK_SIZE);
    if(saved){
      this.cacheCounters.cityScenes.hits++;
      this.retainCityScene(cacheKey,saved);
      return saved;
    }
    this.cacheCounters.cityScenes.misses++;
    const layout = await this.activeLayout(cityId);
    if (!layout) throw new DomainError("WORLD_REGENERATION_REQUIRED", "Геометрия города ещё не пересобрана. Требуется перегенерация мира.");
    this.cacheCounters.cityScenes.builds++;
    const groundRoadSnapshot = await readCountryRoads(this.db, countryId);
    if (!groundRoadSnapshot && layout.blocks.length > 0) {
      throw new DomainError("WORLD_REGENERATION_REQUIRED", "Межгородские дороги ещё не пересобраны. Требуется перегенерация мира.");
    }
    // The fixed 160x100 frame is an opening camera composition, not a data
    // boundary. A city scene is the atomic read model for the whole city so
    // panning never exposes unloaded space or falls back to viewport/chunk
    // endpoints.
    const ports: NonNullable<CitySceneDto["ports"]> = layout.placements.filter(p => p.serviceRole === "PORT").flatMap(p => {
      const plan = (layout.blocks.find(block => block.id === p.blockId)?.parameters.slotPortPlans as Record<string, import("../shared/port-site").LocalPortSitePlan> | undefined)?.[p.slotKey];
      return plan ? [{ taskId: p.taskId, stage: p.constructionStage, plan }] : [];
    });
    const airports=layout.placements.some(p=>p.serviceRole==="AIRPORT")?(await readCountryAirportSites(this.db,countryId)).get(cityId)??[]:[];
    const transitStopPlan = await readCityTransitStopPlan(this.db,countryId,layout.id);
    const transitStops = transitStopPlan?.stops;
    const sceneBounds = ports.flatMap(port => [...port.plan.approach, ...port.plan.pier, ...port.plan.waterPath, port.plan.berth]).reduce((bounds, p) => ({
      minX: Math.min(bounds.minX, p.x - 2), minY: Math.min(bounds.minY, p.y - 2),
      maxX: Math.max(bounds.maxX, p.x + 2), maxY: Math.max(bounds.maxY, p.y + 2),
    }), { ...city.bounds });
    const { minChunkX, minChunkY, maxChunkX, maxChunkY, count: chunkCount } = citySceneChunkRange(sceneBounds, CHUNK_SIZE);
    if (chunkCount > CITY_SCENE_MAX_CHUNKS) throw new DomainError("CAPACITY_EXCEEDED", "Город превышает лимит единой сцены");
    // A country chunk can intersect several cities. Scope the source snapshot
    // before generating surfaces, props and roads; filtering task sprites later
    // leaves another city's streets and historical sites in this scene.
    const viewportBounds = { minX: minChunkX * CHUNK_SIZE, minY: minChunkY * CHUNK_SIZE,
      maxX: (maxChunkX + 1) * CHUNK_SIZE - 1, maxY: (maxChunkY + 1) * CHUNK_SIZE - 1 };
    const roadContext = { schemaVersion: 1 as const, nodes: [], segments: layout.roadNetwork.segments };
    const scopedSnapshot = await this.loadViewportSpatialSnapshot(countryId, viewportBounds, "DETAIL", {
      city,
      layout,
      transitStopFeatures: transitStopPlan ? cityTransitStopFeatures(transitStopPlan,city.id) : [],
      roads: rasterizeBlockRoads({ schemaVersion: 1, nodes: [], segments: [
        ...roadContext.segments,
        ...intercityRoadRasterNetwork(citySceneIntercityRoads(groundRoadSnapshot?.plan.routes ?? [], cityId, viewportBounds)).segments,
      ] }, expandRect(viewportBounds, 4)),
    });
    // Scene payloads never enter the country-wide chunk cache.
    const spatialIndex = createSceneSpatialIndex(scopedSnapshot, { minChunkX, minChunkY, maxChunkX, maxChunkY }, CHUNK_SIZE);
    const chunks: ChunkPayloadDto[] = [];
    let lastYield = performance.now();
    for (let y = minChunkY; y <= maxChunkY; y++) for (let x = minChunkX; x <= maxChunkX; x++) {
      chunks.push(await this.buildChunkPayload(countryId, x, y, "DETAIL", country,
        `${countryId}:${cityId}:${x}:${y}:DETAIL`, Number(country.world_version), false, spatialIndex.forChunk(x, y)));
      if (performance.now() - lastYield >= 8) {
        await yieldToEventLoop();
        lastYield = performance.now();
      }
    }
    const completedDistrictIds = new Set(chunks.flatMap((chunk) => chunk.districts
      .filter((district) => district.status === "COMPLETED")
      .map((district) => district.id)));
    const completedTasksByDistrict = new Map<string, Map<string, CitySceneDto["completedDistrictSnapshots"][number]["tasks"][number]>>();
    for (const chunk of chunks) for (const task of chunk.tasks) {
      if (!completedDistrictIds.has(task.districtId) || task.currentDistrictId) continue;
      const taskById = completedTasksByDistrict.get(task.districtId) ?? new Map();
      taskById.set(task.id, task);
      completedTasksByDistrict.set(task.districtId, taskById);
    }
    const completedDistrictSnapshots = [...completedDistrictIds].sort().map((districtId) => {
      const tasks = [...completedTasksByDistrict.get(districtId)?.values() ?? []].sort((left, right) => left.taskNumber - right.taskNumber);
      return { districtId, revision: stableHash({ districtId, tasks }), tasks };
    });
    // Builder hashes already describe these exact pages when no district has
    // moved its tasks into a completed snapshot. Avoid copying and rehashing
    // the entire city for that common case.
    const sceneChunks: ChunkPayloadDto[] = completedDistrictIds.size === 0 ? chunks : chunks.map((chunk) => {
      const { contentHash, ...content } = chunk;
      void contentHash;
      const compactContent = {
        ...content,
        tasks: chunk.tasks.filter((task) => !completedDistrictIds.has(task.districtId) || task.currentDistrictId),
      };
      return { ...compactContent, contentHash: chunkPayloadContentHash(compactContent) } as ChunkPayloadDto;
    });
    const airportConnections = await readCityAirportConnections(this.db, countryId, cityId);
    const storedRailway = await readCityRailway(this.db,layout);
    const railwayObstacles = !storedRailway && layout.placements.some(p=>p.serviceRole==="RAILWAY")
      ? (await this.db.prepare("SELECT bounds_json FROM city_layouts_v1 WHERE country_id=? AND city_id<>? AND status='ACTIVE'")
        .all<{bounds_json:Rect}>(countryId,cityId)).map(row=>row.bounds_json) : [];
    const railway = storedRailway ?? railwayForLayout(layout,[...railwayRoadObstacles(groundRoadSnapshot?.plan.routes ?? []),...railwayObstacles,...(!storedRailway && layout.placements.some(p=>p.serviceRole==="RAILWAY") ? await permanentSiteBounds(this.db,countryId,true) : [])],parseWorldTerrainProfile(country.terrain_profile_json)?.kind==="EAST_COAST") ?? null;
    const intercityRoads = citySceneIntercityRoads(groundRoadSnapshot?.plan.routes ?? [], cityId, {
      minX: minChunkX * CHUNK_SIZE, minY: minChunkY * CHUNK_SIZE,
      maxX: (maxChunkX + 1) * CHUNK_SIZE - 1, maxY: (maxChunkY + 1) * CHUNK_SIZE - 1,
    });
    const sceneIdentity = {
      schemaVersion: CITY_SCENE_SCHEMA_VERSION,
      cityId,
      bounds: sceneBounds,
      ports,airports,transitStops,
      airportConnections,
      railway,
      intercityRoads,
      roadContext,
      chunks: sceneChunks.map((chunk) => ({ x: chunk.chunkX, y: chunk.chunkY, hash: chunk.contentHash })),
    };
    const scene: CitySceneDto = {
      schemaVersion: CITY_SCENE_SCHEMA_VERSION,
      sceneRevision: stableHash(sceneIdentity),
      city: { id: city.id, name: city.name, center: city.center, bounds: sceneBounds },
      ports,airports,transitStops,
      lod: "DETAIL",
      chunkSize: CHUNK_SIZE,
      chunks: sceneChunks,
      completedDistrictSnapshots,
      airportConnections,
      railway,
      intercityRoads,
      roadContext,
    };
    await this.sceneSnapshots.write(countryId,cityId,Number(country.world_version),scene);
    this.retainCityScene(cacheKey,scene);
    return scene;
  }

  private retainCityScene(cacheKey:string,scene:CitySceneDto):void{
    onTransactionCommit(()=>{
      this.citySceneCache.set(cacheKey, scene);
      // Entry count alone allowed eight complete megacities to accumulate.
      // Keep one oversized current scene warm, or at most1024 compact pages
      // across the LRU. Raster terrain is never retained by this server cache.
      let retainedChunks = [...this.citySceneCache.values()].reduce((n, value) => n + value.chunks.length, 0);
      while (this.citySceneCache.size > 8 || this.citySceneCache.size > 1 && retainedChunks > 1024) {
        const oldest = this.citySceneCache.keys().next().value!;
        retainedChunks -= this.citySceneCache.get(oldest)!.chunks.length;
        this.citySceneCache.delete(oldest);
      }
    });
  }

  async listTasks(countryId: string, districtId?: string, cityId?: string): Promise<TaskDto[]> {
    const where = ["c.country_id = ?"], parameters: unknown[] = [countryId];
    if (districtId) { where.push("(t.work_district_id = ? OR EXISTS(SELECT 1 FROM task_sprint_phases_v1 p WHERE p.task_id=t.id AND p.district_id=?))"); parameters.push(districtId,districtId); }
    if (cityId) { where.push("t.city_id = ?"); parameters.push(cityId); }
    const rows = await this.db.prepare(`SELECT t.* FROM tasks_v3 t JOIN cities_v3 c ON c.id = t.city_id
      WHERE ${where.join(" AND ")} ORDER BY t.created_at`).all(...parameters);
    return this.projectTasks(rows as Row[]);
  }

  async getDistrictWorkload(countryId: string, districtId: string): Promise<DistrictWorkload> {
    return (await this.getDistrictWorkloads(countryId, [districtId])).get(districtId)!;
  }

  async getDistrictWorkloads(countryId: string, districtIds: readonly string[]): Promise<Map<string, DistrictWorkload>> {
    const ids = [...new Set(districtIds)];
    if (!ids.length) return new Map();
    const rows = await this.db.prepare(`SELECT d.id, d.capacity_sp,
      COUNT(t.task_id)::integer AS task_count,
      COALESCE(SUM(t.planned_sp), 0)::integer AS planned_sp,
      COALESCE(SUM(t.open_sp), 0)::integer AS open_sp,
      COALESCE(SUM(t.completed_sp), 0)::integer AS completed_sp,
      COUNT(t.task_id) FILTER(WHERE t.outcome='CARRIED')::integer AS carried_count
      FROM districts_v3 d JOIN cities_v3 c ON c.id = d.city_id
      LEFT JOIN task_sprint_participation_v1 t ON t.district_id = d.id
      WHERE c.country_id = ? AND d.id = ANY(?::text[]) GROUP BY d.id, d.capacity_sp`).all<Row>(countryId, ids);
    if (rows.length !== ids.length) throw new DomainError("NOT_FOUND", "Район не найден");
    return new Map(rows.map(row => {
      const targetSp = Number(row.capacity_sp), plannedSp = Number(row.planned_sp);
      return [String(row.id), { districtId: String(row.id), targetSp, plannedSp, openSp: Number(row.open_sp),
        taskCount: Number(row.task_count), overTargetBySp: Math.max(0, plannedSp - targetSp),
        completedSp:Number(row.completed_sp),carriedOutCount:Number(row.carried_count) }];
    }));
  }

  async listPlanCities(countryId: string): Promise<PlanCityDto[]> {
    const rows = await this.db.prepare(`SELECT c.*,
      (SELECT COUNT(*) FROM districts_v3 d WHERE d.city_id = c.id) AS district_count,
      (SELECT COUNT(*) FROM tasks_v3 t WHERE t.city_id = c.id) AS task_count
      FROM cities_v3 c WHERE c.country_id = ? ORDER BY c.created_at`).all(countryId) as Row[];
    return rows.map((row) => ({
      ...cityDto(row),
      districtCount: Number(row.district_count),
      taskCount: Number(row.task_count),
    }));
  }

  async listPlanCitiesPage(countryId: string, cursor: string | undefined, limit = 50): Promise<PlanCityPageDto> {
    let afterCreatedAt: string | undefined;
    let afterId: string | undefined;
    if (cursor) {
      try {
        const decoded = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as { createdAt?: unknown; id?: unknown };
        if (typeof decoded.createdAt !== "string" || typeof decoded.id !== "string") throw new Error("invalid cursor");
        afterCreatedAt = decoded.createdAt;
        afterId = decoded.id;
      } catch {
        throw new DomainError("INVALID_INPUT", "Некорректный cursor списка городов");
      }
    }
    const boundedLimit = Math.max(1, Math.min(100, Math.trunc(limit)));
    const rows = await this.db.prepare(`SELECT c.*,
      (SELECT COUNT(*) FROM districts_v3 d WHERE d.city_id = c.id) AS district_count,
      (SELECT COUNT(*) FROM tasks_v3 t WHERE t.city_id = c.id) AS task_count
      FROM cities_v3 c WHERE c.country_id = ?
        AND (?::timestamptz IS NULL OR c.created_at > ?::timestamptz OR (c.created_at = ?::timestamptz AND c.id > ?))
      ORDER BY c.created_at, c.id LIMIT ?`).all(
                      countryId,
                      afterCreatedAt ?? null, afterCreatedAt ?? null, afterCreatedAt ?? null, afterId ?? null,
                      boundedLimit + 1,
                    ) as Row[];
    const hasMore = rows.length > boundedLimit;
    const pageRows = rows.slice(0, boundedLimit);
    const items = pageRows.map((row) => ({
      ...cityDto(row), districtCount: Number(row.district_count), taskCount: Number(row.task_count),
    }));
    const last = pageRows.at(-1);
    return {
      items,
      nextCursor: hasMore && last
        ? Buffer.from(JSON.stringify({ createdAt: String(last.created_at), id: String(last.id) })).toString("base64url")
        : null,
    };
  }

  async listPlanDistricts(countryId: string, cityId: string): Promise<PlanDistrictDto[]> {
    const city = await this.db.prepare("SELECT 1 FROM cities_v3 WHERE id = ? AND country_id = ?").get(cityId, countryId);
    if (!city) throw new DomainError("NOT_FOUND", "Город не найден");
    const rows = await this.db.prepare(`SELECT d.id, d.city_id, d.name, d.goal, d.description, d.deadline, d.status, d.capacity_sp, d.archetype, d.color, d.created_at,
      (SELECT COUNT(*) FROM task_sprint_participation_v1 p WHERE p.district_id = d.id) AS task_count
      FROM districts_v3 d WHERE d.city_id = ? ORDER BY d.created_at`).all(cityId) as Row[];
    return rows.map((row) => ({
      id: String(row.id), cityId: String(row.city_id), name: String(row.name), goal: String(row.goal),
      description: String(row.description), deadline: row.deadline ? String(row.deadline) : null,
      status: String(row.status) as DistrictStatus, capacitySp: Number(row.capacity_sp),
      archetype: String(row.archetype) as DistrictArchetype, color: String(row.color),
      createdAt: String(row.created_at), taskCount: Number(row.task_count),
    }));
  }

  async listPlanTasks(countryId: string, districtId: string): Promise<PlanTaskDto[]> {
    const district = await this.db.prepare(`SELECT 1 FROM districts_v3 d JOIN cities_v3 c ON c.id = d.city_id
      WHERE d.id = ? AND c.country_id = ?`).get(districtId, countryId);
    if (!district) throw new DomainError("NOT_FOUND", "Район не найден");
    const rows = await this.db.prepare(`SELECT id, task_number, city_id, district_id, work_district_id, title, work_item_type, estimate, priority, status, progress, due_at, updated_at,
      (SELECT COUNT(*) FROM task_defects_v18 defect WHERE defect.task_id = tasks_v3.id AND defect.status <> 'FIXED') AS active_defect_count
      FROM tasks_v3 WHERE work_district_id=? OR EXISTS(SELECT 1 FROM task_sprint_phases_v1 p WHERE p.task_id=tasks_v3.id AND p.district_id=?) ORDER BY created_at`).all(districtId,districtId) as Row[];
    return rows.map((row) => {
      const status = String(row.status) as TaskStatus;
      return {
        id: String(row.id), taskNumber: Number(row.task_number), cityId: String(row.city_id), districtId: String(row.district_id), title: String(row.title),
        ...(row.work_district_id!==row.district_id?{currentDistrictId:String(row.work_district_id)}:{}),
        workItemType: String(row.work_item_type) as WorkItemType,
        estimate: Number(row.estimate) as Estimate, priority: String(row.priority) as TaskPriority,
        status, progress: Number(row.progress), dueAt: row.due_at ? String(row.due_at) : null,
        stage: TASK_STAGE[status], updatedAt: String(row.updated_at), activeDefectCount: Number(row.active_defect_count),
      };
    });
  }

  private async districtsInBounds(countryId: string, bounds: Rect): Promise<DistrictDto[]> {
    const cities=await this.citiesInBounds(countryId,bounds);
    const districts=(await Promise.all(cities.map(city=>this.listDistricts(countryId,city.id,bounds)))).flat();
    return districts.flatMap(district=>{const cells=district.cells.filter(cell=>contains(bounds,cell));return cells.length?[{...district,cells}]:[];});
  }

  private async tasksInBounds(countryId: string, bounds: Rect, includeAccess = false, cityId?: string): Promise<TaskDto[]> {
    const rows=await this.db.prepare(`SELECT t.* FROM tasks_v3 t JOIN task_placements_v1 p ON p.task_id=t.id JOIN city_layouts_v1 l ON l.id=p.layout_id AND l.status='ACTIVE' JOIN city_blocks_v1 b ON b.id=p.block_id
      WHERE l.country_id=? AND b.origin_x-2<=? AND b.origin_x+b.width+2>=? AND b.origin_y-2<=? AND b.origin_y+b.height+2>=? ${cityId ? "AND l.city_id=?" : ""} ORDER BY t.task_number`).all<Row>(countryId,bounds.maxX,bounds.minX,bounds.maxY,bounds.minY,...(cityId ? [cityId] : []));
    return (await this.projectTasks(rows)).filter(task=>task.footprint.some(cell=>contains(bounds,cell))||includeAccess&&task.accessPath.some(cell=>contains(bounds,cell)));
  }

  private async featuresInBounds(countryId: string, bounds: Rect): Promise<WorldFeatureDto[]> {
    const [sites,stops] = await Promise.all([readPermanentSiteFeatures(this.db,countryId,bounds),readCityTransitStopFeatures(this.db,countryId,bounds)]);
    return [...sites,...stops];
  }

  async listWorldFeatures(countryId: string): Promise<WorldFeatureDto[]> {
    const [sites,stops] = await Promise.all([readPermanentSiteFeatures(this.db,countryId),readCityTransitStopFeatures(this.db,countryId)]);
    return [...sites,...stops];
  }


  private async projectTaskCore(row: Row): Promise<TaskCoreDto> {
    const core = row;
    const task = (await this.projectTasks([core]))[0]!;
    const accounts = taskDetailRows(row, "accounts");
    const account = (id: unknown) => {
      const value = accounts.find(item => item.id === id);
      return value ? { id: String(value.id), name: String(value.name), email: String(value.email) } : null;
    };
    // Remove deliberately omitted fields instead of publishing a partial TaskDto.
    const base = Object.fromEntries(Object.entries(task).filter(([key]) =>
      !["systemAnalysis", "architecture", "designSystem", "implementationPlan", "mergeRequests"].includes(key))) as TaskCoreDto;
    return { ...base, creator: account(core.creator_user_id), assignee: account(core.assignee_user_id), forUser: account(core.for_user_id) };
  }

  private async getTaskCore(countryId: string, taskId: string): Promise<TaskCoreDto> {
    const row = await readTaskCoreRow(this.db, countryId, taskId);
    if (!row) throw new DomainError("NOT_FOUND", "Задача не найдена");
    return this.projectTaskCore(row);
  }

  private taskCommandResult(countryId: string, task: TaskCoreDto): TaskCommandResultDto {
    return { kind: "task.command-result", version: 1, countryId, id: task.id, taskNumber: task.taskNumber,
      cityId: task.cityId, districtId: task.districtId, ...(task.currentDistrictId?{currentDistrictId:task.currentDistrictId}:{}), title: task.title, workItemType: task.workItemType,
      estimate: task.estimate, priority: task.priority, status: task.status, progress: task.progress,
      stage: task.stage, updatedAt: task.updatedAt };
  }

  async getTaskCard(countryId: string, taskId: string): Promise<TaskCardDto> {
    const row = await readTaskCardRow(this.db, countryId, taskId);
    if (!row) throw new DomainError("NOT_FOUND", "Задача не найдена");
    const documents = taskDetailRows(row, "document_metadata");
    return { ...(await this.projectTaskCore(row)), kind: "task.card", version: 1, countryId,
      counts: json<TaskCollectionCounts>(row.counts), documentMetadata: documents.slice(0, 50).map(documentMetadataDto),
      documentsNextCursor: documents.length > 50 ? collectionCursor(countryId, taskId, "documents", "asc", documents[49]!) : null };
  }

  async getTaskCollection<Collection extends TaskCollection>(countryId: string, taskId: string, collection: Collection,
    options: { cursor?: string; limit?: number; order?: CollectionOrder } = {}): Promise<TaskCollectionPageDto<Collection>> {
    const page = await readTaskCollectionRows(this.db, countryId, taskId, collection, options);
    return { kind: "task.collection-page", version: 1, countryId, taskId, collection,
      items: page.rows.map(row => collectionItemDto(collection, row, taskId)) as TaskCollectionItems[Collection][], nextCursor: page.nextCursor };
  }

  async getTaskDocument(countryId: string, taskId: string, documentId: string): Promise<TaskDocumentDto> {
    const row = await this.db.prepare(`SELECT document.* FROM task_documents_v1 document
      JOIN tasks_v3 task ON task.id=document.task_id JOIN cities_v3 city ON city.id=task.city_id
      WHERE document.id=? AND task.id=? AND city.country_id=?`).get<Row>(documentId, taskId, countryId);
    if (!row) throw new DomainError("NOT_FOUND", "Документ не найден");
    return taskDocumentDto(row);
  }

  async getTask(countryId: string, taskId: string): Promise<TaskDto> {
    const row = await readTaskDetailRow(this.db,countryId,taskId);
    if (!row) throw new DomainError("NOT_FOUND", "Задача не найдена");
    const task = (await this.projectTasks([row]))[0]!;
    task.comments = taskDetailRows(row,"comments").map((comment) => ({
      id: String(comment.id), taskId, body: String(comment.body), actor: String(comment.actor), createdAt: String(comment.created_at),
    }));
    const accounts = taskDetailRows(row,"accounts");
    const account = (userId: unknown) => {
      if (!userId) return null;
      const user = accounts.find(account=>account.id===userId);
      return user ? { id: String(user.id), email: String(user.email), name: String(user.name) } : null;
    };
    task.creator = account(row.creator_user_id);
    task.assignee = account(row.assignee_user_id);
    task.forUser = account(row.for_user_id);
    task.dependencies = taskDetailRows(row,"dependencies").map((dep) => ({
      id: String(dep.id), taskNumber: Number(dep.task_number), title: String(dep.title), status: String(dep.status) as TaskStatus,
    }));
    task.events = taskDetailRows(row,"events").map((event) => ({
      id: Number(event.id), taskId, type: String(event.event_type) as NonNullable<TaskDto["events"]>[number]["type"],
      actor: String(event.actor_label), actorUserId: event.actor_user_id ? String(event.actor_user_id) : null,
      details: json<Record<string, unknown>>(event.details_json), createdAt: String(event.created_at),
    }));
    task.defects = taskDetailRows(row,"defects").map(taskDefectDto);
    task.attachments = taskDetailRows(row,"attachments").map(attachmentDto);
    task.documents = taskDetailRows(row,"documents").map(taskDocumentDto);
    task.checklist = taskDetailRows(row,"checklist").map(taskChecklistItemDto);
    return task;
  }

  async listTaskPage(countryId: string, options: TaskListFilters = {}): Promise<TaskListPageDto> {
    const page = await readTaskListPageRows(this.db, countryId, options);
    const projected = await this.projectTaskSearchRows(page.rows);
    return { kind: "task.list-page", version: 1, countryId,
      items: projected.map((task, index) => ({ ...task, estimate: Number(page.rows[index]!.estimate) as Estimate,
        ...(page.rows[index]!.sprint_outcome?{sprintOutcome:page.rows[index]!.sprint_outcome as "OPEN"|"CARRIED"|"COMPLETED",sprintProgress:Number(page.rows[index]!.sprint_progress)}:{}),
        priority: String(page.rows[index]!.priority) as TaskPriority, updatedAt: String(page.rows[index]!.updated_at) })), nextCursor: page.nextCursor };
  }

  async searchTasks(countryId: string, query: string, limit = 10): Promise<TaskSearchResultDto[]> {
    const text = query.trim();
    if (text.length === 0) return [];
    const bounded = Math.max(1, Math.min(25, limit));
    const rows = /^\d{1,9}$/.test(text)
      ? await this.db.prepare(`SELECT t.id, t.task_number, t.title, t.work_item_type, t.status, t.progress, t.city_id, t.district_id, t.work_district_id,
          city.name AS city_name, city.center_x AS city_center_x, city.center_y AS city_center_y, city.bounds_json AS city_bounds_json,
          district.name AS district_name
          FROM tasks_v3 t JOIN cities_v3 city ON city.id = t.city_id JOIN districts_v3 district ON district.id = t.district_id
          WHERE city.country_id = ? AND t.task_number = ?`).all(countryId, Number(text)) as Row[]
      : await this.db.prepare(`SELECT t.id, t.task_number, t.title, t.work_item_type, t.status, t.progress, t.city_id, t.district_id, t.work_district_id,
          city.name AS city_name, city.center_x AS city_center_x, city.center_y AS city_center_y, city.bounds_json AS city_bounds_json,
          district.name AS district_name
          FROM tasks_v3 t JOIN cities_v3 city ON city.id = t.city_id JOIN districts_v3 district ON district.id = t.district_id
          WHERE city.country_id = ? AND t.title ILIKE ? ESCAPE '\\'
          ORDER BY t.updated_at DESC LIMIT ?`).all(countryId, `%${text.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_")}%`, bounded) as Row[];
    return this.projectTaskSearchRows(rows);
  }

  async resolveTask(userId: string, input: { id: string } | { number: number; countryId: string }): Promise<TaskResolutionDto> {
    const byId = "id" in input;
    const row = await this.db.prepare(`SELECT t.id,t.task_number,t.title,t.work_item_type,t.status,t.progress,t.city_id,t.district_id,t.work_district_id,
      city.country_id,city.name AS city_name,city.center_x AS city_center_x,city.center_y AS city_center_y,
      city.bounds_json AS city_bounds_json,district.name AS district_name
      FROM tasks_v3 t JOIN cities_v3 city ON city.id=t.city_id
      JOIN districts_v3 district ON district.id=t.district_id
      JOIN country_members membership ON membership.country_id=city.country_id AND membership.user_id=?
      WHERE ${byId ? "t.id=?" : "city.country_id=? AND t.task_number=?"}`)
      .get<Row>(userId, ...("id" in input ? [input.id] : [input.countryId, input.number]));
    if (!row) throw new DomainError("NOT_FOUND", "Задача не найдена");
    return { ...(await this.projectTaskSearchRows([row]))[0]!, countryId: String(row.country_id) };
  }

  private async projectTaskSearchRows(rows: Row[]): Promise<TaskSearchResultDto[]> {
    const projected = await readTaskBlockGeometry(this.db, rows.map(row => ({ id: String(row.id), cityId: String(row.city_id) })));
    return rows.map((row) => {
      const status = String(row.status) as TaskStatus;
      return {
        id: String(row.id), taskNumber: Number(row.task_number), title: String(row.title),
        workItemType: String(row.work_item_type ?? "TASK") as WorkItemType,
        status, progress: Number(row.progress), stage: TASK_STAGE[status],
        cityId: String(row.city_id), cityName: String(row.city_name),
        cityCenter: { x: Number(row.city_center_x), y: Number(row.city_center_y) },
        cityBounds: json<Rect>(row.city_bounds_json),
        districtId: String(row.district_id), districtName: String(row.district_name),
        ...(row.work_district_id && row.work_district_id!==row.district_id?{currentDistrictId:String(row.work_district_id)}:{}),
        origin: (() => {
          const origin = projected.get(String(row.id));
          if (!origin) throw new DomainError("WORLD_REGENERATION_REQUIRED", "Для задачи отсутствует активный участок");
          return origin.origin;
        })(),
      };
    });
  }

  async addTaskLink(countryId: string, input: {
    taskId: string; url: string; title?: string; actor?: string; actorUserId?: string; idempotencyKey: string;
  }): Promise<TaskDto> {
    return this.mutate(countryId, "task.link.add.v1", input.idempotencyKey, input, async () => {
      const task = await this.getTask(countryId, input.taskId);
      const url = normalizeLinkUrl(input.url);
      if (task.mergeRequests.some((link) => link.url === url)) throw new DomainError("CONFLICT", "Такая ссылка уже добавлена к задаче");
      const entry: TaskLinkDto = {
        url,
        title: input.title?.trim().slice(0, 200) || url,
        actor: input.actor ?? "MCP",
        addedAt: now(),
      };
      await this.db.prepare("UPDATE tasks_v3 SET merge_requests_json = ? , updated_at = ? WHERE id = ?")
        .run(JSON.stringify([...task.mergeRequests, entry]), entry.addedAt, task.id);
      await this.recordTaskEvent(task.id, "LINK_ADDED", input.actor ?? "MCP", input.actorUserId, { url }, entry.addedAt);
      const data = await this.getTask(countryId, task.id);
      return { data, eventType: "task.fields_updated", eventPayload: { taskId: task.id, districtId: task.districtId, changedFields: ["mergeRequests"], affectedBounds: boundsOf(task.footprint) } };
    });
  }

  async removeTaskLink(countryId: string, input: {
    taskId: string; url: string; actor?: string; actorUserId?: string; idempotencyKey: string;
  }): Promise<TaskDto> {
    return this.mutate(countryId, "task.link.remove.v1", input.idempotencyKey, input, async () => {
      const task = await this.getTask(countryId, input.taskId);
      const url = normalizeLinkUrl(input.url);
      const remaining = task.mergeRequests.filter((link) => link.url !== url);
      if (remaining.length === task.mergeRequests.length) throw new DomainError("NOT_FOUND", "Такой ссылки у задачи нет");
      const updatedAt = now();
      await this.db.prepare("UPDATE tasks_v3 SET merge_requests_json = ?, updated_at = ? WHERE id = ?")
        .run(JSON.stringify(remaining), updatedAt, task.id);
      await this.recordTaskEvent(task.id, "LINK_REMOVED", input.actor ?? "MCP", input.actorUserId, { url }, updatedAt);
      const data = await this.getTask(countryId, task.id);
      return { data, eventType: "task.fields_updated", eventPayload: { taskId: task.id, districtId: task.districtId, changedFields: ["mergeRequests"], affectedBounds: boundsOf(task.footprint) } };
    });
  }

  async addTaskAttachment(countryId: string, input: {
    taskId: string; fileName: string; mimeType?: string; content: Buffer; actor?: string; actorUserId?: string; idempotencyKey: string;
  }): Promise<TaskAttachmentDto> {
    const fileName = sanitizeFileName(input.fileName);
    if (input.content.length === 0) throw new DomainError("INVALID_INPUT", "Файл пустой");
    if (input.content.length > config.maxAttachmentBytes) {
      throw new DomainError("INVALID_INPUT", `Файл больше допустимых ${Math.floor(config.maxAttachmentBytes / 1024 / 1024)} МБ`);
    }
    const legacyPayload = { ...input, content: undefined, fileName, sizeBytes: input.content.length };
    const payload = { ...legacyPayload, contentSha256: createHash("sha256").update(input.content).digest("hex") };
    // Old receipts compared only filename/metadata/length. Upgrade an identical
    // retry only after proving the bytes against its existing country-scoped
    // file; never silently accept a different same-size file or create a copy.
    const legacyHash = stableHash(legacyPayload);
    const receipt = await this.db.prepare("SELECT request_hash FROM idempotency WHERE country_id=? AND operation='task.attachment.add.v1' AND idempotency_key=?")
      .get<{ request_hash: string }>(countryId, input.idempotencyKey);
    if (receipt?.request_hash === legacyHash) await transaction(this.db, async () => {
      await this.db.prepare("SELECT id FROM countries WHERE id=? FOR UPDATE").get(countryId);
      const current = await this.db.prepare("SELECT request_hash,response_json FROM idempotency WHERE country_id=? AND operation='task.attachment.add.v1' AND idempotency_key=?")
        .get<{ request_hash: string; response_json: unknown }>(countryId, input.idempotencyKey);
      if (current?.request_hash !== legacyHash) return;
      const attachment = json<TaskAttachmentDto>(current.response_json);
      let existingBytes: Buffer;
      try { existingBytes = await readFile((await this.getTaskAttachment(countryId, attachment.id)).absolutePath); }
      catch { throw new DomainError("CONFLICT", "Старое вложение недоступно для проверки повторного запроса"); }
      if (createHash("sha256").update(existingBytes).digest("hex") !== payload.contentSha256) {
        throw new DomainError("CONFLICT", "Этот idempotencyKey уже использован с другим содержимым файла");
      }
      await this.db.prepare("UPDATE idempotency SET request_hash=? WHERE country_id=? AND operation='task.attachment.add.v1' AND idempotency_key=?")
        .run(stableHash(payload), countryId, input.idempotencyKey);
    });
    return this.mutate(countryId, "task.attachment.add.v1", input.idempotencyKey, payload, async () => {
      const task = await this.getTaskCore(countryId, input.taskId);
      const id = randomUUID();
      const createdAt = now();
      const relative = join(countryId, task.id, `${id}-${fileName}`);
      const absolute = join(this.uploadDir, relative);
      await mkdir(join(this.uploadDir, countryId, task.id), { recursive: true });
      onTransactionRollback(() => { void unlink(absolute).catch(() => undefined); });
      await writeFile(absolute, input.content);
      await this.db.prepare(`INSERT INTO task_attachments_v1
        (id, task_id, country_id, file_name, mime_type, size_bytes, storage_path, actor, actor_user_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        id, task.id, countryId, fileName, (input.mimeType?.trim() || "application/octet-stream").slice(0, 120),
        input.content.length, relative, input.actor ?? "MCP", input.actorUserId ?? null, createdAt,
      );
      await this.recordTaskEvent(task.id, "ATTACHMENT_ADDED", input.actor ?? "MCP", input.actorUserId, { fileName, sizeBytes: input.content.length }, createdAt);
      const row = await this.db.prepare("SELECT * FROM task_attachments_v1 WHERE id = ?").get(id) as Row;
      return { data: attachmentDto(row), eventType: "task.fields_updated", eventPayload: { taskId: task.id, districtId: task.districtId, changedFields: ["attachments"], affectedBounds: boundsOf(task.footprint) } };
    });
  }

  /** Attachment row plus its absolute file location, country-checked. */
  async getTaskAttachment(countryId: string, attachmentId: string): Promise<{ attachment: TaskAttachmentDto; absolutePath: string }> {
    const row = await this.db.prepare("SELECT * FROM task_attachments_v1 WHERE id = ? AND country_id = ?").get(attachmentId, countryId) as Row | undefined;
    if (!row) throw new DomainError("NOT_FOUND", "Файл не найден");
    return { attachment: attachmentDto(row), absolutePath: join(this.uploadDir, String(row.storage_path)) };
  }

  async deleteTaskAttachment(countryId: string, input: { attachmentId: string; idempotencyKey: string }): Promise<{ ok: true }> {
    return this.mutate(countryId, "task.attachment.delete.v1", input.idempotencyKey, input, async () => {
      const row = await this.db.prepare("SELECT * FROM task_attachments_v1 WHERE id = ? AND country_id = ?").get(input.attachmentId, countryId) as Row | undefined;
      if (!row) throw new DomainError("NOT_FOUND", "Файл не найден");
      await this.db.prepare("DELETE FROM task_attachments_v1 WHERE id = ?").run(input.attachmentId);
      onTransactionCommit(() => { void unlink(join(this.uploadDir, String(row.storage_path))).catch(() => undefined); });
      return { data: { ok: true as const }, eventType: "task.fields_updated", eventPayload: { taskId: String(row.task_id), changedFields: ["attachments"] } };
    });
  }

  private async scheduleAttachmentCleanup(countryId: string, kind: "task" | "district" | "city", id: string): Promise<void> {
    const column = { task: "t.id", district: "t.district_id", city: "t.city_id" }[kind];
    const files = await this.db.prepare(`SELECT a.storage_path FROM task_attachments_v1 a
      JOIN tasks_v3 t ON t.id=a.task_id WHERE a.country_id=? AND ${column}=?`).all<{ storage_path: string }>(countryId, id);
    onTransactionCommit(() => {
      for (const file of files) void unlink(join(this.uploadDir, file.storage_path)).catch(() => undefined);
    });
  }

  async upsertTaskDocument(countryId: string, input: {
    taskId: string; fileName: string; title?: string; content: string; actor?: string; actorUserId?: string; idempotencyKey: string;
  }): Promise<TaskDocumentDto> {
    const fileName = markdownFileName(input.fileName);
    const standard = DEFAULT_TASK_DOCUMENTS.find((document) => document.fileName === fileName);
    const title = (input.title ?? standard?.title ?? "").trim();
    if (title.length < 2 || title.length > 100) throw new DomainError("INVALID_INPUT", "Название документа должно содержать от 2 до 100 символов");
    if (input.content.length > 64_000) throw new DomainError("INVALID_INPUT", "Markdown-документ не должен превышать 64 000 символов");
    return this.mutate(countryId, "task.document.upsert.v1", input.idempotencyKey, { ...input, fileName }, async () => {
      const task = await this.getTaskCore(countryId, input.taskId);
      const current = await this.db.prepare("SELECT id FROM task_documents_v1 WHERE task_id=? AND file_name=?").get<{ id: string }>(task.id, fileName);
      const timestamp = now();
      const id = current?.id ?? randomUUID();
      const position = standard?.position ?? Math.max(4, Number((await this.db.prepare("SELECT COALESCE(MAX(position)+1,4) AS position FROM task_documents_v1 WHERE task_id=?")
        .get<{ position: number }>(task.id))!.position));
      await this.db.prepare(`INSERT INTO task_documents_v1
        (id, task_id, file_name, title, content, is_default, position, actor, actor_user_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (task_id, file_name) DO UPDATE SET title = EXCLUDED.title, content = EXCLUDED.content,
          actor = EXCLUDED.actor, actor_user_id = EXCLUDED.actor_user_id, updated_at = EXCLUDED.updated_at`).run(
        id, task.id, fileName, standard?.title ?? title, input.content, Boolean(standard), position,
        input.actor ?? "MCP", input.actorUserId ?? null, timestamp, timestamp,
      );
      if (standard) {
        await this.db.prepare(`UPDATE tasks_v3 SET ${standard.legacyField} = ?, updated_at = ? WHERE id = ?`).run(input.content, timestamp, task.id);
      }
      await this.recordTaskEvent(task.id, "DOCUMENT_UPDATED", input.actor ?? "MCP", input.actorUserId, { documentId: id, fileName }, timestamp);
      const row = await this.db.prepare("SELECT * FROM task_documents_v1 WHERE id = ?").get(id) as Row;
      return { data: taskDocumentDto(row), eventType: "task.fields_updated", eventPayload: { taskId: task.id, districtId: task.districtId, changedFields: ["documents"], affectedBounds: boundsOf(task.footprint) } };
    });
  }

  async deleteTaskDocument(countryId: string, input: {
    taskId: string; documentId: string; actor?: string; actorUserId?: string; idempotencyKey: string;
  }): Promise<{ ok: true }> {
    return this.mutate(countryId, "task.document.delete.v1", input.idempotencyKey, input, async () => {
      const task = await this.getTaskCore(countryId, input.taskId);
      const row = await this.db.prepare("SELECT * FROM task_documents_v1 WHERE task_id=? AND id=?").get<Row>(task.id, input.documentId);
      const document = row ? taskDocumentDto(row) : undefined;
      if (!document) throw new DomainError("NOT_FOUND", "Документ задачи не найден");
      if (document.isDefault) throw new DomainError("DEFAULT_DOCUMENT", "Стандартный документ нельзя удалить; очистите его содержимое");
      await this.db.prepare("DELETE FROM task_documents_v1 WHERE id = ?").run(document.id);
      const timestamp = now();
      await this.recordTaskEvent(task.id, "DOCUMENT_DELETED", input.actor ?? "MCP", input.actorUserId, { documentId: document.id, fileName: document.fileName }, timestamp);
      return { data: { ok: true as const }, eventType: "task.fields_updated", eventPayload: { taskId: task.id, districtId: task.districtId, changedFields: ["documents"], affectedBounds: boundsOf(task.footprint) } };
    });
  }

  async replaceTaskChecklist(countryId: string, input: {
    taskId: string; items: Array<{ title: string; done?: boolean }>; actor?: string; actorUserId?: string; idempotencyKey: string;
  }): Promise<TaskChecklistItemDto[]> {
    if (input.items.length > 50) throw new DomainError("INVALID_INPUT", "В чек-листе может быть не более 50 пунктов");
    const items = input.items.map((item) => ({ title: item.title.trim(), done: item.done ?? false }));
    if (items.some((item) => item.title.length < 1 || item.title.length > 240)) {
      throw new DomainError("INVALID_INPUT", "Пункт чек-листа должен содержать от 1 до 240 символов");
    }
    const normalized = items.map((item) => item.title.toLocaleLowerCase("ru-RU"));
    if (new Set(normalized).size !== normalized.length) throw new DomainError("INVALID_INPUT", "Пункты чек-листа не должны повторяться");
    return this.mutate(countryId, "task.checklist.replace.v1", input.idempotencyKey, { ...input, items }, async () => {
      const task = await this.getTaskCore(countryId, input.taskId);
      const before = (await this.db.prepare("SELECT id,title,done,position FROM task_checklist_items_v1 WHERE task_id=? ORDER BY position,id").all<Row>(task.id))
        .map(row => ({ id: String(row.id), title: String(row.title), done: Boolean(row.done), position: Number(row.position) }));
      await this.db.prepare("DELETE FROM task_checklist_items_v1 WHERE task_id = ?").run(task.id);
      const timestamp = now();
      const result: TaskChecklistItemDto[] = [];
      for (const [position, item] of items.entries()) {
        const id = randomUUID();
        await this.db.prepare(`INSERT INTO task_checklist_items_v1
          (id, task_id, title, done, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
          .run(id, task.id, item.title, item.done, position, timestamp, timestamp);
        result.push({ id, taskId: task.id, title: item.title, done: item.done, position, createdAt: timestamp, updatedAt: timestamp });
      }
      await this.recordTaskEvent(task.id, "CHECKLIST_REPLACED", input.actor ?? "MCP", input.actorUserId, {
        before,
        after: result.map(({ id, title, done, position }) => ({ id, title, done, position })),
      }, timestamp);
      return { data: result, eventType: "task.fields_updated", eventPayload: { taskId: task.id, districtId: task.districtId, changedFields: ["checklist"], affectedBounds: boundsOf(task.footprint) } };
    });
  }

  async updateTaskChecklistItem(countryId: string, input: {
    taskId: string; itemId: string; title?: string; done?: boolean; actor?: string; actorUserId?: string; idempotencyKey: string;
  }): Promise<TaskChecklistItemDto> {
    if (input.title === undefined && input.done === undefined) throw new DomainError("INVALID_INPUT", "Передайте новое название или состояние пункта");
    const title = input.title?.trim();
    if (title !== undefined && (title.length < 1 || title.length > 240)) throw new DomainError("INVALID_INPUT", "Пункт чек-листа должен содержать от 1 до 240 символов");
    return this.mutate(countryId, "task.checklist.item.update.v1", input.idempotencyKey, input, async () => {
      const task = await this.getTaskCore(countryId, input.taskId);
      const checklist = (await this.db.prepare("SELECT * FROM task_checklist_items_v1 WHERE task_id=? ORDER BY position,id").all<Row>(task.id)).map(taskChecklistItemDto);
      const current = checklist.find((item) => item.id === input.itemId);
      if (!current) throw new DomainError("NOT_FOUND", "Пункт чек-листа не найден");
      if (title !== undefined && checklist.some((item) => item.id !== current.id && item.title.toLocaleLowerCase("ru-RU") === title.toLocaleLowerCase("ru-RU"))) {
        throw new DomainError("INVALID_INPUT", "Пункты чек-листа не должны повторяться");
      }
      const timestamp = now();
      await this.db.prepare("UPDATE task_checklist_items_v1 SET title = ?, done = ?, updated_at = ? WHERE id = ?")
        .run(title ?? current.title, input.done ?? current.done, timestamp, current.id);
      await this.recordTaskEvent(task.id, "CHECKLIST_ITEM_UPDATED", input.actor ?? "MCP", input.actorUserId, {
        itemId: current.id,
        before: { title: current.title, done: current.done },
        after: { title: title ?? current.title, done: input.done ?? current.done },
      }, timestamp);
      const row = await this.db.prepare("SELECT * FROM task_checklist_items_v1 WHERE id = ?").get(current.id) as Row;
      return { data: taskChecklistItemDto(row), eventType: "task.fields_updated", eventPayload: { taskId: task.id, districtId: task.districtId, changedFields: ["checklist"], affectedBounds: boundsOf(task.footprint) } };
    });
  }

  private async recordTaskEvent(taskId: string, type: NonNullable<TaskDto["events"]>[number]["type"], actor: string, actorUserId: string | undefined, details: Record<string, unknown>, createdAt = now()): Promise<void> {
    await this.db.prepare(`INSERT INTO task_events_v7 (task_id, actor_user_id, actor_label, event_type, details_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?)`).run(taskId, actorUserId ?? null, actor, type, JSON.stringify(details), createdAt);
  }
  private async nextCityCenter(countryId: string, seed: number, existingCities?: CityDto[], terrainProfile?: BootstrapDto["worldManifest"]["terrainProfile"]): Promise<Cell> {
    await freezeMissingCountryRailways(this.db,countryId);
    await freezeMissingCountryTransitStops(this.db,countryId);
    const cities = existingCities ?? await this.listCities(countryId);
    if (cities.length >= 100) throw new DomainError("CAPACITY_EXCEEDED", "В стране уже 100 городов. Создайте другую страну для дальнейшего расширения.");
    const historical = await permanentSiteBounds(this.db,countryId,true);
    const roads = intercityRoadCorridors((await readCountryRoads(this.db, countryId))?.plan.routes ?? []);
    const site = findCompactCitySite(seed, [...cities.map(city => city.bounds),...historical], [...roads,...await countryRailwayReservations(this.db,countryId),...await countryPortReservations(this.db,countryId),...await countryAirportReservations(this.db,countryId),...await countryTransitStopReservations(this.db,countryId,'ROAD')], terrainProfile);
    if (site) return site;
    throw new DomainError("PLACEMENT_UNAVAILABLE","Не удалось найти сухую площадку для квартальной сетки города");
  }



  async createCity(countryId: string, input: {
    name: string; description?: string; goal?: string; acceptanceCriteria?: string; deadline?: string;
    morphology?: CityMorphology; idempotencyKey: string;
  }): Promise<CityDto> {
    const name=input.name.trim();
    if(name.length<2||name.length>100) throw new DomainError("INVALID_INPUT","Название города должно содержать от 2 до 100 символов");
    if(this.generationDispatcher) return this.rehydrateGenerationResult(countryId,"city.create",await this.generationDispatcher.execute<CityDto>(countryId,"city.create",input.idempotencyKey,input));
    return this.mutate(countryId,"city.create.v3",input.idempotencyKey,input,async()=>{
      const country=await this.countryRow(countryId);
      const center=await this.nextCityCenter(countryId,Number(country.seed),undefined,parseWorldTerrainProfile(country.terrain_profile_json));
      const id=randomUUID(),createdAt=now();
      const bounds={minX:center.x-4,minY:center.y-4,maxX:center.x+36,maxY:center.y+36};
      await this.db.prepare("INSERT INTO cities_v3(id,country_id,name,description,goal,acceptance_criteria,deadline,status,center_x,center_y,bounds_json,style_id,morphology,created_at) VALUES(?,?,?,?,?,?,?,'ACTIVE',?,?,?,'compact-cartoon',?,?)")
        .run(id,countryId,name,input.description?.trim().slice(0,8000)??"",input.goal?.trim().slice(0,4000)??"",input.acceptanceCriteria?.trim().slice(0,8000)??"",input.deadline??null,center.x,center.y,JSON.stringify(bounds),input.morphology??"BALANCED",createdAt);
      const layout=await this.synchronizeBlocks(countryId,id);
      const data=(await this.listCities(countryId)).find(city=>city.id===id)!;
      return {data,eventType:"city.created",eventPayload:{cityId:id,center,affectedBounds:layout.bounds}};
    });
  }

  async renameCity(countryId: string, input: { cityId: string; name: string; idempotencyKey: string }): Promise<CityDto> {
    const name = input.name.trim();
    if (name.length < 2 || name.length > 100) throw new DomainError("INVALID_INPUT", "Название города должно содержать от 2 до 100 символов");
    return await this.mutate(countryId, "city.rename.v1", input.idempotencyKey, input, async () => {
                      const row = await this.db.prepare("SELECT * FROM cities_v3 WHERE id = ? AND country_id = ?").get(input.cityId, countryId) as Row | undefined;
                      if (!row) throw new DomainError("NOT_FOUND", "Город не найден");
                      await this.db.prepare("UPDATE cities_v3 SET name = ? WHERE id = ?").run(name, input.cityId);
                      const data = cityDto({ ...row, name });
                      return {
                        data,
                        eventType: "city.renamed",
                        eventPayload: { cityId: input.cityId, name, affectedBounds: await this.cityPresentationBounds(countryId, data) },
                      };
                    });
  }

  private async cityPresentationBounds(_countryId: string, city: CityDto): Promise<Rect> { return city.bounds; }

  async updateCity(countryId: string, input: {
    cityId: string; name?: string; description?: string; goal?: string; acceptanceCriteria?: string;
    deadline?: string | null; idempotencyKey: string;
  }): Promise<CityDto> {
    return this.mutate(countryId, "city.update.v18", input.idempotencyKey, input, async () => {
      const row = await this.db.prepare("SELECT * FROM cities_v3 WHERE id = ? AND country_id = ?").get(input.cityId, countryId) as Row | undefined;
      if (!row) throw new DomainError("NOT_FOUND", "Город не найден");
      const current = cityDto(row);
      const name = input.name === undefined ? current.name : input.name.trim();
      if (name.length < 2 || name.length > 100) throw new DomainError("INVALID_INPUT", "Название города должно содержать от 2 до 100 символов");
      await this.db.prepare(`UPDATE cities_v3 SET name = ?, description = ?, goal = ?, acceptance_criteria = ?, deadline = ? WHERE id = ?`).run(
        name,
        input.description === undefined ? current.description : input.description.trim().slice(0, 8000),
        input.goal === undefined ? current.goal : input.goal.trim().slice(0, 4000),
        input.acceptanceCriteria === undefined ? current.acceptanceCriteria : input.acceptanceCriteria.trim().slice(0, 8000),
        input.deadline === undefined ? current.deadline : input.deadline,
        input.cityId,
      );
      const updated = await this.db.prepare("SELECT * FROM cities_v3 WHERE id = ?").get(input.cityId) as Row;
      const data = cityDto(updated);
      return {
        data,
        eventType: "city.updated",
        eventPayload: { cityId: data.id, affectedBounds: await this.cityPresentationBounds(countryId, data) },
      };
    });
  }

  async deleteCity(countryId: string, input: { cityId: string; confirmName: string; idempotencyKey: string }): Promise<{ deleted: true; cityId: string; name: string; districtsDeleted: number; tasksDeleted: number; roadsDeleted: number }> {
    if (this.generationDispatcher) return this.generationDispatcher.execute(countryId, "city.delete", input.idempotencyKey, input);
    return await this.mutate(countryId, "city.delete.v1", input.idempotencyKey, input, async () => {
                      const row = await this.db.prepare("SELECT * FROM cities_v3 WHERE id = ? AND country_id = ?").get(input.cityId, countryId) as Row | undefined;
                      if (!row) throw new DomainError("NOT_FOUND", "Город не найден");
                      const city = cityDto(row);
                      if (input.confirmName.trim() !== city.name) throw new DomainError("CONFIRMATION_MISMATCH", "Для удаления укажите точное текущее название города");
                      const counts = await this.db.prepare(`SELECT
                        (SELECT COUNT(*) FROM districts_v3 WHERE city_id = ?) AS districts,
                        (SELECT COUNT(*) FROM tasks_v3 WHERE city_id = ?) AS tasks`).get(city.id, city.id) as Row;
                      const layout = await this.activeLayout(city.id);
                      const roadsDeleted = layout ? rasterizeBlockRoads(layout.roadNetwork).length : 0;
                      const tasks = await this.db.prepare(`SELECT p.layout_id,p.block_id,p.slot_key,
                        jsonb_build_object('taskNumber',t.task_number,'title',t.title,'buildingFamily',t.building_type,'lastStage',p.construction_stage) AS snapshot
                        FROM tasks_v3 t JOIN task_placements_v1 p ON p.task_id=t.id
                        JOIN city_layouts_v1 l ON l.id=p.layout_id AND l.status='ACTIVE' WHERE t.city_id=?`).all<Row>(city.id);
                      await this.scheduleAttachmentCleanup(countryId, "city", city.id);
                      await this.db.prepare("SELECT set_config('tasktopia.continuation_delete',?,true)").get(`city:${city.id}`);
                      await this.db.prepare("DELETE FROM tasks_v3 WHERE city_id=?").run(city.id);
                      for (const p of tasks) await this.db.prepare(`INSERT INTO site_markers_v1
                        (id,layout_id,block_id,slot_key,kind,snapshot_json,asset_variant,created_at,updated_at)
                        VALUES(?,?,?,?,'RUINED',?::jsonb,'compact-rubble',?,?)`)
                        .run(randomUUID(),p.layout_id,p.block_id,p.slot_key,JSON.stringify(p.snapshot),now(),now());
                      await freezePermanentSiteGeometry(this.db,countryId);
                      // Product children and the semantic layout are scoped to this city.
                      await this.db.prepare("DELETE FROM cities_v3 WHERE id = ?").run(city.id);
                      await synchronizeCountryRoads(this.db, countryId);
                      this.blockLayouts.delete(city.id);
                      const data = {
                        deleted: true as const, cityId: city.id, name: city.name,
                        districtsDeleted: Number(counts.districts), tasksDeleted: Number(counts.tasks), roadsDeleted,
                      };
                      return { data, eventType: "city.deleted", eventPayload: { ...data, affectedBounds: city.bounds } };
                    });
  }

  async createDistrict(countryId: string, input: {
    cityId: string; name: string; goal?: string; description?: string; deadline?: string; capacitySp?: number;
    activate?: boolean; archetype?: DistrictArchetype; idempotencyKey: string;
  }): Promise<DistrictDto> {
    const name=input.name.trim();
    if(name.length<2||name.length>100) throw new DomainError("INVALID_INPUT","Название района должно содержать от 2 до 100 символов");
    if(this.generationDispatcher) return this.rehydrateGenerationResult(countryId,"district.create",await this.generationDispatcher.execute<DistrictDto>(countryId,"district.create",input.idempotencyKey,input));
    return this.mutate(countryId,"district.create.v3",input.idempotencyKey,input,async()=>{
      const row=await this.db.prepare("SELECT * FROM cities_v3 WHERE id=? AND country_id=?").get(input.cityId,countryId) as Row|undefined;
      if(!row) throw new DomainError("NOT_FOUND","Город не найден");
      const city=cityDto(row),existing=await this.listDistricts(countryId,input.cityId);
      if(input.activate && existing.some(d=>d.status==="ACTIVE")) throw new DomainError("CONFLICT","У города уже есть активный район");
      const archetype=chooseDistrictArchetype({requested:input.archetype,name,goal:input.goal??"",morphology:city.morphology,existing,variation:hashCoordinate(Number((await this.countryRow(countryId)).seed),city.center.x,city.center.y,existing.length)});
      const id=randomUUID();
      await this.db.prepare("INSERT INTO districts_v3(id,city_id,name,goal,description,deadline,status,capacity_sp,growth_direction,archetype,color,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
        .run(id,city.id,name,input.goal?.trim().slice(0,4000)??"",input.description?.trim().slice(0,8000)??"",input.deadline??null,input.activate?"ACTIVE":"PLANNED",Math.max(1,Math.round(input.capacitySp??14)),"S",archetype,SPRINT_COLORS[existing.length%SPRINT_COLORS.length],now());
      const layout=await this.synchronizeBlocks(countryId,city.id);
      const data=(await this.listDistricts(countryId,city.id)).find(d=>d.id===id)!;
      return {data,eventType:"district.created",eventPayload:{districtId:id,cityId:city.id,affectedBounds:layout.bounds}};
    });
  }

  async renameDistrict(countryId: string, input: { districtId: string; name: string; idempotencyKey: string }): Promise<DistrictDto> {
    const name = input.name.trim();
    if (name.length < 2 || name.length > 100) throw new DomainError("INVALID_INPUT", "Название района должно содержать от 2 до 100 символов");
    return await this.mutate(countryId, "district.rename.v1", input.idempotencyKey, input, async () => {
                      const row = await this.db.prepare(`SELECT d.* FROM districts_v3 d JOIN cities_v3 c ON c.id = d.city_id
                        WHERE d.id = ? AND c.country_id = ?`).get(input.districtId, countryId) as Row | undefined;
                      if (!row) throw new DomainError("NOT_FOUND", "Район не найден");
                      await this.db.prepare("UPDATE districts_v3 SET name = ? WHERE id = ?").run(name, input.districtId);
                      const data = (await this.listDistricts(countryId,String(row.city_id))).find(d=>d.id===input.districtId)!;
                      return { data, eventType: "district.renamed", eventPayload: { districtId: input.districtId, cityId: data.cityId, name, affectedBounds: json<Rect>(row.spatial_bounds_json) } };
                    });
  }

  async updateDistrict(countryId: string, input: {
    districtId: string; name?: string; goal?: string; description?: string; deadline?: string | null;
    capacitySp?: number; idempotencyKey: string;
  }): Promise<DistrictDto> {
    return this.mutate(countryId, "district.update.v18", input.idempotencyKey, input, async () => {
      const row = await this.db.prepare(`SELECT d.* FROM districts_v3 d JOIN cities_v3 c ON c.id = d.city_id
        WHERE d.id = ? AND c.country_id = ?`).get(input.districtId, countryId) as Row | undefined;
      if (!row) throw new DomainError("NOT_FOUND", "Район не найден");
      const current = districtDto(row);
      const name = input.name === undefined ? current.name : input.name.trim();
      if (name.length < 2 || name.length > 100) throw new DomainError("INVALID_INPUT", "Название района должно содержать от 2 до 100 символов");
      const capacitySp = input.capacitySp === undefined ? current.capacitySp : Math.max(1, Math.round(input.capacitySp));
      await this.db.prepare(`UPDATE districts_v3 SET name = ?, goal = ?, description = ?, deadline = ?, capacity_sp = ? WHERE id = ?`).run(
        name, input.goal === undefined ? current.goal : input.goal.trim().slice(0, 4000),
        input.description === undefined ? current.description : input.description.trim().slice(0, 8000),
        input.deadline === undefined ? current.deadline : input.deadline, capacitySp, input.districtId,
      );
      const updated = await this.db.prepare("SELECT * FROM districts_v3 WHERE id = ?").get(input.districtId) as Row;
      const data = (await this.listDistricts(countryId,String(updated.city_id))).find(d=>d.id===input.districtId)!;
      return { data, eventType: "district.updated", eventPayload: { districtId: data.id, cityId: data.cityId, affectedBounds: json<Rect>(row.spatial_bounds_json) } };
    });
  }

  async deleteDistrict(countryId: string, input: { districtId: string; confirmName: string; idempotencyKey: string }): Promise<{ deleted: true; districtId: string; cityId: string; name: string; tasksDeleted: number; activatedDistrictId: string | null }> {
    if (this.generationDispatcher) return this.generationDispatcher.execute(countryId, "district.delete", input.idempotencyKey, input);
    return this.mutate(countryId,"district.delete.v1",input.idempotencyKey,input,async()=>{
      const district=(await this.listDistricts(countryId)).find(d=>d.id===input.districtId);
      if(!district) throw new DomainError("NOT_FOUND","Район не найден");
      if(input.confirmName.trim()!==district.name) throw new DomainError("CONFIRMATION_MISMATCH","Для удаления укажите точное название района");
      if(await this.db.prepare(`SELECT 1 FROM task_sprint_phases_v1 p JOIN tasks_v3 t ON t.id=p.task_id
        WHERE p.district_id=? AND t.district_id<>? LIMIT 1`).get(district.id,district.id)
        || await this.db.prepare("SELECT 1 FROM tasks_v3 WHERE district_id=? AND work_district_id<>district_id LIMIT 1").get(district.id))
        throw new DomainError("DISTRICT_HAS_CONTINUATIONS","Район связан с задачами других спринтов; удаление уничтожило бы их историю");
      const count=await this.db.prepare("SELECT count(*) AS count FROM tasks_v3 WHERE district_id=?").get<{count:string}>(district.id);
      const markers=await this.db.prepare(`SELECT p.layout_id,p.block_id,p.slot_key,
        jsonb_build_object('taskId',t.id,'taskNumber',t.task_number,'title',t.title,'buildingFamily',t.building_type,'lastStage',p.construction_stage) AS snapshot
        FROM tasks_v3 t JOIN task_placements_v1 p ON p.task_id=t.id
        JOIN city_layouts_v1 l ON l.id=p.layout_id AND l.status='ACTIVE' WHERE t.district_id=?`).all(district.id);
      await this.scheduleAttachmentCleanup(countryId, "district", district.id);
      await this.db.prepare("DELETE FROM tasks_v3 WHERE district_id=?").run(district.id);
      await this.db.prepare(`INSERT INTO site_markers_v1(id,layout_id,block_id,slot_key,kind,snapshot_json,asset_variant,created_at,updated_at)
        SELECT gen_random_uuid()::text,x.layout_id,x.block_id,x.slot_key,'RUINED',x.snapshot,'compact-rubble',?,?
        FROM jsonb_to_recordset(?::jsonb) AS x(layout_id text,block_id text,slot_key text,snapshot jsonb)`)
        .run(now(),now(),JSON.stringify(markers));
      await this.db.prepare("UPDATE districts_v3 SET status='ABANDONED' WHERE id=?").run(district.id);
      let activatedDistrictId:string|null=null;
      if(district.status==="ACTIVE") {
        const next=await this.db.prepare("SELECT id FROM districts_v3 WHERE city_id=? AND status='PLANNED' ORDER BY created_at,id LIMIT 1").get<{id:string}>(district.cityId);
        if(next){activatedDistrictId=next.id;await this.db.prepare("UPDATE districts_v3 SET status='ACTIVE' WHERE id=?").run(next.id);}
      }
      const layout=await this.synchronizeBlocks(countryId,district.cityId);
      const data={deleted:true as const,districtId:district.id,cityId:district.cityId,name:district.name,tasksDeleted:Number(count?.count??0),activatedDistrictId};
      return {data,eventType:"district.deleted",eventPayload:{...data,affectedBounds:unionRect(layout.bounds,district.cells.length?boundsOf(district.cells):layout.bounds)}};
    });
  }

  async activateDistrict(countryId: string, districtId: string, idempotencyKey: string): Promise<DistrictDto> {
    return await this.mutate(countryId, "district.activate.v3", idempotencyKey, { districtId }, async () => {
                      const row = await this.db.prepare("SELECT d.* FROM districts_v3 d JOIN cities_v3 c ON c.id = d.city_id WHERE d.id = ? AND c.country_id = ?").get(districtId, countryId) as Row | undefined;
                      if (!row) throw new DomainError("NOT_FOUND", "Район не найден");
                      if (row.status === "COMPLETED") throw new DomainError("DISTRICT_SEALED", "Завершённый район нельзя снова активировать");
                      if (row.status === "ABANDONED") throw new DomainError("DISTRICT_ABANDONED", "Заброшенный район нельзя активировать");
                      const previousActive = await this.db.prepare("SELECT * FROM districts_v3 WHERE city_id = ? AND status = 'ACTIVE' LIMIT 1")
                        .get(String(row.city_id)) as Row | undefined;
                      await this.db.prepare("UPDATE districts_v3 SET status = 'PLANNED' WHERE city_id = ? AND status = 'ACTIVE'").run(String(row.city_id));
                      await this.db.prepare("UPDATE districts_v3 SET status = 'ACTIVE' WHERE id = ?").run(districtId);
                      const data = (await this.listDistricts(countryId,String(row.city_id))).find(d=>d.id===districtId)!;
                      const affectedBounds = previousActive && String(previousActive.id) !== districtId
                        ? unionRect(json<Rect>(row.spatial_bounds_json), json<Rect>(previousActive.spatial_bounds_json))
                        : json<Rect>(row.spatial_bounds_json);
                      return { data, eventType: "district.activated", eventPayload: { districtId, cityId: data.cityId, affectedBounds } };
                    });
  }

  async completeDistrict(countryId: string, districtId: string, idempotencyKey: string): Promise<DistrictDto> {
    if (this.generationDispatcher) return this.rehydrateGenerationResult(countryId, "district.complete",
      await this.generationDispatcher.execute<DistrictDto>(countryId, "district.complete", idempotencyKey, { districtId, idempotencyKey }));
    return await this.mutate(countryId, "district.complete.v3", idempotencyKey, { districtId }, async () => {
                      const row = await this.db.prepare("SELECT d.* FROM districts_v3 d JOIN cities_v3 c ON c.id = d.city_id WHERE d.id = ? AND c.country_id = ?").get(districtId, countryId) as Row | undefined;
                      if (!row) throw new DomainError("NOT_FOUND", "Район не найден");
                      if (row.status === "ABANDONED") throw new DomainError("DISTRICT_ABANDONED", "Заброшенный район нельзя завершить");
                      const unfinished = Number((await this.db.prepare("SELECT COUNT(*) AS count FROM tasks_v3 WHERE work_district_id = ? AND status <> 'COMPLETED'").get(districtId) as Row).count);
                      if (unfinished > 0) throw new DomainError("DISTRICT_HAS_OPEN_TASKS", `В районе осталось незавершённых задач: ${unfinished}`);
                      await this.db.prepare("UPDATE districts_v3 SET status = 'COMPLETED' WHERE id = ?").run(districtId);

                      const data = (await this.listDistricts(countryId,String(row.city_id))).find(d=>d.id===districtId)!;
                      return { data, eventType: "district.completed", eventPayload: { districtId, cityId: data.cityId, affectedBounds: json<Rect>(row.spatial_bounds_json) } };
                    });
  }

  async createTask(countryId: string, input: {
    cityId: string;
    districtId?: string;
    title: string;
    description?: string;
    workItemType?: WorkItemType;
    acceptanceCriteria?: string;
    systemAnalysis?: string;
    architecture?: string;
    designSystem?: string;
    implementationPlan?: string;
    estimate: Estimate;
    priority?: TaskPriority;
    dueAt?: string;
    buildingHint?: string;
    visualKind?: TaskDto["visualKind"];
    parkVariant?: string;
    creatorUserId?: string;
    assigneeUserId?: string;
    assigneeRole?: string;
    forUserId?: string;
    idempotencyKey: string;
  }): Promise<TaskDto> {
    const title=input.title.trim();
    if(title.length<2||title.length>160) throw new DomainError("INVALID_INPUT","Название задачи должно содержать от 2 до 160 символов");
    if(this.generationDispatcher) return this.rehydrateGenerationResult(countryId,"task.create",await this.generationDispatcher.execute<TaskDto>(countryId,"task.create",input.idempotencyKey,input));
    return this.mutate(countryId,"task.create.v3",input.idempotencyKey,input,async()=>{
      const city=await this.db.prepare("SELECT * FROM cities_v3 WHERE id=? AND country_id=?").get(input.cityId,countryId) as Row|undefined;
      if(!city) throw new DomainError("NOT_FOUND","Город не найден");
      for(const userId of [input.creatorUserId,input.assigneeUserId,input.forUserId]) {
        if(userId&&!await this.db.prepare("SELECT 1 FROM country_members WHERE country_id=? AND user_id=?").get(countryId,userId)) throw new DomainError("ASSIGNEE_NOT_MEMBER","Участник должен состоять в правительстве страны");
      }
      if(input.assigneeRole&&input.assigneeRole.length>80) throw new DomainError("INVALID_INPUT","Роль ответственного не длиннее 80 символов");
      const district=await (input.districtId?this.db.prepare("SELECT * FROM districts_v3 WHERE id=? AND city_id=?").get(input.districtId,input.cityId):this.db.prepare("SELECT * FROM districts_v3 WHERE city_id=? AND status='ACTIVE'").get(input.cityId)) as Row|undefined;
      if(!district) throw new DomainError("NO_ACTIVE_DISTRICT","Сначала создайте или активируйте район");
      if(district.status==="COMPLETED"||district.status==="ABANDONED") throw new DomainError("DISTRICT_SEALED","В завершённый или заброшенный район нельзя добавлять задачи");
      // AUTO is governed by the preplanned slot, never keywords in task prose.
      const visualKind=input.visualKind??(input.parkVariant?"PARK":"BUILDING");
      if(visualKind==="PARK"&&input.buildingHint) throw new DomainError("INVALID_BUILDING_HINT","Для парка укажите parkVariant, а не семейство здания");
      if(visualKind==="BUILDING"&&input.buildingHint&&!BUILDING_CATALOG.some(building=>building.key===input.buildingHint)) throw new DomainError("INVALID_BUILDING_HINT","Неизвестное семейство здания в компактном каталоге");
      const parkVariant=input.parkVariant??"urban-formal";
      if(visualKind==="PARK"&&!isTaskParkVariant(parkVariant)) throw new DomainError("INVALID_INPUT","Неизвестный вариант общественного пространства");
      if(visualKind==="BUILDING"&&input.parkVariant) throw new DomainError("INVALID_INPUT","parkVariant допустим только для общественного пространства");
      const id=randomUUID(),createdAt=now();
      // PostgreSQL allocates the lifetime number for both this and rollback images.
      const taskNumber=0;
      await this.db.prepare(`INSERT INTO tasks_v3(id,task_number,city_id,district_id,title,description,work_item_type,acceptance_criteria,system_analysis,architecture,design_system,implementation_plan,estimate,priority,status,progress,due_at,building_type,visual_kind,visual_asset_key,platform_type,creator_user_id,assignee_user_id,assignee_role,for_user_id,created_at,updated_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,'PLANNING',0,?,?,?,?,?,?,?,?,?,?,?)`).run(id,taskNumber,input.cityId,String(district.id),title,input.description?.trim().slice(0,8000)??"",input.workItemType??"TASK",input.acceptanceCriteria?.trim().slice(0,8000)??"",input.systemAnalysis?.trim().slice(0,16000)??"",input.architecture?.trim().slice(0,16000)??"",input.designSystem?.trim().slice(0,16000)??"",input.implementationPlan?.trim().slice(0,16000)??"",input.estimate,input.priority??"NORMAL",input.dueAt??null,"compact-apartment-v1",visualKind,visualKind==="PARK"?parkVariant:"compact-apartment-v1",visualKind==="PARK"?"PARK":"STONE",input.creatorUserId??null,input.assigneeUserId??null,input.assigneeRole?.trim()??null,input.forUserId??null,createdAt,createdAt);
      await this.db.prepare("UPDATE tasks_v3 SET visual_auto=?,requested_building_family=? WHERE id=?").run(!input.visualKind&&!input.buildingHint&&!input.parkVariant,visualKind==="BUILDING"?input.buildingHint??null:null,id);
      const layout=await this.synchronizeBlocks(countryId,input.cityId);
      const creator=input.creatorUserId?await this.db.prepare("SELECT name FROM users WHERE id=?").get<{name:string}>(input.creatorUserId):undefined;
      for(const document of DEFAULT_TASK_DOCUMENTS) {
        const content=document.fileName==="system-analysis.md"?input.systemAnalysis:document.fileName==="architecture.md"?input.architecture:document.fileName==="design-system.md"?input.designSystem:input.implementationPlan;
        await this.db.prepare("INSERT INTO task_documents_v1(id,task_id,file_name,title,content,is_default,position,actor,actor_user_id,created_at,updated_at) VALUES(?,?,?,?,?,true,?,?,?,?,?)").run(randomUUID(),id,document.fileName,document.title,content?.trim().slice(0,64000)??"",document.position,creator?.name??"Система страны",input.creatorUserId??null,createdAt,createdAt);
      }
      await this.recordTaskEvent(id,"CREATED",creator?.name??"Система страны",input.creatorUserId,{status:"PLANNING",estimate:input.estimate,assigneeUserId:input.assigneeUserId??null,assigneeRole:input.assigneeRole??null,forUserId:input.forUserId??null},createdAt);
      const data=await this.getTask(countryId,id);
      return {data,eventType:"task.created",eventPayload:{taskId:id,districtId:String(district.id),cityId:input.cityId,buildingType:data.buildingType,affectedBounds:layout.bounds}};
    });
  }

  async renameTask(countryId: string, input: { taskId: string; title: string; actor?: string; actorUserId?: string; idempotencyKey: string }): Promise<TaskDto> {
    const title = input.title.trim();
    if (title.length < 2 || title.length > 160) throw new DomainError("INVALID_INPUT", "Название задачи должно содержать от 2 до 160 символов");
    return await this.mutate(countryId, "task.rename.v1", input.idempotencyKey, input, async () => {
                      const task = await this.getTaskCore(countryId, input.taskId);
                      const updatedAt = now();
                      await this.db.prepare("UPDATE tasks_v3 SET title = ?, updated_at = ? WHERE id = ?").run(title, updatedAt, input.taskId);
                      await this.recordTaskEvent(input.taskId, "TITLE_CHANGED", input.actor ?? "MCP", input.actorUserId, { from: task.title, to: title, changes: taskScalarChanges(task, { ...task, title }) }, updatedAt);
                      const data = await this.getTask(countryId, input.taskId);
                      return { data, eventType: "task.renamed", eventPayload: { taskId: input.taskId, districtId: task.districtId, title, affectedBounds: boundsOf(data.footprint) } };
                    });
  }

  async updateTaskFields(countryId: string, input: {
    taskId: string; title?: string; description?: string; workItemType?: WorkItemType; acceptanceCriteria?: string;
    systemAnalysis?: string; architecture?: string; designSystem?: string; implementationPlan?: string;
    estimate?: Estimate; priority?: TaskPriority; dueAt?: string | null; assigneeRole?: string; forUserId?: string;
    actor?: string; actorUserId?: string; idempotencyKey: string;
  }): Promise<TaskDto> {
    return this.mutate(countryId, "task.fields.v18", input.idempotencyKey, input, async () => {
      const current = await this.getTask(countryId, input.taskId);
      const title = input.title === undefined ? current.title : input.title.trim();
      if (title.length < 2 || title.length > 160) throw new DomainError("INVALID_INPUT", "Название задачи должно содержать от 2 до 160 символов");
      if (input.forUserId && !await this.db.prepare("SELECT 1 FROM country_members WHERE country_id = ? AND user_id = ?").get(countryId, input.forUserId)) {
        throw new DomainError("ASSIGNEE_NOT_MEMBER", "Заказчик должен состоять в правительстве страны");
      }
      if (input.assigneeRole?.trim() && input.assigneeRole.length > 80) throw new DomainError("INVALID_INPUT", "Роль ответственного не длиннее 80 символов");
      const updatedAt = now();
      await this.db.prepare(`UPDATE tasks_v3 SET title = ?, description = ?, work_item_type = ?, acceptance_criteria = ?,
        system_analysis = ?, architecture = ?, design_system = ?, implementation_plan = ?, estimate = ?, priority = ?, due_at = ?, assignee_role = ?, for_user_id = ?, updated_at = ?
        WHERE id = ?`).run(
        title, input.description === undefined ? current.description : input.description.trim().slice(0, 8000),
        input.workItemType ?? current.workItemType,
        input.acceptanceCriteria === undefined ? current.acceptanceCriteria : input.acceptanceCriteria.trim().slice(0, 8000),
        input.systemAnalysis === undefined ? current.systemAnalysis : input.systemAnalysis.trim().slice(0, 16000),
        input.architecture === undefined ? current.architecture : input.architecture.trim().slice(0, 16000),
        input.designSystem === undefined ? current.designSystem : input.designSystem.trim().slice(0, 16000),
        input.implementationPlan === undefined ? current.implementationPlan : input.implementationPlan.trim().slice(0, 16000),
        input.estimate ?? current.estimate, input.priority ?? current.priority,
        input.dueAt === undefined ? current.dueAt : input.dueAt,
        input.assigneeRole === undefined ? current.assigneeRole : (input.assigneeRole?.trim().slice(0, 80) ?? null),
        input.forUserId === undefined ? current.forUser?.id ?? null : (input.forUserId ?? null),
        updatedAt, input.taskId,
      );
      for (const [fileName, content] of [
        ["system-analysis.md", input.systemAnalysis], ["architecture.md", input.architecture],
        ["design-system.md", input.designSystem], ["implementation-plan.md", input.implementationPlan],
      ] as const) {
        if (content === undefined) continue;
        await this.db.prepare("UPDATE task_documents_v1 SET content = ?, actor = ?, actor_user_id = ?, updated_at = ? WHERE task_id = ? AND file_name = ?")
          .run(content.trim().slice(0, 64_000), input.actor ?? "MCP", input.actorUserId ?? null, updatedAt, input.taskId, fileName);
      }
      const changedFields = Object.entries(input)
        .filter(([field, value]) => value !== undefined && !["countryId", "taskId", "idempotencyKey", "actor", "actorUserId"].includes(field))
        .map(([field]) => field);
      await this.recordTaskEvent(input.taskId, "FIELDS_UPDATED", input.actor ?? "MCP", input.actorUserId, { changedFields,
        changes: taskScalarChanges(current, { ...current, title, workItemType: input.workItemType ?? current.workItemType,
          estimate: input.estimate ?? current.estimate, priority: input.priority ?? current.priority,
          dueAt: input.dueAt === undefined ? current.dueAt : input.dueAt }) }, updatedAt);
      const data = await this.getTask(countryId, input.taskId);
      return { data, eventType: "task.fields_updated", eventPayload: { taskId: data.id, districtId: data.districtId, changedFields, affectedBounds: boundsOf(data.footprint) } };
    });
  }

  async createTaskDefect(countryId: string, input: {
    taskId: string; title: string; description?: string; reproductionSteps: string; actualResult: string; expectedResult: string;
    actor?: string; actorUserId?: string; idempotencyKey: string;
  }): Promise<TaskDefectDto> {
    return this.mutate(countryId, "task.defect.create.v18", input.idempotencyKey, input, async () => {
      const task = await this.getTaskCore(countryId, input.taskId);
      const title = input.title.trim();
      if (title.length < 2 || title.length > 160) throw new DomainError("INVALID_INPUT", "Название дефекта должно содержать от 2 до 160 символов");
      const id = randomUUID();
      const createdAt = now();
      await this.db.prepare(`INSERT INTO task_defects_v18
        (id, task_id, title, description, reproduction_steps, actual_result, expected_result, status, fixed_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'OPEN', NULL, ?, ?)`).run(
        id, task.id, title, input.description?.trim().slice(0, 8000) ?? "", input.reproductionSteps.trim().slice(0, 12000),
        input.actualResult.trim().slice(0, 8000), input.expectedResult.trim().slice(0, 8000), createdAt, createdAt,
      );
      await this.recordTaskEvent(task.id, "DEFECT_CREATED", input.actor ?? "MCP", input.actorUserId, { defectId: id, title }, createdAt);
      const data = taskDefectDto((await this.db.prepare("SELECT * FROM task_defects_v18 WHERE id=? AND task_id=?").get<Row>(id, task.id))!);
      return { data, eventType: "task.defect_created", eventPayload: { taskId: task.id, defectId: id, affectedBounds: boundsOf(task.footprint) } };
    });
  }

  async updateTaskDefect(countryId: string, input: {
    defectId: string; title?: string; description?: string; reproductionSteps?: string; actualResult?: string; expectedResult?: string;
    status?: TaskDefectDto["status"]; actor?: string; actorUserId?: string; idempotencyKey: string;
  }): Promise<TaskDefectDto> {
    return this.mutate(countryId, "task.defect.update.v18", input.idempotencyKey, input, async () => {
      const row = await this.db.prepare(`SELECT defect.*, task.city_id FROM task_defects_v18 defect
        JOIN tasks_v3 task ON task.id = defect.task_id JOIN cities_v3 city ON city.id = task.city_id
        WHERE defect.id = ? AND city.country_id = ?`).get(input.defectId, countryId) as Row | undefined;
      if (!row) throw new DomainError("NOT_FOUND", "Связанный дефект не найден");
      for (const [field, value] of [["шаги воспроизведения", input.reproductionSteps], ["фактический результат", input.actualResult], ["ожидаемый результат", input.expectedResult]] as const) {
        if (value !== undefined && value.trim().length === 0) throw new DomainError("INVALID_INPUT", `${field} не могут быть пустыми`);
      }
      const task = await this.getTaskCore(countryId, String(row.task_id));
      const previousStatus = String(row.status) as TaskDefectDto["status"];
      const status = input.status ?? String(row.status) as TaskDefectDto["status"];
      if (!DEFECT_TRANSITIONS[previousStatus].has(status)) {
        throw new DomainError("INVALID_TRANSITION", `Недопустимый переход дефекта ${previousStatus} → ${status}`);
      }
      const updatedAt = now();
      const fixedAt = status === "FIXED" ? (row.fixed_at ? String(row.fixed_at) : updatedAt) : null;
      await this.db.prepare(`UPDATE task_defects_v18 SET title = ?, description = ?, reproduction_steps = ?, actual_result = ?,
        expected_result = ?, status = ?, fixed_at = ?, updated_at = ? WHERE id = ?`).run(
        input.title === undefined ? row.title : input.title.trim().slice(0, 160),
        input.description === undefined ? row.description : input.description.trim().slice(0, 8000),
        input.reproductionSteps === undefined ? row.reproduction_steps : input.reproductionSteps.trim().slice(0, 12000),
        input.actualResult === undefined ? row.actual_result : input.actualResult.trim().slice(0, 8000),
        input.expectedResult === undefined ? row.expected_result : input.expectedResult.trim().slice(0, 8000),
        status, fixedAt, updatedAt, input.defectId,
      );
      await this.recordTaskEvent(task.id, "DEFECT_UPDATED", input.actor ?? "MCP", input.actorUserId, { defectId: input.defectId, status }, updatedAt);
      const data = taskDefectDto((await this.db.prepare("SELECT * FROM task_defects_v18 WHERE id=? AND task_id=?").get<Row>(input.defectId, task.id))!);
      return { data, eventType: "task.defect_updated", eventPayload: { taskId: task.id, defectId: input.defectId, status, affectedBounds: boundsOf(task.footprint) } };
    });
  }

  async deleteTask(countryId: string, input: { taskId: string; confirmTitle: string; idempotencyKey: string }): Promise<{ deleted: true; taskId: string; districtId: string; cityId: string; title: string }> {
    if (this.generationDispatcher) return this.generationDispatcher.execute(countryId, "task.delete", input.idempotencyKey, input);
    return this.mutate(countryId,"task.delete.v1",input.idempotencyKey,input,async()=>{
      const task=await this.getTaskCore(countryId,input.taskId),building=await this.buildingEventContext(countryId,input.taskId);
      if(input.confirmTitle.trim()!==task.title) throw new DomainError("CONFIRMATION_MISMATCH","Для удаления укажите точное название задачи");
      const placement=await this.db.prepare("SELECT p.* FROM task_placements_v1 p JOIN city_layouts_v1 l ON l.id=p.layout_id AND l.status='ACTIVE' WHERE p.task_id=?").get<Row>(task.id);
      await this.scheduleAttachmentCleanup(countryId, "task", task.id);
      await this.db.prepare("SELECT set_config('tasktopia.continuation_delete',?,true)").get(`task:${task.id}`);
      await this.db.prepare("DELETE FROM tasks_v3 WHERE id=?").run(task.id);
      if(placement) await this.db.prepare("INSERT INTO site_markers_v1(id,layout_id,block_id,slot_key,kind,snapshot_json,asset_variant,created_at,updated_at) VALUES(?,?,?,?,'RUINED',?::jsonb,'compact-rubble',?,?)")
        .run(randomUUID(),placement.layout_id,placement.block_id,placement.slot_key,JSON.stringify({taskId:task.id,taskNumber:task.taskNumber,title:task.title,buildingFamily:task.buildingType,lastStage:task.stage}),now(),now());
      const layout=await this.synchronizeBlocks(countryId,task.cityId);
      const data={deleted:true as const,taskId:task.id,districtId:task.districtId,cityId:task.cityId,title:task.title};
      return {data,eventType:"task.deleted",eventPayload:{...data,building,affectedBounds:layout.bounds}};
    });
  }

  async listTaskSprints(countryId: string, taskId: string, options: { cursor?: string; limit?: number } = {}) {
    return readTaskSprints(this.db,countryId,taskId,options);
  }

  async continueTask<Mode extends TaskResultMode = "full">(countryId: string, input: {
    taskId: string; fromDistrictId: string; targetDistrictId: string; comment?: string;
    actor?: string; actorUserId?: string; idempotencyKey: string;
  }, resultMode?: Mode): Promise<TaskMutationResult<Mode>> {
    if(this.generationDispatcher) {
      const result=await this.generationDispatcher.execute<TaskMutationResult<Mode>>(countryId,"task.continue",input.idempotencyKey,input);
      return await this.rehydrateGenerationResult(countryId,"task.continue",result,resultMode??"full") as TaskMutationResult<Mode>;
    }
    return this.mutate<TaskMutationResult<Mode>>(countryId,"task.continue.v1",input.idempotencyKey,input,async()=>{
      const task=await this.getTaskCore(countryId,input.taskId),current=task.currentDistrictId??task.districtId;
      if(current!==input.fromDistrictId) throw new DomainError("SPRINT_CONFLICT","Рабочий спринт задачи уже изменился; перечитайте задачу");
      if(task.status==='PLANNING'||task.status==='COMPLETED') throw new DomainError("INVALID_TRANSITION","Продолжить можно только начатую незавершённую задачу");
      if(input.targetDistrictId===current) throw new DomainError("INVALID_INPUT","Задача уже работает в этом спринте");
      const target=await this.db.prepare(`SELECT d.id,d.city_id,d.status,d.name FROM districts_v3 d JOIN cities_v3 c ON c.id=d.city_id
        WHERE d.id=? AND c.country_id=?`).get<Row>(input.targetDistrictId,countryId);
      if(!target) throw new DomainError("NOT_FOUND","Район не найден");
      if(target.city_id!==task.cityId) throw new DomainError("INVALID_INPUT","Продолжение поддерживается только между спринтами одного города");
      if(target.status==='COMPLETED'||target.status==='ABANDONED') throw new DomainError("DISTRICT_SEALED","В закрытом спринте нельзя продолжить задачу");
      const source=await this.db.prepare("SELECT status,name FROM districts_v3 WHERE id=?").get<Row>(current);
      if(!source || source.status==='COMPLETED'||source.status==='ABANDONED') throw new DomainError("DISTRICT_SEALED","Исходный спринт уже закрыт");
      if(await this.db.prepare("SELECT id FROM task_sprint_phases_v1 WHERE task_id=? AND district_id=?").get(task.id,target.id))
        throw new DomainError("SPRINT_ALREADY_VISITED","Задача уже участвовала в этом спринте");
      const timestamp=now();
      let phase=await this.db.prepare("SELECT id,sequence FROM task_sprint_phases_v1 WHERE task_id=? AND outcome='OPEN'").get<Row>(task.id);
      if(!phase) {
        // A confirmed creation event establishes the real initial admission.
        // Legacy relocated/imported tasks use the observed boundary instead
        // of fabricating a former district's status, percentage or date.
        const id=randomUUID();
        const creation=await this.db.prepare(`SELECT e.details_json,e.created_at FROM task_events_v7 e WHERE e.task_id=? AND e.event_type='CREATED'
          AND NOT EXISTS(SELECT 1 FROM task_events_v7 moved WHERE moved.task_id=e.task_id AND moved.details_json->>'fromDistrictId' IS NOT NULL)
          ORDER BY e.id LIMIT 1`).get<Row>(task.id);
        const admitted=creation?json<Row>(creation.details_json):undefined;
        const confirmed=admitted?.status==='PLANNING'&&[1,2,3,6].includes(Number(admitted.estimate));
        await this.db.prepare(`INSERT INTO task_sprint_phases_v1(id,task_id,district_id,sequence,outcome,entry_status,entry_progress,entry_estimate,entered_at)
          VALUES(?,?,?,1,'OPEN',?,?,?,?)`).run(id,task.id,current,confirmed?'PLANNING':task.status,confirmed?0:task.progress,
            confirmed?Number(admitted!.estimate):task.estimate,confirmed?String(creation!.created_at):timestamp);
        phase={id,sequence:1};
      }
      await this.db.prepare(`UPDATE task_sprint_phases_v1 SET outcome='CARRIED',exit_status=?,exit_progress=?,exit_estimate=?,exited_at=?,comment=?
        WHERE id=? AND outcome='OPEN'`).run(task.status,task.progress,task.estimate,timestamp,input.comment?.trim()??'',phase.id);
      await this.db.prepare("UPDATE tasks_v3 SET work_district_id=?,updated_at=? WHERE id=?").run(target.id,timestamp,task.id);
      const phaseId=randomUUID();
      await this.db.prepare(`INSERT INTO task_sprint_phases_v1(id,task_id,district_id,sequence,outcome,entry_status,entry_progress,entry_estimate,entered_at)
        VALUES(?,?,?,?,'OPEN',?,?,?,?)`).run(phaseId,task.id,target.id,Number(phase.sequence)+1,task.status,task.progress,task.estimate,timestamp);
      const layout=await this.synchronizeBlocks(countryId,task.cityId);
      await this.recordTaskEvent(task.id,"SPRINT_CONTINUED",input.actor??"MCP",input.actorUserId,
        {changedFields:["currentDistrictId"],fromDistrictId:current,toDistrictId:target.id,phaseId,comment:input.comment?.trim()??null,
          changes:[{field:"currentDistrictId",before:String(source.name),after:String(target.name)}]},timestamp);
      const updated=resultMode==='compact'?await this.getTaskCore(countryId,task.id):await this.getTask(countryId,task.id);
      const data=(resultMode==='compact'?this.taskCommandResult(countryId,updated):updated) as TaskMutationResult<Mode>;
      return {data,eventType:"task.continued",eventPayload:{taskId:task.id,cityId:task.cityId,fromDistrictId:current,toDistrictId:target.id,
        currentDistrictId:target.id,phaseId,affectedBounds:layout.bounds}};
    },resultMode);
  }

  async transferTask<Mode extends TaskResultMode = "full">(countryId: string, input: { taskId: string; targetDistrictId: string; comment?: string;
    actor?: string; actorUserId?: string; idempotencyKey: string }, resultMode?: Mode): Promise<TaskMutationResult<Mode>> {
    if (this.generationDispatcher) {
      const result = await this.generationDispatcher.execute<TaskMutationResult<Mode>>(countryId, "task.transfer", input.idempotencyKey, input);
      return await this.rehydrateGenerationResult(countryId, "task.transfer", result, resultMode ?? "full") as TaskMutationResult<Mode>;
    }
    return this.mutate<TaskMutationResult<Mode>>(countryId,"task.transfer.v1",input.idempotencyKey,input,async()=>{
      const task = await this.getTaskCore(countryId,input.taskId);
      if(task.currentDistrictId || await this.db.prepare("SELECT 1 FROM task_sprint_phases_v1 WHERE task_id=?").get(task.id))
        throw new DomainError("TASK_HAS_CONTINUATIONS","Основное здание задачи с продолжениями сохраняет свой участок; используйте task.continue");
      const target = await this.db.prepare(`SELECT d.id,d.city_id,d.status FROM districts_v3 d
        JOIN cities_v3 c ON c.id=d.city_id WHERE d.id=? AND c.country_id=?`).get<Row>(input.targetDistrictId,countryId);
      if (!target) throw new DomainError("NOT_FOUND","Район не найден");
      if (target.city_id !== task.cityId) throw new DomainError("INVALID_INPUT","Перенос поддерживается только между спринтами одного проекта");
      if (target.id === task.districtId) throw new DomainError("INVALID_INPUT","Задача уже находится в этом спринте");
      if (target.status === "COMPLETED" || target.status === "ABANDONED") throw new DomainError("DISTRICT_SEALED","В завершённый или заброшенный спринт нельзя переносить задачи");
      const placement = await this.db.prepare(`SELECT p.* FROM task_placements_v1 p
        JOIN city_layouts_v1 l ON l.id=p.layout_id AND l.status='ACTIVE' WHERE p.task_id=?`).get<Row>(task.id);
      if (!placement) throw new DomainError("NOT_FOUND","Площадка задачи не найдена");
      const timestamp = now();
      // Both placement changes and the audit event commit under the country
      // lock. A relocation is history, not a permanent reservation of land.
      await this.db.prepare("DELETE FROM task_placements_v1 WHERE task_id=?").run(task.id);
      await this.db.prepare(`UPDATE city_blocks_v1 SET parameters_json=parameters_json
        || jsonb_build_object(
          'slotFamilies',COALESCE(parameters_json->'slotFamilies','{}'::jsonb)-?,
          'slotRoles',COALESCE(parameters_json->'slotRoles','{}'::jsonb)-?,
          'slotRoleTriggers',COALESCE(parameters_json->'slotRoleTriggers','{}'::jsonb)-?,
          'slotPortPlans',COALESCE(parameters_json->'slotPortPlans','{}'::jsonb)-?) WHERE id=?`)
        .run(placement.slot_key,placement.slot_key,placement.slot_key,placement.slot_key,placement.block_id);

      await this.db.prepare(`UPDATE tasks_v3 SET district_id=?,visual_auto=true,
        requested_building_family=NULL,updated_at=? WHERE id=?`)
        .run(target.id,timestamp,task.id);
      const layout = await this.synchronizeBlocks(countryId,task.cityId);
      await this.recordTaskEvent(task.id,"FIELDS_UPDATED",input.actor ?? "MCP",input.actorUserId,
        {changedFields:["districtId"],fromDistrictId:task.districtId,toDistrictId:target.id,oldOrigin:task.origin,newOrigin:(await this.getTaskCore(countryId,task.id)).origin,comment:input.comment?.trim() || null},timestamp);
      const updated = resultMode === "compact" ? await this.getTaskCore(countryId, task.id) : await this.getTask(countryId,task.id);
      const data = (resultMode === "compact" ? this.taskCommandResult(countryId, updated) : updated) as TaskMutationResult<Mode>;
      return {data,eventType:"task.transferred",eventPayload:{taskId:task.id,cityId:task.cityId,
        fromDistrictId:task.districtId,toDistrictId:target.id,serviceRole:updated.serviceRole,
        oldBounds:boundsOf(task.footprint),newBounds:boundsOf(updated.footprint),
        affectedBounds:unionRect(layout.bounds,expandRect(boundsOf([...task.footprint,...task.accessPath]),1))}};
    }, resultMode);
  }

  async updateTaskStatus<Mode extends TaskResultMode = "full">(countryId: string, input: { taskId: string; status: TaskStatus; progress?: number; comment?: string; actor?: string; actorUserId?: string; idempotencyKey: string }, resultMode?: Mode): Promise<TaskMutationResult<Mode>> {
    if (this.generationDispatcher) {
      const result = await this.generationDispatcher.execute<TaskMutationResult<Mode>>(countryId, "task.set_status", input.idempotencyKey, input);
      return await this.rehydrateGenerationResult(countryId, "task.set_status", result, resultMode ?? "full") as TaskMutationResult<Mode>;
    }
    return await this.mutate<TaskMutationResult<Mode>>(countryId, "task.status.v3", input.idempotencyKey, input, async () => {
                      const task = await this.getTaskCore(countryId, input.taskId);
                      const district = await this.db.prepare("SELECT status FROM districts_v3 WHERE id = ?").get(task.currentDistrictId??task.districtId) as Row | undefined;
                      if (district?.status === "PLANNED" && input.status !== "PLANNING") {
                        throw new DomainError("DISTRICT_NOT_ACTIVE", "Задачу планового района нельзя начать до активации района");
                      }
                      const order: TaskStatus[] = ["PLANNING", "STARTED", "IN_PROGRESS", "TESTING", "COMPLETED"];
                      const from = order.indexOf(task.status);
                      const to = order.indexOf(input.status);
                      if (to < from && !(task.status === "TESTING" && input.status === "IN_PROGRESS" && input.comment?.trim())) {
                        throw new DomainError("INVALID_TRANSITION", "Обратный переход разрешён только из тестирования в работу с комментарием");
                      }
                      if (to > from + 1) throw new DomainError("INVALID_TRANSITION", "Нельзя пропускать стадии строительства");
                      if (input.status === "COMPLETED") {
                        const incompleteChecklist = Number((await this.db.prepare("SELECT COUNT(*) AS count FROM task_checklist_items_v1 WHERE task_id=? AND NOT done").get(task.id) as Row).count);
                        if (incompleteChecklist > 0) {
                          throw new DomainError("CHECKLIST_INCOMPLETE", "Нельзя завершить задачу, пока в чек-листе есть невыполненные пункты");
                        }
                        const activeDefects = Number((await this.db.prepare("SELECT COUNT(*) AS count FROM task_defects_v18 WHERE task_id = ? AND status <> 'FIXED'").get(task.id) as Row).count);
                        if (activeDefects > 0) throw new DomainError("OPEN_DEFECTS", `Задачу нельзя завершить: осталось неисправленных дефектов — ${activeDefects}`);
                      }
                      const range = STATUS_PROGRESS_RANGE[input.status];
                      const defaults: Record<TaskStatus, number> = { PLANNING: 0, STARTED: 0, IN_PROGRESS: 50, TESTING: 90, COMPLETED: 100 };
                      const progress = input.progress == null ? defaults[input.status] : Math.max(range[0], Math.min(range[1], Math.round(input.progress)));
                      const updatedAt = now();
                      // The country lock in mutate serializes starts and assignments.
                      // Reading/progress updates never take ownership away from another member.
                      const autoAssign = !task.assignee && input.actorUserId &&
                        task.status === "PLANNING" && input.status === "STARTED";
                      let autoAssignedName: string | undefined;
                      if (autoAssign) {
                        const member = await this.db.prepare("SELECT membership.role,account.name FROM country_members membership JOIN users account ON account.id=membership.user_id WHERE membership.country_id=? AND membership.user_id=?").get(countryId, input.actorUserId) as Row | undefined;
                        autoAssignedName = member ? String(member.name) : undefined;
                        if (!member || member.role === "VIEWER") throw new DomainError("FORBIDDEN", "Начать работу может только участник с правом изменения задач");
                        await this.db.prepare("UPDATE tasks_v3 SET assignee_user_id = ? WHERE id = ?").run(input.actorUserId, task.id);
                        await this.recordTaskEvent(task.id, "ASSIGNEE_CHANGED", input.actor ?? "MCP", input.actorUserId,
                          { fromUserId: null, toUserId: input.actorUserId, reason: "WORK_STARTED",
                            changes: taskScalarChanges(task, { ...task, assignee: { id: input.actorUserId!, name: autoAssignedName } }) }, updatedAt);
                      }
                      await this.db.prepare("UPDATE tasks_v3 SET status = ?, progress = ?, updated_at = ? WHERE id = ?").run(input.status, progress, updatedAt, input.taskId);
                      if(input.status==='COMPLETED') await this.db.prepare(`UPDATE task_sprint_phases_v1 SET outcome='COMPLETED',exit_status='COMPLETED',
                        exit_progress=100,exit_estimate=?,exited_at=? WHERE task_id=? AND outcome='OPEN'`).run(task.estimate,updatedAt,task.id);
                      if (input.comment?.trim()) await this.db.prepare("INSERT INTO task_comments_v3 (id, task_id, body, actor, created_at) VALUES (?, ?, ?, ?, ?)")
                                                                        .run(randomUUID(), input.taskId, input.comment.trim().slice(0, 8000), input.actor ?? "MCP client", updatedAt);
                      await this.recordTaskEvent(input.taskId, "STATUS_CHANGED", input.actor ?? "MCP", input.actorUserId, {
                                                        from: task.status, to: input.status, progress, comment: input.comment?.trim() || null,
                                                        changes: taskScalarChanges(task, { ...task, status: input.status, progress, assignee: autoAssign ? { id: input.actorUserId!, name: autoAssignedName } : task.assignee }),
                                                      }, updatedAt);
                      if (task.stage !== TASK_STAGE[input.status]) await this.synchronizeBlocks(countryId, task.cityId);
                      const updated = resultMode === "compact" ? await this.getTaskCore(countryId, input.taskId) : await this.getTask(countryId, input.taskId);
                      const data = (resultMode === "compact" ? this.taskCommandResult(countryId, updated) : updated) as TaskMutationResult<Mode>;
                      let affectedBounds=expandRect(boundsOf([...updated.footprint,...updated.accessPath]),1);
                      if(updated.currentDistrictId){
                        const bounds=await this.db.prepare(`SELECT MIN((block_snapshot_json->>'origin_x')::int)-2 AS min_x,
                          MIN((block_snapshot_json->>'origin_y')::int)-2 AS min_y,
                          MAX((block_snapshot_json->>'origin_x')::int+(block_snapshot_json->>'width')::int)+2 AS max_x,
                          MAX((block_snapshot_json->>'origin_y')::int+(block_snapshot_json->>'height')::int)+2 AS max_y
                          FROM site_markers_v1 WHERE target_task_id=? AND kind='CONTINUATION'`).get<Row>(updated.id);
                        if(bounds?.min_x!=null)affectedBounds=unionRect(affectedBounds,{minX:Number(bounds.min_x),minY:Number(bounds.min_y),maxX:Number(bounds.max_x),maxY:Number(bounds.max_y)});
                      }
                      return {
                        data,
                        eventType: "task.status_changed",
                        eventPayload: {
                          taskId: input.taskId,
                          cityId:updated.cityId,
                          status: input.status,
                          ...(autoAssign ? { assigneeUserId: updated.assignee?.id } : {}),
                          progress,
                          stage: data.stage,
                          serviceRole: updated.serviceRole,
                          // Ordinary building progress changes only dynamic
                          // entities and can be patched over realtime without
                          // refetching or rebaking static chunk ground. A park
                          // development change still invalidates its ground.
                          groundChanged: updated.visualKind === "PARK",
                          // Frontage decorations are generated from the task's
                          // access/footprint context and can land one cell into
                          // a neighbouring chunk. Invalidate that ownership halo
                          // even though ordinary building ground remains reusable.
                          affectedBounds,
                        },
                      };
                    }, resultMode);
  }

  async addTaskComment<Mode extends TaskResultMode = "full">(countryId: string, input: { taskId: string; body: string; actor?: string; actorUserId?: string; idempotencyKey: string }, resultMode?: Mode): Promise<TaskMutationResult<Mode>> {
    return this.mutate<TaskMutationResult<Mode>>(countryId, "task.comment.v3", input.idempotencyKey, input, async () => {
      const task = await this.getTaskCore(countryId, input.taskId);
      const body = input.body.trim().slice(0, 8000);
      await this.db.prepare("INSERT INTO task_comments_v3 (id, task_id, body, actor, created_at) VALUES (?, ?, ?, ?, ?)")
        .run(randomUUID(), input.taskId, body, input.actor ?? "MCP client", now());
      await this.recordTaskEvent(input.taskId, "COMMENT_ADDED", input.actor ?? "MCP", input.actorUserId, { body });
      const data = (resultMode === "compact" ? this.taskCommandResult(countryId, task) : await this.getTask(countryId, input.taskId)) as TaskMutationResult<Mode>;
      return { data, eventType: "task.comment_added", eventPayload: { taskId: input.taskId, cityId: task.cityId, affectedBounds: boundsOf(task.footprint) } };
    }, resultMode);
  }

  async assignTask(countryId: string, input: { taskId: string; assigneeUserId: string | null; assigneeRole?: string; actor?: string; actorUserId?: string; idempotencyKey: string }): Promise<TaskDto> {
    return await this.mutate(countryId, "task.assign.v7", input.idempotencyKey, input, async () => {
                      const task = await this.getTaskCore(countryId, input.taskId);
                      const targetMember = input.assigneeUserId ? await this.db.prepare("SELECT account.name FROM country_members membership JOIN users account ON account.id=membership.user_id WHERE membership.country_id=? AND membership.user_id=?").get<Row>(countryId, input.assigneeUserId) : undefined;
                      if (input.assigneeUserId && !targetMember) {
                        throw new DomainError("ASSIGNEE_NOT_MEMBER", "Ответственный должен состоять в правительстве страны");
                      }
                      if (input.assigneeRole?.trim() && input.assigneeRole.length > 80) throw new DomainError("INVALID_INPUT", "Роль ответственного не длиннее 80 символов");
                      const previous = task.assignee?.id ?? null;
                      const updatedAt = now();
                      await this.db.prepare("UPDATE tasks_v3 SET assignee_user_id = ?, assignee_role = ?, updated_at = ? WHERE id = ?")
                                                        .run(input.assigneeUserId, input.assigneeRole?.trim().slice(0, 80) ?? null, updatedAt, input.taskId);
                      await this.recordTaskEvent(input.taskId, "ASSIGNEE_CHANGED", input.actor ?? "MCP", input.actorUserId, {
                                                        fromUserId: previous, toUserId: input.assigneeUserId, assigneeRole: input.assigneeRole?.trim() ?? null,
                                                        changes: taskScalarChanges(task, { ...task, assignee: input.assigneeUserId ? { id: input.assigneeUserId, name: String(targetMember!.name) } : null }),
                                                      }, updatedAt);
                      const data = await this.getTask(countryId, input.taskId);
                      return { data, eventType: "task.assignee_changed", eventPayload: { taskId: input.taskId, assigneeUserId: input.assigneeUserId, affectedBounds: boundsOf(data.footprint) } };
                    });
  }

  async addTaskDependency(countryId: string, input: { taskId: string; dependsOnTaskId: string; actor?: string; actorUserId?: string; idempotencyKey: string }): Promise<TaskDto> {
    return await this.mutate(countryId, "task.dependency.add.v1", input.idempotencyKey, input, async () => {
                      const task = await this.getTaskCore(countryId, input.taskId);
                      const dependency = await this.getTaskCore(countryId, input.dependsOnTaskId);
                      if (task.cityId !== dependency.cityId) throw new DomainError("INVALID_INPUT", "Связь возможна только между задачами одного города");
                      try {
                        await this.db.prepare("INSERT INTO task_dependencies_v1 (task_id, depends_on_task_id, created_at) VALUES (?, ?, ?)")
                          .run(input.taskId, input.dependsOnTaskId, now());
                      } catch (error) {
                        if (String(error).includes("UNIQUE")) throw new DomainError("CONFLICT", "Связь уже существует");
                        throw error;
                      }
                      await this.recordTaskEvent(input.taskId, "FIELDS_UPDATED", input.actor ?? "MCP", input.actorUserId, { dependsOnTaskId: input.dependsOnTaskId }, now());
                      const data = await this.getTask(countryId, input.taskId);
                      return { data, eventType: "task.fields_updated", eventPayload: { taskId: input.taskId, districtId: data.districtId, changedFields: ["dependencies"], affectedBounds: boundsOf(data.footprint) } };
                    });
  }

  async removeTaskDependency(countryId: string, input: { taskId: string; dependsOnTaskId: string; actor?: string; actorUserId?: string; idempotencyKey: string }): Promise<TaskDto> {
    return await this.mutate(countryId, "task.dependency.remove.v1", input.idempotencyKey, input, async () => {
                      await this.getTaskCore(countryId, input.taskId);
                      await this.db.prepare("DELETE FROM task_dependencies_v1 WHERE task_id = ? AND depends_on_task_id = ?").run(input.taskId, input.dependsOnTaskId);
                      await this.recordTaskEvent(input.taskId, "FIELDS_UPDATED", input.actor ?? "MCP", input.actorUserId, { removedDependsOnTaskId: input.dependsOnTaskId }, now());
                      const data = await this.getTask(countryId, input.taskId);
                      return { data, eventType: "task.fields_updated", eventPayload: { taskId: input.taskId, districtId: data.districtId, changedFields: ["dependencies"], affectedBounds: boundsOf(data.footprint) } };
                    });
  }

  async getTaskActivity(countryId: string, taskId: string): Promise<{ events: TaskEventDto[]; comments: TaskCommentDto[]; defects: TaskDefectDto[]; attachments: TaskAttachmentDto[]; dependencies: TaskDto["dependencies"] }> {
    const task = await this.getTask(countryId, taskId);
    return {
      events: task.events ?? [],
      comments: task.comments ?? [],
      defects: task.defects ?? [],
      attachments: task.attachments ?? [],
      dependencies: task.dependencies ?? [],
    };
  }

  async getArchive(countryId: string): Promise<CountryArchiveDto> {
    const row = await this.db.prepare(`SELECT archive.*, COUNT(record.id)::int AS record_count
      FROM country_archives_v1 archive
      LEFT JOIN country_archive_records_v1 record ON record.archive_id = archive.id
      WHERE archive.country_id = ? GROUP BY archive.id`).get(countryId) as Row | undefined;
    if (!row) throw new DomainError("NOT_FOUND", "Государственный архив не найден");
    return archiveDto(row);
  }

  async getArchiveRecord(countryId: string, recordId: string): Promise<ArchiveRecordDto> {
    const row = await this.db.prepare("SELECT * FROM country_archive_records_v1 WHERE id = ? AND country_id = ?")
      .get(recordId, countryId) as Row | undefined;
    if (!row) throw new DomainError("NOT_FOUND", "Запись архива не найдена");
    return archiveRecordDto(row);
  }

  async listArchiveRecords(countryId: string): Promise<ArchiveRecordDto[]> {
    await this.getArchive(countryId);
    const rows = await this.db.prepare(`SELECT * FROM country_archive_records_v1
      WHERE country_id = ? ORDER BY kind, created_at, id`).all(countryId) as Row[];
    return rows.map(archiveRecordDto);
  }

  async createArchiveRecord(countryId: string, input: {
    kind: ArchiveRecordKind; title: string; body?: string; sourceUrl?: string; tags?: string[]; idempotencyKey: string;
  }): Promise<ArchiveRecordDto> {
    const title = input.title.trim();
    if (title.length < 2 || title.length > 160) throw new DomainError("INVALID_INPUT", "Название записи должно содержать от 2 до 160 символов");
    if (!["PROJECT", "REPOSITORY", "ARCHITECTURE", "CONVENTION", "ENVIRONMENT", "TEMPLATE"].includes(input.kind)) {
      throw new DomainError("INVALID_INPUT", "Неизвестный тип записи Государственного архива");
    }
    return this.mutate(countryId, "archive.record.create.v1", input.idempotencyKey, input, async () => {
      const archive = await this.getArchive(countryId);
      const id = randomUUID();
      const createdAt = now();
      const tags = (input.tags ?? []).map((tag) => tag.trim().slice(0, 40)).filter(Boolean).slice(0, 10);
      const sourceUrl = input.sourceUrl?.trim() ? normalizeLinkUrl(input.sourceUrl) : null;
      await this.db.prepare(`INSERT INTO country_archive_records_v1
        (id, archive_id, country_id, kind, title, body, source_url, tags_json, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        id, archive.id, countryId, input.kind, title, input.body?.trim().slice(0, 32000) ?? "", sourceUrl,
        JSON.stringify(tags), createdAt, createdAt,
      );
      const affectedBounds = undefined;
      const data = await this.getArchiveRecord(countryId, id);
      return { data, eventType: "archive.record_created", eventPayload: { archiveId: archive.id, recordId: id, affectedBounds } };
    });
  }

  async updateArchiveRecord(countryId: string, input: {
    recordId: string; kind?: ArchiveRecordKind; title?: string; body?: string; sourceUrl?: string | null;
    tags?: string[]; idempotencyKey: string;
  }): Promise<ArchiveRecordDto> {
    return this.mutate(countryId, "archive.record.update.v1", input.idempotencyKey, input, async () => {
      const current = await this.getArchiveRecord(countryId, input.recordId);
      if (input.title !== undefined && (input.title.trim().length < 2 || input.title.trim().length > 160)) {
        throw new DomainError("INVALID_INPUT", "Название записи должно содержать от 2 до 160 символов");
      }
      const kind = input.kind ?? current.kind;
      if (!["PROJECT", "REPOSITORY", "ARCHITECTURE", "CONVENTION", "ENVIRONMENT", "TEMPLATE"].includes(kind)) {
        throw new DomainError("INVALID_INPUT", "Неизвестный тип записи Государственного архива");
      }
      const tags = input.tags === undefined ? current.tags : input.tags.map((tag) => tag.trim().slice(0, 40)).filter(Boolean).slice(0, 10);
      const sourceUrl = input.sourceUrl === undefined ? current.sourceUrl
        : input.sourceUrl?.trim() ? normalizeLinkUrl(input.sourceUrl) : null;
      const updatedAt = now();
      await this.db.prepare(`UPDATE country_archive_records_v1
        SET kind = ?, title = ?, body = ?, source_url = ?, tags_json = ?, updated_at = ? WHERE id = ?`).run(
        kind, input.title === undefined ? current.title : input.title.trim(),
        input.body === undefined ? current.body : input.body.trim().slice(0, 32000),
        sourceUrl, JSON.stringify(tags), updatedAt, input.recordId,
      );
      const data = await this.getArchiveRecord(countryId, input.recordId);
      return { data, eventType: "archive.record_updated", eventPayload: { archiveId: data.archiveId, recordId: data.id } };
    });
  }

  async deleteArchiveRecord(countryId: string, input: {
    recordId: string; confirmTitle: string; idempotencyKey: string;
  }): Promise<{ id: string }> {
    return this.mutate(countryId, "archive.record.delete.v1", input.idempotencyKey, input, async () => {
      const current = await this.getArchiveRecord(countryId, input.recordId);
      if (current.title !== input.confirmTitle.trim()) throw new DomainError("INVALID_INPUT", "Подтверждающее название не совпадает");
      await this.db.prepare("DELETE FROM country_archive_records_v1 WHERE id = ?").run(input.recordId);
      const affectedBounds = undefined;
      return {
        data: { id: input.recordId }, eventType: "archive.record_deleted",
        eventPayload: { archiveId: current.archiveId, recordId: input.recordId, affectedBounds },
      };
    });
  }

  async getChunk(countryId: string, chunkX: number, chunkY: number, lod: ChunkLod = "DETAIL"): Promise<ChunkDto> {
    return materializeChunkPayload(await this.getChunkPayload(countryId, chunkX, chunkY, lod));
  }

  private async loadViewportSpatialSnapshot(
    countryId: string,
    viewportBounds: Rect,
    lod: ChunkLod,
    scope?: { city: CityDto; roads: RoadCellDto[]; layout: CompiledBlockLayoutV1; transitStopFeatures: WorldFeatureDto[] },
  ): Promise<ViewportSpatialSnapshot> {
    const surfaceScope = lod === "DETAIL" ? expandRect(viewportBounds, 4) : viewportBounds;
    const [roadRows, districts, cities, tasks, features] = await Promise.all([
      scope ? Promise.resolve(scope.roads) : this.roadsInBounds(countryId, surfaceScope),
      // This layout belongs to the same whole-city read/MVCC snapshot. Reuse
      // it locally; activeLayout's transaction cache bypass stays unchanged.
      scope ? this.readDistricts(countryId, scope.city.id, surfaceScope, scope.layout) : this.districtsInBounds(countryId, surfaceScope),
      scope ? Promise.resolve([scope.city]) : lod === "DETAIL" ? this.citiesInBounds(countryId, expandRect(viewportBounds, 96)) : Promise.resolve([]),
      this.tasksInBounds(countryId, surfaceScope, lod === "DETAIL", scope?.city.id),
      Promise.all([readPermanentSiteFeatures(this.db, countryId, surfaceScope, scope?.city.id),
        scope ? Promise.resolve(scope.transitStopFeatures) : readCityTransitStopFeatures(this.db,countryId,surfaceScope)]).then(groups => groups.flat()),
    ]);
    const defectSummaryByTask = new Map<string, ChunkDefectSummary>();
    if (lod === "DETAIL" && tasks.length > 0) {
      const rows = await this.db.prepare(`SELECT task_id, status, COUNT(*) AS count FROM task_defects_v18
        WHERE task_id = ANY(?::text[]) AND status <> 'FIXED' GROUP BY task_id, status`)
        .all(tasks.map((task) => task.id)) as Row[];
      for (const row of rows) {
        const taskId = String(row.task_id);
        const summary = defectSummaryByTask.get(taskId) ?? { open: 0, inProgress: 0, verifying: 0, active: 0 };
        const count = Number(row.count);
        if (row.status === "OPEN") summary.open += count;
        else if (row.status === "IN_PROGRESS") summary.inProgress += count;
        else if (row.status === "VERIFYING") summary.verifying += count;
        summary.active += count;
        defectSummaryByTask.set(taskId, summary);
      }
    }
    return {
      roads: roadRows,
      districts, cities, tasks, features, defectSummaryByTask,
    };
  }

  async getChunkPayload(
    countryId: string,
    chunkX: number,
    chunkY: number,
    lod: ChunkLod = "DETAIL",
    retryAttempt = 0,
  ): Promise<ChunkPayloadDto> {
    const country = await this.countryRow(countryId);
    const worldVersion = Number(country.world_version);
    onTransactionCommit(() => this.knownWorldVersions.set(countryId, Math.max(worldVersion, this.knownWorldVersions.get(countryId) ?? 0)));
    return this.getChunkPayloadAtVersion(countryId, chunkX, chunkY, lod, country, worldVersion, retryAttempt);
  }

  async getViewportPayloads(
    countryId: string,
    minChunkX: number,
    minChunkY: number,
    maxChunkX: number,
    maxChunkY: number,
    lod: ChunkLod = "DETAIL",
    retryAttempt = 0,
  ): Promise<ChunkPayloadDto[]> {
    const country = await this.countryRow(countryId);
    const worldVersion = Number(country.world_version);
    onTransactionCommit(() => this.knownWorldVersions.set(countryId, Math.max(worldVersion, this.knownWorldVersions.get(countryId) ?? 0)));
    const width = maxChunkX - minChunkX + 1;
    const height = maxChunkY - minChunkY + 1;
    const coordinates = Array.from({ length: width * height }, (_, index) => {
      const chunkX = minChunkX + index % width;
      const chunkY = minChunkY + Math.floor(index / width);
      return { chunkX, chunkY, cacheKey: `${countryId}:${chunkX}:${chunkY}:${lod}` };
    });
    const resolved = new Map<string, ChunkPayloadDto>();
    let unresolved = coordinates.filter(({ cacheKey }) => {
      const cached = this.cachedChunk(cacheKey);
      if (!cached || cached.publishedVersion !== worldVersion) { this.cacheCounters.chunks.misses++; return true; }
      this.cacheCounters.chunks.hits++;
      resolved.set(cacheKey, cached);
      return false;
    });
    if (unresolved.length > 0 && this.sharedWorldCache) {
      await Promise.all(unresolved.map(async ({ chunkX, chunkY, cacheKey }) => {
        const payload = await this.sharedWorldCache!.getChunk(this.sharedChunkKey(cacheKey, worldVersion));
        if (this.validSharedChunk(payload, chunkX, chunkY, lod, worldVersion)) {
          resolved.set(cacheKey, this.storeChunk(cacheKey, payload));
        }
      }));
      unresolved = unresolved.filter(({ cacheKey }) => !resolved.has(cacheKey));
    }
    if (unresolved.length > 0) {
      const publishedRows = await this.db.prepare(`SELECT payload_json, chunk_x, chunk_y FROM world_chunk_payloads_v1
        WHERE country_id = ? AND lod = ?
          AND chunk_x BETWEEN ? AND ? AND chunk_y BETWEEN ? AND ?`)
        .all(countryId, lod, minChunkX, maxChunkX, minChunkY, maxChunkY) as Row[];
      for (const row of publishedRows) {
        const payload = json<ChunkPayloadDto>(row.payload_json);
        const cacheKey = `${countryId}:${Number(row.chunk_x)}:${Number(row.chunk_y)}:${lod}`;
        if (this.validChunkIdentity(payload, Number(row.chunk_x), Number(row.chunk_y), lod)) {
          const current = payload.publishedVersion === worldVersion ? payload : { ...payload, publishedVersion: worldVersion };
          resolved.set(cacheKey, this.storeChunk(cacheKey, current));
          onTransactionCommit(() => { void this.sharedWorldCache?.setChunk(this.sharedChunkKey(cacheKey, worldVersion), current); });
        }
      }
      for (const { cacheKey } of unresolved) if (!resolved.has(cacheKey)) this.chunkCache.delete(cacheKey);
    }
    const missing = coordinates.filter(({ cacheKey }) => !resolved.has(cacheKey));
    const locallyBuilt: Array<{ cacheKey: string; payload: ChunkPayloadDto }> = [];
    const viewportBounds: Rect = {
      minX: minChunkX * CHUNK_SIZE,
      minY: minChunkY * CHUNK_SIZE,
      maxX: (maxChunkX + 1) * CHUNK_SIZE - 1,
      maxY: (maxChunkY + 1) * CHUNK_SIZE - 1,
    };
    let spatialSnapshot: Promise<ViewportSpatialSnapshot> | undefined;
    const getSpatialSnapshot = () => spatialSnapshot ??= this.loadViewportSpatialSnapshot(countryId, viewportBounds, lod);
    try {
      for (let offset = 0; offset < missing.length; offset += 4) {
        const batch = await Promise.all(missing.slice(offset, offset + 4).map(async ({ chunkX, chunkY, cacheKey }) => {
          const build = async () => this.buildChunkPayload(
            countryId, chunkX, chunkY, lod, country, cacheKey, worldVersion, false, await getSpatialSnapshot(),
          );
          if (!isTransactionActive() && this.sharedWorldCache?.getOrBuildChunk) {
            // The lease owner publishes to PostgreSQL before Optional Redis is
            // allowed to expose its content blob. This makes the cache a pure
            // acceleration layer even if a mutation wins while geometry is
            // being built.
            const buildAndPublish = async () => {
              const payload = await build();
              if (!await this.publishChunkPayloads(countryId, [payload])) throw new StaleChunkBuildError();
              return payload;
            };
            const result = await this.sharedWorldCache.getOrBuildChunk(
              this.sharedChunkKey(cacheKey, worldVersion), buildAndPublish,
            );
            const payload = this.validSharedChunk(result.payload, chunkX, chunkY, lod, worldVersion)
              ? result.payload
              : await buildAndPublish();
            return { cacheKey, payload, canonicalPublished: true };
          }
          return { cacheKey, payload: await build(), canonicalPublished: false };
        }));
        for (const entry of batch) {
          resolved.set(entry.cacheKey, this.storeChunk(entry.cacheKey, entry.payload));
          if (!entry.canonicalPublished) locallyBuilt.push({ cacheKey: entry.cacheKey, payload: entry.payload });
        }
      }
    } catch (error) {
      if (error instanceof StaleChunkBuildError && retryAttempt < 2 && !isTransactionActive()) {
        return this.getViewportPayloads(
          countryId, minChunkX, minChunkY, maxChunkX, maxChunkY, lod, retryAttempt + 1,
        );
      }
      throw error;
    }
    if (locallyBuilt.length > 0 && !await this.publishChunkPayloads(countryId, locallyBuilt.map((entry) => entry.payload))) {
      if (retryAttempt < 2 && !isTransactionActive()) {
        return this.getViewportPayloads(
          countryId, minChunkX, minChunkY, maxChunkX, maxChunkY, lod, retryAttempt + 1,
        );
      }
      throw new StaleChunkBuildError();
    }
    for (const { cacheKey, payload } of locallyBuilt) {
      if (isTransactionActive() || !this.sharedWorldCache?.getOrBuildChunk) {
        onTransactionCommit(() => { void this.sharedWorldCache?.setChunk(this.sharedChunkKey(cacheKey, worldVersion), payload); });
      }
    }
    if (this.sharedWorldCache) {
      const fence = await this.db.prepare("SELECT world_version FROM countries WHERE id = ?").get(countryId) as Row | undefined;
      if (!fence || Number(fence.world_version) !== worldVersion) {
        if (retryAttempt < 2 && !isTransactionActive()) {
          return this.getViewportPayloads(
            countryId, minChunkX, minChunkY, maxChunkX, maxChunkY, lod, retryAttempt + 1,
          );
        }
        throw new StaleChunkBuildError();
      }
    }
    return coordinates.map(({ cacheKey }) => resolved.get(cacheKey)!);
  }

  private async getChunkPayloadAtVersion(
    countryId: string,
    chunkX: number,
    chunkY: number,
    lod: ChunkLod,
    country: Row,
    worldVersion: number,
    retryAttempt = 0,
  ): Promise<ChunkPayloadDto> {
    const cacheKey = `${countryId}:${chunkX}:${chunkY}:${lod}`;
    const cached = this.cachedChunk(cacheKey);
    if (cached) {
      if (cached.publishedVersion === worldVersion) { this.cacheCounters.chunks.hits++; return cached; }
      // Another app replica may have committed a visual mutation and deleted
      // the shared projection while this process still owns an L1 entry. Only
      // carry a payload across world versions when the authoritative row still
      // validates its content hash (metadata-only events preserve that row).
      const validation = await this.db.prepare(`SELECT content_hash FROM world_chunk_payloads_v1
        WHERE country_id = ? AND chunk_x = ? AND chunk_y = ? AND lod = ?`)
        .get(countryId, chunkX, chunkY, lod) as Row | undefined;
      if (validation?.content_hash === cached.contentHash) {
        this.cacheCounters.chunks.hits++;
        return this.storeChunk(cacheKey, { ...cached, publishedVersion: worldVersion });
      }
      this.chunkCache.delete(cacheKey);
    }

    this.cacheCounters.chunks.misses++;
    const shared = await this.sharedWorldCache?.getChunk(this.sharedChunkKey(cacheKey, worldVersion));
    if (this.validSharedChunk(shared, chunkX, chunkY, lod, worldVersion)) return this.storeChunk(cacheKey, shared);

    const published = await this.db.prepare(`SELECT payload_json FROM world_chunk_payloads_v1
      WHERE country_id = ? AND chunk_x = ? AND chunk_y = ? AND lod = ?`)
      .get(countryId, chunkX, chunkY, lod) as Row | undefined;
    if (published) {
      const payload = json<ChunkPayloadDto>(published.payload_json);
      if (this.validChunkIdentity(payload, chunkX, chunkY, lod)) {
        const current = payload.publishedVersion === worldVersion ? payload : { ...payload, publishedVersion: worldVersion };
        onTransactionCommit(() => { void this.sharedWorldCache?.setChunk(this.sharedChunkKey(cacheKey, worldVersion), current); });
        return this.storeChunk(cacheKey, current);
      }
    }

    const pendingKey = `${cacheKey}:${worldVersion}`;
    let pending = this.pendingChunkBuilds.get(pendingKey);
    if (!pending) {
      pending = this.buildChunkPayload(countryId, chunkX, chunkY, lod, country, cacheKey, worldVersion);
      this.pendingChunkBuilds.set(pendingKey, pending);
    }
    try {
      const payload = await pending;
      onTransactionCommit(() => { void this.sharedWorldCache?.setChunk(this.sharedChunkKey(cacheKey, payload.publishedVersion), payload); });
      return payload;
    } catch (error) {
      if (error instanceof StaleChunkBuildError && retryAttempt < 2 && !isTransactionActive()) {
        return await this.getChunkPayload(countryId, chunkX, chunkY, lod, retryAttempt + 1);
      }
      throw error;
    } finally {
      if (this.pendingChunkBuilds.get(pendingKey) === pending) this.pendingChunkBuilds.delete(pendingKey);
    }
  }

  private async publishChunkPayload(countryId: string, payload: ChunkPayloadDto): Promise<boolean> {
    return this.publishChunkPayloads(countryId, [payload]);
  }

  private async publishChunkPayloads(countryId: string, payloads: readonly ChunkPayloadDto[]): Promise<boolean> {
    if (payloads.length === 0) return true;
    return transaction(this.db, async () => {
      // Serialize publication with canonical mutations. If publishing wins,
      // the later mutation deletes this row; if mutation wins, its new world
      // version prevents an old in-flight build from being persisted.
      const country = await this.db.prepare("SELECT world_version FROM countries WHERE id = ? FOR KEY SHARE")
        .get(countryId) as Row | undefined;
      if (!country || payloads.some((payload) => Number(country.world_version) !== payload.publishedVersion)) return false;
      const publishedAt = now();
      const rows = payloads.map((payload) => ({
        chunk_x: payload.chunkX,
        chunk_y: payload.chunkY,
        lod: payload.lod,
        content_hash: payload.contentHash,
        payload_json: payload,
        published_at: publishedAt,
      }));
      await this.db.prepare(`INSERT INTO world_chunk_payloads_v1
        (country_id, chunk_x, chunk_y, lod, content_hash, payload_json, published_at)
        SELECT ?, row.chunk_x, row.chunk_y, row.lod, row.content_hash, row.payload_json, row.published_at
        FROM jsonb_to_recordset(?::jsonb) AS row(
          chunk_x integer, chunk_y integer, lod text, content_hash text, payload_json jsonb, published_at timestamptz
        )
        ON CONFLICT (country_id, chunk_x, chunk_y, lod) DO UPDATE SET
          content_hash = EXCLUDED.content_hash,
          payload_json = EXCLUDED.payload_json,
          published_at = EXCLUDED.published_at`).run(countryId, JSON.stringify(rows));
      await this.db.prepare(`WITH stale AS (
        SELECT country_id, chunk_x, chunk_y, lod FROM world_chunk_payloads_v1
        WHERE country_id = ? ORDER BY published_at DESC
        OFFSET ?
      )
      DELETE FROM world_chunk_payloads_v1 AS payload USING stale
      WHERE payload.country_id = stale.country_id
        AND payload.chunk_x = stale.chunk_x AND payload.chunk_y = stale.chunk_y AND payload.lod = stale.lod`).run(
        countryId, AppService.PUBLISHED_CHUNK_LIMIT_PER_COUNTRY,
      );
      return true;
    });
  }

  private async buildChunkPayload(
    countryId: string,
    chunkX: number,
    chunkY: number,
    lod: ChunkLod,
    country: Row,
    cacheKey: string,
    worldVersion: number,
    publish = true,
    spatialSnapshot?: ViewportSpatialSnapshot,
  ): Promise<ChunkPayloadDto> {
    this.cacheCounters.chunks.builds++;
    const seed = Number(country.seed);
    const terrainProfile = parseWorldTerrainProfile(country.terrain_profile_json);
    const minX = chunkX * CHUNK_SIZE;
    const minY = chunkY * CHUNK_SIZE;
    const chunkBounds = { minX, minY, maxX: minX + CHUNK_SIZE - 1, maxY: minY + CHUNK_SIZE - 1 };
    const roadRows = (bounds: Rect) => this.roadsInBounds(countryId, bounds);
    const surfaceScope = lod === "DETAIL" ? expandRect(chunkBounds, 4) : chunkBounds;
    const [surfaceRoads, nearbyDistricts, nearbyCities, nearbyTasks, nearbyFeatures] = spatialSnapshot
      ? [
          spatialSnapshot.roads.filter((road) => contains(surfaceScope, road)),
          spatialSnapshot.districts.flatMap((district) => {
            const cells = district.cells.filter((cell) => contains(surfaceScope, cell));
            return cells.length > 0 ? [{ ...district, cells }] : [];
          }),
          lod === "DETAIL"
            ? spatialSnapshot.cities.filter((city) => intersects(city.bounds, expandRect(chunkBounds, 96)))
            : [],
          spatialSnapshot.tasks.filter((task) => task.footprint.some((cell) => contains(surfaceScope, cell))
            || lod === "DETAIL" && task.accessPath.some((cell) => contains(surfaceScope, cell))),
          spatialSnapshot.features.filter((feature) => feature.footprint.some((cell) => contains(surfaceScope, cell))
            || feature.accessPath.some((cell) => contains(surfaceScope, cell))),
        ]
      : await Promise.all([
          roadRows(surfaceScope),
          this.districtsInBounds(countryId, surfaceScope),
          lod === "DETAIL" ? this.citiesInBounds(countryId, expandRect(chunkBounds, 96)) : Promise.resolve([]),
          this.tasksInBounds(countryId, surfaceScope, lod === "DETAIL"),
          this.featuresInBounds(countryId, surfaceScope),
        ]);
    const roads = surfaceRoads.filter((road) => contains(chunkBounds, road));
    const districts = nearbyDistricts.flatMap((district) => {
      const cells = district.cells.filter((cell) => contains(chunkBounds, cell));
      return cells.length === 0 ? [] : [{
        id: district.id, cityId: district.cityId, name: district.name, deadline: district.deadline,
        status: district.status, color: district.color, archetype: district.archetype, cells,
      }];
    });
    const chunkTasks = nearbyTasks.filter((task) => task.footprint.some((cell) => contains(chunkBounds, cell)));
    const defectSummaryByTask = new Map<string, ChunkDefectSummary>();
    if (spatialSnapshot) {
      for (const task of chunkTasks) {
        const summary = spatialSnapshot.defectSummaryByTask.get(task.id);
        if (summary) defectSummaryByTask.set(task.id, summary);
      }
    } else if (lod === "DETAIL" && chunkTasks.length > 0) {
      const rows = await this.db.prepare(`SELECT task_id, status, COUNT(*) AS count FROM task_defects_v18
        WHERE task_id = ANY(?::text[]) AND status <> 'FIXED' GROUP BY task_id, status`)
        .all(chunkTasks.map((task) => task.id)) as Row[];
      for (const row of rows) {
        const taskId = String(row.task_id);
        const summary = defectSummaryByTask.get(taskId) ?? { open: 0, inProgress: 0, verifying: 0, active: 0 };
        const count = Number(row.count);
        if (row.status === "OPEN") summary.open += count;
        else if (row.status === "IN_PROGRESS") summary.inProgress += count;
        else if (row.status === "VERIFYING") summary.verifying += count;
        summary.active += count;
        defectSummaryByTask.set(taskId, summary);
      }
    }
    const cityNames = new Map(nearbyCities.map((city) => [city.id, city.name]));
    const worldFeatures = lod === "OVERVIEW" ? [] : nearbyFeatures
      .filter((feature) => feature.footprint.some((cell) => contains(chunkBounds, cell))
        || feature.accessPath.some((cell) => contains(chunkBounds, cell)))
      .map((feature) => feature.kind === "CITY_SIGN" && feature.cityId
        ? { ...feature, label: cityNames.get(feature.cityId) } : feature);
    const surfaceContext = lod === "OVERVIEW" ? (() => {
      const roadKeys = new Set(roads.map(cellKey));
      const blockedKeys = new Set([
        ...chunkTasks.flatMap((task) => task.footprint).map(cellKey),
        ...nearbyFeatures.flatMap((feature) => feature.footprint).map(cellKey),
      ]);
      const paths = new Map<string, SurfaceCellDto>();
      const publish = (cell: Cell) => {
        const key = cellKey(cell);
        if (contains(chunkBounds, cell) && !roadKeys.has(key) && !blockedKeys.has(key)) {
          paths.set(key, { ...cell, kind: "PATH", finish: "PAVERS" });
        }
      };
      for (const road of roads) {
        for (const cell of neighbors4(road)) {
          const key = cellKey(cell);
          if (contains(chunkBounds, cell) && !roadKeys.has(key) && !blockedKeys.has(key) && !paths.has(key)) {
            paths.set(key, { ...cell, kind: "SIDEWALK" });
          }
        }
      }
      for (const district of nearbyDistricts) for (const lot of district.lots) {
        if (!lot.taskId) continue;
        for (const cell of lot.sharedAccess ?? []) publish(cell);
      }
      for (const cell of buildingGapPaths(nearbyDistricts, nearbyTasks)) publish(cell);
      for (const cell of buildingApronCells({
        tasks: nearbyTasks,
        roads: new Map(roads.map((road) => [cellKey(road), road])),
        blocked: blockedKeys,
        isSurfaceTerrain: (cell) => isBuildableTerrain(terrainAt(seed, cell.x, cell.y, terrainProfile).terrain),
      })) publish(cell);
      for (const task of nearbyTasks) if (task.visualKind === "PARK" && task.stage >= 2) {
        for (const cell of greenAreaPathCells(task.footprint, task.visualAssetKey)) {
          if (contains(chunkBounds, cell) && !roadKeys.has(cellKey(cell))) {
            paths.set(cellKey(cell), { ...cell, kind: "PATH", finish: "PAVERS" });
          }
        }
      }
      for (const task of nearbyTasks) if (task.accessKind === "PATH") {
        for (const cell of task.accessPath) publish(cell);
      }
      return [...paths.values()];
    })() : [...buildSurfaceMap({
      roads: new Map(surfaceRoads.map((road) => [cellKey(road), road])),
      cities: nearbyCities,
      districts: nearbyDistricts,
      tasks: nearbyTasks,
      features: nearbyFeatures,
      isSurfaceTerrain: (cell) => isBuildableTerrain(terrainAt(seed, cell.x, cell.y, terrainProfile).terrain),
    }).values()];
    const surfaces = surfaceContext.filter(surface => contains(chunkBounds, surface));
    const decorationHalo = buildDecorationHardHalo({
      chunkBounds, surfaceScope, roads: surfaceRoads, tasks: nearbyTasks,
      features: nearbyFeatures, reservedSites: nearbyDistricts.flatMap(district => district.lots),
    });

    const content: Omit<ChunkPayloadV2Dto, "contentHash"> = {
      payloadVersion: 2,
      generatorVersion: "block-v1",
      terrainSeed: seed,
      terrainProfile,
      publishedVersion: worldVersion,
      lod,
      chunkX,
      chunkY,
      size: CHUNK_SIZE,
      roadRuns: compactRoadRuns([...roads].sort((left, right) => left.y - right.y || left.x - right.x)),
      surfaceRuns: compactSurfaceRuns([...surfaces].sort((left, right) => left.y - right.y || left.x - right.x)),
      districts: [...districts].sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0)
        .map(({ cells, ...district }) => ({ ...district, cellRuns: compactCellRuns(cells) })),
      plannedSites: nearbyDistricts.flatMap(d=>d.lots.filter(lot=>lot.vacant && contains(chunkBounds,lot.origin)).map(lot=>({id:lot.id,origin:lot.origin,width:lot.width,height:lot.height,kind:lot.slotKind ?? "BUILDING",serviceRole:lot.serviceRole}))),
      blockPlaques: nearbyDistricts.flatMap(d => (d.blockPlaques ?? []).filter(plaque => contains(chunkBounds, plaque.origin))),
      tasks: chunkTasks.map((task) => ({
        id: task.id, taskNumber: task.taskNumber, cityId: task.cityId, districtId: task.districtId, title: task.title,
        ...(task.currentDistrictId?{currentDistrictId:task.currentDistrictId}:{}),
        workItemType: task.workItemType,
        ...(lod === "DETAIL" && defectSummaryByTask.has(task.id) ? { defectSummary: defectSummaryByTask.get(task.id) } : {}),
        status: task.status, progress: task.progress, stage: task.stage,
        buildingType: task.buildingType, serviceRole: task.serviceRole, visualKind: task.visualKind, visualAssetKey: task.visualAssetKey,
        platformType: task.platformType, origin: task.origin, footprint: task.footprint, accessPath: task.accessPath, siteBounds: task.siteBounds,
      })),
      worldFeatures: [...worldFeatures].sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0),
      decorationContext: {
        treeGeometryVersion: 7,
        lightingVersion: 1,
        surfaceHaloRuns: compactSurfaceRuns(surfaceContext.filter(cell => !contains(chunkBounds, cell) && contains(surfaceScope, cell))),
        blockedCellRuns: decorationHalo,
        cityBounds: nearbyCities.map((city) => city.bounds)
          .sort((left, right) => left.minY - right.minY || left.minX - right.minX || left.maxY - right.maxY || left.maxX - right.maxX),
        districts: nearbyDistricts.map((district) => ({
          id: district.id,
          status: district.status,
          archetype: district.archetype,
          cellRuns: compactCellRuns(district.cells.filter((cell) => contains(surfaceScope, cell))),
        })).filter((district) => district.cellRuns.length > 0)
          .sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0),
        tasks: lod === "DETAIL" ? nearbyTasks.map((task) => ({
          id: task.id,
          taskNumber: task.taskNumber,
          visualKind: task.visualKind,
          stage: task.stage,
          footprint: task.footprint,
          accessPath: task.accessPath,
        })).sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0) : [],
      },
    };
    const payload: ChunkPayloadV2Dto = { ...content, contentHash: chunkPayloadContentHash(content) };
    if ((this.knownWorldVersions.get(countryId) ?? worldVersion) > worldVersion) throw new StaleChunkBuildError();
    if (!publish) return payload;
    if (!await this.publishChunkPayload(countryId, payload)) throw new StaleChunkBuildError();
    return this.storeChunk(cacheKey, payload);
  }

  chunkForCell(cell: Cell): { chunkX: number; chunkY: number } {
    return { chunkX: floorDiv(cell.x, CHUNK_SIZE), chunkY: floorDiv(cell.y, CHUNK_SIZE) };
  }

  async listEvents(countryId: string, afterId = 0): Promise<RealtimeEvent[]> {
    return (await this.db.prepare("SELECT * FROM events WHERE country_id = ? AND id > ? ORDER BY id LIMIT 500").all(countryId, afterId) as Row[]).map((row) => ({
      id: Number(row.id), countryId, type: String(row.type), worldVersion: Number(row.world_version), payload: json<Record<string, unknown>>(row.payload_json), createdAt: String(row.created_at),
    }));
  }
}
