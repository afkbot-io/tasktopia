import type { ProjectLifecycle, ProjectStatus } from "./project-lifecycle";

export type TaskStatus = "PLANNING" | "STARTED" | "IN_PROGRESS" | "TESTING" | "COMPLETED";
export type DistrictStatus = "PLANNED" | "ACTIVE" | "COMPLETED" | "ABANDONED";
export type CityStatus = ProjectStatus;
export type TaskPriority = "LOW" | "NORMAL" | "HIGH" | "CRITICAL";
export type WorkItemType = "TASK" | "BUG" | "RELEASE" | "HOTFIX";
export type TaskDefectStatus = "OPEN" | "IN_PROGRESS" | "VERIFYING" | "FIXED";
export type Estimate = 1 | 2 | 3 | 6;
export type TerrainKind = "GRASS" | "MEADOW" | "FOREST" | "HILL" | "MOUNTAIN" | "SAND" | "WET_SAND" | "CLAY" | "STONE" | "SHALLOW_WATER" | "DEEP_WATER" | "DIRT";
export type PlatformKind = "YARD" | "STONE" | "ASPHALT" | "SERVICE" | "PARK";
export type CityMorphology = "BALANCED" | "DENSE_CORE" | "GARDEN_CITY" | "POLYCENTRIC";
export type DistrictArchetype = "NEW_BUILD" | "PRIVATE" | "MIXED_URBAN" | "COMMERCIAL" | "CIVIC";
export type SurfaceKind = "SIDEWALK" | "PATH" | "DRIVEWAY" | "SHOULDER" | "CROSSWALK";
export type WorldFeatureKind = "CITY_SIGN" | "BUS_STOP" | "SERVICE_STATION" | "ROADSIDE_DECOR" | "PARK" | "GROVE" | "RUIN" | "LANDMARK" | "COUNTRY_ARCHIVE" | "AIRPORT" | "TASK_CONTINUATION";
export type CardinalOrientation = "N" | "E" | "S" | "W";
export type CountryRole = "OWNER" | "MEMBER" | "VIEWER";
export const MCP_SCOPES = [
  "country:read", "country:write", "cities:write", "districts:write", "tasks:read", "tasks:create", "tasks:write", "comments:write",
] as const;
export type McpScope = (typeof MCP_SCOPES)[number];
export const MCP_READ_SCOPES: readonly McpScope[] = ["country:read", "tasks:read"];

export function mcpScopesForRole(role: CountryRole): readonly McpScope[] {
  if (role === "OWNER") return MCP_SCOPES;
  if (role === "VIEWER") return MCP_READ_SCOPES;
  return MCP_SCOPES.filter(scope => scope !== "country:write");
}

export type Cell = { x: number; y: number };
export type Rect = { minX: number; minY: number; maxX: number; maxY: number };

export type CountryDto = ProjectLifecycle & {
  id: string;
  name: string;
  description: string;
  goal: string;
  productContext: string;
  successCriteria: string;
  constraints: string;
  worldVersion: number;
  generatorVersion: "block-v1";
  createdAt: string;
};

export type CountryAccessDto = CountryDto & {
  role: CountryRole;
  memberCount: number;
};

export type WorldManifestDto = {
  terrainSeed: number;
  terrainProfile?: import("./world-terrain-profile").WorldTerrainProfile;
  generatorVersion: CountryDto["generatorVersion"];
  assetRevision: string;
  worldRevision: number;
  chunkSize: number;
  viewBounds: Rect;
};

export type CountryMemberDto = {
  userId: string;
  email: string;
  name: string;
  role: CountryRole;
  joinedAt: string;
};

export type AccountRefDto = { id: string; email: string; name: string };

export type CityDto = ProjectLifecycle & {
  id: string;
  name: string;
  description: string;
  goal: string;
  acceptanceCriteria: string;
  deadline: string | null;
  status: CityStatus;
  center: Cell;
  bounds: Rect;
  styleId: string;
  morphology: CityMorphology;
  createdAt: string;
};

export type PlannedLotDto = {
  serviceRole?: import("./block-world").BlockServiceRole;
  slotKind?: "BUILDING" | "PARK" | "WATER" | "PARKING";
  id: string;
  origin: Cell;
  width: number;
  height: number;
  taskId: string | null;
  /** Current semantic block identity; used to compose shared streets. */
  groupId?: string;
  /** Current slot's pedestrian access path, derived from its block template. */
  sharedAccess?: Cell[];
  /** Demolished building site (пустырь): kept reserved until redevelopment. */
  vacant?: boolean;
};

export type DistrictDto = {
  blockPlaques?: BlockPlaqueDto[];
  id: string;
  cityId: string;
  name: string;
  goal: string;
  description: string;
  deadline: string | null;
  status: DistrictStatus;
  capacitySp: number;
  cells: Cell[];
  lots: PlannedLotDto[];
  growthDirection: "N" | "E" | "S" | "W";
  archetype: DistrictArchetype;
  color: string;
  createdAt: string;
};

export type TaskCommentDto = {
  id: string;
  taskId: string;
  body: string;
  actor: string;
  createdAt: string;
};

export type TaskLinkDto = {
  url: string;
  title: string;
  actor: string;
  addedAt: string;
};

export type TaskAttachmentDto = {
  id: string;
  taskId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  actor: string;
  createdAt: string;
};

export type TaskDocumentDto = {
  id: string;
  taskId: string;
  fileName: string;
  title: string;
  content: string;
  isDefault: boolean;
  position: number;
  actor: string;
  updatedAt: string;
};

export type TaskChecklistItemDto = {
  id: string;
  taskId: string;
  title: string;
  done: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
};

export type ArchiveRecordKind = "PROJECT" | "REPOSITORY" | "ARCHITECTURE" | "CONVENTION" | "ENVIRONMENT" | "TEMPLATE";

export type CountryArchiveDto = {
  id: string;
  countryId: string;
  name: "Государственный архив";
  stage: 1 | 2 | 3 | 4;
  recordCount: number;
  createdAt: string;
  updatedAt: string;
};

export type ArchiveRecordDto = {
  id: string;
  archiveId: string;
  countryId: string;
  kind: ArchiveRecordKind;
  title: string;
  body: string;
  sourceUrl: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
};

export type TaskSearchResultDto = {
  id: string;
  taskNumber: number;
  title: string;
  workItemType: WorkItemType;
  status: TaskStatus;
  progress: number;
  stage: number;
  cityId: string;
  cityName: string;
  cityCenter: Cell;
  cityBounds: Rect;
  districtId: string;
  currentDistrictId?: string;
  districtName: string;
  origin: Cell;
};

/** Current task location, resolved only through the requesting user's memberships. */
export type TaskResolutionDto = TaskSearchResultDto & { countryId: string };

/**
 * Immutable world-language snapshot attached to a durable task event.
 * Notification copy must describe the entity as it was when the event
 * happened, while the city viewport lets the client open its exact building.
 */
export type BuildingEventContext = {
  id: string;
  taskNumber: number;
  title: string;
  visualKind: "BUILDING" | "PARK";
  status: TaskStatus;
  progress: number;
  stage: number;
  origin: Cell;
  country: Pick<CountryDto, "id" | "name">;
  city: Pick<CityDto, "id" | "name" | "center" | "bounds">;
  district: Pick<DistrictDto, "id" | "name">;
};

export type TaskEventDto = {
  id: number;
  taskId: string;
  type: "CREATED" | "TITLE_CHANGED" | "STATUS_CHANGED" | "COMMENT_ADDED" | "ASSIGNEE_CHANGED" | "FIELDS_UPDATED" | "SPRINT_CONTINUED" | "DEFECT_CREATED" | "DEFECT_UPDATED" | "LINK_ADDED" | "LINK_REMOVED" | "ATTACHMENT_ADDED" | "DOCUMENT_UPDATED" | "DOCUMENT_DELETED" | "CHECKLIST_REPLACED" | "CHECKLIST_ITEM_UPDATED";
  actor: string;
  actorUserId: string | null;
  details: Record<string, unknown>;
  createdAt: string;
};

export type TaskDefectDto = {
  id: string;
  taskId: string;
  title: string;
  description: string;
  reproductionSteps: string;
  actualResult: string;
  expectedResult: string;
  status: TaskDefectStatus;
  fixedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TaskDto = {
  id: string;
  taskNumber: number;
  cityId: string;
  districtId: string;
  /** Physical home stays in districtId; present when work continues elsewhere. */
  currentDistrictId?: string;
  title: string;
  description: string;
  workItemType: WorkItemType;
  acceptanceCriteria: string;
  systemAnalysis: string;
  architecture: string;
  designSystem: string;
  implementationPlan: string;
  estimate: Estimate;
  priority: TaskPriority;
  status: TaskStatus;
  progress: number;
  dueAt: string | null;
  buildingType: string;
  serviceRole?: import("./block-world").BlockServiceRole;
  visualKind: "BUILDING" | "PARK";
  visualAssetKey: string;
  platformType: PlatformKind;
  origin: Cell;
  footprint: Cell[];
  siteBounds?: Rect;
  entrance: Cell;
  accessPath: Cell[];
  accessKind: Extract<SurfaceKind, "PATH" | "DRIVEWAY">;
  stage: number;
  createdAt: string;
  updatedAt: string;
  mergeRequests: TaskLinkDto[];
  attachments?: TaskAttachmentDto[];
  documents?: TaskDocumentDto[];
  checklist?: TaskChecklistItemDto[];
  comments?: TaskCommentDto[];
  creator?: AccountRefDto | null;
  assignee?: AccountRefDto | null;
  assigneeRole?: string | null;
  forUser?: AccountRefDto | null;
  dependencies?: { id: string; taskNumber: number; title: string; status: TaskStatus }[];
  events?: TaskEventDto[];
  defects?: TaskDefectDto[];
};

export type RoadCellDto = Cell & {
  mask: number;
  structure: "ROAD" | "BRIDGE";
  roadClass: "LOCAL" | "COLLECTOR" | "ARTERIAL" | "HIGHWAY";
  /** Explicit narrow physical envelope for intercity roads with a higher
   * material class. Legacy broad roads keep their existing inferred profile. */
  widthCells?: 3;
};

export type TerrainCellDto = Cell & {
  terrain: TerrainKind;
  variant: number;
};

export type SurfaceCellDto = Cell & {
  kind: SurfaceKind;
  orientation?: "H" | "V";
  finish?: "EARTH" | "PAVERS" | "ASPHALT";
};

export type WorldFeatureDto = {
  id: string;
  cityId: string | null;
  districtId: string | null;
  parentFeatureId: string | null;
  kind: WorldFeatureKind;
  assetKind: "PROP" | "BUILDING" | "AREA";
  assetKey: string;
  origin: Cell;
  footprint: Cell[];
  orientation: CardinalOrientation;
  accessPath: Cell[];
  developmentStage: 1 | 2 | 3 | 4 | 5;
  label?: string;
  continuation?: { taskId: string | null; taskNumber: number; title: string; sequence: number;
    outcome: "OPEN" | "CARRIED" | "COMPLETED" | "REMOVED"; status: TaskStatus | null; progress: number | null;
    homeDistrictId: string | null; currentDistrictId: string | null };
  siteMarker?: {
    kind: "RUINED" | "RELOCATED";
    permanent: true;
    targetTaskId: string | null;
    snapshot: { taskNumber: number; title: string; buildingFamily: string; lastStage: 1|2|3|4|5; recordedAt: string };
    variant: "brick" | "frame" | "overgrown";
  };
};

export type DecorationDto = {
  id: string;
  kind: string;
  origin: Cell;
};

export type ChunkDistrictDto = Pick<DistrictDto, "id" | "cityId" | "name" | "deadline" | "status" | "color" | "archetype"> & {
  cells: Cell[];
};

export type ChunkTaskDto = Pick<TaskDto,
  "id" | "taskNumber" | "cityId" | "districtId" | "currentDistrictId" | "title" | "workItemType" | "status" | "progress" | "stage" | "buildingType" | "serviceRole" | "visualKind" | "visualAssetKey" | "platformType" | "origin" | "footprint" | "accessPath" | "siteBounds"
> & {
  defectSummary?: { open: number; inProgress: number; verifying: number; active: number };
};

export type PlannedSiteDto = { id: string; origin: Cell; width: number; height: number; kind: "BUILDING" | "PARK" | "WATER" | "PARKING"; serviceRole?: import("./block-world").BlockServiceRole };
export type BlockPlaqueDto = { id: string; origin: Cell; label: string; taskCount: number };

export type ChunkDto = {
  blockPlaques?: BlockPlaqueDto[];
  plannedSites?: PlannedSiteDto[];
  chunkX: number;
  chunkY: number;
  size: number;
  terrain: TerrainCellDto[];
  roads: RoadCellDto[];
  surfaces: SurfaceCellDto[];
  districts: ChunkDistrictDto[];
  tasks: ChunkTaskDto[];
  decorations: DecorationDto[];
  worldFeatures: WorldFeatureDto[];
  worldVersion: number;
};

export type ChunkLod = "DETAIL" | "OVERVIEW";

export type CellRunDto = { start: Cell; end: Cell };
export type RoadRunDto = CellRunDto & Pick<RoadCellDto, "mask" | "structure" | "roadClass" | "widthCells">;
export type SurfaceRunDto = CellRunDto & Pick<SurfaceCellDto, "kind" | "finish">;

/**
 * Compact persisted/wire representation. Deterministic environment arrays are
 * reconstructed in a browser worker instead of crossing the network.
 */
export type CompactChunkDistrictDto = Omit<ChunkDistrictDto, "cells"> & { cellRuns: CellRunDto[] };
export type CompactDecorationDistrictDto = Omit<
  Pick<ChunkDistrictDto, "id" | "status" | "archetype" | "cells">,
  "cells"
> & { cellRuns: CellRunDto[] };

/**
 * Endpoint-based read model. Canonical editing and generation may keep cells,
 * but the browser receives linear geometry once and expands it in its worker.
 */
export type ChunkPayloadV2Dto = Pick<ChunkDto, "chunkX" | "chunkY" | "size" | "tasks" | "worldFeatures" | "plannedSites" | "blockPlaques"> & {
  payloadVersion: 2;
  contentHash: string;
  generatorVersion: "block-v1";
  terrainSeed: number;
  terrainProfile?: import("./world-terrain-profile").WorldTerrainProfile;
  publishedVersion: number;
  lod: ChunkLod;
  baseLayerOnly?: true;
  roadRuns: RoadRunDto[];
  surfaceRuns: SurfaceRunDto[];
  districts: CompactChunkDistrictDto[];
  decorationContext: {
    treeGeometryVersion: 7;
    lightingVersion: 1;
    /** Read-only paving halo for crowns, lamps and frontage; never rendered. */
    surfaceHaloRuns: SurfaceRunDto[];
    /** Hard off-chunk roads/occupied footprints/access, plus reserved sites
     * clipped to the local chunk AND halo (site entities are origin-owned).
     * Paving is NOT hard occupancy and belongs only in surfaceHaloRuns. */
    blockedCellRuns: CellRunDto[];
    cityBounds: Rect[];
    districts: CompactDecorationDistrictDto[];
    tasks: Array<Pick<ChunkTaskDto, "id" | "taskNumber" | "visualKind" | "stage" | "footprint" | "accessPath">>;
  };
};

export type ChunkPayloadDto = ChunkPayloadV2Dto;

export type ViewportPayloadDto = {
  payloadVersion: 1;
  lod: ChunkLod;
  chunks: ChunkPayloadDto[];
};

export type BootstrapDto = {
  user: { id: string; email: string; name: string };
  country: CountryDto;
  countries: CountryAccessDto[];
  countryRole: CountryRole;
  archive: CountryArchiveDto;
  initialCity: CityDto | null;
  viewBounds: Rect;
  worldManifest: WorldManifestDto;
  /** Durable events at or below this id are already reflected in bootstrap. */
  eventCursor: number;
  stats: { cities: number; districts: number; tasks: number; activeDistricts: number; unfinishedBuildings: number };
  chunkSize: number;
  assetVersion: 4;
};

export type PlanCityDto = CityDto & {
  districtCount: number;
  taskCount: number;
};

export type PlanCityPageDto = {
  items: PlanCityDto[];
  nextCursor: string | null;
};

export type McpTokenDto = {
  id: string;
  name: string;
  prefix: string;
  countryId: string | null;
  countryName: string | null;
  scopes: McpScope[];
  expiresAt: string | null;
  expired: boolean;
  createdAt: string;
  revokedAt: string | null;
  lastUsedAt: string | null;
};

export type PlanDistrictDto = Pick<DistrictDto,
  "id" | "cityId" | "name" | "goal" | "description" | "deadline" | "status" | "capacitySp" | "archetype" | "color" | "createdAt"
> & {
  taskCount: number;
};

export type PlanTaskDto = Pick<TaskDto,
  "id" | "taskNumber" | "cityId" | "districtId" | "title" | "workItemType" | "estimate" | "priority" | "status" | "progress" | "dueAt" | "stage" | "updatedAt"
> & { activeDefectCount: number };

export type RealtimeEvent = {
  id: number;
  countryId: string;
  type: string;
  worldVersion: number;
  payload: Record<string, unknown>;
  createdAt: string;
};

export const TASK_STAGE: Record<TaskStatus, number> = {
  PLANNING: 1,
  STARTED: 2,
  IN_PROGRESS: 3,
  TESTING: 4,
  COMPLETED: 5,
};

export const STATUS_PROGRESS_RANGE: Record<TaskStatus, readonly [number, number]> = {
  PLANNING: [0, 0], STARTED: [0, 0], IN_PROGRESS: [1, 79], TESTING: [80, 99], COMPLETED: [100, 100],
};
