import { planCityAirServices,sampleCityAirService } from "../../shared/city-air-service";
import { addTransportWalkways } from "../transport-walkways";
import { airportFacilityTaskAt,airportSiteIntersectsRect,drawCityAirportSites,selectAirportApronTasks } from "../airport-site-view";
import { createCityRoadEventView } from "../city-road-event-view";
import { planRoadEpisode, roadEpisodePose, type RoadEpisode } from "../city-road-events";
import { createCityCinematicView } from "../city-cinematic-view";
import { createEverydayController,prepareEverydayAsync,type PreparedEveryday } from '../city-everyday-controller';
import { createCityResidentItinerary } from '../city-resident-itinerary';
import { createEverydayView } from '../city-everyday-view';
import { createCloudShadowView } from '../city-cloud-shadow-view';
import { prepareWetCellIndexAsync } from '../city-weather';
import { createTransitStopView } from '../city-transit-stop-view';
import { createCityTransportFurnitureView } from '../city-transport-furniture-view';
import { resolveCityTransportFurniture } from '../../shared/city-transport-furniture';
import { prepareTransitStopIndexAsync,type TransitStopIndex } from '../city-transit-stop-index';
import { CityEventDirector, type CityEventLease } from '../city-event-director';
import { createCityEventSiteIndex, prepareCityEventSiteIndexAsync, type CityEventSiteIndex } from '../city-event-site-index';
import { cityBusInspection } from '../city-bus-inspection';
import { createTaskActivityController } from '../task-activity-feedback';
import { createTaskActivityView } from '../task-activity-view';
import { cinematicMarkerMatches } from "../city-cinematics";
import { playCitySound, silenceCityAudio, unlockCityAudio, cityAudioMetrics } from "../city-audio";
import { planCityParking } from "../city-parking";
import { createCityEntityCollector } from "../city-entity-collector";
import { createRequiredEntityAssets } from "../city-entity-assets";
import { createCityMovementDependencies,needsMovementPreparation } from "../city-movement-dependencies";
import { CanonicalCityProjection } from "../canonical-city-projection";
import { planCityResidency, taskIntersectsResidentBounds } from "../city-residency";
import { cityGroundRangeForViewport, planCityGroundReadiness, cityResidentGroundReady } from "../city-ground-readiness";
import { CityCameraPresentation, type CityCameraPose } from "../city-camera-presentation";
import { CityWorldObservation } from "./CityWorldObservation";
import { CityWorldInspection,type InspectionSnapshot,type WorldInspection,type InspectionTarget } from "../city-world-inspection";
import { roadInspection } from "../city-road-inspection";
import { transportInspection } from "../city-transport-inspection";
import type { CityDevelopmentDto } from "../../shared/city-development";
import { cityMapKeyAction } from "../city-map-keyboard";
import { CityViewPublisher,CityViewRestoreQueue,readCityViewState,type CityViewState,type CityViewRestoreRequest,type CityViewChangeMeta } from "../city-view-state";
export type {CityViewState,CityViewRestoreRequest,CityViewChangeMeta} from "../city-view-state";
import { createCityLifeBlocker,cityLifeSitesAsync, planCityLife, cityLifePlanFitsSite, type CityLifeSite, type CityLifePlan } from "../city-life";
import { createCityLifeView } from "../city-life-view";
import { createNeighbourhoodController } from "../city-neighbourhood-controller";
import { worldDetailProfile } from "../world-detail-profile";
import { planCitySeaServices,sampleCitySeaService } from "../../shared/city-sea-service";
import { createTransportPassengerDirector } from "../transport-passenger-director";
import { transportPassengerProviders } from "../transport-passenger-providers";
import { citySceneChanges, sameCitySceneContent } from "../city-scene-content";
import { planCityRailServices, sampleCityRailService, type CityRailServicePlan } from "../../shared/city-rail-service";
import { readServerWorldTime } from "../server-world-clock";
import { AdaptiveWorldQuality } from "../adaptive-world-quality";
import { readWorldPreferences, subscribeWorldPreferences } from "../world-preferences";
import { planConstructionLife, constructionWorkerPose, type ConstructionLifeSite } from "../construction-life";
import { dependencySegments, type MapDependencySelection } from "../map-dependencies";
import { createTaskFocusView } from "../task-focus-view";
import { taskAttentionAlpha } from "../task-focus-presentation";
import { continuationConstructionContext } from '../task-continuation-presentation';
import { blockPlaqueRange } from "../../shared/block-plaque";
import { mapPaddingWorkPriority, visibleMapPaddingReady, waitForVisibleMapWork } from "../map-frame-work";
import { planCityRailway, railwayIntersectsRect, type CityRailway } from "../city-railway";
import { drawCityPorts } from "../city-port-view";
import { drawCityRailway,drawCityRailwayBridge } from "../city-railway-view";
import { transportBuildingArt } from "../../shared/transport-building-art";
import { drawAirportApron } from "../airport-apron-view";
import { isGroundPlantingStrip } from "../../shared/green-area";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import "pixi.js/unsafe-eval";
import "../map-texture-loader";
import { Application, Assets, Cache, Container, FederatedPointerEvent, Graphics, Matrix, Rectangle, Sprite, Text, TextStyle, Texture } from "pixi.js";
import { ATLAS_CLOUD_SPRITES, PROP_ATLAS, PROP_CATALOG, PROP_SPRITES, TILE_SPRITES, gameAssetUrl, getBuilding, illuminatedPropKey } from "../../shared/catalog";
import { MICRO_ANIMAL_SPECIES, microAmbientAssetUrls, microAmbientSprite, microDirection } from "../../shared/micro-ambient";
import { microIncidentResponder } from "../micro-incident-responder";
import { roadBandRole, roadMarkingAxis } from "../../shared/road-profile";
import {
  roadAtlasConnectionMask,
  roadAtlasOverlayTile,
  roadAtlasSurfaceTile,
  roadAtlasTile,
  type RoadAtlasOverlay,
  type RoadAtlasSurface,
} from "../../shared/road-atlas";
import type { BootstrapDto, Cell, ChunkDistrictDto, ChunkDto, ChunkPayloadDto, ChunkTaskDto, PlannedSiteDto, Rect, RoadCellDto, SurfaceCellDto, ViewportPayloadDto, WorldFeatureDto, WorldManifestDto } from "../../shared/contracts";
import { CITY_SCENE_SCHEMA_VERSION, type CitySceneDto } from "../../shared/city-scene-contract";
import { loadCityScene } from "../map-scene-cache";
import { citySceneResponseMetrics } from "../city-scene-response";
import { isBuildableTerrain, isWater, terrainAt } from "../../shared/world-terrain";
import { parseWorldTerrainProfile } from "../../shared/world-terrain-profile";
import { encodeTerrainSample } from "../../shared/world-chunk-payload";
import { apiWithMetrics } from "../api";
import { ChunkMaterializer, chunkMaterializationMetrics, recommendedChunkWorkerCount } from "../chunk-materializer";
import { patchChunkPayloadTaskStatuses, patchChunkTaskStatuses, type ChunkTaskStatusPatch } from "../chunk-task-patches";
import { loadGameAssets } from "../game-asset-loader";
import { AssetLease, leasedAssetCount } from "../asset-lease-registry";
import { mapInvalidationAffectsCity, mapInvalidationImpact, type MapInvalidation } from "../map-invalidation";
import { RetainedCitySceneRefresh } from "../retained-city-scene-refresh";
import { cityRetryPlan } from "../city-retry-plan";
import { drainGroundBakeFrame, INITIAL_GROUND_BAKE_BUDGET_MS, type GroundBakeWork } from "../ground-bake-budget";
import { createGroundTerrainSampler } from "../ground-terrain-sampler";
import { CityRoadPadding, type CityRoadPaddingChunk } from "../city-road-padding";
import { CityTerrainPadding, type TerrainGroundChunk } from "../city-terrain-padding";
import { GroundTextureBaker } from "../ground-texture-baker";
import { CityTreePadding } from "../city-tree-padding";
import { retryFailedPadding } from "../padding-retry";
import { IMMEDIATE_PADDING_CELL_LIMIT, planImmediatePadding } from "../immediate-padding-plan";
import { createDistrictTerritory } from "../district-territory";
import { districtDevelopmentState, planDistrictDevelopment, createDistrictDevelopmentGeometry } from "../district-development";
import { drawDistrictDevelopment, drawDevelopmentEmphasis, drawDevelopmentOutline } from "../district-development-view";
import { RollingPerformanceMetric } from "../rolling-performance-metric";
import { nextSeededRandom, nextWithoutUTurn } from "../agent-routing";
import { createAgentRoutePlanner,createAgentRoutePlannerAsync } from "../agent-route-planner";
import { buildingNumberLabel, retainBuildingNumberFont } from "../building-number-label";
import { advanceCityMobilityFrame,createCityMobility,createCityMobilityAsync,prepareCityMobilityNetworkAsync,readPreparedCityMobilityGeometry,type PreparedCityMobilityGeometry } from "../city-mobility";
import { CITY_MOBILITY_SIGNAL_STATE_ENCODING,encodeCityMobilitySignalState } from "../city-mobility-signal-telemetry";
import { CityMovementPreparation,prepareLatestCityLife } from "../city-movement-preparation";
import { cityMovementTimeoutMs } from "../city-movement-deadline";
import { yieldPreparationTask } from "../../shared/cooperative-preparation";
import { buildCityWalkNetworkAsync } from "../city-walk-network";
import { placeCityMobilitySignalPosts } from "../city-mobility-signal-posts";
import { createCitySignalPresentation } from "../city-signal-presentation";
import { reconcileEntityViews, type EntityViewRecord } from "../entity-reconciler";
import { incidentMode, incidentRenderSignature, incidentVisualLayout, incidentVisualProfile, incidentWaterJetFrame, incidentWaterTargetFrame, planIncidentEngines, type IncidentMode, type IncidentVisualProfile } from "../task-incidents";
import { INCIDENT_FRAME_MS, incidentBadge, incidentEffectPixels } from "../incident-pixels";
import { siteMarkerPresentation, siteRubbleLayout } from "../site-marker-presentation";
import {
  chunkRangeForViewport,
  cameraTerrainPadding,
  progressiveChunkPlan,
  clampCameraPosition,
  fitCameraScale,
  CITY_CAMERA_MIN_SCALE,
  cityDetailFocusBounds,
  nextCameraTargetScale,
  pixelPerfectCameraScale,
  smoothCameraScale,
} from "../world-camera";
import type { AtlasWheelNavigation } from "../atlas-zoom-navigation";
import { WORLD_LAYER_ORDER, type WorldLayerName } from "../world-layer-order";
import { readWorldLighting } from "../world-light-clock";
import {
  buildingBadgePresentation,
  buildingBadgePosition,
  buildingInteractiveBounds,
  buildingPlatformPresentation,
  taskPlatformCellPresentation,
  taskPlatformCells,
} from "../world-building-presentation";
import { residentGroundPosition, pixelAgentPose, pixelAgentIsRegistered } from "../resident-presentation";
import { SEED_TERRAIN_COLORS, seedTerrainCellPresentation } from "../seed-terrain-presentation";
import type { WorldObjectKind } from "../world-object-depth";
import { WorldDepthSorter,applyWorldDepthOrder } from "../world-depth-sorter";
import { overviewFromDetailChunk } from "../world-chunk-cache";
import { greenAreaDecorStage, greenAreaSurfaceLayout, type GreenAreaDevelopmentStage } from "../../shared/green-area";
import { taskParkDecorLayout, taskParkingMarkings } from "../../shared/task-park";
import { publicSpaceRenderStage } from "../../shared/public-space-stage";
import {
  CONSTRUCTION_DETAIL_SPEC_BY_KEY,
  constructionStageLayout,
  type ConstructionDetailPlacement,
  type ConstructionTile,
} from "../../shared/construction-stage";
import { atlasTerrainConnectionMask, atlasTerrainKindFromWorld, atlasTerrainTile, type AtlasTerrainKind } from "../../shared/atlas-scene";
import { bindMapPointerGestures } from "../map-pointer-gesture";
import { decorationWorldAnchor, decorationSpriteCellBounds } from "../decoration-placement";
import { pixelAtlasFrame } from "../pixel-atlas-frame";
import { stopPixiApplication } from "../pixi-app-lifecycle";
import { availableMapArea, revealCameraPosition, type ScreenRect } from "../city-task-camera";

const CELL_SIZE = 8;
const DETAIL_LOD_SCALE = 1;
const DETAIL_LOD_ENTER_SCALE = 1;
const DETAIL_LOD_EXIT_SCALE = 1;
// JSON and PNG decoding are deliberately separate pipelines. Holding a chunk
// request slot while Pixi downloads sprites made every slow image stall all
// following chunks in waves of three.
const CHUNK_FETCH_CONCURRENCY = 8;
const CHUNK_ASSET_CONCURRENCY = 6;
const CHUNK_DATA_CACHE_LIMIT = 48;
const CHUNK_PAYLOAD_CACHE_LIMIT = 160;
const OVERVIEW_GROUND_TEXTURE_RESOLUTION = 0.5;
const GROUND_CACHE_LIMIT = 48;
// Ultra-wide overview cameras can keep more than the base GPU-cache budget
// visible at once. Bake those large offscreen surfaces at one pixel per eight
// source pixels; nearest-neighbour upscaling preserves the pixel-art contract
// while keeping the coherent LOD swap bounded on low-throughput GPUs.
const ULTRA_WIDE_GROUND_TEXTURE_RESOLUTION = 0.125;
const TASK_STATUS_PATCH_LIMIT = 512;
type MapLod = "DETAIL" | "OVERVIEW";
const GROUND_PRESERVING_EVENTS = new Set([
  "task.fields_updated", "task.renamed", "task.defect_created", "task.defect_updated",
  "city.updated", "city.renamed", "district.updated", "district.renamed",
  "district.activated", "district.completed",
  "archive.record_created", "archive.record_deleted",
]);
type FocusArea = { point: Cell; bounds: Rect; taskId?: string };
function buildingFocusArea(origin: Cell, taskId?: string): FocusArea {
  return {
    point: origin,
    taskId,
    bounds: { minX: origin.x - 14, minY: origin.y - 14, maxX: origin.x + 14, maxY: origin.y + 14 },
  };
}
type IncidentView = {
  signature: string;
  container: Container;
  mode: IncidentMode;
  profile: IncidentVisualProfile;
  fullResponse: boolean;
  flames: Array<{ frameA: Graphics; frameB: Graphics }>;
  smokePlumes: Array<{ frameA: Graphics; frameB: Graphics }>;
  beacon: Graphics;
  water: Graphics;
  waterJet: { source: { x: number; y: number }; targets: Array<{ x: number; y: number }>; targetIndex: number };
  phaseMs: number;
  animationFrame: number;
};
type WorldRuntime = {
  setActive(active: boolean): void;
  focus(area: FocusArea): void;
  invalidateBatch(events: readonly MapInvalidation[]): void;
  retry(): void;
  setViewBounds(bounds: Rect): void;
  restoreView(view:CityViewState):void;
};

function exposeRollingMetric(
  host: HTMLDivElement,
  prefix: string,
  metric: RollingPerformanceMetric,
  value: number,
  unit: "Ms" | "Bytes" = "Ms",
): void {
  metric.record(value);
  const snapshot = metric.snapshot();
  const format = (sample: number) => unit === "Bytes" ? String(Math.round(sample)) : sample.toFixed(1);
  host.dataset[`${prefix}${unit}`] = format(snapshot.last);
  host.dataset[`${prefix}Max${unit}`] = format(snapshot.max);
  host.dataset[`${prefix}P50${unit}`] = format(snapshot.p50);
  host.dataset[`${prefix}P95${unit}`] = format(snapshot.p95);
  host.dataset[`${prefix}P99${unit}`] = format(snapshot.p99);
  host.dataset[`${prefix}Samples`] = String(snapshot.samples);
}

const TERRAIN_COLORS = SEED_TERRAIN_COLORS;
const GRID_DIRECTIONS = [
  { x: 0, y: -1, bit: 1 }, { x: 1, y: 0, bit: 2 }, { x: 0, y: 1, bit: 4 }, { x: -1, y: 0, bit: 8 },
] as const;

const parkStage = publicSpaceRenderStage;

const TASK_STATUS_LABEL: Record<ChunkTaskDto["status"], string> = {
  PLANNING: "Планируется", STARTED: "Начата", IN_PROGRESS: "В работе", TESTING: "Проверяется", COMPLETED: "Завершена",
};

function position(cell: Cell): { x: number; y: number } {
  return { x: cell.x * CELL_SIZE, y: cell.y * CELL_SIZE };
}

function key(cell: Cell): string { return `${cell.x},${cell.y}`; }

function chunkKey(chunkX: number, chunkY: number): string { return `${chunkX},${chunkY}`; }

function concurrencyGate(limit: number): <T>(task: () => Promise<T>) => Promise<T> {
  let active = 0;
  const queue: Array<() => void> = [];
  const release = () => {
    active -= 1;
    queue.shift()?.();
  };
  return async function run<T>(task: () => Promise<T>): Promise<T> {
    if (active >= limit) await new Promise<void>((resolve) => queue.push(resolve));
    active += 1;
    try { return await task(); }
    finally { release(); }
  };
}

function loadTextureAssets(urls: string[]): Promise<void> {
  return loadGameAssets({
    load: (assets) => Assets.load(assets),
    add: (assets) => {
      for (const asset of assets) Assets.resolver.removeAlias(asset.alias);
      Assets.add(assets);
    },
  }, urls);
}

const propFrameByUrl = new Map(Object.entries(PROP_CATALOG).flatMap(([kind, prop]) => {
  const frame = PROP_ATLAS.frames[kind];
  return frame ? [[prop.path, frame] as const] : [];
}));

function cachedTexture(url: string): Texture | undefined {
  const frame = propFrameByUrl.get(url);
  if (frame && Cache.has(PROP_ATLAS.path)) {
    return atlasFrameTexture(PROP_ATLAS.path, frame.x, frame.y, frame.width, frame.height);
  }
  return Cache.has(url) ? Cache.get<Texture>(url) : undefined;
}

// A sheet frame is immutable and shared by every matching terrain or road cell. This
// bounds derived Pixi textures to the authored atlas vocabulary instead of
// allocating one wrapper per cell and per visited city.
const atlasFrameTextureCache = new Map<string, Texture>();

function atlasFrameTexture(url: string, sourceX: number, sourceY: number, width: number, height = width): Texture {
  const cacheKey = `${url}:${sourceX}:${sourceY}:${width}:${height}`;
  const cached = atlasFrameTextureCache.get(cacheKey);
  const sheet = cachedTexture(url);
  if (cached && sheet && cached.source === sheet.source) return cached;
  if (cached) atlasFrameTextureCache.delete(cacheKey);
  if (!sheet) return Texture.EMPTY;
  const texture = new Texture({
    source: sheet.source,
    frame: new Rectangle(sourceX, sourceY, width, height),
  });
  texture.source.scaleMode = "nearest";
  atlasFrameTextureCache.set(cacheKey, texture);
  return texture;
}

function sprite(url: string, x: number, y: number): Sprite {
  const result = new Sprite(cachedTexture(url) ?? Texture.EMPTY);
  result.texture.source.scaleMode = "nearest";
  result.position.set(x, y);
  return result;
}

function terrainSprite(cell: ChunkDto["terrain"][number], terrainAtCell: (column: number, row: number) => AtlasTerrainKind | undefined): Sprite {
  const kind = atlasTerrainKindFromWorld(cell.terrain);
  const tile = atlasTerrainTile(kind, "city", cell.x, cell.y, atlasTerrainConnectionMask(kind, cell.x, cell.y, terrainAtCell));
  const texture = atlasFrameTexture(gameAssetUrl(tile.url), tile.sourceX, tile.sourceY, tile.tileSize);
  const p = position(cell);
  const result = new Sprite(texture);
  result.position.set(p.x, p.y);
  // Ground must cover its substrate equally inside the city and in exterior
  // padding; translucency exposes the rectangular city-only fallback below.
  return result;
}

function atlasSprite(tile: { url: string; sourceX: number; sourceY: number; tileSize: number }, cell: Cell): Sprite {
  const p = position(cell);
  const result = new Sprite(atlasFrameTexture(gameAssetUrl(tile.url), tile.sourceX, tile.sourceY, tile.tileSize));
  result.position.set(p.x, p.y);
  return result;
}

type SurfacePlacement = Cell & { family: RoadAtlasSurface };
type TerrainPlacement = Cell & { kind: AtlasTerrainKind };

function addSurfacePlacements(group: Container, placements: SurfacePlacement[]): void {
  const families = new Map(placements.map((cell) => [key(cell), cell.family]));
  const unique = new Map(placements.map((cell) => [key(cell), cell]));
  for (const cell of unique.values()) {
    const mask = roadAtlasConnectionMask(cell.family, cell.x, cell.y, (column, row) => families.get(key({ x: column, y: row })));
    group.addChild(atlasSprite(roadAtlasSurfaceTile(cell.family, cell.x, cell.y, mask), cell));
  }
}

function addTerrainPlacements(group: Container, placements: TerrainPlacement[]): void {
  const kinds = new Map(placements.map((cell) => [key(cell), cell.kind]));
  for (const cell of placements) {
    const mask = atlasTerrainConnectionMask(cell.kind, cell.x, cell.y, (column, row) => kinds.get(key({ x: column, y: row })));
    const tile = atlasTerrainTile(cell.kind, "city", cell.x, cell.y, mask);
    group.addChild(atlasSprite(tile, cell));
  }
}

function surfaceAtlasFamily(cell: SurfaceCellDto): RoadAtlasSurface | undefined {
  if (cell.kind === "SIDEWALK") return "PAVEMENT";
  if (cell.kind === "DRIVEWAY") return "DRIVEWAY";
  if (cell.kind === "PATH") {
    if (cell.finish === "PAVERS") return "PATH_PAVERS";
    if (cell.finish === "ASPHALT") return "PATH_ASPHALT";
    return "PATH_EARTH";
  }
  return undefined;
}

function drawSurface(cell: SurfaceCellDto, surfaces: Map<string, SurfaceCellDto>): Sprite | undefined {
  const family = surfaceAtlasFamily(cell);
  if (!family) return undefined;
  const mask = roadAtlasConnectionMask(family, cell.x, cell.y, (column, row) => {
    const neighbor = surfaces.get(key({ x: column, y: row }));
    return neighbor ? surfaceAtlasFamily(neighbor) : undefined;
  });
  return atlasSprite(roadAtlasSurfaceTile(family, cell.x, cell.y, mask), cell);
}

function drawRoad(cell: RoadCellDto, surfaces: Map<string, SurfaceCellDto>, roads: Map<string, RoadCellDto>): Container {
  const group = new Container();
  group.addChild(atlasSprite(roadAtlasTile(cell), cell));
  const addOverlay = (kind: RoadAtlasOverlay) => group.addChild(atlasSprite(roadAtlasOverlayTile(kind, cell.x, cell.y), cell));
  const crossing = surfaces.get(key(cell));
  if (crossing?.kind === "CROSSWALK") {
    addOverlay(crossing.orientation === "V" ? "CROSSWALK_V" : "CROSSWALK_H");
  } else {
    const markingAxis = roadMarkingAxis(roads, cell);
    if (markingAxis) addOverlay(markingAxis === "H" ? "MARKING_H" : "MARKING_V");
  }
  const directionNames = ["N", "E", "S", "W"] as const;
  for (let direction = 0; direction < GRID_DIRECTIONS.length; direction += 1) {
    const config = GRID_DIRECTIONS[direction]!;
    const directionName = directionNames[direction]!;
    const neighborRoad = roads.get(key({ x: cell.x + config.x, y: cell.y + config.y }));
    if (cell.structure === "ROAD" && neighborRoad?.structure === "BRIDGE") {
      addOverlay(`BRIDGE_PORTAL_${directionName}`);
    }
    if (cell.mask & config.bit) continue;
    if (cell.structure === "BRIDGE") addOverlay(`BRIDGE_RAIL_${directionName}`);
  }
  return group;
}

export function drawDistrictBoundary(district: ChunkDistrictDto, tooltipLayer: Container): Container {
  const group = new Container();
  group.eventMode = "static";
  group.cursor = "help";
  const territory = createDistrictTerritory(district.cells, CELL_SIZE);
  group.hitArea = territory;
  group.interactiveChildren = false;
  const graphics = new Graphics();
  const cells = new Set(district.cells.map(key));
  const color = Number.parseInt(district.color.slice(1), 16);
  for (const cell of district.cells) {
    const p = position(cell);
    for (let direction = 0; direction < GRID_DIRECTIONS.length; direction += 1) {
      const delta = GRID_DIRECTIONS[direction]!;
      if (cells.has(key({ x: cell.x + delta.x, y: cell.y + delta.y }))) continue;
      if (direction === 0) graphics.moveTo(p.x, p.y).lineTo(p.x + CELL_SIZE, p.y);
      else if (direction === 1) graphics.moveTo(p.x + CELL_SIZE, p.y).lineTo(p.x + CELL_SIZE, p.y + CELL_SIZE);
      else if (direction === 2) graphics.moveTo(p.x, p.y + CELL_SIZE).lineTo(p.x + CELL_SIZE, p.y + CELL_SIZE);
      else graphics.moveTo(p.x, p.y).lineTo(p.x, p.y + CELL_SIZE);
    }
  }
  graphics.stroke({ color, width: district.status === "ACTIVE" ? 2.6 : 1.2, alpha: district.status === "ACTIVE" ? 1 : 0.62, cap: "square" });
  // Semantic territory already owns every hit, including detached parcels.
  // Drawing a nearly invisible quad per cell only adds mesh/upload work.
  group.addChild(graphics);
  let tooltip: Container | undefined;
  let tooltipHeight = 0;
  const showTooltip = (event: FederatedPointerEvent) => {
    const point = event.getLocalPosition(group);
    const anchor = territory.anchorAt(point.x, point.y);
    if (!anchor) { if (tooltip) tooltip.visible = false; return; }
    if (!tooltip) {
      const deadline = district.deadline ? `\nДедлайн: ${new Date(district.deadline).toLocaleDateString("ru-RU")}` : "\nДедлайн не задан";
      const label = new Text({
        text: `${district.name}${deadline}`, resolution: 4,
        style: new TextStyle({ fontFamily: "Manrope, sans-serif", fontSize: 8, fontWeight: "700", lineHeight: 11, fill: 0xf0f2e7 }),
      });
      const panel = new Graphics().roundRect(-5, -5, label.width + 10, label.height + 10, 3)
        .fill({ color: 0x10251d, alpha: 0.98 }).stroke({ color, width: 1 });
      tooltip = new Container(); tooltip.eventMode = "none"; tooltip.addChild(panel, label);
      tooltipHeight = label.height;
      tooltipLayer.addChild(tooltip);
    }
    tooltip.position.set(anchor.x * CELL_SIZE, anchor.y * CELL_SIZE - tooltipHeight - 12);
    tooltip.visible = true;
  };
  group.on("pointerover", showTooltip);
  group.on("pointermove", showTooltip);
  group.on("pointerout", () => { if (tooltip) tooltip.visible = false; });
  group.once("destroyed", () => {
    if (!tooltip?.destroyed) {
      tooltip?.removeFromParent();
      tooltip?.destroy({ children: true });
    }
  });
  return group;
}

function drawAreaPlatform(footprint: Cell[], stage: GreenAreaDevelopmentStage, assetKey: string): Container {
  const group = new Container();
  const surfaces: SurfacePlacement[] = [];
  const terrain: TerrainPlacement[] = [];
  for (const { x, y, role } of greenAreaSurfaceLayout(footprint, stage, assetKey)) {
    if (role === "BOUNDARY") surfaces.push({ x, y, family: "PAVEMENT" });
    else if (role === "PATH") surfaces.push({ x, y, family: "PATH_PAVERS" });
    else if (role === "PARKING") surfaces.push({ x, y, family: "DRIVEWAY" });
    else if (role === "BASIN" || role === "EARTH") surfaces.push({ x, y, family: "PATH_EARTH" });
    else terrain.push({ x, y, kind: role === "WATER" ? "shallow_water" : "meadow" });
  }
  addTerrainPlacements(group, terrain);
  addSurfacePlacements(group, surfaces);
  return group;
}

function drawPlatform(task: ChunkTaskDto): Container {
  const group = new Container();
  const surfaces: SurfacePlacement[] = [];
  const terrain: TerrainPlacement[] = [];
  if (task.visualKind === "PARK") {
    return drawAreaPlatform(task.footprint, parkStage(task.stage), task.visualAssetKey);
  }
  const entry = getBuilding(task.buildingType);
  for (const cell of taskPlatformCells(task.footprint, task.stage)) {
    const presentation = taskPlatformCellPresentation(entry);
    if (presentation.family === "surface") surfaces.push({ ...cell, family: presentation.key });
    else terrain.push({ ...cell, kind: atlasTerrainKindFromWorld(presentation.key) });
  }
  addTerrainPlacements(group, terrain);
  addSurfacePlacements(group, surfaces);
  return group;
}

function updateParkLighting(view: Container, night: boolean): void {
  if (view.label?.startsWith("park-light:")) {
    const kind = view.label.slice("park-light:".length);
    const texture = cachedTexture(PROP_CATALOG[night ? illuminatedPropKey(kind) : kind]!.path);
    if (view instanceof Sprite && texture) view.texture = texture;
  } else if (view.label === "park-light-pool") view.alpha = night ? 1 : 0;
  for (const child of view.children) updateParkLighting(child, night);
}

function drawTaskPark(task: ChunkTaskDto, onSelect: (taskId: string) => void, tooltipLayer: Container): Container {
  const group = new Container();
  const bounds = {
    minX: Math.min(...task.footprint.map((cell) => cell.x)), maxX: Math.max(...task.footprint.map((cell) => cell.x)),
    minY: Math.min(...task.footprint.map((cell) => cell.y)), maxY: Math.max(...task.footprint.map((cell) => cell.y)),
  };
  const width = (bounds.maxX - bounds.minX + 1) * CELL_SIZE;
  const height = (bounds.maxY - bounds.minY + 1) * CELL_SIZE;
  // Root.y is the ground contact for global world sorting, like buildings and
  // permanent sites. Keep authored content in unchanged north-west coordinates.
  group.position.set(bounds.minX * CELL_SIZE, bounds.minY * CELL_SIZE + height);
  const content = new Container(); content.y = -height; group.addChild(content);
  group.eventMode = "static";
  group.cursor = "pointer";
  group.hitArea = new Rectangle(0, -height, width, height);
  if (parkStage(task.stage) < 5 && !isGroundPlantingStrip(width / CELL_SIZE, height / CELL_SIZE, task.visualAssetKey)) {
    // Public-space works stay inside their ground parcel, including1-cell strips.
    content.addChild(new Graphics().rect(0.5, 0.5, width - 1, height - 1)
      .stroke({ color: 0xc7b782, width: 1 }));
  }
  const decor = taskParkDecorLayout(task.footprint, parkStage(task.stage), task.visualAssetKey, task.taskNumber)
    .sort((left, right) => left.origin.y + left.height - right.origin.y - right.height || left.origin.x - right.origin.x);
  for (const placement of decor) {
    const metadata = PROP_CATALOG[placement.kind];
    if (!metadata) continue;
    const view = sprite(
      metadata.path,
      (placement.origin.x - bounds.minX) * CELL_SIZE + metadata.footprint.width * CELL_SIZE / 2,
      (placement.origin.y - bounds.minY + metadata.footprint.height) * CELL_SIZE,
    );
    view.anchor.set(metadata.anchor.x / metadata.size.width, metadata.anchor.y / metadata.size.height);
    if (illuminatedPropKey(placement.kind) !== placement.kind) {
      view.label = `park-light:${placement.kind}`;
      const pool = new Graphics(); pool.label = "park-light-pool"; pool.eventMode = "none";
      const x = Math.max(0, view.x - 7), y = Math.max(0, view.y - 4);
      pool.rect(x, y, Math.min(14, width - x), Math.min(8, height - y)).fill({ color: 0xffdc8f, alpha: .3 });
      content.addChildAt(pool, 0);
    }
    content.addChild(view);
  }
  updateParkLighting(content, readWorldLighting().lamps >= .4);
  if (task.visualAssetKey === "urban-parking") {
    const paint = new Graphics();
    for (const line of taskParkingMarkings(task.footprint, parkStage(task.stage))) paint.rect(line.x, line.y, line.width, line.height).fill(0xd1c69b);
    content.addChild(paint);
  }
  const badge = buildingBadgePresentation(task.taskNumber, task.stage);
  // A one-cell planting strip remains clickable, but its number must not
  // cover a neighbouring parcel. The hover tooltip retains the full identity.
  if (width >= badge.width + 4 && height >= badge.height + 4) {
    const badgeX = width - badge.width / 2 - 2;
    const badgeY = height - badge.height / 2 - 2;
    content.addChild(new Graphics()
      .roundRect(badgeX - badge.width / 2, badgeY - badge.height / 2, badge.width, badge.height, 1)
      .fill(0x10251d).stroke({ color: badge.borderColor, width: 1 }));
    const label = buildingNumberLabel(badge);
    label.anchor.set(0.5); label.position.set(badgeX, badgeY); content.addChild(label);
  }
  let tooltip: Container | undefined;
  group.on("pointerover", () => {
    if (!tooltip) {
      const text = new Text({
        text: `#${task.taskNumber} · ${task.title}\n${TASK_STATUS_LABEL[task.status]} · ${task.progress}%`, resolution: 4,
        style: new TextStyle({ fontFamily: "Manrope, sans-serif", fontSize: 8, fontWeight: "600", lineHeight: 11, fill: 0xf0f2e7, wordWrap: true, wordWrapWidth: 144 }),
      });
      const panel = new Graphics().roundRect(-5, -5, text.width + 10, text.height + 10, 3)
        .fill({ color: 0x10251d, alpha: 0.98 }).stroke({ color: 0x69ad67, width: 1 });
      tooltip = new Container(); tooltip.eventMode = "none"; tooltip.addChild(panel, text);
      tooltip.position.set(group.position.x + width / 2 - text.width / 2, group.position.y - height - text.height - 8);
      tooltipLayer.addChild(tooltip);
    }
    tooltip.visible = true;
  });
  group.on("pointerout", () => { if (tooltip) tooltip.visible = false; });
  group.once("destroyed", () => {
    if (!tooltip?.destroyed) { tooltip?.removeFromParent(); tooltip?.destroy({ children: true }); }
  });
  group.on("pointertap", (event: FederatedPointerEvent) => { event.stopPropagation(); onSelect(task.id); });
  return group;
}

function drawConstructionTiles(tiles: ConstructionTile[], footprintWidth: number): Container {
  const group = new Container();
  const left = -footprintWidth * CELL_SIZE / 2;
  for (const tile of tiles) {
    const view = sprite(TILE_SPRITES[tile.key]!, left + tile.x * CELL_SIZE + CELL_SIZE / 2, tile.y * CELL_SIZE + CELL_SIZE / 2);
    view.anchor.set(0.5);
    view.rotation = (tile.quarterTurns ?? 0) * Math.PI / 2;
    group.addChild(view);
  }
  return group;
}

function drawConstructionDetails(details: ConstructionDetailPlacement[], footprintWidth: number): Container {
  const group = new Container();
  const left = -footprintWidth * CELL_SIZE / 2;
  for (const detail of details) {
    const spec = CONSTRUCTION_DETAIL_SPEC_BY_KEY[detail.key];
    const view = sprite(
      PROP_SPRITES[detail.key]!,
      left + (detail.x + spec.footprint.width / 2) * CELL_SIZE,
      (detail.y + spec.footprint.height) * CELL_SIZE,
    );
    view.anchor.set(0.5, 1);
    group.addChild(view);
  }
  return group;
}

function drawBuilding(task: ChunkTaskDto, onSelect: (taskId: string) => void, tooltipLayer: Container): Container {
  if (task.visualKind === "PARK") return drawTaskPark(task, onSelect, tooltipLayer);
  const art = transportBuildingArt(task);
  task = { ...task, buildingType: art.key, origin: art.origin };
  const entry = getBuilding(task.buildingType);
  const group = new Container();
  group.eventMode = "static";
  group.cursor = "pointer";
  const entrance = entry.entrances[0] ?? { side: "S" as const, offset: Math.floor(entry.footprint.width / 2) };
  const construction = constructionStageLayout(entry.footprint, entrance, task.stage, task.taskNumber);
  const building = task.stage <= 2 ? null : sprite(entry.stages[task.stage - 1]!, 0, 0);
  building?.anchor.set(0.5, 1);
  const x = task.origin.x * CELL_SIZE + entry.footprint.width * CELL_SIZE / 2;
  const y = task.origin.y * CELL_SIZE + entry.footprint.height * CELL_SIZE;
  group.position.set(x, y);
  const interactive = buildingInteractiveBounds(entry, task.stage, construction.padDepth, CELL_SIZE);
  const visualHeight = -interactive.y;
  group.hitArea = new Rectangle(interactive.x, interactive.y, interactive.width, interactive.height);
  group.addChild(drawConstructionTiles(construction.rearFence, entry.footprint.width));
  if (task.stage <= 2) {
    group.addChild(drawConstructionTiles(construction.site, entry.footprint.width));
    group.addChild(drawConstructionDetails(construction.details, entry.footprint.width));
  }
  else if (building) group.addChild(building);
  group.addChild(drawConstructionTiles(construction.frontFence, entry.footprint.width));
  {
    const badge = buildingBadgePresentation(task.taskNumber, task.stage);
    const { x: badgeX, y: badgeY } = buildingBadgePosition(entry, badge);
    group.addChild(new Graphics()
      .roundRect(badgeX - badge.width / 2, badgeY - badge.height / 2, badge.width, badge.height, 1)
      .fill(0x10251d)
      .stroke({ color: badge.borderColor, width: 1 }));
    const label = buildingNumberLabel(badge);
    label.anchor.set(0.5); label.position.set(badgeX, badgeY); group.addChild(label);
  }
  let tooltip: Container | undefined;
  group.on("pointerover", () => {
    if (!tooltip) {
      // Compact card: task number + title, then stage and progress. The
      // long description preview used to turn dense districts into walls of
      // overlapping text; details live in the task modal one tap away.
      tooltip = new Container();
      tooltip.eventMode = "none";
      const tooltipText = new Text({
        text: `#${task.taskNumber} · ${task.title}\n${TASK_STATUS_LABEL[task.status]} · ${task.progress}%`,
        resolution: 4,
        style: new TextStyle({ fontFamily: "Manrope, sans-serif", fontSize: 8, fontWeight: "600", lineHeight: 11, fill: 0xf0f2e7, wordWrap: true, wordWrapWidth: 144 }),
      });
      const padding = 5;
      const panel = new Graphics().roundRect(-padding, -padding, tooltipText.width + padding * 2, tooltipText.height + padding * 2, 3)
        .fill({ color: 0x10251d, alpha: 0.98 }).stroke({ color: 0x648575, width: 1 });
      tooltip.addChild(panel, tooltipText);
      tooltip.position.set(
        group.position.x - tooltipText.width / 2,
        group.position.y - visualHeight - tooltipText.height - 8,
      );
      tooltipLayer.addChild(tooltip);
    }
    tooltip.visible = true;
  });
  group.on("pointerout", () => { if (tooltip) tooltip.visible = false; });
  group.once("destroyed", () => {
    if (!tooltip?.destroyed) {
      tooltip?.removeFromParent();
      tooltip?.destroy({ children: true });
    }
  });
  group.on("pointertap", (event: FederatedPointerEvent) => { event.stopPropagation(); onSelect(task.id); });
  return group;
}

function drawOverviewBuilding(task: ChunkTaskDto, onSelect: (taskId: string) => void): Container {
  const art = transportBuildingArt(task);
  task = { ...task, buildingType: art.key, origin: art.origin };
  const entry = getBuilding(task.buildingType);
  const group = new Container();
  group.eventMode = "static";
  group.cursor = "pointer";
  const colors = { HOUSE: 0xd0b27a, HIGHRISE: 0x6aa5b6, COMMERCIAL: 0xb9825e, CIVIC: 0xd2c8a8 } as const;
  const width = Math.max(CELL_SIZE, entry.footprint.width * CELL_SIZE - 2);
  const height = Math.max(CELL_SIZE, entry.footprint.height * CELL_SIZE - 2);
  group.position.set(task.origin.x * CELL_SIZE + 1, task.origin.y * CELL_SIZE + 1);
  group.hitArea = new Rectangle(0, 0, width, height);
  const fill = task.visualKind === "PARK" ? 0x638c4d : colors[entry.category];
  group.addChild(new Graphics().rect(0, 0, width, height).fill(fill).stroke({ color: 0x263945, width: 2 }));
  if (task.visualKind === "PARK") {
    group.addChild(new Graphics()
      .rect(Math.floor(width / 2) - 1, 1, 2, height - 2)
      .rect(1, Math.floor(height / 2) - 1, width - 2, 2)
      .fill(0xb7b8a2));
  }
  const progressWidth = Math.max(2, Math.floor((width - 2) * task.progress / 100));
  group.addChild(new Graphics().rect(1, height - 3, progressWidth, 2).fill(task.status === "COMPLETED" ? 0x69ad67 : 0xf2c84b));
  group.on("pointertap", (event: FederatedPointerEvent) => { event.stopPropagation(); onSelect(task.id); });
  return group;
}

function drawDecoration(decoration: ChunkDto["decorations"][number]): Sprite | null {
  const metadata = PROP_CATALOG[decoration.kind];
  if (!metadata) return null;
  const anchor = decorationWorldAnchor(decoration.kind, decoration.origin, metadata.footprint, CELL_SIZE);
  const result = sprite(
    metadata.path,
    anchor.x,
    anchor.y,
  );
  result.anchor.set(metadata.anchor.x / metadata.size.width, metadata.anchor.y / metadata.size.height);
  return result;
}

function isAnimatedDecoration(kind: string): boolean {
  return kind.startsWith("boat-");
}

function staticDecorationRenderSignature(decorations: Iterable<ChunkDto["decorations"][number]>): string {
  let primary = 0x811c9dc5;
  let secondary = 0x9e3779b9;
  let count = 0;
  const mix = (value: number) => {
    primary = Math.imul(primary ^ value, 0x01000193) >>> 0;
    secondary = Math.imul(secondary ^ value, 0x85ebca6b) >>> 0;
  };
  for (const decoration of decorations) {
    count += 1;
    for (const char of `${decoration.id}\u0000${decoration.kind}`) mix(char.charCodeAt(0));
    mix(decoration.origin.x);
    mix(decoration.origin.y);
  }
  return `${count}:${primary}:${secondary}`;
}

function drawWorldFeature(
  feature: WorldFeatureDto,
  includePlatform: boolean,
  onArchiveSelect: () => void,
  onSiteSelect: (feature: WorldFeatureDto) => void,
  parent?: WorldFeatureDto,
): { platform?: Container; visual?: Container } | null {
  if (!includePlatform) return null;
  // The stop registry owns viewport-bounded native sprites. Features still
  // supply permanent collision, paving and furniture exclusions to the scene.
  if (feature.kind==='BUS_STOP') return null;
  if (feature.kind === "RUIN") {
    if (feature.footprint.length === 0) return null;
    const visual = new Container();
    const width = (Math.max(...feature.footprint.map((cell) => cell.x)) - feature.origin.x + 1) * CELL_SIZE;
    const height = (Math.max(...feature.footprint.map((cell) => cell.y)) - feature.origin.y + 1) * CELL_SIZE;
    // Depth sorting uses ground contact, exactly as buildings and props do.
    // Keep drawing coordinates top-left inside a bottom-anchored root.
    visual.position.set(feature.origin.x * CELL_SIZE, feature.origin.y * CELL_SIZE + height);
    const content = new Container(); content.y = -height; visual.addChild(content);
    const foundation = new Graphics();
    for (const [x, y] of [[1, 1], [width - 6, 1], [1, height - 6], [width - 6, height - 6]]) {
      foundation.rect(x!, y!, 5, 1).rect(x!, y!, 1, 5).fill(0x8c9270);
    }
    content.addChild(foundation);
    for (const { key, x, y } of siteRubbleLayout(width, height, feature.siteMarker?.variant ?? "brick")) {
      const rubble = sprite(PROP_SPRITES[key]!, x, y); rubble.anchor.set(0.5, 1); content.addChild(rubble);
    }
    if (feature.siteMarker) {
      const presentation = siteMarkerPresentation();
      const text = new Text({ text: presentation.badge, resolution: 2, style: { fontFamily: "monospace", fontSize: 6, fontWeight: "bold", fill: presentation.color } });
      text.position.set(Math.round((width - text.width) / 2), Math.max(0, height - 8));
      const panel = new Graphics().rect(text.x - 2, text.y - 1, Math.ceil(text.width) + 4, 8).fill(0x30464c);
      content.addChild(panel, text);
      visual.eventMode = "static"; visual.cursor = "pointer";
      visual.hitArea = new Rectangle(0, -height, width, height);
      visual.on("pointertap", (event: FederatedPointerEvent) => { event.stopPropagation(); onSiteSelect(feature); });
    } else visual.eventMode = "none";
    return { visual };
  }
  if (feature.assetKind === "AREA") {
    return { platform: drawAreaPlatform(feature.footprint, feature.developmentStage, feature.assetKey) };
  }
  if (feature.assetKind === "PROP") {
    if (parent && parent.assetKind === "AREA" && parent.developmentStage < greenAreaDecorStage(feature.assetKey)) return null;
    const metadata = PROP_CATALOG[feature.assetKey];
    if (!metadata) return null;
    const prop = sprite(
      metadata.path,
      0, 0,
    );
    prop.anchor.set(metadata.anchor.x / metadata.size.width, metadata.anchor.y / metadata.size.height);
    const visual = new Container();
    visual.position.set(feature.origin.x * CELL_SIZE + metadata.footprint.width * CELL_SIZE / 2, feature.origin.y * CELL_SIZE + metadata.footprint.height * CELL_SIZE);
    visual.addChild(prop);
    if (feature.kind === "CITY_SIGN" && feature.label) {
      visual.eventMode = "static"; visual.cursor = "help";
      visual.hitArea = new Rectangle(-metadata.size.width / 2, -metadata.size.height, metadata.size.width, metadata.size.height);
      let tooltip: Container | undefined;
      visual.on("pointerover", () => {
        if (!tooltip) {
          const label = new Text({ text: feature.label!, resolution: 4, style: new TextStyle({ fontFamily: "Manrope, sans-serif", fontSize: 8, fontWeight: "800", fill: 0xf0f2e7 }) });
          const panel = new Graphics().roundRect(-5, -5, label.width + 10, label.height + 10, 3).fill({ color: 0x10251d, alpha: 0.98 }).stroke({ color: 0x5ba6ca, width: 1 });
          tooltip = new Container(); tooltip.eventMode = "none"; tooltip.position.set(-label.width / 2, -metadata.size.height - label.height - 8); tooltip.addChild(panel, label); visual.addChild(tooltip);
        }
        tooltip.visible = true;
      });
      visual.on("pointerout", () => { if (tooltip) tooltip.visible = false; });
    }
    return { visual };
  }
  const entry = getBuilding(feature.assetKey);
  const platform = includePlatform ? new Container() : undefined;
  if (platform) {
    const presentation = buildingPlatformPresentation(entry.platform);
    if (presentation.family === "surface") {
      addSurfacePlacements(platform, feature.footprint.map((cell) => ({ ...cell, family: presentation.key })));
    } else {
      addTerrainPlacements(platform, feature.footprint.map((cell) => ({ ...cell, kind: atlasTerrainKindFromWorld(presentation.key) })));
    }
  }
  const visual = sprite(entry.stages[4]!, feature.origin.x * CELL_SIZE + entry.footprint.width * CELL_SIZE / 2, feature.origin.y * CELL_SIZE + entry.footprint.height * CELL_SIZE);
  visual.anchor.set(0.5, 1);
  if(feature.continuation){
    const site=feature.continuation;
    visual.label=`task-continuation:${feature.id}:${site.taskNumber}`;
    visual.eventMode='static';visual.cursor=site.taskId?'pointer':'help';
    visual.hitArea=new Rectangle(-entry.spriteSize.width/2,-entry.spriteSize.height,entry.spriteSize.width,entry.spriteSize.height);
    const number=new Text({text:`↗ ${site.taskNumber} · ${site.sequence}`,resolution:3,
      style:new TextStyle({fontFamily:'Manrope, sans-serif',fontSize:6,fontWeight:'800',fill:0xf0f2e7})});
    const plate=new Container();plate.eventMode='none';
    const background=new Graphics().roundRect(-3,-2,number.width+6,number.height+4,1)
      .fill({color:0x10251d,alpha:.98}).stroke({color:site.outcome==='OPEN'?0xd8bd78:0x7f9e8c,width:1});
    plate.addChild(background,number);plate.position.set(-number.width/2,-entry.spriteSize.height-8);visual.addChild(plate);
    visual.on('pointertap',(event:FederatedPointerEvent)=>{event.stopPropagation();onSiteSelect(feature);});
  }
  if (feature.kind === "COUNTRY_ARCHIVE") {
    visual.eventMode = "static";
    visual.cursor = "pointer";
    visual.hitArea = new Rectangle(-entry.spriteSize.width / 2, -entry.spriteSize.height, entry.spriteSize.width, entry.spriteSize.height);
    let tooltip: Container | undefined;
    visual.on("pointerover", () => {
      if (!tooltip) {
        const label = new Text({ text: "Государственный архив", resolution: 4, style: new TextStyle({ fontFamily: "Manrope, sans-serif", fontSize: 8, fontWeight: "800", fill: 0xf0f2e7 }) });
        const panel = new Graphics().roundRect(-5, -5, label.width + 10, label.height + 10, 3).fill({ color: 0x10251d, alpha: 0.98 }).stroke({ color: 0xd3ad58, width: 1 });
        tooltip = new Container();
        tooltip.eventMode = "none";
        tooltip.position.set(-label.width / 2, -entry.spriteSize.height - label.height - 8);
        tooltip.addChild(panel, label);
        visual.addChild(tooltip);
      }
      tooltip.visible = true;
    });
    visual.on("pointerout", () => { if (tooltip) tooltip.visible = false; });
    visual.on("pointertap", (event: FederatedPointerEvent) => { event.stopPropagation(); onArchiveSelect(); });
  }
  return { platform, visual };
}
function drawIncidentWaterJet(
  graphics: Graphics, source: { x: number; y: number }, target: { x: number; y: number },
  timeMs: number, phaseMs: number,
): void {
  const frame = incidentWaterJetFrame(source, target, timeMs, phaseMs);
  graphics.clear();
  for (const pixel of frame.core) graphics.rect(pixel.x, pixel.y, 1, 1);
  graphics.fill(0x4b9fb9);
  for (const pixel of frame.highlights) graphics.rect(pixel.x, pixel.y, 1, 1);
  graphics.fill(0xc3f2f5);
  for (const pixel of frame.spray) graphics.rect(pixel.x, pixel.y, 1, 1);
  graphics.fill(0x77cddd);
}

function drawTaskIncident(task: ChunkTaskDto, mode: Exclude<IncidentMode, "NONE">, signature: string, fullResponse: boolean): IncidentView {
  const art = transportBuildingArt(task);
  task = { ...task, buildingType: art.key, origin: art.origin };
  const entry = getBuilding(task.buildingType);
  const building = task.visualKind === "BUILDING";
  const width = building ? entry.spriteSize.width : Math.max(8, ...task.footprint.map((cell) => (cell.x - task.origin.x + 1) * CELL_SIZE));
  const height = building ? entry.spriteSize.height : Math.max(8, ...task.footprint.map((cell) => (cell.y - task.origin.y + 1) * CELL_SIZE));
  const profile = incidentVisualProfile(task);
  const container = new Container();
  container.eventMode = "none";
  container.position.set(task.origin.x * CELL_SIZE + width / 2, task.origin.y * CELL_SIZE + height);
  const visualSeed = [...task.id].reduce((value, char) => ((value * 33) ^ char.charCodeAt(0)) >>> 0, 5381);
  const phaseMs = visualSeed % 700;
  const stageBounds = building ? entry.stageOpaqueBounds[task.stage - 1]! : undefined;
  const layout = incidentVisualLayout(width, height, profile, stageBounds);
  const makeFrames = (kind: "flame" | "smoke", anchor: { x: number; y: number }) => {
    const frames = [0, 1].map((frame) => {
      const graphics = new Graphics();
      for (const pixel of incidentEffectPixels(kind, frame)) graphics.rect(pixel.x, pixel.y, 1, 1).fill(pixel.color);
      graphics.position.set(anchor.x, anchor.y);
      graphics.visible = frame === 0;
      return graphics;
    });
    return { frameA: frames[0]!, frameB: frames[1]! };
  };
  const flames = layout.flameAnchors.map((anchor) => makeFrames("flame", anchor));
  const smokePlumes = layout.smokeAnchors.map((anchor) => makeFrames("smoke", anchor));
  const presentation = incidentBadge(mode);
  const badge = new Graphics().rect(-1, -1, 7, 7).fill(0x30464c);
  for (const pixel of presentation.pixels) badge.rect(pixel.x, pixel.y, 1, 1).fill(pixel.color);
  badge.position.set(Math.floor(width / 2) - 8, -height + 3);
  container.addChild(badge);

  // The response vehicle is an on-site overlay in the reserved one-cell
  // clearance, not a simulated traffic agent or a claim of road dispatch.
  const responder = microIncidentResponder(width);
  const beacon = new Graphics().rect(0, 0, 1, 1).fill(0x71d7f2);
  beacon.position.set(responder.beacon.x, responder.beacon.y);
  beacon.visible = fullResponse;
  if (fullResponse) {
    const engine = sprite(responder.visual.url, responder.center.x, responder.center.y);
    engine.anchor.set(0.5);
    container.addChild(engine);
  }
  const water = new Graphics();
  const targets = layout.flameAnchors.map((anchor) => ({ x: anchor.x, y: anchor.y - 2 }));
  const initialTarget = incidentWaterTargetFrame(targets, 0, phaseMs);
  const waterJet = { source: responder.hose, targets, targetIndex: initialTarget?.index ?? 0 };
  water.visible = fullResponse && profile.burning && Boolean(initialTarget);
  if (water.visible && initialTarget) drawIncidentWaterJet(water, waterJet.source, initialTarget.target, 0, phaseMs);
  container.addChild(water, ...smokePlumes.flatMap((plume) => [plume.frameA, plume.frameB]), ...flames.flatMap((flame) => [flame.frameA, flame.frameB]), beacon);
  return { signature, container, mode, profile, fullResponse, flames, smokePlumes, beacon, water, waterJet, phaseMs, animationFrame: -1 };
}

function requiredGroundAssets(chunks: Iterable<Pick<ChunkDto, "terrain">>, lod: MapLod): string[] {
  if (lod !== "DETAIL") return [];
  const urls = new Set<string>([
    gameAssetUrl("atlas/road-v2/road.png"),
    gameAssetUrl("atlas/road-v2/surface.png"),
    gameAssetUrl("atlas/road-v2/overlay.png"),
  ]);
  for (const chunk of chunks) for (const cell of chunk.terrain) urls.add(gameAssetUrl(
    atlasTerrainTile(atlasTerrainKindFromWorld(cell.terrain), "city", cell.x, cell.y, 0).url,
  ));
  return [...urls];
}

function ambientDetailAssets(): string[] {
  return microAmbientAssetUrls();
}

export function WorldCanvas({ initialView,restoreView,onViewChange, viewReaderRef, selectedTransportRoute,transportRevision = 0, dependencies, attentionIds, countryId, chunkSize, worldManifest, viewBounds, focusCity, initialCityScene, onCitySceneCommitted, startAtMinimumScale = false, active = true, focusTask, invalidations, onInvalidationsProcessed, showDistricts, onTaskSelect, onInspectTask, onDistrictSelect, onArchiveSelect, onSiteSelect, onReady, onFatalError, onZoomOutToPlanet, wheelNavigation }: {
  initialView?:CityViewState;restoreView?:CityViewRestoreRequest;onViewChange?:(view:CityViewState,meta?:CityViewChangeMeta)=>void;
  viewReaderRef?: { current: (() => CityViewState | undefined) | null };
  transportRevision?: number;selectedTransportRoute?:string;
  dependencies?: MapDependencySelection;
  attentionIds?: readonly string[];
  countryId: string;
  chunkSize: number;
  worldManifest: WorldManifestDto;
  viewBounds: Rect;
  focusCity?: Pick<NonNullable<BootstrapDto["initialCity"]>, "id" | "name" | "center" | "bounds"> | null;
  initialCityScene?: CitySceneDto;
  onCitySceneCommitted?: (countryId: string, scene: CitySceneDto) => void;
  startAtMinimumScale?: boolean;
  active?: boolean;
  focusTask?: { taskId: string; origin: Cell; token: number } | null;
  invalidations: readonly MapInvalidation[];
  onInvalidationsProcessed: (cursor: number) => void;
  showDistricts: boolean;
  onTaskSelect: (taskId: string, keepCamera?: boolean) => void;
  onInspectTask?: (countryId:string,taskId:string)=>void;
  onDistrictSelect?: (districtId: string) => void;
  onArchiveSelect: () => void;
  onSiteSelect: (feature: WorldFeatureDto) => void;
  onReady?: () => void;
  onFatalError?: (message: string) => void;
  onZoomOutToPlanet?: (focus?: { x: number; y: number }) => void;
  wheelNavigation: AtlasWheelNavigation;
}) {
  const [inspection,setInspection]=useState<InspectionSnapshot>();
  const observationRef=useRef<{close:()=>void;follow:()=>void;task:()=>void}|null>(null);
  const onInspectTaskRef=useRef(onInspectTask);useEffect(()=>{onInspectTaskRef.current=onInspectTask;},[onInspectTask]);
  const [firstFrameReady, setFirstFrameReady] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [mapLoadError, setMapLoadError] = useState<string>();
  const [transportLoadError,setTransportLoadError]=useState(false);
  const [rendererAttempt, setRendererAttempt] = useState(0);
  const hostRef = useRef<HTMLDivElement>(null);
  const keyboardHelpId=useId();
  const initialViewRef=useRef(readCityViewState(initialView));
  const restoreQueueRef=useRef(new CityViewRestoreQueue());
  const pendingFocusRef=useRef<FocusArea|undefined>(undefined);
  const focusRequestKey=focusTask?`${focusTask.token}:${focusTask.taskId}:${focusTask.origin.x}:${focusTask.origin.y}`:"";
  const handledFocusRef=useRef(focusRequestKey);
  const onViewChangeRef=useRef(onViewChange);
  useEffect(()=>{onViewChangeRef.current=onViewChange;},[onViewChange]);
  const selectedTransportRef=useRef(selectedTransportRoute);
  const renderTransportSelectionRef=useRef<(()=>void)|null>(null);
  useEffect(()=>{selectedTransportRef.current=selectedTransportRoute;renderTransportSelectionRef.current?.();},[selectedTransportRoute,firstFrameReady]);
  const dependencyRef = useRef(dependencies);
  const attentionRef = useRef<ReadonlySet<string> | undefined>(attentionIds === undefined ? undefined : new Set(attentionIds));
  const renderAttentionRef = useRef<(() => void) | null>(null);
  useEffect(() => { dependencyRef.current = dependencies; renderAttentionRef.current?.(); }, [dependencies]);
  useLayoutEffect(() => { attentionRef.current = attentionIds === undefined ? undefined : new Set(attentionIds); renderAttentionRef.current?.(); }, [attentionIds]);

  const districtLayerRef = useRef<Container | null>(null);
  const districtTooltipLayerRef = useRef<Container | null>(null);
  const runtimeRef = useRef<WorldRuntime | null>(null);
  const invalidationCursorRef = useRef(0);
  const activeRef = useRef(active);
  const showDistrictsRef = useRef(showDistricts);
  const onTaskSelectRef = useRef(onTaskSelect);
  const onDistrictSelectRef = useRef(onDistrictSelect);
  const onArchiveSelectRef = useRef(onArchiveSelect);
  const onSiteSelectRef = useRef(onSiteSelect);
  const onZoomOutToPlanetRef = useRef(onZoomOutToPlanet);
  const wheelNavigationRef = useRef(wheelNavigation);
  const onFatalErrorRef = useRef(onFatalError);
  const terrainSeed = worldManifest.terrainSeed;
  const terrainProfileKey = JSON.stringify(worldManifest.terrainProfile ?? null);
  const terrainProfile = useMemo(() => parseWorldTerrainProfile(JSON.parse(terrainProfileKey)), [terrainProfileKey]);
  const focusCityId = focusCity?.id;
  const focusArea = useMemo(() => {
    if (!focusCity) return undefined;
    return { point: focusCity.center, bounds: cityDetailFocusBounds(focusCity.center, focusCity.bounds) };
  }, [focusCity]);
  const homeFocusRef=useRef(focusArea);
  useEffect(()=>{homeFocusRef.current=focusArea;},[focusArea]);
  const focusX = focusArea?.point.x;
  const focusY = focusArea?.point.y;
  const focusMinX = focusArea?.bounds.minX;
  const focusMinY = focusArea?.bounds.minY;
  const focusMaxX = focusArea?.bounds.maxX;
  const focusMaxY = focusArea?.bounds.maxY;
  const viewBoundsKey = `${viewBounds.minX},${viewBounds.minY},${viewBounds.maxX},${viewBounds.maxY}`;
  const initialFocusRef = useRef(focusTask ? buildingFocusArea(focusTask.origin, focusTask.taskId) : focusArea);
  const initialViewBoundsRef = useRef(viewBounds);
  const initialCitySceneRef = useRef(initialCityScene);
  const onCitySceneCommittedRef = useRef(onCitySceneCommitted);
  useLayoutEffect(() => { onCitySceneCommittedRef.current = onCitySceneCommitted; }, [onCitySceneCommitted]);
  const initialMinimumScaleRef = useRef(startAtMinimumScale);
  const initialWorldRevisionRef = useRef(worldManifest.worldRevision);

  useEffect(() => {
    showDistrictsRef.current = showDistricts;
    if (districtLayerRef.current) districtLayerRef.current.visible = showDistricts;
    if (districtTooltipLayerRef.current) districtTooltipLayerRef.current.visible = showDistricts;
    if (hostRef.current) hostRef.current.dataset.districtBoundaryVisible = String(showDistricts);
  }, [showDistricts]);

  useEffect(() => {
    onTaskSelectRef.current = onTaskSelect;
    onDistrictSelectRef.current = onDistrictSelect;
    onArchiveSelectRef.current = onArchiveSelect;
    onSiteSelectRef.current = onSiteSelect;
    onZoomOutToPlanetRef.current = onZoomOutToPlanet;
    wheelNavigationRef.current = wheelNavigation;
    onFatalErrorRef.current = onFatalError;
  }, [onArchiveSelect, onSiteSelect, onFatalError, onTaskSelect, onDistrictSelect, onZoomOutToPlanet, wheelNavigation]);

  useEffect(() => {
    if (focusX == null || focusY == null || focusMinX == null || focusMinY == null || focusMaxX == null || focusMaxY == null) return;
    runtimeRef.current?.focus({
      point: { x: focusX, y: focusY },
      bounds: { minX: focusMinX, minY: focusMinY, maxX: focusMaxX, maxY: focusMaxY },
    });
  }, [focusMaxX, focusMaxY, focusMinX, focusMinY, focusX, focusY]);

  const handledTransportRevision = useRef(transportRevision);
  useEffect(() => {
    if (!firstFrameReady || !runtimeRef.current || handledTransportRevision.current === transportRevision) return;
    handledTransportRevision.current = transportRevision;
    runtimeRef.current.invalidateBatch([{id:0,worldVersion:0,type:"transport.changed",groundChanged:false,resync:true}]);
  }, [transportRevision,firstFrameReady]);

  useEffect(() => {
    if (!firstFrameReady || !runtimeRef.current) return;
    const pending = invalidations.filter(event => event.id > invalidationCursorRef.current).sort((a, b) => a.id - b.id);
    if (pending.length === 0) return;
    runtimeRef.current.invalidateBatch(pending);
    const cursor = pending.at(-1)!.id;
    invalidationCursorRef.current = cursor;
    onInvalidationsProcessed(cursor);
  }, [invalidations, firstFrameReady, onInvalidationsProcessed]);

  // Search-driven focus: jump the camera to the found building with a
  // neighbourhood-sized window around it.
  const focusTaskToken = focusTask?.token;
  useEffect(() => {
    if (!focusTaskToken || !focusTask) return;
    if(handledFocusRef.current===focusRequestKey)return;
    handledFocusRef.current=focusRequestKey;restoreQueueRef.current.cancel();
    const area=buildingFocusArea(focusTask.origin, focusTask.taskId);
    if(runtimeRef.current)runtimeRef.current.focus(area);else pendingFocusRef.current=area;
  }, [focusTaskToken, focusTask, focusRequestKey]);

  useEffect(()=>{
    if(!restoreView||!restoreQueueRef.current.request(restoreView))return;
    pendingFocusRef.current=undefined;
    if(runtimeRef.current){const request=restoreQueueRef.current.take();if(request)runtimeRef.current.restoreView(request.view);}
  },[restoreView]);

  useEffect(() => {
    const [minX, minY, maxX, maxY] = viewBoundsKey.split(",").map(Number);
    runtimeRef.current?.setViewBounds({ minX: minX!, minY: minY!, maxX: maxX!, maxY: maxY! });
  }, [viewBoundsKey]);

  useEffect(() => {
    activeRef.current = active;
    runtimeRef.current?.setActive(active);
  }, [active, firstFrameReady]);

  // A new parent callback is not a renderer activation. Re-running setActive
  // on bootstrap/card renders used to retry dirty scenes and schedule loads.
  useEffect(() => {
    if (active && firstFrameReady) onReady?.();
  }, [active, firstFrameReady, onReady]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const cityBootstrapStartedAt = performance.now();
    setInspection(undefined);
    setFirstFrameReady(false);
    setMapLoadError(undefined);
    delete host.dataset.residentChunks;
    delete host.dataset.chunkRange;
    let disposed = false;
    let paintedFrame = false;
    let firstCityAtomicPresented = false;
    let streamingTimer = 0;
    let suppressSelectionUntil = 0;
    const selectTask = (taskId: string) => {
      if (performance.now() >= suppressSelectionUntil) onTaskSelectRef.current(taskId);
    };
    const selectArchive = () => {
      if (performance.now() >= suppressSelectionUntil) onArchiveSelectRef.current();
    };
    const selectSite = (feature: WorldFeatureDto) => {
      if (performance.now() < suppressSelectionUntil) return;
      if(feature.continuation?.taskId)onTaskSelectRef.current(feature.continuation.taskId,true);
      else onSiteSelectRef.current(feature);
    };
    const beginStreamingFeedback = () => {
      window.clearTimeout(streamingTimer);
      if (!paintedFrame) return;
      streamingTimer = window.setTimeout(() => { if (!disposed) setStreaming(true); }, 160);
    };
    const endStreamingFeedback = () => {
      window.clearTimeout(streamingTimer);
      if (!disposed) setStreaming(false);
    };
    const app = new Application();
    const startupDisposers: Array<() => void> = [];
    startupDisposers.push(retainBuildingNumberFont());
    let startupResourcesCleaned = false;
    let appDestroyed = false;
    const cleanupStartupResources = () => {
      if (startupResourcesCleaned) return;
      startupResourcesCleaned = true;
      for (const dispose of startupDisposers.reverse()) {
        try { dispose(); } catch (error) { console.error("Failed to dispose partial world resource", error); }
      }
    };
    const destroyApp = () => {
      if (appDestroyed) return;
      appDestroyed = true;
      try { stopPixiApplication(app); } catch (error) { console.error("Failed to stop partial world renderer", error); }
      try {
        if (app.renderer) app.destroy({ removeView: true }, { children: true });
      } catch (error) {
        console.error("Failed to destroy partial world renderer", error);
      }
    };
    const chunks = new Map<string, ChunkDto>();
    const entityChunks = new Map<string, ChunkDto>();
    // Physical city topology and bounded visual terrain have separate owners.
    const collectCityEntities = createCityEntityCollector({ includeTerrain: !focusCityId });
    const collectCanonicalCityEntities = createCityEntityCollector();
    const requiredEntityAssets = createRequiredEntityAssets();
    // Readiness can be invalidated while the last published visual remains
    // usable. Never remove that source merely because its replacement waits.
    const entityChunkLods = new Map<string, MapLod>();
    const dirtyEntityKeys = new Set<string>();
    const chunkLods = new Map<string, MapLod>();
    const chunkDataCache = new Map<string, ChunkDto>();
    const chunkPayloadCache = new Map<string, ChunkPayloadDto>();
    let cityScene: CitySceneDto | undefined;
    const sceneRefresh = new RetainedCitySceneRefresh(countryId, focusCityId ?? "", initialWorldRevisionRef.current, scene => {
      initialCitySceneRef.current = undefined;
      onCitySceneCommittedRef.current?.(countryId, scene);
    });
    startupDisposers.push(() => sceneRefresh.dispose());
    const exposeSceneResponse=(scene:CitySceneDto)=>{
      const metrics=citySceneResponseMetrics(scene);if(!metrics)return;
      host.dataset.citySceneDecodedBytes=String(metrics.decodedBytes);
      host.dataset.citySceneRequestMs=metrics.requestMs.toFixed(3);
      host.dataset.citySceneParseMs=metrics.parseMs.toFixed(3);
      host.dataset.citySceneDecodeMs=metrics.decodeMs.toFixed(3);
      if(metrics.weightMs!==undefined)host.dataset.citySceneWeightMs=metrics.weightMs.toFixed(3);
      for(const phase of ["textMs","fetchHeadersMs","bodyReadMs","workerRoundTripMs","packMs","mainRehydrateMs","ownerMs"] as const){
        const value=metrics[phase];if(value!==undefined)host.dataset[`cityScene${phase[0]!.toUpperCase()}${phase.slice(1)}`]=value.toFixed(3);
      }
      host.dataset.citySceneParseOwner="worker";
    };
    let cityResidentBounds: Rect | undefined;
    let presentedCityBounds: Rect | undefined;
    let presentedCityKeys = new Set<string>();
    let citySceneChunkCount = 0;
    const completedSnapshotTasks = new Map<string, ChunkTaskDto>();
    const sceneTasks = new Map<string,ChunkTaskDto>();
    const sceneDistricts = new Map<string,ChunkPayloadDto["districts"][number]>();
    const installCompletedSnapshotTasks = (scene: CitySceneDto): void => {
      completedSnapshotTasks.clear();
      sceneTasks.clear();sceneDistricts.clear();
      for(const payload of scene.chunks){
        for(const task of payload.tasks)sceneTasks.set(task.id,task);
        for(const district of payload.districts)sceneDistricts.set(district.id,district);
      }
      for (const snapshot of scene.completedDistrictSnapshots) {
        for (const task of snapshot.tasks) {completedSnapshotTasks.set(task.id, task);sceneTasks.set(task.id,task);}
      }
    };
    const residentCompletedTasks = () => [...completedSnapshotTasks.values()].filter(task =>
      !cityResidentBounds || taskIntersectsResidentBounds(task,cityResidentBounds)
      || !!presentedCityBounds && taskIntersectsResidentBounds(task,presentedCityBounds));
    // Seed terrain is immutable for a (seed, chunk, LOD) tuple. Infrastructure
    // is a separate transparent overlay, so an API response never destroys and
    // re-bakes the already visible first-frame terrain texture.
    type GroundRecord = { terrainView: Sprite; overlayView?: Sprite; lod: MapLod; usedAt: number };
    type PreparedGround = { terrainView?: Sprite; overlayView?: Sprite };
    const groundContainers = new Map<string, GroundRecord>();
    const pendingChunks = new Map<string, { promise: Promise<ChunkDto>; controller: AbortController }>();
    const chunkMaterializer = new ChunkMaterializer();
    startupDisposers.push(() => chunkMaterializer.destroy());
    // Physical decoding never consumes the visual queue. Each projection
    // lazily owns up to2 workers, released when that exact run settles.
    const canonicalReadWidth=Math.min(2,recommendedChunkWorkerCount(navigator.hardwareConcurrency||2));
    const canonicalPools=new Set<ChunkMaterializer>();
    host.dataset.canonicalReadWidth=String(canonicalReadWidth);
    host.dataset.canonicalDecodePools="0";
    startupDisposers.push(() => { for(const pool of canonicalPools)pool.destroy();canonicalPools.clear(); });
    const assetLease = new AssetLease();
    startupDisposers.push(() => {
      assetLease.dispose();
      host.dataset.assetLease = "released";
      host.dataset.leasedAssets = String(leasedAssetCount());
    });
    const chunkPayloadMetric = new RollingPerformanceMetric();
    const chunkRequestMetric = new RollingPerformanceMetric();
    const chunkParseMetric = new RollingPerformanceMetric();
    const chunkMaterializeMetric = new RollingPerformanceMetric();
    const chunkPhaseMetrics = new Map<string, RollingPerformanceMetric>();
    const groundBakeMetric = new RollingPerformanceMetric();
    const latestTaskStatusPatches = new Map<string, ChunkTaskStatusPatch>();
    const invalidatedGroundKeys = new Set<string>();
    const seedGroundKeys = new Set<string>();
    const seedTerrainSamples = new Map<string, Uint8Array>();
    const pendingSeedGrounds = new Map<string, Promise<void>>();
    const groundFades: Array<{ containers: Container[]; elapsed: number; duration: number }> = [];
    const initialFocus = initialFocusRef.current;

    void (async () => {
      // Texture baking has its own bounded queue. Do not also render the
      // incomplete CITY stage underneath the first-frame loading cover.
      await app.init({ resizeTo: host, backgroundColor: 0x101d20, antialias: false, autoDensity: true, autoStart: !focusCityId, resolution: Math.min(devicePixelRatio, worldDetailProfile(readWorldPreferences().quality === "ECONOMY").pixelRatio), preference: "webgl" });
      if (!activeRef.current) app.stop();
      if (disposed) { app.destroy({ removeView: true }, { children: true }); return; }
      const canvas = app.canvas;
      canvas.className = "world-canvas-element";
      canvas.setAttribute("aria-label", "Интерактивная карта города");
      canvas.tabIndex=0;canvas.setAttribute("aria-describedby",keyboardHelpId);
      host.appendChild(canvas);

      const world = new Container();
      const worldInspection=new CityWorldInspection();
      let inspectionReadAt=-Infinity,inspectionItem:WorldInspection|undefined;
      let inspectionMetadata:CityDevelopmentDto|undefined,inspectionMetadataController:AbortController|undefined;
      const metadataRoute=(id:string)=>inspectionMetadata?.transport?.flatMap(network=>network.routes).find(route=>route.id===id||route.schedule?.id===id);
      function loadInspectionMetadata(){
        if(inspectionMetadataController?.signal.aborted)inspectionMetadataController=undefined;
        if(inspectionMetadata||inspectionMetadataController||!focusCityId)return;
        const controller=new AbortController();inspectionMetadataController=controller;
        const deadline=setTimeout(()=>controller.abort(),20_000);
        void apiWithMetrics<CityDevelopmentDto>(`/api/city-development?${new URLSearchParams({countryId,cityId:focusCityId})}`,{signal:controller.signal})
          .then(result=>{if(!disposed&&!controller.signal.aborted){inspectionMetadata=result.data;inspectionReadAt=-Infinity;updateWorldInspection();}})
          .catch(()=>{/* Existing DTO names and an honest unnamed destination remain available. */})
          .finally(()=>{clearTimeout(deadline);if(inspectionMetadataController===controller)inspectionMetadataController=undefined;});
      }
      const backdropLayer = new Graphics();
      // Keep static instructions separate from moving-object depth-order rebuilds.
      const terrainLayer = new Container({ isRenderGroup: true });
      const surfaceLayer = new Container({ isRenderGroup: true });
      const roadLayer = new Container();
      const districtLayer = new Container();
      districtLayerRef.current = districtLayer;
      const districtTooltipLayer = new Container();
      districtTooltipLayerRef.current = districtTooltipLayer;
      const buildingTooltipLayer = new Container();
      buildingTooltipLayer.eventMode = "none";
      const blockPlaqueLayer = new Container();
      blockPlaqueLayer.eventMode = "none";
      buildingTooltipLayer.addChild(blockPlaqueLayer);
      let blockPlaqueSignature = "";
      const platformLayer = new Container({ isRenderGroup: true });
      const plannedSiteMarks = new Graphics();
      plannedSiteMarks.eventMode = "none";
      platformLayer.addChild(plannedSiteMarks);
      const featurePlatformLayer = new Container({ isRenderGroup: true });
      const worldObjectLayer = new Container();
      const agentOverlayLayer = new Container();
      agentOverlayLayer.eventMode = "none";
      const flightLayer = new Container();
      flightLayer.eventMode = "passive";
      districtLayer.visible = showDistrictsRef.current;
      districtTooltipLayer.visible = showDistrictsRef.current;
      const worldLayers: Record<WorldLayerName, Container | Graphics> = {
        backdrop: backdropLayer,
        terrain: terrainLayer,
        surface: surfaceLayer,
        road: roadLayer,
        platform: platformLayer,
        featurePlatform: featurePlatformLayer,
        worldObject: worldObjectLayer,
        flight: flightLayer,
        agentOverlay: agentOverlayLayer,
        district: districtLayer,
        districtTooltip: districtTooltipLayer,
        buildingTooltip: buildingTooltipLayer,
      };
      world.addChild(...WORLD_LAYER_ORDER.map((name) => worldLayers[name]));
      const developmentLayer = new Container({ label: "district-development", eventMode: "passive" });
      const developmentEmphasis = new Map<string, { status: string; until: number }>();
      world.addChildAt(developmentLayer, world.getChildIndex(worldObjectLayer));

      const attentionLayer = new Graphics({ label: "task-attention", eventMode: "none" });
      world.addChild(attentionLayer);
      let attentionTasks: ReadonlyMap<string, ChunkTaskDto> = new Map();
      let focusDistrictIds: ReadonlySet<string> = new Set();
      let applyTaskFocus = () => {};
      let applyCinematicAttention = () => {};
      const renderAttention = () => {
        if (disposed) return;
        attentionLayer.clear();
        let count = 0;
        for (const id of attentionRef.current ?? []) if (attentionTasks.has(id)) count++;
        host.dataset.attentionTasks = String(count);
        host.dataset.attentionActive = String(attentionRef.current !== undefined);
        const segments = dependencySegments(dependencyRef.current, attentionTasks);
        for (const { source, target } of segments) {
          const x = source.x * CELL_SIZE, y = source.y * CELL_SIZE;
          const tx = target.x * CELL_SIZE, ty = target.y * CELL_SIZE;
          attentionLayer.moveTo(x, y).lineTo(tx, ty);
          const angle = Math.atan2(ty-y, tx-x), head = 6;
          attentionLayer.moveTo(tx-head*Math.cos(angle-.5), ty-head*Math.sin(angle-.5)).lineTo(tx,ty).lineTo(tx-head*Math.cos(angle+.5),ty-head*Math.sin(angle+.5));
        }
        attentionLayer.stroke({ color: 0x7ee2e2, width: 1.5, alpha: .9 });
        host.dataset.dependencyEdges = String(segments.length);
        applyTaskFocus();
      };
      renderAttentionRef.current = renderAttention;
      let developmentSignature = "";
      const developmentOccupied = new Set<string>();
      let developmentAssetsRequested = false;
      let developmentScene: CitySceneDto | undefined;
      let developmentGeometry: ReturnType<typeof createDistrictDevelopmentGeometry> | undefined;
      const transportSounds=new Map<string,string>();let lastTransportSoundAt=0;
      const transportTelemetryAt = new Map<string,number>();
      const transportTelemetryDue = (kind:string) => {
        const now=performance.now();
        if(now<(transportTelemetryAt.get(kind)??0))return false;
        transportTelemetryAt.set(kind,now+250);return true;
      };
      const transportSound=(id:string,activity:string,point:Cell,kind:'AIR'|'RAIL'|'SEA')=>{
        const previous=transportSounds.get(id);transportSounds.set(id,activity);
        if(transportSounds.size>32)transportSounds.delete(transportSounds.keys().next().value!);
        if(!previous||previous===activity||activity!=='CLOSING'||!activeRef.current||reducedMotion||document.hidden)return;
        const x=point.x*CELL_SIZE*world.scale.x+world.x,y=point.y*CELL_SIZE*world.scale.y+world.y;
        const time=readServerWorldTime()??Date.now();
        if(x<0||y<0||x>app.screen.width||y>app.screen.height||time-lastTransportSoundAt<1000)return;
        const distance=Math.min(1,Math.hypot(x-app.screen.width/2,y-app.screen.height/2)/Math.max(1,Math.hypot(app.screen.width,app.screen.height)/2));
        lastTransportSoundAt=time;playCitySound(kind==='RAIL'?'whistle':kind==='SEA'?'bell':'rotor',.15+.85*(1-distance)**2);
      };
      const portGround = new Graphics();
      portGround.eventMode = "none";
      world.addChildAt(portGround, world.getChildIndex(worldObjectLayer));
      let portSignature = "";
      const transportAssetFailures=new Set<'RAIL'|'SEA'>();
      const transportAssets=(kind:'RAIL'|'SEA',failed:boolean)=>{if(failed)transportAssetFailures.add(kind);else transportAssetFailures.delete(kind);setTransportLoadError(transportAssetFailures.size>0);};
      const portShipLayer = new Container();
      portShipLayer.eventMode="passive";
      world.addChildAt(portShipLayer,world.getChildIndex(flightLayer));
      let portShipGeneration=0;
      const ferryTextures=new Map<string,Texture>();
      let portServices:ReturnType<typeof planCitySeaServices>=[];
      let portShipViews:Array<{plan:ReturnType<typeof planCitySeaServices>[number];view:Sprite;gangway:Graphics}>=[];
      const animatePortShip=()=>{
        const now=readServerWorldTime()??Date.now(),telemetry=transportTelemetryDue("SEA");let visible=0;
        for(const record of portShipViews){
          const state=sampleCitySeaService(record.plan,now);record.view.visible=state.visible;
          transportSound(state.vehicleId,state.activity,state.position,'SEA');
          record.gangway.clear();if(!state.visible||!state.point)continue;visible++;
          const texture=ferryTextures.get(state.point.heading);if(texture)record.view.texture=texture;
          record.view.position.set(Math.round(state.point.x*CELL_SIZE),Math.round(state.point.y*CELL_SIZE));
          if(state.activity==="ALIGHTING"||state.activity==="BOARDING"){
            const end=record.plan.boardingCells.at(-1)!;
            record.gangway.moveTo((end.x+.5)*CELL_SIZE,(end.y+.5)*CELL_SIZE).lineTo(state.point.x*CELL_SIZE,state.point.y*CELL_SIZE).stroke({color:0xb3a57c,width:2});
          }
          if(telemetry){host.dataset.cityShipPhase=state.phase;host.dataset.cityShipActivity=state.activity;
          host.dataset.cityShipRoute=record.plan.route.id;host.dataset.cityShipProgress=String(state.progress);}
        }
        if(telemetry)host.dataset.cityShipVisible=String(visible);
      };
      const portGroundCells = new Set<string>();
      const portIntersectsRect = (origin: Cell, width: number, height: number) => {
        for (let y = origin.y; y < origin.y + height; y++) for (let x = origin.x; x < origin.x + width; x++) {
          if (portGroundCells.has(`${x},${y}`)) return true;
        }
        return false;
      };
      const syncCityPorts = () => {
        if (!cityScene) return;
        const version = Math.max(-1, ...cityScene.chunks.map(chunk => chunk.publishedVersion));
        const ports = (cityScene.ports ?? []).map(port => {
          const patch = latestTaskStatusPatches.get(port.taskId);
          return patch && patch.worldVersion > version && Number.isInteger(patch.stage) && patch.stage >= 1 && patch.stage <= 5
            ? { ...port, stage: patch.stage as typeof port.stage } : port;
        });
        const signature = JSON.stringify([ports,cityScene.seaConnections]);
        if (signature === portSignature) return;
        portSignature = signature;
        const generation=++portShipGeneration;
        for(const child of portShipLayer.removeChildren())child.destroy();portShipViews=[];
        portServices=planCitySeaServices(ports,cityScene.seaConnections??[]);
        host.dataset.cityShipRoutes=String(new Set(portServices.map(plan=>plan.route.id)).size);
        host.dataset.cityShipFleet=String(portServices.length);
        syncTransportPassengers();
        if(!portServices.length)transportAssets('SEA',false);
        if(portServices.length){
          const headings=["east","north","west","south"];
          const urls=headings.map(heading=>gameAssetUrl(`city-transport/ferry-${heading}.png`));
          void assetLease.load(urls,loadTextureAssets).then(()=>{
            if(disposed||generation!==portShipGeneration)return;
            transportAssets('SEA',false);delete host.dataset.cityShipAssets;
            headings.forEach((heading,index)=>ferryTextures.set(heading,Texture.from(urls[index]!)));
            for(const plan of portServices){
              const view=new Sprite(ferryTextures.get("east")!);view.texture.source.scaleMode="nearest";view.anchor.set(.5);
              const gangway=new Graphics();gangway.eventMode="none";
              view.eventMode="static";view.cursor="pointer";view.on("pointertap",event=>{event.stopPropagation();openTransportInspection(plan.vehicleId);});
              portShipLayer.addChild(gangway,view);portShipViews.push({plan,view,gangway});
            }
            animatePortShip();if(reducedMotion&&paintedFrame)app.render();
          }).catch(()=>{if(!disposed&&generation===portShipGeneration){host.dataset.cityShipAssets="unavailable";transportAssets('SEA',true);}});
        }
        portGroundCells.clear();
        for (const port of ports) for (const cell of [...port.plan.approach, ...port.plan.pier]) {
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) portGroundCells.add(`${cell.x + dx},${cell.y + dy}`);
        }
        drawCityPorts(portGround, ports, CELL_SIZE);
        host.dataset.cityPorts = String(ports.length);
        host.dataset.cityPortStages = ports.map(port => port.stage).join(",");
      };
      const railwayGround = new Graphics();
      railwayGround.eventMode = "none";
      world.addChildAt(railwayGround, world.getChildIndex(worldObjectLayer));
      const airportGround = new Graphics();
      let airportGroundSignature='';
      airportGround.eventMode = "static"; airportGround.cursor = "pointer";
      const airportTaskAtPixel = (x: number, y: number) => airportFacilityTaskAt(cityScene?.airports ?? [], latestCanonicalTasks,
        { x: x / CELL_SIZE, y: y / CELL_SIZE });
      airportGround.hitArea = { contains: (x, y) => airportTaskAtPixel(x, y) !== undefined };
      airportGround.on("pointertap", event => {
        const point = airportGround.toLocal(event.global), taskId = airportTaskAtPixel(point.x, point.y);
        if (taskId) { event.stopPropagation(); selectTask(taskId); }
      });
      world.addChildAt(airportGround, world.getChildIndex(railwayGround));
      const trainLayer = new Container();
      trainLayer.eventMode = "passive";
      world.addChildAt(trainLayer, world.getChildIndex(flightLayer));
      const railwayBridgeLayer=new Graphics();railwayBridgeLayer.eventMode='none';
      const bridgeAgentLayer=new Container();bridgeAgentLayer.eventMode='none';
      world.addChildAt(railwayBridgeLayer,world.getChildIndex(flightLayer));
      world.addChildAt(bridgeAgentLayer,world.getChildIndex(flightLayer));
      const transportCrosswalkGround=new Graphics();transportCrosswalkGround.eventMode='none';
      world.addChildAt(transportCrosswalkGround,world.getChildIndex(railwayGround));
      const transportSelectionGround=new Graphics();transportSelectionGround.eventMode='none';
      world.addChildAt(transportSelectionGround,world.getChildIndex(trainLayer));
      let railway: CityRailway | undefined;
      let railwayScene: CitySceneDto | undefined;
      let railwaySignature = "";
      let railwayVersion = -1;
      let railwayStationPresent = false;
      const paddingTreeOrigins = new WeakMap<Sprite, ChunkDto["decorations"][number]>();
      let trainLoadGeneration = 0;
      const trainTextures=new Map<string,Texture>();
      let trainViews: Array<{ plan: CityRailServicePlan; cars: Sprite[]; doors: Graphics;positions:Cell[];service?:ReturnType<typeof sampleCityRailService> }> = [];
      const animateCityTrains = (time: number) => {
        const telemetry=transportTelemetryDue("RAIL");
        let primary: ReturnType<typeof sampleCityRailService> | undefined;
        const visibleIds: string[] = [];
        for(const record of trainViews)record.service=sampleCityRailService(record.plan,time,record.positions);
        const center={x:(app.screen.width/2-world.x)/world.scale.x/CELL_SIZE,y:(app.screen.height/2-world.y)/world.scale.y/CELL_SIZE};
        const score=(record:typeof trainViews[number])=>{const service=record.service!,point=service.cars[0]!;return Math.hypot(point.x-center.x,point.y-center.y)+(service.phase==='stopped'?-10000:0)+(worldInspection.following&&worldInspection.target?.kind==='TRANSPORT'&&worldInspection.target.vehicleId===record.plan.vehicleId?-100000:0);};
        const presented=new Set(trainViews.filter(record=>record.service!.visible).sort((a,b)=>score(a)-score(b)||a.plan.vehicleId.localeCompare(b.plan.vehicleId)).slice(0,economy?1:2));
        for (const record of trainViews) {
          const service = record.service!,present=presented.has(record);
          if(service.cars[0])transportSound(service.vehicleId,service.activity,service.cars[0],'RAIL');
          if (present) { visibleIds.push(service.vehicleId); if (!primary || service.phase === "stopped") primary=service; }
          record.cars.forEach((view,index)=>{
            const point=service.cars[index]!;
            const along=record.plan.line.axis==="horizontal"?point.x-record.plan.line.from.x:point.y-record.plan.line.from.y;
            view.visible=present && along>=1.5 && along<=service.length-1.5;
            const heading=record.plan.line.axis==="vertical"?(service.direction>0?"south":"north"):(service.direction>0?"east":"west");
            const texture=trainTextures.get(`${index===0?"locomotive":"carriage"}-${heading}`);
            if(texture && view.texture!==texture)view.texture=texture;
            view.position.set(Math.round(point.x*CELL_SIZE),Math.round(point.y*CELL_SIZE));
          });
          record.doors.clear();
          const doorOffset=record.plan.platformLane===0?3:-5;
          if (present&&(service.activity==="ALIGHTING" || service.activity==="BOARDING")) {
            for (const point of service.cars.slice(1)) {
              if(record.plan.line.axis==="horizontal")record.doors.rect(Math.round(point.x*CELL_SIZE)-1,Math.round(point.y*CELL_SIZE)+doorOffset,2,2).fill(0xd8c594);
              else record.doors.rect(Math.round(point.x*CELL_SIZE)+doorOffset,Math.round(point.y*CELL_SIZE)-1,2,2).fill(0xd8c594);
            }
          }
        }
        if(!telemetry)return;
        host.dataset.cityTrainVehicles=visibleIds.join(",");
        if(primary){
          host.dataset.cityTrainPhase=primary.phase;host.dataset.cityTrainRoute=primary.routeId;
          host.dataset.cityTrainProgress=primary.progress.toFixed(4);host.dataset.cityTrainActivity=primary.activity;
          host.dataset.cityTrainJourney=primary.journeyId;
          host.dataset.cityTrainLead=`${Math.round(primary.cars[0]!.x*CELL_SIZE)},${Math.round(primary.cars[0]!.y*CELL_SIZE)}`;
        } else {host.dataset.cityTrainPhase="waiting";host.dataset.cityTrainActivity="WAITING";}
      };
      const syncCityRailway = () => {
        if (!cityScene) return;
        syncCityPorts();
        if (railwayScene !== cityScene) {
          railwayScene = cityScene;
          if (cityScene.railway !== undefined) railway = cityScene.railway ?? undefined;
          else {
            const allTasks = new Map(cityScene.chunks.flatMap(chunk => chunk.tasks).map(task => [task.id, task]));
            for (const snapshot of cityScene.completedDistrictSnapshots) for (const task of snapshot.tasks) allTasks.set(task.id, task);
            const sites = [...new Map(cityScene.chunks.flatMap(chunk => chunk.plannedSites ?? []).map(site => [site.id, site])).values()];
            const roadBounds = cityScene.chunks.flatMap(chunk => chunk.roadRuns.map(run => ({
              minX:Math.min(run.start.x,run.end.x),maxX:Math.max(run.start.x,run.end.x),
              minY:Math.min(run.start.y,run.end.y),maxY:Math.max(run.start.y,run.end.y),
            })));
            railway = planCityRailway(cityScene.city.bounds, [...allTasks.values()], sites, roadBounds, Boolean(terrainProfile));
          }
          railwayStationPresent = cityScene.chunks.some(chunk=>chunk.tasks.some(task=>task.id===railway?.stationId))
            || cityScene.completedDistrictSnapshots.some(snapshot=>snapshot.tasks.some(task=>task.id===railway?.stationId));
          railwayVersion = Math.max(-1, ...cityScene.chunks.map(chunk => chunk.publishedVersion));
        }
        if (railway) {
          const patch = latestTaskStatusPatches.get(railway.stationId);
          if (railwayStationPresent && patch && patch.worldVersion > railwayVersion) railway = { ...railway, stage: patch.stage, running: patch.stage === 5 && patch.status === "COMPLETED" };
        }
        const signature = JSON.stringify([railway,cityScene.railConnections]);
        if (signature === railwaySignature) return;
        railwaySignature = signature;
        const generation = ++trainLoadGeneration;
        for (const child of trainLayer.removeChildren()) child.destroy();
        trainViews=[];
        railwayGround.clear();
        drawCityRailwayBridge(railwayBridgeLayer,railway,CELL_SIZE);
        host.dataset.cityRailway = railway ? railway.axis : "none";
        host.dataset.cityTrain = "none";
        delete host.dataset.cityTrainWagons;
        delete host.dataset.cityTrainRoute;
        delete host.dataset.cityTrainPhase;
        delete host.dataset.cityTrainProgress;
        delete host.dataset.cityRailwayGeometry;
        delete host.dataset.cityRailwayStation;
        delete host.dataset.cityRailwayStage;
        for (const record of paddingTerrain.values()) for (const view of record.treeViews ?? []) {
          const tree = paddingTreeOrigins.get(view);
          const footprint = tree && PROP_CATALOG[tree.kind]?.footprint;
          if (tree && footprint) view.visible = !railwayIntersectsRect(railway, tree.origin, footprint.width, footprint.height) && !portIntersectsRect(tree.origin, footprint.width, footprint.height) && !airportSiteIntersectsRect(cityScene?.airports??[],tree.origin,footprint.width,footprint.height);
        }
        if (!railway){transportAssets('RAIL',false);return;}
        drawCityRailway(railwayGround, railway, CELL_SIZE,p=>!isWater(terrainAt(terrainSeed,p.x,p.y,terrainProfile).terrain));
        host.dataset.cityRailwayStation = railway.stationId;
        host.dataset.cityRailwayStage = String(railway.stage);
        host.dataset.cityRailwayGeometry = JSON.stringify({ from: railway.from, to: railway.to, platform: railway.platform, accessLength: railway.access.length });
        if (!railway.running || !cityScene.railConnections?.some(route=>route.fromStationId===railway!.stationId || route.toStationId===railway!.stationId)){transportAssets('RAIL',false);return;}
        const keys=["locomotive","carriage"].flatMap(part=>["east","north","west","south"].map(heading=>`${part}-${heading}`));
        const urls=keys.map(key=>gameAssetUrl(`city-transport/${key}.png`));
        host.dataset.cityTrain = "loading";
        void assetLease.load(urls, loadTextureAssets).then(() => {
          if (disposed || generation !== trainLoadGeneration) return;
          if (!railway) return;
          transportAssets('RAIL',false);
          keys.forEach((key,index)=>trainTextures.set(key,Texture.from(urls[index]!)));
          for (const plan of planCityRailServices(railway,cityScene?.railConnections??[])) {
            const cars=Array.from({length:plan.partCount},(_,index)=>{
              const view=new Sprite(trainTextures.get(`${index===0?"locomotive":"carriage"}-east`)!);
              view.anchor.set(.5);view.texture.source.scaleMode="nearest";
              view.eventMode="static";view.cursor="pointer";view.on("pointertap",event=>{event.stopPropagation();openTransportInspection(plan.vehicleId);});
              trainLayer.addChild(view);return view;
            });
            const doors=new Graphics();doors.eventMode="none";trainLayer.addChild(doors);
            trainViews.push({plan,cars,doors,positions:[]});
          }
          animateCityTrains(readServerWorldTime()??Date.now());
          host.dataset.cityTrain="running";
          host.dataset.cityTrainWagons=String((trainViews[0]?.plan.partCount??1)-1);
          host.dataset.cityTrainFleet=String(trainViews.length);
          if (reducedMotion && paintedFrame) app.render();
        }).catch(() => { if (!disposed && generation === trainLoadGeneration){host.dataset.cityTrain = "error";transportAssets('RAIL',true);} });
      };
      const lampGlow = new Graphics();
      const propShadows = new Graphics();
      propShadows.eventMode = "none";
      world.addChildAt(propShadows, world.getChildIndex(worldObjectLayer));
      lampGlow.eventMode = "none";
      world.addChildAt(lampGlow, world.getChildIndex(worldObjectLayer));
      let lampSignature = "";
      let lampSprites: Array<{ view: Sprite; day: Texture; night: Texture }> = [];
      let lampsOn = false;
      app.stage.addChild(world);
      type RenderNode = Container | Graphics | Sprite;
      const worldObjectKinds = new WeakMap<RenderNode, WorldObjectKind>();
      const depthSorter = new WorldDepthSorter<RenderNode>();
      let depthAuditAt=0;
      const registerWorldObject = <T extends RenderNode>(view: T, kind: WorldObjectKind): T => {
        worldObjectKinds.set(view, kind);
        return view;
      };
      const sortWorldObjects = (): void => {
        const now=performance.now(),audit=now>=depthAuditAt;
        const result=depthSorter.sort(worldObjectLayer.children as RenderNode[],object=>worldObjectKinds.get(object)??"FEATURE",audit,
          ordered=>applyWorldDepthOrder(worldObjectLayer,ordered));
        if(audit){depthAuditAt=now+1000;host.dataset.worldObjectDepthErrors=String(result.errors);
          host.dataset.worldDepthAudits=String(Number(host.dataset.worldDepthAudits??0)+1);}
        if(result.changed)host.dataset.worldDepthSorts=String(Number(host.dataset.worldDepthSorts??0)+1);
        host.dataset.worldDepthAuditIntervalMs="1000";
        host.dataset.worldObjects = String(worldObjectLayer.children.length);
      };
      const districtViews = new Map<string, EntityViewRecord<Container>>();
      const taskPlatformViews = new Map<string, EntityViewRecord<Container>>();
      const taskBuildingViews = new Map<string, EntityViewRecord<Container>>();
      const incidentViews = new Map<string, IncidentView>();
      const decorationViews = new Map<string, EntityViewRecord<Sprite>>();
      const ambientDecorationViews = new Map<string, { view: Sprite; baseX: number; baseY: number; phase: number; kind: string }>();
      let staticDecorationLayers: Container[] = [];
      let staticDecorationSignature = "";
      let staticDecorationParticleCount = 0;
      const propAtlasTextures = new Map<string, Texture>();
      startupDisposers.push(() => {
        for (const texture of propAtlasTextures.values()) texture.destroy(false);
        propAtlasTextures.clear();
      });
      const featureViews = new Map<string, { signature: string; platform?: Container; visual?: Container; taskId?:string }>();
      let entityReplacementCount = 0;
      // `focusArea` controls only the opening composition. Navigation and
      // visibility are bounded by the complete city supplied through
      // `viewBounds`, otherwise the camera appears frozen at 160x100 cells.
      let currentViewBounds = initialViewBoundsRef.current;
      let currentLod: MapLod = focusCityId ? "DETAIL" : world.scale.x < DETAIL_LOD_SCALE ? "OVERVIEW" : "DETAIL";
      const taskFocus = createTaskFocusView();
      startupDisposers.push(() => taskFocus.destroy());
      applyTaskFocus = () => {
        for(const record of featureViews.values())if(record.taskId){
          const alpha=taskAttentionAlpha(record.taskId,attentionRef.current);
          if(record.visual)record.visual.alpha=alpha;if(record.platform)record.platform.alpha=alpha;
        }
        const stats = taskFocus.update({ tasks: attentionTasks, buildings: taskBuildingViews,
          platforms: taskPlatformViews, incidents: incidentViews, activeDistrictIds: focusDistrictIds,
          matches: attentionRef.current, detail: currentLod === "DETAIL" });
        host.dataset.attentionDimmedTasks = String(stats.dimmed);
        host.dataset.taskSprintBadges = String(stats.badges);
        host.dataset.taskSprintBadgeTextures = String(stats.textures);
        host.dataset.attentionDimAlpha = "0.16";
        applyCinematicAttention();
      };
      let ambientAssetsReady = false;
      let ambientAssetsPromise: Promise<void> | undefined;
      const redrawBackdrop = () => {
        backdropLayer.clear().rect(
          currentViewBounds.minX * CELL_SIZE,
          currentViewBounds.minY * CELL_SIZE,
          (currentViewBounds.maxX - currentViewBounds.minX + 1) * CELL_SIZE,
          (currentViewBounds.maxY - currentViewBounds.minY + 1) * CELL_SIZE,
        ).fill(TERRAIN_COLORS.GRASS);
      };
      redrawBackdrop();
      type AnimalAgent = {
        id: string;
        view: Sprite;
        graph: Map<string, Cell>;
        current: Cell;
        next: Cell;
        previous?: Cell;
        progress: number;
        speed: number;
        variant: string;
        steps: number;
        randomState: number;
        route: Cell[];
        routeIndex: number;
      };
      let animals: AnimalAgent[] = [];
      let animalRoutes = createAgentRoutePlanner(new Map());
      const destroyAnimal = (agent: AnimalAgent): void => {
        agent.view.removeFromParent();
        agent.view.destroy();
      };
      type MobilityAgent = ReturnType<typeof createCityMobility>["agents"][number];
      let mobility: ReturnType<typeof createCityMobility> | undefined;
      let transportPassengers:ReturnType<typeof createTransportPassengerDirector>|undefined;
      let transportMetricsAt=0;
      const syncTransportPassengers=()=>{
        if(!mobility||!cityScene)return;
        transportPassengers??=createTransportPassengerDirector(mobility,()=>economy?4:16);
        transportPassengers.compile(transportPassengerProviders(cityScene));
        transportPassengers.advance(readServerWorldTime()??Date.now());
        host.dataset.transportPassengers=JSON.stringify(transportPassengers.metrics);
        renderTransportSelection();
      };
      const movementDependencies = createCityMovementDependencies();
      const canonicalCityData = new CanonicalCityProjection(canonicalReadWidth);
      let canonicalRequestedScene:CitySceneDto|undefined,canonicalReadyScene:CitySceneDto|undefined;
      let canonicalRequestVersion=0;
      let canonicalProjectionFailed=false;
      let canonicalTerrainPages=new Map<string,ChunkPayloadDto>();
      const canonicalTerrain={get:(id:string)=>{
        const [x,y]=id.split(",").map(Number);
        if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y))return undefined;
        const payload=canonicalTerrainPages.get(chunkKey(Math.floor(x!/chunkSize),Math.floor(y!/chunkSize)));
        return payload?terrainAt(payload.terrainSeed,x!,y!,payload.terrainProfile):undefined;
      }};
      let cachedMovementSnapshot:typeof canonicalCityData.current|undefined,cachedMovementScene:CitySceneDto|undefined;
      let cachedMovement={geometry:0,life:0};
      startupDisposers.push(()=>canonicalCityData.dispose());
      let movementGeometry = -1, movementLife = -1;
      const movementPreparation=new CityMovementPreparation();
      const lifePreparation=new CityMovementPreparation();
      const animalPreparation=new CityMovementPreparation();
      let latestMovement={geometry:0,life:0},latestCanonicalTasks:ReadonlyMap<string,ChunkTaskDto>=new Map();
      let movementPreparationFailed=false;
      startupDisposers.push(()=>{movementPreparation.dispose();lifePreparation.dispose();animalPreparation.dispose();});
      type LifeGeometry=Pick<PreparedCityMobilityGeometry,"walkingCells"|"visitTargets"|"canDrive">;
      type PreparedLife={revision:number;value:{tasks:ReadonlyMap<string,ChunkTaskDto>;everyday:PreparedEveryday;sites:CityLifeSite[];neighbourhoodIndex:CityEventSiteIndex<CityLifeSite>;planningMs:number}};
      let prepareLifeSites: ((signal:AbortSignal,geometry:LifeGeometry)=>Promise<PreparedLife>) | undefined;
      let resizeAnimals: (()=>void) | undefined;
      let movementInput: Parameters<ReturnType<typeof createCityMobility>["updateNetwork"]>[0] | undefined;
      let movementEconomy: boolean | undefined;
      const mobilityViews = new Map<string, { view: Sprite; marker?: Graphics; activity: MobilityAgent["activity"]; visualKey: string; cueKey?:string }>();
      const trafficSignalViews = new Map<string, { view: Sprite; state: "RED" | "GREEN" }>();
      let mobilityPostOrigins = new Map<string, Cell>();
      let signalPresentation = createCitySignalPresentation([],new Map(),new Map(),{width:1,height:2});
      let residentSignalPlacements:ReturnType<typeof signalPresentation.resident> = [];
      const sessionSeed = crypto.getRandomValues(new Uint32Array(1))[0] || 0x6d2b79f5;
      let spawnState = sessionSeed;
      let nextAgentId = 1;
      let residentAnimalGraph=new Map<string,Cell>(),animalCandidates:Cell[]=[],animalSources:readonly ChunkDto[]=[];
      let animalRevision=0;
      const adoptAnimalGround=(graph:Map<string,Cell>,routes:ReturnType<typeof createAgentRoutePlanner>)=>{
        residentAnimalGraph=graph;animalCandidates=[...graph.values()];animalRoutes=routes;
        animals=animals.filter(agent=>{
          if(!graph.has(key(agent.current))||!graph.has(key(agent.next))){destroyAnimal(agent);return false;}
          agent.graph=graph;agent.route=[agent.current,agent.next];agent.routeIndex=1;return true;
        });
        host!.dataset.residentAnimalGroundCells=String(graph.size);
      };
      let simulationTimeMs = 0;
      const constructionWorkers = new Map<string, { worker: ConstructionLifeSite["workers"][number]; view: Sprite }>();
      const constructionMaterials = new Map<string, Sprite>();
      const eventDirector = new CityEventDirector();
      let eventDirectorTelemetryAt = 0;
      startupDisposers.push(() => eventDirector.clear());
      const populationRegion = (): Rect => {
        const size = CELL_SIZE * world.scale.x;
        return { minX: -world.x / size, minY: -world.y / size,
          maxX: (app.screen.width - world.x) / size, maxY: (app.screen.height - world.y) / size };
      };
      const populationSliceMetric = new RollingPerformanceMetric(120);
      let populationTelemetryAt = 0;
      const updateLocalPopulation = () => {
        if (!mobility) return;
        const view = populationRegion(), protectedIds = new Set(eventDirector.protectedActorIds), target = worldInspection.target;
        if (target?.kind === 'TRANSPORT') protectedIds.add(target.vehicleId);
        mobility.updatePopulation(view, { protectedIds, budgetMs: 4, enabled: !disposed && paintedFrame && ambientAssetsReady
          && readWorldPreferences().cityLife && !reducedMotion && activeRef.current && !document.hidden
          && currentLod === 'DETAIL' && !movementPreparation.busy });
        const metrics = mobility.population;
        if (metrics.sliceMsLast > 0) populationSliceMetric.record(metrics.sliceMsLast);
        if (simulationTimeMs >= populationTelemetryAt || host.dataset.populationPending !== String(metrics.pending)) {
          populationTelemetryAt = simulationTimeMs + 250;
          const local = mobility.agents.filter(actor => actor.position.x >= view.minX && actor.position.x <= view.maxX
            && actor.position.y >= view.minY && actor.position.y <= view.maxY);
          const timing = populationSliceMetric.snapshot();
          host.dataset.populationLocalCars = String(local.filter(actor => actor.kind === 'CAR').length);
          host.dataset.populationLocalWalkers = String(local.filter(actor => actor.kind === 'WALKER' && !actor.carrier && actor.activity!=='INSIDE').length);
          host.dataset.populationRetired = String(metrics.retired); host.dataset.populationSpawned = String(metrics.spawned);
          host.dataset.populationFullScans = String(metrics.graphCellsScanned); host.dataset.populationPending = String(metrics.pending);
          host.dataset.populationQueryWork = String(metrics.queryVisited); host.dataset.populationQueryBuckets = String(metrics.queryBuckets);
          host.dataset.populationWorkSteps = String(metrics.workStepsLast);
          host.dataset.populationSliceP95Ms = timing.p95.toFixed(3); host.dataset.populationSliceMaxMs = timing.max.toFixed(3);
        }
      };
      startupDisposers.push(() => mobility?.updatePopulation(populationRegion(), { enabled: false }));
      const eventAdmissionView = (): Rect | undefined => {
        const rect = host.getBoundingClientRect(), size = CELL_SIZE * world.scale.x;
        const overlays = [...document.querySelectorAll<HTMLElement>('.map-level-nav,.task-modal,.city-world-observation')].map(element => {
          const bounds = element.getBoundingClientRect();
          return { x: (bounds.x - rect.x) * app.screen.width / rect.width, y: (bounds.y - rect.y) * app.screen.height / rect.height,
            width: bounds.width * app.screen.width / rect.width, height: bounds.height * app.screen.height / rect.height };
        });
        const area = availableMapArea({ x: 0, y: 0, width: app.screen.width, height: app.screen.height }, overlays);
        if (!area) return;
        return { minX: (area.x - world.x) / size + 3, minY: (area.y - world.y) / size + 3,
          maxX: (area.x + area.width - world.x) / size - 3, maxY: (area.y + area.height - world.y) / size - 3 };
      };
      let completedLifeIndex = createCityEventSiteIndex<CityLifeSite>([], site => site.route.at(-1)!, site => `${site.taskId}:${site.kind}`);
      let completedLifePlan:CityLifePlan|undefined;
      const neighbourhoodController=createNeighbourhoodController(()=>mobility,eventDirector);
      const completedLifeView=createCityLifeView();
      let neighbourhoodTelemetryAt=0;
      worldObjectLayer.addChild(registerWorldObject(completedLifeView.root,"AGENT"));
      const clearCompletedLife = () => {
        neighbourhoodController.clear();completedLifePlan = undefined;
        completedLifeView.update(undefined, 0);
        host.dataset.cityLifeRecipe='';host.dataset.cityLifeAction='';host.dataset.cityLifeActionStep='';
      };
      startupDisposers.push(clearCompletedLife);
      const updateCompletedLife=()=>{
        const now=readServerWorldTime()??Date.now(),window=Math.floor(now/180_000);
        const enabled = readWorldPreferences().cityLife && currentLod === 'DETAIL' && ambientAssetsReady
          && !reducedMotion && activeRef.current && !document.hidden;
        eventDirector.update(now, { enabled, economy, busy: cinematicView.reservedCells() });
        let pose=neighbourhoodController.update(now,populationRegion(),enabled);
        completedLifePlan=neighbourhoodController.plan;
        if (!completedLifePlan && eventDirector.due('NEIGHBOURHOOD', now, window * 180_000 + 6000)) {
          const bounds = eventAdmissionView(), local = bounds ? completedLifeIndex.query(bounds) : undefined;
          host.dataset.eventLocalSiteWork = String(local?.visited ?? 0);
          const candidates = local?.items.filter(site => neighbourhoodController.canStart(planCityLife(focusCityId ?? '', [site], now)!)) ?? [];
          const plan = planCityLife(focusCityId ?? '', candidates, now);
          if (plan && neighbourhoodController.start(plan,now)) {completedLifePlan=neighbourhoodController.plan;pose=neighbourhoodController.state;}
        }
        host.dataset.cityLifeStartsIn = String(completedLifePlan ? 0 : -1);
        host.dataset.cityLifePlannedTask = completedLifePlan?.taskId ?? '';
        if (host.dataset.cityLifeEpisodeId !== (completedLifePlan?.id ?? '')) {
          host.dataset.cityLifeEpisodeId = completedLifePlan?.id ?? '';
          host.dataset.cityLifePlan = JSON.stringify(completedLifePlan ?? null);
        }
        const action=completedLifeView.update(pose,now);
        const recipe=pose?.recipeId??'',actionName=action?.action??'',actionStep=action?String(action.step):'';
        if(host.dataset.cityLifeRecipe!==recipe)host.dataset.cityLifeRecipe=recipe;
        if(host.dataset.cityLifeAction!==actionName)host.dataset.cityLifeAction=actionName;
        if(host.dataset.cityLifeActionStep!==actionStep)host.dataset.cityLifeActionStep=actionStep;
        if(now>=neighbourhoodTelemetryAt||host.dataset.cityLifePhase!==(pose?.phase??'')){
          neighbourhoodTelemetryAt=now+250;
          host.dataset.cityLifeActors=JSON.stringify(mobility?.agents.filter(actor=>pose?.actorIds.includes(actor.id)).map(actor=>({id:actor.id,position:actor.position,visit:actor.visit}))??[]);
          host.dataset.cityLifeArrived=String(pose?.arrived??0);
          host.dataset.cityLifeService=JSON.stringify(mobility?.agents.find(actor=>actor.id===pose?.serviceId)??null);
          host.dataset.cityLifeCompleted=String(neighbourhoodController.metrics.completed);
          host.dataset.cityLifeCancelled=String(neighbourhoodController.metrics.cancelled);
        }
        if(host.dataset.cityLifeEvent!==(pose?.kind??''))host.dataset.cityLifeEvent=pose?.kind??'';
        if(host.dataset.cityLifePhase!==(pose?.phase??''))host.dataset.cityLifePhase=pose?.phase??'';
        const active = eventDirector.active;
        if (now >= eventDirectorTelemetryAt || host.dataset.cityEventLeases !== String(active.length)) {
          eventDirectorTelemetryAt = now + 250;
          host.dataset.cityEventLeases = String(active.length); host.dataset.cityEventOwners = JSON.stringify(active);
          host.dataset.cityEventAdmitted = String(eventDirector.metrics.admitted); host.dataset.cityEventConflicts = String(eventDirector.metrics.conflicts);
          host.dataset.cityEventAttempts = String(eventDirector.metrics.attempts);
        }
      };
      const updateConstructionWorkers = () => {
        for (const { worker, view } of constructionWorkers.values()) {
          view.visible = !cinematicView.has(worker.id.split(":")[0]!);
          const pose = constructionWorkerPose(worker, simulationTimeMs);
          if (!pose) continue;
          const texture = developmentTexture(`compact-construction-worker-${pose.direction}-${pose.frame}`);
          if (texture) view.texture = texture;
          view.position.set((pose.x + .5) * CELL_SIZE, (pose.y + 1) * CELL_SIZE);
        }
      };
      let nextTrafficTelemetryMs = 0;
      let nextDepthSortMs = 0;
      let airSignature="";
      let airViews:Array<{plan:ReturnType<typeof planCityAirServices>[number];view:Sprite;shadow:Graphics}>=[];
      const syncCityAirServices=()=>{
        if(!cityScene)return;
        const signature=JSON.stringify([cityScene.airports,cityScene.airportConnections,cityScene.city.bounds]);
        if(signature===airSignature)return;airSignature=signature;
        for(const record of airViews){record.view.destroy();record.shadow.destroy();}airViews=[];
        for(const plan of planCityAirServices(cityScene)){
          const view=new Sprite(Texture.EMPTY);view.anchor.set(.5);view.eventMode="static";view.cursor="pointer";
          view.on("pointertap",event=>{event.stopPropagation();openTransportInspection(plan.vehicleId);});
          const shadow=new Graphics();shadow.eventMode="none";flightLayer.addChild(shadow,view);
          airViews.push({plan,view,shadow});
        }
        host.dataset.airportFlightRoutes=String(new Set(airViews.map(record=>record.plan.schedule.id)).size);
        host.dataset.airportFlightFleet=String(airViews.length);
        syncTransportPassengers();
      };
      function readTransportInspection(vehicleId:string,now:number):WorldInspection|undefined {
        if(!cityScene)return;
        const localName=cityScene.city.name,passengers=transportPassengers?.inspect(vehicleId);
        const bus=mobility?.agents.find(agent=>agent.id===vehicleId&&agent.fleet);
        if(bus){
          const run=everydayController.transit,school=run?.school?attentionTasks.get(run.school.taskId):undefined;
          return cityBusInspection(localName,bus,run,everydayController.transitLines,mobility!.agents,
            mobilityViews.get(bus.id)?.view.visible??false,school?{countryId,taskId:school.id,title:school.title}:undefined);
        }
        const flight=airViews.find(record=>record.plan.vehicleId===vehicleId);
        if(flight){const {plan}=flight,state=sampleCityAirService(plan,now),route=metadataRoute(plan.route.id)??metadataRoute(plan.schedule.id);
          return transportInspection({schedule:plan.schedule,routeId:plan.route.id,fleetIndex:plan.fleetIndex,localStopId:plan.airport.taskId,
            localName,remoteName:plan.offMap ? "За пределами карты" : route?.destinationName,title:"Самолёт",phase:state.phase,position:state.point,visible:state.visible&&flight.view.visible,
            task:{countryId,taskId:plan.airport.taskId},time:now,passengers});}
        const train=trainViews.find(record=>record.plan.vehicleId===vehicleId);
        if(train){const {plan}=train,state=sampleCityRailService(plan,now),route=cityScene.railConnections?.find(route=>route.id===plan.routeId);
          const remoteName=route?(route.fromStationId===plan.line.stationId?route.toCityName:route.fromCityName):undefined;
          return transportInspection({schedule:plan.schedule,routeId:plan.routeId,fleetIndex:plan.fleetIndex,localStopId:plan.line.stationId,
            localName,remoteName:remoteName??metadataRoute(plan.routeId)?.destinationName,title:"Поезд",phase:state.phase,position:state.cars[0]!,
            visible:state.visible&&train.cars.some(view=>view.visible),task:{countryId,taskId:plan.line.stationId},time:now,passengers});}
        const ship=portShipViews.find(record=>record.plan.vehicleId===vehicleId);
        if(ship){const {plan}=ship,state=sampleCitySeaService(plan,now),route=plan.route;
          return transportInspection({schedule:plan.schedule,routeId:route.id,fleetIndex:plan.fleetIndex,localStopId:plan.port.taskId,
            localName,remoteName:(route.fromPortId===plan.port.taskId?route.toCityName:route.fromCityName)??metadataRoute(route.id)?.destinationName,
            title:"Паром",phase:state.phase,position:state.position,visible:state.visible&&ship.view.visible,
            task:{countryId,taskId:plan.port.taskId},time:now,passengers});}
      }
      function readRoadInspection(now:number):WorldInspection|undefined {
        return roadInspection(roadEpisode,now,mobility?.agents??[],roadInspectionResponders);
      }
      function readPlaceInspection(taskId:string):WorldInspection|undefined {
        const task=attentionTasks.get(taskId);if(!task||task.status!=="COMPLETED"||task.stage!==5||incidentMode(task)!=="NONE")return;
        return {kind:"PLACE",title:task.title,phase:"READY",position:task.accessPath[0]??task.origin,local:true,task:{countryId,taskId:task.id,title:task.title}};
      }
      function readInspection(target:InspectionTarget,now:number):WorldInspection|undefined {
        return target.kind==="TRANSPORT"?readTransportInspection(target.vehicleId,now):target.kind==="ROAD"?readRoadInspection(now):readPlaceInspection(target.taskId);
      }
      function updateWorldInspection(){
        const target=worldInspection.target;if(!target||disposed)return;
        const time=readServerWorldTime()??Date.now();
        if(worldInspection.following||time-inspectionReadAt>=250||time<inspectionReadAt){inspectionReadAt=time;inspectionItem=readInspection(target,time);}
        const frame=worldInspection.update(time,inspectionItem,{active:activeRef.current&&!document.hidden,reducedMotion,life:readWorldPreferences().cityLife});
        if(frame.publication)setInspection(frame.publication);
        if(frame.cameraPoint){
          const point=frame.cameraPoint,pose=cityCamera.pending??{x:world.x,y:world.y,scale:world.scale.x};
          world.scale.set(pose.scale);cameraTargetScale=pose.scale;cameraZoomAnchor=undefined;
          world.position.set(app.screen.width/2-point.x*CELL_SIZE*pose.scale,app.screen.height/2-point.y*CELL_SIZE*pose.scale);
          clampCamera();scheduleVisibleLoad();
        }
      }
      function stopFollowing(){worldInspection.manualNavigation();updateWorldInspection();}
      function openInspection(item:WorldInspection){
        worldInspection.open(item);inspectionItem=item;inspectionReadAt=readServerWorldTime()??Date.now();updateWorldInspection();
        if(item.kind==="TRANSPORT"&&(item.fromName==="Другой город"||item.toName==="Другой город"))loadInspectionMetadata();
      }
      function openTransportInspection(vehicleId:string){if(performance.now()<suppressSelectionUntil)return;
        const item=readTransportInspection(vehicleId,readServerWorldTime()??Date.now());if(item)openInspection(item);}
      observationRef.current={close:()=>{worldInspection.close();setInspection(undefined);inspectionMetadataController?.abort();canvas.focus({preventScroll:true});},
        follow:()=>{if(worldInspection.following)worldInspection.manualNavigation();else worldInspection.follow();updateWorldInspection();},
        task:()=>{const task=inspectionItem?.task;if(!task)return;stopFollowing();markExplicitView();publishSettledView();if(task.countryId===countryId)onTaskSelectRef.current(task.taskId);else onInspectTaskRef.current?.(task.countryId,task.taskId);}};
      startupDisposers.push(()=>{worldInspection.close();inspectionMetadataController?.abort();observationRef.current=null;});
      let lastTransportFocus:string|undefined;
      function renderTransportSelection(){
        transportSelectionGround.clear();const id=selectedTransportRef.current;
        if(!id||!cityScene){lastTransportFocus=undefined;if(host)host.dataset.selectedTransportRoute='';return;}
        const path=(points:readonly Cell[])=>{
          if(points.length<2)return;
          transportSelectionGround.moveTo((points[0]!.x+.5)*CELL_SIZE,(points[0]!.y+.5)*CELL_SIZE);
          for(const p of points.slice(1))transportSelectionGround.lineTo((p.x+.5)*CELL_SIZE,(p.y+.5)*CELL_SIZE);
          transportSelectionGround.stroke({color:0xd8c594,width:1});
        };
        let point:Cell|undefined;
        if(railway&&cityScene.railConnections?.some(route=>route.id===id)){path([railway.from,railway.platform,railway.to]);point=railway.platform;}
        for(const plan of portServices)if(plan.schedule.id===id){path(plan.route.points);point=plan.port.plan.berth;break;}
        for(const plan of airViews)if(plan.plan.schedule.id===id){path(plan.plan.airport.plan?.access??[]);path(plan.plan.airport.plan?.runway??[]);point=plan.plan.airport.plan?.gate;break;}
        host!.dataset.selectedTransportRoute=point?id:'';
        if(point){transportSelectionGround.rect(point.x*CELL_SIZE-2,point.y*CELL_SIZE-2,CELL_SIZE+4,CELL_SIZE+4).stroke({color:0xd8c594,width:1});
          if(runtimeRef.current&&lastTransportFocus!==id){lastTransportFocus=id;runtimeRef.current.focus({point,bounds:{minX:point.x-24,maxX:point.x+24,minY:point.y-18,maxY:point.y+18}});}}
        if(reducedMotion&&paintedFrame)app.render();
      }
      renderTransportSelectionRef.current=renderTransportSelection;
      startupDisposers.push(()=>{renderTransportSelectionRef.current=null;});
      const animateCityAircraft=(time:number)=>{
        const telemetry=transportTelemetryDue("AIR");
        let visible=0;if(telemetry)host.dataset.airplaneSampledAt=String(time);
        for(const {plan,view,shadow} of airViews){
          const state=sampleCityAirService(plan,time),texture=cachedTexture(microAmbientSprite("aircraft","regional",state.point.heading).url);
          transportSound(state.vehicleId,state.activity,state.point,'AIR');
          view.visible=state.visible&&Boolean(texture);shadow.clear();if(!view.visible)continue;
          if(texture){view.texture=texture;texture.source.scaleMode="nearest";}
          view.position.set(Math.round(state.point.x*CELL_SIZE),Math.round(state.point.y*CELL_SIZE-state.altitude));
          if(state.altitude>0)shadow.rect(Math.round(state.point.x*CELL_SIZE)-3,Math.round(state.point.y*CELL_SIZE),6,2).fill({color:0x243d37,alpha:.28});
          if(!visible&&telemetry){host.dataset.airplane=state.phase==="FLYING"?"flying":"ground";host.dataset.airplanePhase=state.phase;host.dataset.airplaneVariant="micro-regional";host.dataset.airplaneRoute=plan.schedule.id;host.dataset.airplaneProgress=state.progress.toFixed(4);host.dataset.airplaneJourney=state.journeyId;}
          visible++;
        }
        if(telemetry){host.dataset.airplaneVisible=String(visible);if(!visible){delete host.dataset.airplane;delete host.dataset.airplaneRoute;}}
      };
      const celebrations: Array<{ particles: Array<{ view: Graphics; vx: number; vy: number }>; elapsed: number }> = [];
      const launchCelebration = (bounds: Rect) => {
        if (reducedMotion || !activeRef.current || document.hidden || celebrations.length >= (economy ? 1 : 2)) return;
        const centerX = (bounds.minX + bounds.maxX + 1) * CELL_SIZE / 2;
        const centerY = bounds.minY * CELL_SIZE - 10;
        const colors = [0xf2c84b, 0x73bddc, 0xd66e5d, 0x78be6d, 0xc59ae8];
        const particleCount = economy ? 12 : 28;
        const particles = Array.from({ length: particleCount }, (_, index) => {
          const angle = index / particleCount * Math.PI * 2;
          const speed = 0.025 + (index % 5) * 0.006;
          const view = new Graphics().rect(-1, -1, 2, 2).fill(colors[index % colors.length]!);
          view.position.set(centerX, centerY); flightLayer.addChild(view);
          return { view, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.012 };
        });
        celebrations.push({ particles, elapsed: 0 });
        host.dataset.celebrations = String(Number(host.dataset.celebrations ?? 0) + 1);
      };
      const cinematicEvents = new Map<string, { event: MapInvalidation; task: ChunkTaskDto }>();
      const pendingOpenings = new Map<string, { task: ChunkTaskDto; version: string; at: number }>();
      const cinematicView = createCityCinematicView({ layer: agentOverlayLayer, airLayer: flightLayer,
        texture: developmentTexture, walk:()=>mobilityWalkGraph,occupied: () => {
          const occupied = new Set<string>();
          // A foreground crew does not appear underneath a nearby passer-by.
          // Future walking intentions yield to the crew's reserved paths.
          for (const actor of mobility?.agents ?? []) if (actor.kind === "WALKER" && actor.activity !== "INSIDE")
            for (const cell of [actor.current, actor.next]) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) occupied.add(`${cell.x + dx},${cell.y + dy}`);
          return occupied;
        }, roads: () => mobilityRoads, economy: () => economy,
        sound: cue => { if (activeRef.current && !reducedMotion) playCitySound(cue); },
        complete: (frame, bounds) => {
          const event = cinematicEvents.get(frame.taskId)?.event;
          if (frame.revealTarget && event?.status === "COMPLETED") {
            launchCelebration(bounds);
            const task = attentionTasks.get(frame.taskId);
            if (task && frame.kind === 'CONSTRUCT' && frame.fromStage < 5 && frame.toStage === 5 && event.type === 'task.status_changed')
              pendingOpenings.set(task.id, { task, version: `${event.worldVersion}:${frame.taskId}`, at: readServerWorldTime() ?? Date.now() });
            while (pendingOpenings.size > 3) pendingOpenings.delete(pendingOpenings.keys().next().value!);
          }
          cinematicEvents.delete(frame.taskId);
        },
      });
      applyCinematicAttention = () => cinematicView.setTaskOpacity(id => taskAttentionAlpha(id, attentionRef.current));
      const updateCinematics = () => {
        const state = cinematicView.update(performance.now());
        applyWalkReservations();
        host.dataset.cityCinematics = String(state.ghosts);
        host.dataset.cinematicWorkers = String(state.workers);
        host.dataset.cinematicState = JSON.stringify(state.states);
        host.dataset.cinematicPhases = state.frames.filter(frame => !frame.done).map(frame => `${frame.taskId}:${frame.kind}:${frame.phase}`).join(",");
        host.dataset.cityAudioVoices = String(cityAudioMetrics().voices);
        host.dataset.cityAudioState = cityAudioMetrics().state; host.dataset.cityAudioPlayed = String(cityAudioMetrics().played);
      };
      const clearCinematics = () => { cinematicView.clear(); cinematicEvents.clear(); silenceCityAudio(); updateCinematics(); };
      startupDisposers.push(clearCinematics);
      const beginCinematic = (event: MapInvalidation) => {
        const reject = (reason: string) => { host.dataset.cinematicLastDecision = `${event.taskId ?? ""}:${reason}`; return false; };
        if (!event.taskId || reducedMotion || !activeRef.current || document.hidden || currentLod !== "DETAIL" || !ambientAssetsReady
          || event.resync || event.cityId && event.cityId !== focusCityId) return reject("inactive-or-ineligible");
        let prior = cinematicEvents.get(event.taskId);
        if (prior?.event.type === "task.transferred" && event.type === "task.deleted") {
          // The transaction already placed the building at its destination.
          // Cancel only this flight, then demolish its real destination view.
          cinematicView.cancel(event.taskId); cinematicEvents.delete(event.taskId); prior = undefined;
        }
        const task = attentionTasks.get(event.taskId) ?? prior?.task;
        const building = taskBuildingViews.get(event.taskId)?.view;
        if (!task || !task.footprint.length || !building && !prior) return reject(`missing-source:${!!task}:${!!building}`);
        const kind = event.type === "task.deleted" ? "DEMOLISH" : event.type === "task.transferred" ? "TRANSFER"
          : event.type === "task.status_changed" && event.stage !== undefined ? "CONSTRUCT" : undefined;
        if (!kind) return reject("unrelated-event");
        const bounds = task.siteBounds;
        const size = CELL_SIZE * world.scale.x;
        if (bounds && (bounds.maxX < -world.x / size || bounds.minX > (app.screen.width - world.x) / size
          || bounds.maxY < -world.y / size || bounds.minY > (app.screen.height - world.y) / size)) return reject(`offscreen:${JSON.stringify(bounds)}`);
        const now = performance.now();
        const accepted = cinematicView.begin({ eventId: event.id, version: event.worldVersion, taskId: task.id,
          kind, fromStage: task.stage, toStage: event.stage,
          occurredAtMs: event.createdAt ? now - Math.max(0, (readServerWorldTime() ?? Date.now()) - Date.parse(event.createdAt)) : undefined,
        }, building ? { task, building, platform: taskPlatformViews.get(task.id)?.view } : undefined, now);
        if (!accepted) return reject(`timeline-skip:${task.stage}:${event.stage}:${event.worldVersion}`);
        if (!prior) { taskBuildingViews.delete(task.id); taskPlatformViews.delete(task.id); }
        cinematicEvents.set(task.id, { task: prior?.task ?? task, event: { ...event,
          type: prior?.event.type === "task.transferred" && event.type === "task.status_changed" ? "task.transferred" : event.type,
          newBounds: event.newBounds ?? prior?.event.newBounds } });
        applyCinematicAttention();
        updateCinematics(); return true;
      };
      const syncCinematicTargets = (features: ReadonlyMap<string, WorldFeatureDto>, publishedTasks: ReadonlyMap<string, ChunkTaskDto>) => {
        for (const [id, { event, task: oldTask }] of cinematicEvents) {
          const task = publishedTasks.get(id) ?? (event.type === 'task.transferred' ? attentionTasks.get(id) : undefined), building = taskBuildingViews.get(id)?.view;
          const markers = [...features.values()].filter(feature => cinematicMarkerMatches(event.type === "task.deleted" ? "DEMOLISH" : event.type === "task.transferred" ? "TRANSFER" : "CONSTRUCT", oldTask, feature))
            .flatMap(feature => { const view = featureViews.get(feature.id); return [view?.platform, view?.visual].filter((v): v is Container => !!v); });
          const bounds = event.newBounds;
          const destinationReady = !bounds || task && task.footprint.length && Math.min(...task.footprint.map(c => c.x)) === bounds.minX
            && Math.min(...task.footprint.map(c => c.y)) === bounds.minY && Math.max(...task.footprint.map(c => c.x)) === bounds.maxX
            && Math.max(...task.footprint.map(c => c.y)) === bounds.maxY;
          const ready = event.type === "task.deleted" ? !task && markers.length > 0
            : !!task && (event.type === 'task.transferred' || !!building) && (event.stage === undefined || task.stage === event.stage) && !!destinationReady;
          cinematicView.target(id, { task, building, platform: taskPlatformViews.get(id)?.view, markers,
            version: ready ? event.worldVersion : -1 });
        }
        updateCinematics();
      };
      host.dataset.airplaneSpace = flightLayer.parent === world ? "world" : "screen";
      // Keep tiny 3–6px silhouettes on whole screen pixels during continuous map zoom.
      const placePixelAgent = (view: Sprite, x: number, y: number): void => {
        const pose = pixelAgentPose(x, y, view.texture.width, view.texture.height, { x: world.x, y: world.y, scale: world.scale.x });
        view.scale.set(pose.scale);
        view.position.set(pose.x, pose.y);
      };
      const everydayController = createEverydayController(focusCityId ?? countryId, () => mobility, cue => { playCitySound(cue); }, eventDirector);
      const residentItinerary=createCityResidentItinerary({mobility:()=>mobility,limit:()=>economy?2:4});
      const commitLifeSites=(prepared:PreparedLife,isCurrent:()=>boolean):boolean=>{
        if(!everydayController.commitPrepared(prepared.value.everyday,()=>isCurrent()&&latestMovement.life===prepared.revision))return false;
        const {tasks,sites,neighbourhoodIndex,planningMs}=prepared.value;
        lastEverydayReservations=undefined;
        completedLifeIndex = neighbourhoodIndex;
        if (completedLifePlan) {
          const task = tasks.get(completedLifePlan.taskId);
          const anchor = completedLifePlan.route.at(-1)!;
          const retained = neighbourhoodIndex.query({ minX: anchor.x, minY: anchor.y, maxX: anchor.x, maxY: anchor.y }).items
            .some(site => cityLifePlanFitsSite(site,completedLifePlan!));
          if (!task || task.status !== 'COMPLETED' || task.stage !== 5 || incidentMode(task) !== 'NONE'
            || !retained || !completedLifePlan.route.every(cell => mobilityWalkGraph.has(key(cell)))) clearCompletedLife();
        }
        residentItinerary.compile({tasks:[...tasks.values()],stops:everydayController.transitStops,
          parks:sites.filter(site=>tasks.get(site.taskId)?.visualKind==="PARK").map(site=>({taskId:site.taskId,targets:site.route.slice(-3)})),
          walk:mobility!.walkingCells});
        host!.dataset.residentItineraryCompiles=String(Number(host!.dataset.residentItineraryCompiles??0)+1);
        const itinerary=residentItinerary.metrics;host!.dataset.residentItineraryHomes=String(itinerary.homes);
        host!.dataset.residentItinerarySchools=String(itinerary.schools);host!.dataset.residentItineraryWorkplaces=String(itinerary.workplaces);
        movementLife=prepared.revision;
        host!.dataset.cityLifeSites=String(sites.length);
        host!.dataset.everydayPlanningMs=planningMs.toFixed(3);
        host!.dataset.everydayPlanningMode="cooperative-wall";
        host!.dataset.everydayCompiles=String(Number(host!.dataset.everydayCompiles??0)+1);
        host!.dataset.lifeRevision=String(prepared.revision);
        updateCompletedLife();
        updateEveryday();
        if (reducedMotion && paintedFrame) app.render();
        return true;
      };
      const everydayView = createEverydayView(developmentTexture, cachedTexture, placePixelAgent);
      const cloudShadows = createCloudShadowView(variant => cachedTexture(ATLAS_CLOUD_SPRITES[variant]!));
      world.addChildAt(cloudShadows.root, world.getChildIndex(flightLayer));
      let weatherAssetsPromise: Promise<void> | undefined, weatherAssetsReady = false, weatherTelemetryAt = 0;
      host.dataset.weatherAssets = 'deferred';
      const transitStopView = createTransitStopView(developmentTexture, sprite => {
        worldObjectLayer.addChild(registerWorldObject(sprite, 'FEATURE'));
      });
      const transportFurnitureView=createCityTransportFurnitureView(developmentTexture,sprite=>{
        worldObjectLayer.addChild(registerWorldObject(sprite,'DECORATION'));
      });
      startupDisposers.push(()=>transportFurnitureView.destroy());
      agentOverlayLayer.addChild(everydayView.root);
      const taskActivity = createTaskActivityController(() => mobility);
      const taskActivityView = createTaskActivityView((view, x, y) => {
        const pose = pixelAgentPose(x, y, 12, 12, { x: world.x, y: world.y, scale: world.scale.x });
        view.scale.set(pose.scale); view.position.set(pose.x, pose.y);
      });
      agentOverlayLayer.addChild(taskActivityView.root);
      let taskActivityTimer: ReturnType<typeof setTimeout> | undefined, nextActivityTelemetry = 0;
      const activityOptions = () => ({ enabled: activeRef.current && !document.hidden && currentLod === 'DETAIL' && readWorldPreferences().cityLife,
        reducedMotion, economy });
      const activityVisible = (task: ChunkTaskDto | undefined) => {
        const entrance = task?.accessPath[0]; if (!entrance) return false;
        const x = (entrance.x + .5) * CELL_SIZE * world.scale.x + world.x;
        const y = (entrance.y + .5) * CELL_SIZE * world.scale.x + world.y;
        return x >= 0 && x <= app.screen.width && y >= 0 && y <= app.screen.height;
      };
      const updateTaskActivity = (force = false) => {
        if (!force && !taskActivity.activeCount && !taskActivityView.count) return;
        const now = readServerWorldTime() ?? Date.now();
        const options = activityOptions();
        const poses = taskActivity.update(now, attentionTasks, options).filter(pose => {
          const constructionSignal = pose.static && cinematicEvents.get(pose.taskId)?.event.type === 'task.status_changed';
          if (activityVisible(attentionTasks.get(pose.taskId)) && (!cinematicView.has(pose.taskId) || constructionSignal)) return true;
          taskActivity.cancel(pose.taskId); return false;
        });
        taskActivityView.update(poses, now);
        if (force || now >= nextActivityTelemetry || !poses.length) {
          nextActivityTelemetry = now + 100;
          host.dataset.taskActivity = JSON.stringify(poses.map(p => ({ taskId: p.taskId, eventId: p.eventId, kind: p.kind, phase: p.phase, arrived: p.arrived, visitors: p.visitors.length, static: p.static })));
          host.dataset.taskActivityStarted = String(taskActivity.metrics.started);
          host.dataset.taskActivityMerged = String(taskActivity.metrics.merged);
          host.dataset.taskActivityDelivered = String(taskActivity.metrics.delivered);
        }
        if (options.reducedMotion) {
          if (taskActivityTimer) clearTimeout(taskActivityTimer);
          taskActivityTimer = poses.length ? setTimeout(() => updateTaskActivity(true), Math.max(10, Math.min(...poses.map(p => p.expiresAt)) - now + 10)) : undefined;
          if (paintedFrame) app.render();
        }
      };
      const clearTaskActivity = () => { taskActivity.clear(); if (taskActivityTimer) clearTimeout(taskActivityTimer); taskActivityTimer = undefined; updateTaskActivity(true); };
      startupDisposers.push(() => { taskActivity.clear(); if (taskActivityTimer) clearTimeout(taskActivityTimer); taskActivityView.destroy(); });
      host.dataset.taskActivity = '[]';
      let lastCrewReservations: ReadonlySet<string> | undefined, lastEverydayReservations: ReadonlySet<string> | undefined;
      function applyWalkReservations() {
        const crew = cinematicView.reservedCells(), everyday = everydayController.reservedCells();
        if (crew === lastCrewReservations && everyday === lastEverydayReservations) return;
        lastCrewReservations = crew; lastEverydayReservations = everyday;
        mobility?.setWalkClosures(new Set([...crew, ...everyday]));
      }
      let stopGeometrySource: typeof everydayController.transitStops | undefined;
      let permanentStopSource: CitySceneDto['transitStops'],permanentStopCity='',permanentStopIndex:TransitStopIndex|undefined;
      let permanentStopPreparation:AbortController|undefined;
      const noPermanentStops:typeof everydayController.transitStops=[];
      startupDisposers.push(()=>permanentStopPreparation?.abort());
      function updatePermanentTransitStops(legacyStops=everydayController.transitStops) {
        const source=cityScene?.transitStops,cityId=cityScene?.city.id??'';
        if(source!==permanentStopSource){
          permanentStopPreparation?.abort();permanentStopPreparation=undefined;
          if(cityId!==permanentStopCity||source===undefined)permanentStopIndex=undefined;
          permanentStopSource=source;permanentStopCity=cityId;
          if(source!==undefined){
            const controller=new AbortController();permanentStopPreparation=controller;
            host!.dataset.transitStopPreparation='preparing';
            void prepareTransitStopIndexAsync(source,{signal:controller.signal}).then(index=>{
              if(controller.signal.aborted||cityScene?.transitStops!==source)return;
              permanentStopIndex=index;permanentStopPreparation=undefined;
              host!.dataset.transitStopPreparation='ready';
              updatePermanentTransitStops();sortWorldObjects();
              if(paintedFrame&&activeRef.current)app.render();
            }).catch(error=>{
              if(controller.signal.aborted)return;
              host!.dataset.transitStopPreparation='failed';
              setMapLoadError(error instanceof Error?error.message:'Не удалось подготовить остановки');
            });
          }
        }
        const stops=permanentStopIndex?.visible(populationRegion())??(source===undefined?legacyStops:noPermanentStops);
        const views=transitStopView.update(stops);
        host!.dataset.transitStops=String(permanentStopIndex?.size??(source===undefined?everydayController.transitStopCount:source.length));
        host!.dataset.transitStopViews=String(views.total);host!.dataset.transitStopVisible=String(views.visible);
        if(stopGeometrySource!==stops){stopGeometrySource=stops;
          host!.dataset.transitStopGeometry=JSON.stringify(stops.map(({id,shelter})=>({id,shelter})));}
      }
      const updateEveryday = () => {
        const now = readServerWorldTime() ?? Date.now(), size = CELL_SIZE * world.scale.x;
        for (const [id, opening] of pendingOpenings) {
          const task = attentionTasks.get(id);
          if (!task || task.status !== 'COMPLETED' || task.stage !== 5 || now - opening.at > 10_000
            || everydayController.open(task, opening.version, now)) pendingOpenings.delete(id);
        }
        const view = { minX: -world.x / size, minY: -world.y / size, maxX: (app.screen.width - world.x) / size, maxY: (app.screen.height - world.y) / size };
        const state = everydayController.update(now, view, { enabled: readWorldPreferences().cityLife && !reducedMotion
          && activeRef.current && !document.hidden && currentLod === 'DETAIL' && ambientAssetsReady,
        economy, busy: cinematicView.reservedCells(), roadBusy: !!roadEpisode, admissionView: eventAdmissionView });
        const views = everydayView.update(state, mobility?.agents ?? [], now, view, economy);
        const shadows = cloudShadows.update(focusCityId ?? '', now, view, economy, !!focusCityId && paintedFrame
          && readWorldPreferences().cityLife && !reducedMotion && activeRef.current && !document.hidden && currentLod === 'DETAIL');
        if (now >= weatherTelemetryAt || host.dataset.cloudShadows !== String(shadows.visible)) {
          weatherTelemetryAt = now + 250;
          host.dataset.cloudShadows = String(shadows.visible); host.dataset.cloudShadowWork = String(shadows.visited);
          host.dataset.cloudShadowPoses = JSON.stringify(shadows.poses);
        }
        host.dataset.weatherWetCells = String(views.wetCells); host.dataset.weatherWetVisited = String(views.wetVisited);
        host.dataset.weatherWetBuckets = String(views.wetBuckets); host.dataset.weatherRainStreaks = String(views.rainStreaks);
        host.dataset.weatherRainWork = String(views.rainVisited);
        updatePermanentTransitStops(state.stops);
        const everydayMetrics = everydayController.metrics;
        applyWalkReservations();
        host.dataset.everydayEvent = state.pose?.kind ?? ''; host.dataset.everydayPhase = state.pose?.phase ?? '';
        host.dataset.everydayEpisodeId = state.pose?.id ?? '';
        host.dataset.everydayTask = state.pose?.taskId ?? ''; host.dataset.everydayAreaReady = String(state.areaReady);
        host.dataset.everydayVisitors = String(state.visitors.length); host.dataset.everydayArrived = String(state.visitors.filter(a => a.visit?.arrived).length);
        host.dataset.everydaySites = String(everydayController.sites.length);
        host.dataset.everydaySkip = everydayController.lastSkip;
        host.dataset.everydayKinds = everydayController.kinds;
        const planned = everydayController.planned;
        host.dataset.everydayPlannedTask = planned?.taskId ?? ''; host.dataset.everydayPlannedKind = planned?.kind ?? '';
        host.dataset.everydayNextStart = String(planned?.start ?? (Math.floor(now / 75_000) + 1) * 75_000 + 8000);
        host.dataset.everydayPlannedAnchor = JSON.stringify(planned?.route.at(-1) ?? null);
        host.dataset.everydayGeometry = JSON.stringify(state.pose ? { route: state.pose.route, area: state.pose.area } : null);
        host.dataset.transitRole = state.transit?.role ?? '';
        host.dataset.transitLines = String(everydayController.transitLines.length);
        host.dataset.transitLine = state.transit?.lineId ?? ''; host.dataset.transitStopsVisited = String(state.transit?.stopsVisited ?? 0);
        host.dataset.transitFleet = String(mobility?.agents.filter(agent => agent.fleet).length ?? 0);
        host.dataset.transitPhase = state.transit?.phase ?? ''; host.dataset.transitVehicle = state.transit?.vehicleId ?? '';
        host.dataset.transitBoarded = String(everydayMetrics.boarded); host.dataset.transitAlighted = String(everydayMetrics.alighted);
        host.dataset.transitPassengers = String(mobility?.agents.filter(a => a.carrier).length ?? 0);
        host.dataset.schoolBuses = String(everydayMetrics.schoolBuses); host.dataset.regularBuses = String(everydayMetrics.regularBuses);
        host.dataset.regularBusCycles = String(everydayMetrics.regularCycles);
        host.dataset.schoolBusBoarded = String(everydayMetrics.schoolBoarded);
        host.dataset.schoolBusAlighted = String(everydayMetrics.schoolAlighted);
        host.dataset.schoolBusArrived = String(everydayMetrics.schoolArrived);
        host.dataset.schoolBusVisits = String(everydayMetrics.schoolVisits);
        const schoolTask = state.transit?.role === 'SCHOOL_BUS' ? state.transit.school?.taskId ?? '' : '';
        const pendingSchoolTask = everydayController.pendingSchool?.taskId ?? '';
        if (host.dataset.schoolBusTask !== schoolTask) host.dataset.schoolBusTask = schoolTask;
        if (host.dataset.schoolBusPendingTask !== pendingSchoolTask) host.dataset.schoolBusPendingTask = pendingSchoolTask;
        host.dataset.cityWeather = state.rain.phase; host.dataset.cityUmbrellas = String(views.umbrellas);
        host.dataset.everydayAnimals = String(views.animals);
        host.dataset.birdsScattered = String(views.birdsScattered);
        host.dataset.dogCarrying = String(views.dogCarrying);
      };
      const clearEveryday = () => { pendingOpenings.clear(); everydayController.clear(); residentItinerary.clear();
        host.dataset.residentItineraries="0";host.dataset.residentItineraryPhases="";
        host.dataset.residentItineraryCancelled=String(residentItinerary.metrics.cancelled);updateEveryday(); };
      startupDisposers.push(() => { residentItinerary.clear(); everydayController.clear(); everydayView.destroy(); transitStopView.destroy(); cloudShadows.destroy(); });
      const drawMobility = (): void => {
        if (!mobility) return;
        const visible = currentLod === "DETAIL" && ambientAssetsReady;
        const wanted = new Set(mobility.agents.map(agent => agent.id));
        for (const [id, entry] of mobilityViews) {
          if (wanted.has(id)) continue;
          entry.view.destroy(); entry.marker?.destroy(); mobilityViews.delete(id);
        }
        for (const agent of mobility.agents) {
          const eventArt = agent.age === 'CHILD' ? 'child' : (agent.fleet ?? agent.response) === 'BUS' ? 'bus' : (agent.fleet ?? agent.response) === 'SCHOOL_BUS' ? 'school-bus'
            : agent.response === 'TOW' ? roadEpisode?.cargoLoaded ? 'tow-loaded' : 'tow' : undefined;
          const url = eventArt ? PROP_SPRITES[`city-event-${eventArt}-${agent.direction}`]!
            : microAmbientSprite(agent.kind === "CAR" ? "car" : "person", agent.variant, agent.direction).url;
          let entry = mobilityViews.get(agent.id);
          if (!entry) {
            const view = sprite(url, agent.position.x * CELL_SIZE, agent.position.y * CELL_SIZE);
            view.anchor.set(0.5);
            if(agent.fleet){view.eventMode='static';view.cursor='pointer';view.on('pointertap',event=>{event.stopPropagation();openTransportInspection(agent.id);});}
            worldObjectLayer.addChild(registerWorldObject(view, "AGENT"));
            const marker = new Graphics({eventMode:"none"});
            if (marker) agentOverlayLayer.addChild(marker);
            entry = { view, marker, activity: "NONE", visualKey: url };
            mobilityViews.set(agent.id, entry);
          }
          if (entry.visualKey !== url) {
            const texture = eventArt ? developmentTexture(`city-event-${eventArt}-${agent.direction}`) : cachedTexture(url);
            if (texture) entry.view.texture = texture;
            entry.visualKey = url;
          }
          const bridgeAlong=railway&&(railway.axis==='horizontal'?railway.platform.x:railway.platform.y)+3;
          const onBridge=agent.kind==='WALKER'&&railway&&railway.stage>=4&&bridgeAlong!==undefined
            && Math.abs((railway.axis==='horizontal'?agent.position.x:agent.position.y)-(bridgeAlong+.5))<.9
            && (railway.axis==='horizontal'?agent.position.y-railway.from.y:agent.position.x-railway.from.x)>=-2
            && (railway.axis==='horizontal'?agent.position.y-railway.from.y:agent.position.x-railway.from.x)<=3;
          const parent=onBridge?bridgeAgentLayer:worldObjectLayer;
          if(entry.view.parent!==parent)parent.addChild(entry.view);
          entry.view.visible = visible && agent.activity !== "INSIDE";
          placePixelAgent(entry.view, agent.position.x * CELL_SIZE, agent.position.y * CELL_SIZE);
          entry.view.rotation = 0;
          if(entry.marker&&agent.kind==='CAR') {
            const beacon=!!agent.response && agent.response !== 'BUS' && agent.response !== 'SCHOOL_BUS';
            const cueKey = `${beacon}:${agent.response ?? ""}:${Math.floor(simulationTimeMs / 300) % 2}`;
            if(entry.cueKey!==cueKey) {
              entry.marker.clear();
              if(beacon)entry.marker.rect(-1,-3,2,1).fill(agent.response === "REPAIR" || agent.response === 'TOW' ? 0xe9c77c : Math.floor(simulationTimeMs / 300) % 2 ? 0x96c6df : 0xb75638);
              if(agent.response === "AMBULANCE") entry.marker.rect(-1,-1,3,1).rect(0,-2,1,3).fill(0xb75638);
              entry.cueKey=cueKey;
            }
            entry.marker.position.copyFrom(entry.view.position);entry.marker.visible=visible&&beacon;
          }
          if (entry.marker&&agent.kind==='WALKER') {
            if (entry.activity !== agent.activity) {
              entry.marker.clear();
              // Native pixel cues, not oversized smooth speech balloons.
              if (agent.activity !== "NONE") {
                entry.marker.rect(-1, -4, 1, 1).fill(0xe1d3a4);
              }
              entry.activity = agent.activity;
            }
            entry.marker.position.copyFrom(entry.view.position);
            entry.marker.visible = visible && agent.activity === "REST";
          }
        }
        const placements = signalPresentation.resident(cityResidentBounds,presentedCityBounds);
        if(placements!==residentSignalPlacements){
          const wantedSignals=new Set(placements.map(post=>post.id));
          for(const [id,signal] of trafficSignalViews)if(!wantedSignals.has(id)){
            signal.view.destroy();trafficSignalViews.delete(id);
          }
          // A geometry replacement may move a surviving logical post. Apply
          // its static pose once per plan, never on every animation frame.
          for(const post of placements)trafficSignalViews.get(post.id)?.view.position.set(post.x*CELL_SIZE,post.y*CELL_SIZE);
          residentSignalPlacements=placements;
        }
        const signals=mobility.signals;
        for(const post of placements){
          const signal=signals[post.signalIndex];if(!signal)continue;
          const state=post.axis==="H"?signal.horizontal:signal.vertical;
          let entry=trafficSignalViews.get(post.id);
          if(!entry){
            const view=sprite(PROP_SPRITES[`traffic-light-${state.toLowerCase()}`]!,post.x*CELL_SIZE,post.y*CELL_SIZE);
            view.anchor.set(.5,1);
            worldObjectLayer.addChild(registerWorldObject(view,"FEATURE"));
            entry={view,state};trafficSignalViews.set(post.id,entry);
          }else if(entry.state!==state){
            const texture=cachedTexture(PROP_SPRITES[`traffic-light-${state.toLowerCase()}`]!);
            if(texture)entry.view.texture=texture;
            entry.state=state;
          }
          entry.view.visible=visible;
        }
      };
      const mobilityStepMetric = new RollingPerformanceMetric(120);
      const livingWorldFrameMetric = new RollingPerformanceMetric(120);
      let lastMeasuredMobilityStep = 0;
      let mobilityRoads: ReadonlyMap<string, RoadCellDto> = new Map();
      let mobilityWalkGraph = new Map<string, Cell>();
      let parkingCells=new Set<string>();
      const roadEventView = createCityRoadEventView(developmentTexture, cachedTexture, placePixelAgent);
      agentOverlayLayer.addChild(roadEventView.root);
      let roadEpisode: RoadEpisode | undefined, lastRoadSiren = -1;
      const roadInspectionResponders=new Set<string>();
      const roadInspectionHit=new Graphics();roadInspectionHit.eventMode="static";roadInspectionHit.cursor="pointer";world.addChild(roadInspectionHit);
      roadInspectionHit.on("pointertap",event=>{event.stopPropagation();if(performance.now()<suppressSelectionUntil)return;
        const item=readRoadInspection(readServerWorldTime()??Date.now());if(item)openInspection(item);});
      const clearRoadEvent = () => {
        const previous = roadEpisode; roadEpisode = undefined;
        if (previous) { mobility?.clearVisits(`driver:${previous.id}`); eventDirector.release(previous.id); }
        if (previous) for (const id of roadInspectionResponders) mobility?.clearResponses(undefined, id, previous.id);
        roadInspectionHit.clear();roadInspectionResponders.clear();mobility?.setRoadClosures(new Set());
        roadEventView.update(undefined, 0, economy); host.dataset.roadEvent = ""; host.dataset.roadEventPhase = "";
        host.dataset.roadClosedCells = "0"; host.dataset.roadResponders = "0";
      };
      startupDisposers.push(clearRoadEvent);
      const updateRoadEvents = () => {
        const now = readServerWorldTime() ?? Date.now(), window = Math.floor(now / 90_000), offset = now % 90_000;
        eventDirector.update(now, { enabled: readWorldPreferences().cityLife && !reducedMotion && activeRef.current && !document.hidden
          && currentLod === 'DETAIL' && ambientAssetsReady && !!mobility, economy, busy: cinematicView.reservedCells() });
        host.dataset.roadEventServerNow = String(now);
        host.dataset.roadEventNextStart = String((offset < 12_000 ? window : window + 1) * 90_000 + 12_000);
        if (!readWorldPreferences().cityLife || reducedMotion || !activeRef.current || document.hidden ) {
          if (roadEpisode) clearRoadEvent(); return;
        }
        if (currentLod !== "DETAIL" || !ambientAssetsReady || !mobility) return;
        if (roadEpisode && (now >= roadEpisode.end || roadEpisode.cells.some(cell => !mobilityRoads.has(key(cell))))) clearRoadEvent();
        if (!roadEpisode && eventDirector.due('ROAD', now, window * 90_000 + 12_000)) {
          const bounds = eventAdmissionView();
          if (bounds) {
            const planningStart = performance.now(), candidates = mobility.roadEventSites(bounds);
            host.dataset.roadCandidateSites = String(candidates.length);
            for (let attempt = 0; attempt < Math.min(3, candidates.length); attempt++) {
              const episode = planRoadEpisode(focusCityId ?? countryId, [...candidates.slice(attempt), ...candidates.slice(0, attempt)], now, bounds);
              if (!episode) break;
              if (now - episode.start >= 4000) { const duration = episode.end - episode.start; episode.start = now; episode.end = now + duration; }
              const lease: CityEventLease = { id: episode.id, channel: 'ROAD', priority: 3, provisional: true,
                cells: [...episode.cells, ...episode.responseCells], actors: [], until: episode.end,
                replayUntil: Math.max((window + 1) * 90_000, episode.end), onRelease: () => { if (roadEpisode?.id === episode.id) clearRoadEvent(); } };
              if (!eventDirector.acquire(lease)) continue;
              if (episode.kind !== "PATROL") mobility.setRoadClosures(new Set(episode.cells.map(key)));
              const roles = episode.kind === "ACCIDENT" ? ["POLICE", "AMBULANCE"] as const
                : episode.kind === "REPAIR" || episode.kind === 'WATER' ? ["REPAIR"] as const : episode.kind === 'BREAKDOWN' ? ['TOW'] as const : episode.kind === "FIRE" ? ["FIRE"] as const
                : episode.kind === "MEDICAL" ? ["AMBULANCE"] as const : ["POLICE"] as const;
              everydayController.preemptRoadResponse(roles.length);
              const targets = episode.kind === 'BREAKDOWN' && episode.towCell ? [episode.towCell] : episode.responseCells;
              const existingResponders = new Set(mobility.agents.filter(a => a.response).map(a => a.id));
              if (roles.filter(role => mobility!.dispatchResponse(role, targets, episode.kind === 'BREAKDOWN' || episode.kind === 'WATER' ? 20_000 : 2500, undefined, episode.id)).length) {
                episode.responderId = mobility.agents.find(a => a.response && roles.some(role => role === a.response) && !existingResponders.has(a.id))?.id;
                roadInspectionResponders.clear();for(const agent of mobility.agents)if(agent.response&&!existingResponders.has(agent.id))roadInspectionResponders.add(agent.id);
                if (!eventDirector.claimActors(lease.id, [...roadInspectionResponders])) {
                  for (const id of roadInspectionResponders) mobility.clearResponses(undefined, id, episode.id);
                  roadInspectionResponders.clear(); eventDirector.release(lease.id); mobility.setRoadClosures(new Set()); continue;
                }
                roadEpisode = episode; break;
              }
              mobility.setRoadClosures(new Set()); eventDirector.release(lease.id);
            }
            host.dataset.roadPlanningMs = (performance.now() - planningStart).toFixed(3);
            if (roadEpisode) {
              if (roadEpisode.kind === 'BREAKDOWN') {
                const anchor = roadEpisode.cells[0]!;
                const curb = [...mobility.visitTargets.values()].filter(c => Math.abs(c.x - anchor.x) + Math.abs(c.y - anchor.y) <= 3);
                const drivers = mobility.dispatchVisit(`driver:${roadEpisode.id}`, curb, 1, 24_000, false,
                  mobility.agents.filter(actor => actor.kind === 'WALKER' && actor.age !== 'CHILD').map(actor => actor.id));
                if (!eventDirector.claimActors(roadEpisode.id, [...roadInspectionResponders, ...drivers])) mobility.clearVisits(`driver:${roadEpisode.id}`);
              }
              host.dataset.roadEventStarted = String(Number(host.dataset.roadEventStarted ?? 0) + 1);
              host.dataset.roadEventGeometry = JSON.stringify(roadEpisode.cells);
              roadInspectionHit.clear();for(const cell of roadEpisode.cells)roadInspectionHit.rect(cell.x*CELL_SIZE-2,cell.y*CELL_SIZE-2,CELL_SIZE+4,CELL_SIZE+4).fill({color:0,alpha:0});
            }
          }
        }
        const pose = roadEpisode && roadEpisodePose(roadEpisode, now);
        const responder = roadEpisode && mobility.agents.find(a => a.id === roadEpisode!.responderId && a.responseOwner === roadEpisode!.id);
        if (roadEpisode && responder?.activity === 'REST' && roadEpisode.serviceArrival === undefined) roadEpisode.serviceArrival = now;
        if (roadEpisode?.kind === 'BREAKDOWN' && roadEpisode.serviceArrival !== undefined && !roadEpisode.cargoLoaded && now - roadEpisode.serviceArrival >= 4000 && responder) {
          roadEpisode.cargoLoaded = true; mobility.setRoadClosures(new Set()); mobility.releaseResponse(responder.id, 20_000);
          mobility.clearVisits(`driver:${roadEpisode.id}`);
        }
        roadEventView.update(roadEpisode, now, economy, responder);
        host.dataset.roadCargoLoaded = String(!!roadEpisode?.cargoLoaded); host.dataset.roadServiceArrived = String(roadEpisode?.serviceArrival !== undefined);
        host.dataset.roadEvent = pose ? roadEpisode!.kind : ""; host.dataset.roadEventPhase = pose?.phase ?? "";
        host.dataset.roadClosedCells = String(pose && roadEpisode!.kind !== "PATROL" && !roadEpisode!.cargoLoaded ? roadEpisode!.cells.length : 0);
        const responders = roadEpisode ? mobility.agents.filter(agent => roadInspectionResponders.has(agent.id) && agent.responseOwner === roadEpisode!.id && agent.response) : [];
        host.dataset.roadResponders = String(responders.length);
        host.dataset.roadResponseTrips = String(mobility.metrics.responseTrips);
        const siren = Math.floor(now / 1000);
        if (pose && responders.some(agent => agent.response === 'POLICE' || agent.response === 'FIRE' || agent.response === 'AMBULANCE') && siren !== lastRoadSiren) {
          lastRoadSiren = siren; playCitySound("siren");
        }
      };
      let reportedMobilitySignals:ReturnType<typeof createCityMobility>["signals"]|undefined;
      const reportMobility = (): void => {
        if (!mobility) return;
        const agents = mobility.agents;
        const cars = agents.filter(agent => agent.kind === "CAR");
        const walkers = agents.filter(agent => agent.kind === "WALKER");
        const visible = currentLod === "DETAIL" && ambientAssetsReady;
        const metrics = mobility.metrics;
        host.dataset.mobilityReady = "true";
        host.dataset.mobilityFixedSteps = String(metrics.fixedSteps);
        host.dataset.mobilityNetworkBuilds = String(metrics.networkBuilds);
        host.dataset.cars = String(visible ? cars.length : 0);
        host.dataset.walkers = String(visible ? walkers.length : 0);
        host.dataset.animals = String(visible ? animals.length : 0);
        const buses=cars.filter(agent=>agent.fleet);
        host.dataset.buses = String(visible?buses.length:0);
        host.dataset.transitVehicles = JSON.stringify(buses.map(agent=>({id:agent.id,role:agent.fleet,position:agent.position,direction:agent.direction})));
        host.dataset.cyclists = "0"; host.dataset.scooters = "0";
        host.dataset.trafficSteps = host.dataset.trafficLifetimeSteps = String(metrics.vehicleSteps);
        host.dataset.walkerLifetimeSteps = String(metrics.walkerSteps);
        host.dataset.trafficUnsafePairs = String(metrics.vehicleUnsafePairs);
        host.dataset.trafficPedestrianUnsafePairs = String(metrics.pedestrianUnsafePairs);
        host.dataset.trafficVehiclePedestrianUnsafePairs = String(metrics.vehiclePedestrianUnsafePairs);
        host.dataset.mobilityVehicleUnsafeTotal = String(metrics.vehicleUnsafeTotal);
        host.dataset.mobilityPedestrianUnsafeTotal = String(metrics.pedestrianUnsafeTotal);
        host.dataset.mobilityVehiclePedestrianUnsafeTotal = String(metrics.vehiclePedestrianUnsafeTotal);
        host.dataset.mobilityPeakVehicleWaitMs = String(metrics.peakVehicleWaitMs);
        host.dataset.mobilityPeakWalkerWaitMs = String(metrics.peakWalkerWaitMs);
        host.dataset.trafficMaxWaitMs = String(metrics.maxVehicleWaitMs);
        host.dataset.pedestrianMaxWaitMs = String(metrics.maxWalkerWaitMs);
        host.dataset.trafficBlockedVehicles = String(cars.filter(agent => agent.waitMs > 0).length);
        host.dataset.trafficMovingVehicles = String(cars.filter(agent => agent.waitMs === 0 && agent.activity === "NONE").length);
        host.dataset.mobilityTrips = String(metrics.completedTrips);
        host.dataset.parkedCars=String(agents.filter(agent=>agent.activity==="PARKED").length);
        host.dataset.parkedCarIds=cars.filter(agent=>agent.activity==="PARKED").map(agent=>agent.id).join(",");
        host.dataset.roadCarIds=cars.filter(agent=>mobilityRoads.has(key(agent.current))&&mobilityRoads.has(key(agent.next))).map(agent=>agent.id).join(",");
        host.dataset.mobilityCrossings = String(metrics.crossingsCompleted);
        host.dataset.trafficJunctions = String(mobility.signals.length);
        host.dataset.trafficSignals = String(trafficSignalViews.size);
        host.dataset.canonicalTrafficSignals = String(signalPresentation.total);
        const signals=mobility.signals;
        if(reportedMobilitySignals!==signals){
          host.dataset.mobilitySignalState=encodeCityMobilitySignalState(signals);
          host.dataset.mobilitySignalStateEncoding=CITY_MOBILITY_SIGNAL_STATE_ENCODING;
          reportedMobilitySignals=signals;
        }
        host.dataset.wrongWayCars = String(cars.filter(agent => {
          const dx = agent.next.x - agent.current.x, dy = agent.next.y - agent.current.y;
          if (dx === 0 && dy === 0) return false;
          const road = mobilityRoads.get(key(agent.current));
          if(parkingCells.has(key(agent.current))||parkingCells.has(key(agent.next)))return false;
          if (!road || !mobilityRoads.has(key(agent.next)) || Math.abs(dx) + Math.abs(dy) !== 1) return true;
          const band = roadBandRole(mobilityRoads, road);
          return band.kind === "TRAVEL" && (band.dx !== dx || band.dy !== dy);
        }).length);
        host.dataset.walkerOffPath = String(walkers.filter(agent => !mobilityWalkGraph.has(key(agent.current)) || !mobilityWalkGraph.has(key(agent.next))).length);
        host.dataset.activeWalkerActivities = String(walkers.filter(agent => agent.activity !== "NONE").length);
        host.dataset.walkerRoadActivities = String(walkers.filter(agent => agent.activity !== "NONE"
          && (mobilityRoads.has(key(agent.current)) || mobilityRoads.has(key(agent.next)))).length);
        host.dataset.residentCenterErrors = String(walkers.filter(agent => {
          const view = mobilityViews.get(agent.id)?.view;
          return view && !pixelAgentIsRegistered({ x: view.x, y: view.y, scale: view.scale.x },
            agent.position.x * CELL_SIZE, agent.position.y * CELL_SIZE, view.texture.width, view.texture.height,
            { x: world.x, y: world.y, scale: world.scale.x });
        }).length);
        host.dataset.residentWalkFrames = [...new Set(walkers.map(agent => mobilityViews.get(agent.id)?.visualKey ?? ""))].sort().join(",");
        host.dataset.residentWalkState = walkers.map(agent => `${agent.id}:${agent.direction}:${agent.steps}`).sort().join(",");
        host.dataset.agentSession = String(sessionSeed);
        host.dataset.agentIds = [...agents.map(agent => agent.id), ...animals.map(agent => agent.id)].sort().join(",");
        const timing = mobilityStepMetric.snapshot();
        host.dataset.mobilityStepP95Ms = timing.p95.toFixed(3);
        host.dataset.mobilityStepMaxMs = timing.max.toFixed(3);
        const livingTiming = livingWorldFrameMetric.snapshot();
        host.dataset.livingWorldFrameCpuP95Ms = livingTiming.p95.toFixed(3);
        host.dataset.livingWorldFrameCpuMaxMs = livingTiming.max.toFixed(3);
        host.dataset.livingWorldFrameSamples = String(livingTiming.samples);
      };
      const adaptiveQuality = new AdaptiveWorldQuality();
      let economy = readWorldPreferences().quality === "ECONOMY";
      const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
      let reducedMotion = motionPreference.matches || readWorldPreferences().reduceMotion;
      host.dataset.animationActive = String(!reducedMotion && (!focusCityId || paintedFrame));
      host.dataset.vehicleAnimationFrames = "4";
      const applyLighting = () => {
          const light = readWorldLighting();
          for (const layer of [backdropLayer, terrainLayer, surfaceLayer, roadLayer, platformLayer, featurePlatformLayer, worldObjectLayer, flightLayer, railwayGround, railwayBridgeLayer, bridgeAgentLayer, transportCrosswalkGround, airportGround, portGround, portShipLayer, trainLayer, developmentLayer]) layer.tint = light.tint;
          lampGlow.alpha = light.lamps;
          propShadows.alpha = light.shadowAlpha;
          propShadows.x = Math.round(light.shadowOffsetX);
          const nextLampsOn = light.lamps >= .4;
          if (nextLampsOn !== lampsOn) {
            lampsOn = nextLampsOn;
            for (const lamp of lampSprites) if (!lamp.view.destroyed) lamp.view.texture = lampsOn ? lamp.night : lamp.day;
            for (const record of taskBuildingViews.values()) updateParkLighting(record.view, lampsOn);
          }
          host.dataset.lightPhase = light.phase;
          host.dataset.lampIntensity = light.lamps.toFixed(3);
      };
      const applyPreferences = () => {
        const preference = readWorldPreferences().quality;
        const next = preference === "ECONOMY" || preference === "AUTO" && adaptiveQuality.economy;
        if (activeRef.current) document.documentElement.dataset.worldQuality = next ? "ECONOMY" : "NORMAL";
        host.dataset.worldQuality = next ? "ECONOMY" : "NORMAL";
        const detail = worldDetailProfile(next);
        app.ticker.maxFPS = detail.fps;
        const resolution = Math.min(devicePixelRatio, detail.pixelRatio);
        if (app.renderer.resolution !== resolution) app.renderer.resize(app.screen.width, app.screen.height, resolution);
        host.dataset.frameLimit=String(detail.fps);
        host.dataset.worldPixelRatio=String(resolution);
        if (!readWorldPreferences().sound) silenceCityAudio();
        if (next !== economy) {
          economy = next;
          // Keep the current reveal owner; only trim its crew on downgrade.
          updateCinematics();
          // A downgrade also bounds bursts already on screen, not only new events.
          if (economy) {
            for (const celebration of celebrations.splice(1)) for (const particle of celebration.particles) particle.view.destroy();
            for (const celebration of celebrations) for (const particle of celebration.particles.splice(12)) particle.view.destroy();
          }
          renderEntities(false);
        }
        applyLighting();
        updateCompletedLife();
        updateEveryday();
        preloadWeatherAssets();
        updateTaskActivity();
        updateLocalPopulation();
        if(paintedFrame){const now=readServerWorldTime()??Date.now();animateCityTrains(now);animateCityAircraft(now);animatePortShip();}
        if (reducedMotion && paintedFrame) app.render();
      };
      app.ticker.maxFPS = worldDetailProfile(economy).fps;
      host.dataset.frameLimit=String(worldDetailProfile(economy).fps);
      host.dataset.worldPixelRatio=String(app.renderer.resolution);
      applyLighting();
      startupDisposers.push(subscribeWorldPreferences(applyPreferences));
      app.ticker.add(() => {
        const before = adaptiveQuality.economy;
        adaptiveQuality.sample(app.ticker.elapsedMS, host.dataset.loading !== "true" && !document.hidden, 1000 / worldDetailProfile(economy).fps);
        if (before !== adaptiveQuality.economy) applyPreferences();
        updatePermanentTransitStops();
        if (reducedMotion) return;
        const elapsed = Math.min(50, app.ticker.deltaMS);
        simulationTimeMs += elapsed;
        // Bound the additional animation CPU separately from scene preparation
        // and Pixi rendering. Include existing ground fades conservatively.
        const livingStarted = performance.now();
        updateCinematics();
        updateLocalPopulation();
        if(!movementPreparation.busy)updateRoadEvents();
        updateConstructionWorkers();
        if(!movementPreparation.busy){updateCompletedLife();updateEveryday();}
        updateTaskActivity();
        for (let index = groundFades.length - 1; index >= 0; index -= 1) {
          const fade = groundFades[index]!;
          fade.elapsed += elapsed;
          const alpha = Math.min(1, fade.elapsed / fade.duration);
          for (const container of fade.containers) if (!container.destroyed) taskFocus.setFadeOpacity(container, alpha);
          if (alpha >= 1) groundFades.splice(index, 1);
        }
        for (let index = celebrations.length - 1; index >= 0; index -= 1) {
          const celebration = celebrations[index]!;
          celebration.elapsed += elapsed;
          for (const particle of celebration.particles) {
            particle.vy += elapsed * 0.000035;
            particle.view.x += particle.vx * elapsed;
            particle.view.y += particle.vy * elapsed;
            particle.view.alpha = Math.max(0, 1 - celebration.elapsed / 1_350);
          }
          if (celebration.elapsed >= 1_350) {
            for (const particle of celebration.particles) particle.view.destroy();
            celebrations.splice(index, 1);
          }
        }
        const livingDecorationMs = performance.now() - livingStarted;
        if (mobility && currentLod === "DETAIL"&&!movementPreparation.busy) {
          const started = performance.now();
          const worldNow=readServerWorldTime()??Date.now();
          transportPassengers?.advance(worldNow);
          residentItinerary.update(worldNow,{enabled:activeRef.current&&readWorldPreferences().cityLife,economy,hidden:document.hidden,reducedMotion});
          advanceCityMobilityFrame(mobility, app.ticker.elapsedMS);
          if(transportPassengers&&simulationTimeMs>=transportMetricsAt){transportMetricsAt=simulationTimeMs+250;host.dataset.transportPassengers=JSON.stringify(transportPassengers.metrics);
            const itinerary=residentItinerary.metrics;host.dataset.residentItineraries=String(itinerary.active);host.dataset.residentItineraryCompleted=String(itinerary.completed);
            host.dataset.residentItineraryCancelled=String(itinerary.cancelled);
            host.dataset.residentItineraryPhases=residentItinerary.snapshots.map(snapshot=>snapshot.phase).join(",");}
          const duration = performance.now() - started;
          const fixedSteps = mobility.metrics.fixedSteps;
          if (fixedSteps > lastMeasuredMobilityStep) {
            mobilityStepMetric.record(duration / (fixedSteps - lastMeasuredMobilityStep));
            lastMeasuredMobilityStep = fixedSteps;
          }
          drawMobility();
        }
        if(!movementPreparation.busy)for (const agent of animals) {
          if (currentLod !== "DETAIL") continue;
          agent.progress += elapsed * agent.speed;
          while (agent.progress >= 1) {
            agent.progress -= 1;
            agent.previous = agent.current; agent.current = agent.next; agent.steps += 1; agent.routeIndex += 1;
            let routed = agent.route[agent.routeIndex];
            if (!routed || !agent.graph.has(key(routed))) {
              const planned = animalRoutes(agent.current, agent.randomState, 9, agent.previous);
              agent.randomState = planned.randomState; agent.route = planned.route; agent.routeIndex = 1;
              routed = planned.route[1];
            }
            agent.next = routed ?? nextWithoutUTurn(agent.graph, agent.current, agent.previous);
          }
          const motion = residentGroundPosition(agent.current, agent.next, agent.progress, CELL_SIZE);
          const animalTexture = cachedTexture(microAmbientSprite("animal", agent.variant, microDirection(agent.current, agent.next)).url);
          if (animalTexture) agent.view.texture = animalTexture;
          placePixelAgent(agent.view, motion.x, motion.y);
        }
        nextTrafficTelemetryMs -= elapsed;
        if (nextTrafficTelemetryMs <= 0) { reportMobility(); nextTrafficTelemetryMs = 250; }
        nextDepthSortMs -= elapsed;
        if (nextDepthSortMs <= 0) { sortWorldObjects(); nextDepthSortMs = 100; }
        for (const ambient of ambientDecorationViews.values()) {
          const cycle = Math.sin(simulationTimeMs * 0.0014 + ambient.phase * Math.PI * 2);
          if (ambient.kind.startsWith("boat-")) {
            ambient.view.position.set(ambient.baseX + cycle * 0.35, ambient.baseY + Math.abs(cycle) * 0.45);
            ambient.view.rotation = cycle * 0.012;
          } else {
            ambient.view.position.set(ambient.baseX, ambient.baseY);
            ambient.view.rotation = 0;
          }
        }
        for (const incident of incidentViews.values()) {
          const time = simulationTimeMs + incident.phaseMs;
          const animationFrame = Math.floor(time / INCIDENT_FRAME_MS);
          if (incident.animationFrame === animationFrame) continue;
          incident.animationFrame = animationFrame;
          const flameFrame = animationFrame % 2;
          incident.flames.forEach((flame, index) => {
            const visibleFrame = (flameFrame + index) % 2;
            flame.frameA.visible = incident.profile.burning && visibleFrame === 0;
            flame.frameB.visible = incident.profile.burning && visibleFrame === 1;
          });
          incident.smokePlumes.forEach((plume, index) => {
            const smokeFrame = (Math.floor(animationFrame / 2) + index) % 2;
            plume.frameA.visible = smokeFrame === 0;
            plume.frameB.visible = smokeFrame === 1;
          });
          incident.beacon.visible = incident.fullResponse && animationFrame % 2 === 0;
          if (incident.water.visible) {
            const targetFrame = incidentWaterTargetFrame(incident.waterJet.targets, simulationTimeMs, incident.phaseMs);
            if (targetFrame) {
              if (incident.waterJet.targetIndex !== targetFrame.index) {
                incident.waterJet.targetIndex = targetFrame.index;
                host.dataset.incidentWaterTargetIndexes = [...incidentViews.values()]
                  .filter((view) => view.water.visible)
                  .map((view) => view.waterJet.targetIndex)
                  .join(",");
              }
              drawIncidentWaterJet(incident.water, incident.waterJet.source, targetFrame.target, time, incident.phaseMs);
            }
          }
        }
        const livingTransportStarted = performance.now();
        animatePortShip();
        if (railway?.running && trainViews.length) animateCityTrains(readServerWorldTime()??Date.now());
        animateCityAircraft(readServerWorldTime()??Date.now());
        updateWorldInspection();
        livingWorldFrameMetric.record(livingDecorationMs + performance.now() - livingTransportStarted);
      });
      const cameraBounds = () => {
        if(!focusCityId)return currentViewBounds;
        const bounds={...currentViewBounds};
        const include=(p:Cell)=>{bounds.minX=Math.min(bounds.minX,p.x-4);bounds.maxX=Math.max(bounds.maxX,p.x+4);bounds.minY=Math.min(bounds.minY,p.y-4);bounds.maxY=Math.max(bounds.maxY,p.y+4);};
        for(const site of cityScene?.airports??[])if(site.plan){const r=site.plan.airfield;include({x:r.minX,y:r.minY});include({x:r.maxX,y:r.maxY});}
        if(railway){include({x:railway.platform.x-20,y:railway.platform.y-20});include({x:railway.platform.x+3,y:railway.platform.y+3});}
        return {minX:Math.floor(bounds.minX/chunkSize)*chunkSize,minY:Math.floor(bounds.minY/chunkSize)*chunkSize,
          maxX:(Math.floor(bounds.maxX/chunkSize)+1)*chunkSize-1,maxY:(Math.floor(bounds.maxY/chunkSize)+1)*chunkSize-1};
      };
      // City size only constrains panning; it must not change the zoom range.
      const cameraMinimumScale = () => CITY_CAMERA_MIN_SCALE;
      const initialScale = initialMinimumScaleRef.current && focusCityId
        ? cameraMinimumScale()
        : !initialFocus
          ? 1.25
          : fitCameraScale(app.screen, initialFocus.bounds, CELL_SIZE);
      const focus = initialFocus ? position(initialFocus.point) : { x: 0, y: 0 };
      const appliedInitialScale = pixelPerfectCameraScale(
        initialScale,
        cameraMinimumScale(),
      );
      let cameraTargetScale = Math.max(
        initialScale,
        cameraMinimumScale(),
      );
      let cameraZoomAnchor: { screenX: number; screenY: number; localX: number; localY: number } | undefined;
      world.scale.set(appliedInitialScale);
      host.dataset.renderScale = String(appliedInitialScale);
      currentLod = appliedInitialScale < DETAIL_LOD_SCALE ? "OVERVIEW" : "DETAIL";
      world.position.set(app.screen.width / 2 - focus.x * appliedInitialScale, app.screen.height / 2 - focus.y * appliedInitialScale);
      const cityCamera = new CityCameraPresentation({x:world.x,y:world.y,scale:world.scale.x});
      const viewPublisher=new CityViewPublisher();
      let viewPublishTimer:ReturnType<typeof setTimeout>|undefined,viewGestureActive=false;
      const currentCityView=():CityViewState=>({center:{x:(app.screen.width/2-world.x)/world.scale.x/CELL_SIZE,
        y:(app.screen.height/2-world.y)/world.scale.y/CELL_SIZE},scale:world.scale.x});
      const readPresentedView = () => !disposed && activeRef.current && paintedFrame ? currentCityView() : undefined;
      if (viewReaderRef) viewReaderRef.current = readPresentedView;
      startupDisposers.push(() => { if (viewReaderRef?.current === readPresentedView) viewReaderRef.current = null; });
      const publishSettledView=()=>{
        if(!onViewChangeRef.current||disposed||!focusCityId||!viewPublisher.pending)return;
        if(viewPublishTimer)clearTimeout(viewPublishTimer);
        const ready=!viewGestureActive&&!cityCamera.pending&&!cameraZoomAnchor&&host.dataset.loading!=="true";
        const pose=viewPublisher.settle(performance.now(),currentCityView(),ready);
        if(pose)onViewChangeRef.current(pose,{source:"interaction",restoreToken:restoreQueueRef.current.epoch});
        if(viewPublisher.pending)viewPublishTimer=setTimeout(publishSettledView,250);
      };
      const markExplicitView=()=>{if(onViewChangeRef.current){viewPublisher.markExplicit();
        if(viewPublishTimer)clearTimeout(viewPublishTimer);viewPublishTimer=setTimeout(publishSettledView,250);}};
      const flushCityView=()=>{if(viewPublishTimer)clearTimeout(viewPublishTimer);
        const pose=viewPublisher.flush(currentCityView(),!cityCamera.pending&&host.dataset.loading!=="true");
        if(pose)onViewChangeRef.current?.(pose,{source:"cleanup",restoreToken:restoreQueueRef.current.epoch});};
      startupDisposers.push(flushCityView);
      if (initialFocus) {
        host.dataset.focusX = String(initialFocus.point.x);
        host.dataset.focusY = String(initialFocus.point.y);
      }

      let screenSize = { width: app.screen.width, height: app.screen.height };
      let resizeFrame = 0;
      let panFrame = 0;
      let reconcileFrame = 0;
      let reconcileMovement = false;
      let reconcilePending = false;
      let pendingMovementRebuild = false;
      let loadGeneration = 0;
      let loadRunning = false;
      const withAssetSlot = concurrencyGate(CHUNK_ASSET_CONCURRENCY);
      const publishEntityChunk = (cacheKey: string, chunk: ChunkDto, lod: MapLod) => {
        entityChunks.set(cacheKey, chunk);
        entityChunkLods.set(cacheKey, lod);
        dirtyEntityKeys.delete(cacheKey);
        host.dataset.entityReadyPublishes = String(Number(host.dataset.entityReadyPublishes ?? 0) + 1);
      };
      type GroundBakeRequest = GroundBakeWork<unknown> & { key: string };
      const groundBakeQueue: GroundBakeRequest[] = [];
      const pendingGroundBakes = new Map<string, Promise<unknown>>();
      let groundBakeFrame = 0;
      let lastGroundBakeFrameTime = -1;
      let groundBakesThisFrame = 0;
      const discardInvalidGroundBakes = () => {
        // Viewport generations can interleave in the queue: an obsolete item
        // is not necessarily at the head. Purge every stale request so rapid
        // zoom/pan cannot leave dead work ahead of the current center chunks.
        for (let index = groundBakeQueue.length - 1; index >= 0; index -= 1) {
          const request = groundBakeQueue[index]!;
          if (request.valid()) continue;
          groundBakeQueue.splice(index, 1);
          request.resolve(undefined);
        }
      };
      const pumpGroundBakes = () => {
        discardInvalidGroundBakes();
        host.dataset.groundBakeQueue = String(groundBakeQueue.length);
        if (groundBakeFrame || groundBakeQueue.length === 0) return;
        groundBakeFrame = requestAnimationFrame((frameTime) => {
          groundBakeFrame = 0;
          const initialAtomic = Boolean(cityScene && !paintedFrame);
          const batch = drainGroundBakeFrame(groundBakeQueue, initialAtomic);
          groundBakesThisFrame = frameTime === lastGroundBakeFrameTime ? groundBakesThisFrame + batch.completed : batch.completed;
          lastGroundBakeFrameTime = frameTime;
          host.dataset.groundBakesPerFrameMax = String(Math.max(Number(host.dataset.groundBakesPerFrameMax ?? 0), groundBakesThisFrame));
          const phase = initialAtomic ? "initial" : "interactive";
          const maximumKey = `${phase}GroundBakesPerFrameMax`;
          host.dataset[maximumKey] = String(Math.max(Number(host.dataset[maximumKey] ?? 0), groundBakesThisFrame));
          const countKey = `${phase}GroundBakeFrames`;
          host.dataset[countKey] = String(Number(host.dataset[countKey] ?? 0) + 1);
          host.dataset.groundBakeFrameBudgetMs = String(INITIAL_GROUND_BAKE_BUDGET_MS);
          host.dataset.groundBakeFrameMaxMs = Math.max(Number(host.dataset.groundBakeFrameMaxMs ?? 0), batch.elapsedMs).toFixed(1);
          pumpGroundBakes();
        });
      };
      const scheduleGroundBake = <T,>(requestKey: string, valid: () => boolean, task: () => T,
        priority?: () => number, runnable?: () => boolean): Promise<T | undefined> => {
        const pending = pendingGroundBakes.get(requestKey);
        if (pending) return pending as Promise<T | undefined>;
        const promise = new Promise<T | undefined>((resolve, reject) => {
          groundBakeQueue.push({ key: requestKey, valid, task, priority, runnable, resolve: value => resolve(value as T | undefined), reject });
          host.dataset.groundBakeQueueMax = String(Math.max(
            Number(host.dataset.groundBakeQueueMax ?? 0),
            groundBakeQueue.length,
          ));
          pumpGroundBakes();
        });
        pendingGroundBakes.set(requestKey, promise);
        const clearPending = () => {
          if (pendingGroundBakes.get(requestKey) === promise) pendingGroundBakes.delete(requestKey);
        };
        void promise.then(clearPending, clearPending);
        return promise;
      };
      const cancelGroundBakes = () => {
        cancelAnimationFrame(groundBakeFrame);
        groundBakeFrame = 0;
        for (const request of groundBakeQueue.splice(0)) request.resolve(undefined);
        pendingGroundBakes.clear();
        host.dataset.groundBakeQueue = "0";
      };
      let loadRetryAttempt = 0;
      let loadRetryTimer = 0;
      let renderedRange = "";
      let desiredRange = "";
      let desiredLod = currentLod;
      let desiredWanted: Array<[number, number]> = [];
      let desiredKeys = new Set<string>();
      // ResizeObserver may deliver its first notification while this async
      // startup routine is still suspended above the loader declarations.
      // Do not enter the visibility pipeline until all of its lexical
      // dependencies have been initialized.
      let visibleLoaderReady = false;
      type PaddingGround = { terrainView?: Sprite; terrainPending?: boolean; terrainFailed?: boolean; visibleMissReported?: boolean;
        nativeView?: Container; nativeCells?: string[]; nativeCovered?: boolean;
        trees?: readonly ChunkDto["decorations"][number][]; treeViews?: Sprite[]; treePending?: boolean; treeComplete?: boolean; treeFailed?: boolean;
        overlayView?: Sprite; roads?: CityRoadPaddingChunk; roadPending?: boolean; roadComplete?: boolean; roadFailed?: boolean };
      const paddingTerrain = new Map<string, PaddingGround>();
      const paddingTreeBands = new Map<number, Container>();
      const paddingWork = new Map<Promise<void>, string>();
      let visiblePaddingKeys = new Set<string>();
      const paddingWakeListeners = new Set<() => void>();
      const wakePaddingWaiters = () => { for (const wake of paddingWakeListeners) wake(); };
      const subscribePaddingWake = (wake: () => void) => {
        paddingWakeListeners.add(wake); return () => { paddingWakeListeners.delete(wake); };
      };
      let paddingWorkDisposed = false;
      let residentTerrainKeys = new Set<string>();
      let cityTerrainPadding: CityTerrainPadding | undefined;
      let cityRoadPadding: CityRoadPadding | undefined;
      let cityTreePadding: CityTreePadding | undefined;
      let paddingPrewarmFrame = 0;
      let nextPaddingBakeId = 0;
      const nativePaddingCells = new Set<string>();
      let nativeFrameCells = 0, nativeFrameReset = 0;
      let cityTerrainAtlasesReady = false;
      const removeNativePadding = (record: PaddingGround) => {
        record.nativeView?.removeFromParent(); record.nativeView?.destroy({ children: true });
        for (const cell of record.nativeCells ?? []) nativePaddingCells.delete(cell);
        record.nativeView = undefined; record.nativeCells = undefined; record.nativeCovered = false;
      };
      const removePaddingGround = (record: PaddingGround) => {
        removeNativePadding(record);
        if (record.terrainView) destroyGroundView(record.terrainView);
        if (record.overlayView) destroyGroundView(record.overlayView);
        const parents = new Set<Container>();
        for (const view of record.treeViews ?? []) {
          if (view.parent) parents.add(view.parent);
          view.removeFromParent(); view.destroy();
        }
        for (const band of parents) if (!band.children.length) {
          paddingTreeBands.delete(band.y / CELL_SIZE); band.removeFromParent(); band.destroy();
        }
      };
      const reportPaddingRoads = () => {
        const shownPadding = cityCamera.pending ? new Set(cameraTerrainPadding(world.position,world.scale.x,app.screen,residentTerrainKeys,CELL_SIZE,chunkSize)
          .map(coordinate=>chunkKey(...coordinate))) : visiblePaddingKeys;
        host.dataset.cameraPaddingRoadViews = String([...paddingTerrain.values()].filter(record => record.overlayView).length);
        host.dataset.cameraPaddingRoadCells = String([...paddingTerrain.values()].reduce((count, record) => count + (record.roads?.roads.length ?? 0), 0));
        host.dataset.cameraPaddingSurfaceCells = String([...paddingTerrain.values()].reduce((count, record) => count + (record.roads?.surfaces.length ?? 0), 0));
        host.dataset.cameraPaddingRoadPending = String([...paddingTerrain.values()].filter(record => record.roadPending).length);
        host.dataset.cameraPaddingTerrainPending = String([...paddingTerrain.values()].filter(record => record.terrainPending).length);
        host.dataset.cameraPaddingTerrainViews = String([...paddingTerrain.values()].filter(record => record.terrainView).length);
        host.dataset.cameraPaddingVisibleUntextured = String([...shownPadding].filter(id => {
          const record = paddingTerrain.get(id); return !record?.terrainView && !record?.nativeCovered;
        }).length);
        host.dataset.cameraPaddingVisibleUnbaked = String([...shownPadding].filter(id => !paddingTerrain.get(id)?.terrainView).length);
        host.dataset.cameraPaddingTargetUnbaked = String([...visiblePaddingKeys].filter(id => !paddingTerrain.get(id)?.terrainView).length);
        host.dataset.cameraPaddingNativeCells = String(nativePaddingCells.size);
        if (host.dataset.cameraPaddingVisibleUntextured === "0") host.dataset.cameraPaddingNativeDeferred = "false";
        host.dataset.cameraPaddingMaterial = "terrain-v4-city-atlas";
        host.dataset.cameraPaddingTreePending = String([...paddingTerrain.values()].filter(record => record.treePending).length);
        host.dataset.cameraPaddingTrees = String([...paddingTerrain.values()].reduce((n, record) => n + (record.treeViews?.length ?? 0), 0));
        host.dataset.cameraPaddingTreeBands = String(paddingTreeBands.size);
        const sample: ChunkDto["decorations"] = [];
        for (const record of paddingTerrain.values()) {
          for (const tree of record.trees ?? []) { sample.push(tree); if (sample.length === 16) break; }
          if (sample.length === 16) break;
        }
        host.dataset.cameraPaddingTreeSample = JSON.stringify(sample);
      };
      startupDisposers.push(() => {
        paddingWorkDisposed = true; wakePaddingWaiters();
        cancelAnimationFrame(paddingPrewarmFrame);
        cancelAnimationFrame(nativeFrameReset);
        for (const record of paddingTerrain.values()) removePaddingGround(record);
        paddingTerrain.clear();
        cityRoadPadding?.retain([]);
        cityTerrainPadding?.retain([]);
        cityTreePadding?.retain([]);
      });
      const trackPaddingWork = (id: string, work: Promise<void>) => {
        paddingWork.set(work, id);
        void work.then(() => paddingWork.delete(work), () => paddingWork.delete(work));
      };
      // Offscreen prewarming shares the main thread with physical preparation.
      // A pan promotes work immediately; visible terrain never waits for physics.
      const paddingBakeRunnable = (id: string) => () => visiblePaddingKeys.has(id) || !cityScene || !movementPreparation.busy;
      const ensurePaddingTerrain = (id: string, record: PaddingGround, x: number, y: number) => {
        if (!cityTerrainPadding || record.terrainView || record.terrainPending || record.terrainFailed) return;
        const provider = cityTerrainPadding;
        record.terrainPending = true;
        const valid = () => !disposed && cityTerrainPadding === provider && paddingTerrain.get(id) === record;
        // Sampling a whole prewarm ring synchronously also blocks a frame.
        // Capture and texture generation share the same bounded work queue.
        const work = scheduleGroundBake(`padding-sample:${++nextPaddingBakeId}:${id}`, valid, () => {
          const sampledAt = performance.now();
          const material = provider.get(x, y);
          host.dataset.cameraPaddingSampleMaxMs = Math.max(Number(host.dataset.cameraPaddingSampleMaxMs ?? 0), performance.now() - sampledAt).toFixed(2);
          return material;
        }, () => mapPaddingWorkPriority("terrain-sample", visiblePaddingKeys.has(id)), paddingBakeRunnable(id)).then(async material => {
          if (!material || !valid()) return;
          await assetLease.load(requiredGroundAssets([material.chunk], "DETAIL"), loadTextureAssets);
          if (!valid()) return;
          const prepared = await scheduleGroundBake(`padding-terrain:${++nextPaddingBakeId}:${id}`, valid,
            () => {
              const startedAt = performance.now();
              const terrainView = createTerrainView(material.chunk, "DETAIL", material.kindAt);
              host.dataset.cameraPaddingBakeMaxMs = Math.max(Number(host.dataset.cameraPaddingBakeMaxMs ?? 0), performance.now() - startedAt).toFixed(2);
              host.dataset.cameraPaddingBakes = String(Number(host.dataset.cameraPaddingBakes ?? 0) + 1);
              return { terrainView };
            }, () => mapPaddingWorkPriority("terrain-bake", visiblePaddingKeys.has(id)), paddingBakeRunnable(id));
          if (!prepared?.terrainView) return;
          if (!valid()) { destroyGroundView(prepared.terrainView); return; }
          record.terrainView = prepared.terrainView;
          terrainLayer.addChildAt(prepared.terrainView, 0);
          removeNativePadding(record);
          ensurePaddingTrees(id, record, x, y);
        }).catch(() => {
          if (!valid()) return;
          record.terrainFailed = true;
          host.dataset.loadError = "true";
          setMapLoadError("Не удалось загрузить материал ландшафта. Повторите загрузку карты.");
        }).finally(() => {
          record.terrainPending = false;
          reportPaddingRoads();
          if (valid() && reducedMotion && paintedFrame) app.render();
        });
        trackPaddingWork(id, work);
      };
      const ensurePaddingTrees = (id: string, record: PaddingGround, x: number, y: number) => {
        if (!cityTreePadding || !record.terrainView || record.treePending || record.treeComplete) return;
        const provider = cityTreePadding;
        record.treePending = true;
        const valid = () => !disposed && cityTreePadding === provider && paddingTerrain.get(id) === record;
        const work = scheduleGroundBake(`padding-tree-sample:${++nextPaddingBakeId}:${id}`, valid, () => {
          const startedAt = performance.now();
          const trees = provider.get(x, y);
          host.dataset.cameraPaddingTreeSampleMaxMs = Math.max(Number(host.dataset.cameraPaddingTreeSampleMaxMs ?? 0), performance.now() - startedAt).toFixed(2);
          return trees;
        }, () => mapPaddingWorkPriority("tree-sample", visiblePaddingKeys.has(id)), paddingBakeRunnable(id)).then(async trees => {
          if (!trees || !valid()) return;
          record.trees = trees;
          if (!trees.length) { record.treeViews = []; record.treeComplete = true; return; }
          await assetLease.load([PROP_ATLAS.path], loadTextureAssets);
          if (!valid()) return;
          await scheduleGroundBake(`padding-trees:${++nextPaddingBakeId}:${id}`, valid, () => {
            const startedAt = performance.now();
            const atlasTexture = Texture.from(PROP_ATLAS.path);
            const views: Sprite[] = [], bands = new Set<Container>();
            for (const tree of trees) if (!PROP_CATALOG[tree.kind] || !PROP_ATLAS.frames[tree.kind]) throw new Error(`Missing natural tree asset ${tree.kind}`);
            for (const tree of trees) {
              const metadata = PROP_CATALOG[tree.kind], frame = PROP_ATLAS.frames[tree.kind];
              if (!metadata || !frame) throw new Error(`Missing natural tree asset ${tree.kind}`);
              let texture = propAtlasTextures.get(tree.kind);
              if (!texture) {
                texture = pixelAtlasFrame(atlasTexture, frame);
                propAtlasTextures.set(tree.kind, texture);
              }
              const baseline = tree.origin.y + metadata.footprint.height;
              let band = paddingTreeBands.get(baseline);
              if (!band) {
                band = registerWorldObject(new Container({ isRenderGroup: false, label: `padding-tree-band:${baseline}` }), "DECORATION");
                band.y = baseline * CELL_SIZE; worldObjectLayer.addChild(band); paddingTreeBands.set(baseline, band);
              }
              const anchor = decorationWorldAnchor(tree.kind, tree.origin, metadata.footprint, CELL_SIZE);
              const view = new Sprite(texture);
              view.anchor.set(metadata.anchor.x / metadata.size.width, metadata.anchor.y / metadata.size.height);
              view.position.set(anchor.x, anchor.y - baseline * CELL_SIZE); view.roundPixels = true; view.eventMode = "none";
              paddingTreeOrigins.set(view, tree);
              view.visible = !railwayIntersectsRect(railway, tree.origin, metadata.footprint.width, metadata.footprint.height) && !portIntersectsRect(tree.origin, metadata.footprint.width, metadata.footprint.height) && !airportSiteIntersectsRect(cityScene?.airports??[],tree.origin,metadata.footprint.width,metadata.footprint.height);
              band.addChild(view); bands.add(band); views.push(view);
            }
            for (const band of bands) band.children.sort((left, right) => left.x - right.x);
            record.treeViews = views; record.treeComplete = true; sortWorldObjects();
            host.dataset.cameraPaddingTreeCreateMaxMs = Math.max(Number(host.dataset.cameraPaddingTreeCreateMaxMs ?? 0), performance.now() - startedAt).toFixed(2);
          }, () => mapPaddingWorkPriority("tree-create", visiblePaddingKeys.has(id)), paddingBakeRunnable(id));
        }).catch(() => {
          if (!valid()) return;
          record.treeComplete = true; record.treeFailed = true; host.dataset.loadError = "true";
          setMapLoadError("Не удалось загрузить деревья за границей города. Повторите загрузку карты.");
        }).finally(() => { record.treePending = false; reportPaddingRoads(); if (valid() && reducedMotion && paintedFrame) app.render(); });
        trackPaddingWork(id, work);
      };
      const ensurePaddingRoads = (id: string, record: PaddingGround, x: number, y: number) => {
        if (!cityRoadPadding || record.roadComplete || record.roadPending) return;
        const provider = cityRoadPadding;
        const roads = provider.get(x, y);
        if (!roads) { record.roadComplete = true; return; }
        record.roads = roads;
        record.roadPending = true;
        const valid = () => !disposed && cityRoadPadding === provider && paddingTerrain.get(id) === record;
        // Road atlases are acquired once with the resident scene. Padding owns
        // only a clipped transparent overlay, never remote entities or reads.
        const work = scheduleGroundBake(`padding:${++nextPaddingBakeId}:${cityScene!.sceneRevision}:${id}`, valid, () => ({
          overlayView: createInfrastructureOverlayView({ chunkX: x, chunkY: y, size: chunkSize,
            roads: roads.roads, surfaces: roads.surfaces }, "DETAIL", roads),
        }), () => mapPaddingWorkPriority("road-bake", visiblePaddingKeys.has(id)), paddingBakeRunnable(id)).then(prepared => {
          if (!prepared?.overlayView) return;
          if (!valid()) { destroyGroundView(prepared.overlayView); return; }
          record.overlayView = prepared.overlayView;
          record.roadComplete = true;
          surfaceLayer.addChild(prepared.overlayView);
        }).catch(() => {
          if (!valid()) return;
          record.roadComplete = true;
          record.roadFailed = true;
          host.dataset.loadError = "true";
          setMapLoadError("Не удалось нарисовать выезд из города. Повторите загрузку карты.");
        }).finally(() => {
          record.roadPending = false;
          reportPaddingRoads();
          if (valid() && reducedMotion && paintedFrame) app.render();
        });
        trackPaddingWork(id, work);
      };
      const refreshCameraPadding = () => {
        if (!focusCityId) return;
        const camera = cityCamera.pending ?? {x:world.x,y:world.y,scale:world.scale.x};
        const visible = cameraTerrainPadding(camera, camera.scale, app.screen, residentTerrainKeys, CELL_SIZE, chunkSize);
        const nextVisibleKeys = new Set(visible.map(([x, y]) => chunkKey(x, y)));
        if (nextVisibleKeys.size !== visiblePaddingKeys.size || [...nextVisibleKeys].some(id => !visiblePaddingKeys.has(id))) {
          visiblePaddingKeys = nextVisibleKeys; wakePaddingWaiters();
        }
        // The invisible halo must not spend the first-frame bake/worker budget.
        // Visible exterior still uses the same exact terrain and tree pipeline.
        const targetCoordinates = cameraTerrainPadding(camera, camera.scale, app.screen, residentTerrainKeys, CELL_SIZE, chunkSize, paintedFrame ? 1 : 0);
        const previousCoordinates = cityCamera.pending ? cameraTerrainPadding(world.position,world.scale.x,app.screen,residentTerrainKeys,CELL_SIZE,chunkSize) : [];
        const coordinates = [...new Map([...targetCoordinates,...previousCoordinates].map(coordinate=>[chunkKey(...coordinate),coordinate])).values()];
        const wanted = new Set(coordinates.map(([x, y]) => chunkKey(x, y)));
        cityRoadPadding?.retain(coordinates);
        cityTerrainPadding?.retain(coordinates);
        cityTreePadding?.retain(coordinates);
        for (const [id, record] of paddingTerrain) if (!wanted.has(id)) {
          removePaddingGround(record); paddingTerrain.delete(id);
        }
        // Visible work precedes a single local halo, never an entire country.
        coordinates.sort((a, b) => Number(visiblePaddingKeys.has(chunkKey(...b))) - Number(visiblePaddingKeys.has(chunkKey(...a))));
        for (const [x, y] of coordinates) {
          const id = chunkKey(x, y);
          let record = paddingTerrain.get(id);
          if (!record) {
            record = {};
            paddingTerrain.set(id, record);
          }
          ensurePaddingTerrain(id, record, x, y);
          ensurePaddingRoads(id, record, x, y);
          ensurePaddingTrees(id, record, x, y);
        }
        // First visible frame only: exact native tiles, not a flat fallback or
        // a render-target bake in the input handler. Both work and retained
        // temporary sprites have a measured hard cell cap. Larger misses stay
        // explicitly deferred to the normal bounded queue.
        if (paintedFrame && cityTerrainAtlasesReady && cityTerrainPadding) {
          const startedAt = performance.now();
          const missing = visible.filter(([x, y]) => !paddingTerrain.get(chunkKey(x, y))?.terrainView);
          const budget = Math.max(0, Math.min(IMMEDIATE_PADDING_CELL_LIMIT - nativeFrameCells,
            IMMEDIATE_PADDING_CELL_LIMIT - nativePaddingCells.size));
          const plan = planImmediatePadding(camera, camera.scale, app.screen, missing, nativePaddingCells, budget, CELL_SIZE, chunkSize);
          for (const region of plan.regions) {
            const record = paddingTerrain.get(chunkKey(region.chunkX, region.chunkY))!;
            const fragment = cityTerrainPadding.getPartial(region.chunkX, region.chunkY, region.cells);
            if (!fragment) continue;
            if (!record.nativeView) {
              record.nativeView = new Container({ eventMode: "none" }); record.nativeCells = [];
              terrainLayer.addChildAt(record.nativeView, 0);
            }
            for (const cell of fragment.terrain) {
              record.nativeView.addChild(terrainSprite(cell, fragment.kindAt));
              const id = key(cell); record.nativeCells!.push(id); nativePaddingCells.add(id); nativeFrameCells++;
            }
          }
          if (plan.cells) {
            host.dataset.cameraPaddingNativeFrameMaxCells = String(Math.max(Number(host.dataset.cameraPaddingNativeFrameMaxCells ?? 0), nativeFrameCells));
            if (!nativeFrameReset) nativeFrameReset = requestAnimationFrame(() => { nativeFrameCells = 0; nativeFrameReset = 0; });
          }
          host.dataset.cameraPaddingNativeDeferred = String(!plan.complete);
          for (const coordinate of missing) {
            const record = paddingTerrain.get(chunkKey(...coordinate))!;
            record.nativeCovered = planImmediatePadding(camera, camera.scale, app.screen, [coordinate], nativePaddingCells, 0, CELL_SIZE, chunkSize).complete;
          }
          if (missing.length) host.dataset.cameraPaddingNativeMaxMs = Math.max(Number(host.dataset.cameraPaddingNativeMaxMs ?? 0), performance.now() - startedAt).toFixed(2);
        }
        for (const id of visiblePaddingKeys) {
          const record = paddingTerrain.get(id)!;
          if (paintedFrame && !cityCamera.pending && !record.terrainView && !record.nativeCovered && !record.visibleMissReported) {
            record.visibleMissReported = true;
            host.dataset.cameraPaddingVisibleMisses = String(Number(host.dataset.cameraPaddingVisibleMisses ?? 0) + 1);
          }
        }
        host.dataset.cameraPaddingChunks = String(paddingTerrain.size);
        reportPaddingRoads();
      };
      const installCityRoadPadding = (scene: CitySceneDto) => {
        // The atomic scene may extend beyond the city's ordinary camera bounds
        // (for example a pier). Resident chunks are never padding work.
        residentTerrainKeys = new Set(scene.chunks.map(chunk => chunkKey(chunk.chunkX, chunk.chunkY)));
        cityRoadPadding?.retain([]);
        cityRoadPadding = new CityRoadPadding(scene, cell => isBuildableTerrain(terrainAt(terrainSeed, cell.x, cell.y, terrainProfile).terrain));
        cityTerrainPadding?.retain([]);
        cityTerrainPadding = new CityTerrainPadding(terrainSeed, chunkSize, scene.chunks,
          (x, y) => terrainAt(terrainSeed, x, y, terrainProfile));
        cityTreePadding?.retain([]);
        cityTreePadding = new CityTreePadding(scene, terrainSeed, cityTerrainPadding, cityRoadPadding, terrainProfile);
        for (const [id, record] of paddingTerrain) {
          // Terrain is immutable, but road/task edits must clear affected
          // exterior crowns and let the same exclusion policy rebuild them.
          removePaddingGround({ ...record, terrainView: undefined });
          // Replace the record identity too, fencing unfinished old bakes.
          paddingTerrain.set(id, { terrainView: record.terrainView });
        }
        host.dataset.intercityRoadRoutes = String(scene.intercityRoads.length);
        refreshCameraPadding();
      };
      const cityCameraReady = (pose:CityCameraPose):boolean => {
        if (!cityScene || !paintedFrame) return true;
        const range = cityGroundRangeForViewport(pose,pose.scale,app.screen,cityScene.city.bounds,CELL_SIZE,chunkSize);
        const pages = planCityResidency(cityScene.chunks,range,chunkSize).visibleKeys;
        if ([...pages].some(id=>!cityResidentGroundReady(groundContainers.get(id),chunkLods.get(id),entityChunkLods.get(id),
          invalidatedGroundKeys.has(id),dirtyEntityKeys.has(id)))) return false;
        return cameraTerrainPadding(pose,pose.scale,app.screen,residentTerrainKeys,CELL_SIZE,chunkSize)
          .every(coordinate=>{const record=paddingTerrain.get(chunkKey(...coordinate));return visibleMapPaddingReady(record);});
      };
      const clampCamera = () => {
        const minimumScale = cameraMinimumScale();
        host.dataset.minimumRenderScale = String(minimumScale);
        if (world.scale.x < minimumScale) {
          cameraTargetScale = Math.max(cameraTargetScale, minimumScale);
          const scale = pixelPerfectCameraScale(minimumScale, minimumScale);
          world.scale.set(scale);
          host.dataset.renderScale = String(scale);
        }
        const clamped = clampCameraPosition(world.position, world.scale.x, app.screen, cameraBounds(), CELL_SIZE);
        world.position.set(clamped.x, clamped.y);
        const presented = cityCamera.stage({x:world.x,y:world.y,scale:world.scale.x},cityCameraReady);
        world.position.set(presented.x,presented.y);world.scale.set(presented.scale);
        host.dataset.renderScale=String(presented.scale);
        host.dataset.cameraPresentationPending=String(Boolean(cityCamera.pending));
        refreshCameraPadding();
        host.dataset.cameraWorldX = ((app.screen.width / 2 - world.position.x) / world.scale.x / CELL_SIZE).toFixed(2);
        host.dataset.cameraWorldY = ((app.screen.height / 2 - world.position.y) / world.scale.y / CELL_SIZE).toFixed(2);
        if (cityCamera.pending && visibleLoaderReady) scheduleVisibleLoad();
      };
      const scheduleVisibleLoad = () => {
        if(panFrame)return;
        panFrame = requestAnimationFrame(() => {
          panFrame=0;
          if (visibleLoaderReady) void loadVisible();
        });
      };
      const animateCameraZoom = (ticker: { deltaMS: number }) => {
        if (!cameraZoomAnchor) return;
        const nextScale = reducedMotion
          ? cameraTargetScale
          : smoothCameraScale(cityCamera.pending?.scale ?? world.scale.x, cameraTargetScale, ticker.deltaMS);
        world.scale.set(nextScale);
        host.dataset.renderScale = String(nextScale);
        world.position.set(
          cameraZoomAnchor.screenX - cameraZoomAnchor.localX * nextScale,
          cameraZoomAnchor.screenY - cameraZoomAnchor.localY * nextScale,
        );
        clampCamera();
        if (nextScale === cameraTargetScale) {
          cameraZoomAnchor = undefined;
          void loadVisible();
        }
      };
      app.ticker.add(animateCameraZoom);
      startupDisposers.push(() => app.ticker.remove(animateCameraZoom));
      clampCamera();
      const scheduleResize = () => {
        cancelAnimationFrame(resizeFrame);
        resizeFrame = requestAnimationFrame(() => {
          // ResizePlugin and ResizeObserver are independent signals: a browser
          // viewport resize can deliver either one first, and under load an
          // unchanged observer box may not deliver at all. Coalesce both into
          // one synchronous resize + chunk-range calculation.
          app.resize();
          world.position.x += (app.screen.width - screenSize.width) / 2;
          world.position.y += (app.screen.height - screenSize.height) / 2;
          screenSize = { width: app.screen.width, height: app.screen.height };
          app.stage.hitArea = app.screen;
          clampCamera();
          if (visibleLoaderReady) void loadVisible();
        });
      };
      const resizeObserver = new ResizeObserver(scheduleResize);
      resizeObserver.observe(host);
      startupDisposers.push(() => resizeObserver.disconnect());
      window.addEventListener("resize", scheduleResize);
      startupDisposers.push(() => window.removeEventListener("resize", scheduleResize));
      app.stage.eventMode = "static";
      app.stage.hitArea = app.screen;
      const disposeGestures = bindMapPointerGestures(canvas, (gesture) => {
        if (cityCamera.pending) { world.position.set(cityCamera.pending.x,cityCamera.pending.y);world.scale.set(cityCamera.pending.scale); }
        const oldScale = world.scale.x;
        if (gesture.scale !== 1) {
          const rect = canvas.getBoundingClientRect();
          const screenX = gesture.center.x - rect.left;
          const screenY = gesture.center.y - rect.top;
          const localX = (screenX - gesture.panX - world.position.x) / oldScale;
          const localY = (screenY - gesture.panY - world.position.y) / oldScale;
          cameraTargetScale = nextCameraTargetScale(cameraTargetScale, -Math.log(gesture.scale) / .0015);
          world.scale.set(cameraTargetScale);
          world.position.set(screenX - localX * cameraTargetScale, screenY - localY * cameraTargetScale);
          cameraZoomAnchor = undefined;
          host.dataset.renderScale = String(cameraTargetScale);
        } else {
          world.position.x += gesture.panX;
          world.position.y += gesture.panY;
        }
        clampCamera();
        scheduleVisibleLoad();
        host.dataset.gesturePointers = String(gesture.pointers);
      }, { onNavigationStart: () => {
        viewGestureActive=true;stopFollowing();restoreQueueRef.current.cancel();markExplicitView();
        // Pixi can synthesize a tap on the first finger's release, or after a
        // slow held drag. Suppress from classification until all contacts end.
        suppressSelectionUntil = Infinity;
      }, onEnd: (moved) => {
        viewGestureActive=false;
        if (moved) suppressSelectionUntil = performance.now() + 500;
        delete host.dataset.gesturePointers;
        void loadVisible();
        publishSettledView();
      } });
      startupDisposers.push(disposeGestures);

      function destroyGroundView(view: Sprite): void {
        const texture = view.texture;
        view.removeFromParent();
        view.destroy();
        texture.destroy(true);
      }

      function removeGround(cacheKey: string, reason: "replace" | "prune" | "dispose" = "dispose"): void {
        seedGroundKeys.delete(cacheKey);
        const record = groundContainers.get(cacheKey);
        if (!record) return;
        seedTerrainSamples.delete(`${cacheKey}:${record.lod}`);
        const metric = `groundRemove${reason[0]!.toUpperCase()}${reason.slice(1)}`;
        host!.dataset[metric] = String(Number(host!.dataset[metric] ?? 0) + 1);
        destroyGroundView(record.terrainView);
        if (record.overlayView) destroyGroundView(record.overlayView);
        groundContainers.delete(cacheKey);
        host!.dataset.staticGroundViews = String(groundContainers.size);
        host!.dataset.infrastructureOverlayViews = String([...groundContainers.values()].filter((item) => item.overlayView).length);
      }

      const updateGroundLodDiagnostics = (): void => {
        const activeLods = new Set<MapLod>();
        for (const cacheKey of desiredKeys) {
          const ground = groundContainers.get(cacheKey);
          if (ground) activeLods.add(ground.lod);
        }
        host!.dataset.activeGroundLods = [...activeLods].sort().map((lod) => lod.toLowerCase()).join(",");
        host!.dataset.mixedGroundLods = String(activeLods.size > 1);
      };

      const groundTextureBaker = new GroundTextureBaker(app.renderer);
      startupDisposers.push(() => groundTextureBaker.destroy());
      function bakeGroundTexture(source: Container | Graphics, chunkX: number, chunkY: number, size: number, lod: MapLod): Sprite {
        const bakeStartedAt = performance.now();
        const originX = chunkX * size * CELL_SIZE;
        const originY = chunkY * size * CELL_SIZE;
        const texture = groundTextureBaker.bake(source, {
          frame: new Rectangle(originX, originY, size * CELL_SIZE, size * CELL_SIZE),
          // The render target is uploaded during generateTexture. Configure its
          // sampler before that upload; mutating scaleMode afterwards does not
          // notify Pixi's already-created WebGL sampler.
          textureSourceOptions: { scaleMode: "nearest" },
          resolution: lod === "OVERVIEW"
            ? desiredKeys.size > GROUND_CACHE_LIMIT ? ULTRA_WIDE_GROUND_TEXTURE_RESOLUTION : OVERVIEW_GROUND_TEXTURE_RESOLUTION
            : 1,
          antialias: false,
        });
        host!.dataset.groundTextureResolution = String(texture.source.resolution);
        texture.source.scaleMode = "nearest";
        const view = new Sprite(texture);
        view.position.set(originX, originY);
        view.eventMode = "none";
        exposeRollingMetric(host!, "groundBake", groundBakeMetric, performance.now() - bakeStartedAt);
        return view;
      }

      function createTerrainView(chunk: TerrainGroundChunk, lod: MapLod,
        capturedKindAt?: (column: number, row: number) => AtlasTerrainKind | undefined): Sprite {
        const source = new Container();
        source.eventMode = "none";
        if (lod === "DETAIL") {
          const terrain = new Container();
          const terrainAtCell = capturedKindAt ?? createGroundTerrainSampler(chunk,
            (column, row) => atlasTerrainKindFromWorld(terrainAt(terrainSeed, column, row, terrainProfile).terrain));
          for (const cell of chunk.terrain) terrain.addChild(terrainSprite(cell, terrainAtCell));
          source.addChild(terrain);
        } else {
          const terrainGraphics = new Graphics();
          for (const cell of chunk.terrain) {
            const localX = cell.x - chunk.chunkX * chunk.size;
            const localY = cell.y - chunk.chunkY * chunk.size;
            if (localX % 4 !== 0 || localY % 4 !== 0) continue;
            terrainGraphics.rect(cell.x * CELL_SIZE, cell.y * CELL_SIZE, CELL_SIZE * 4, CELL_SIZE * 4)
              .fill(TERRAIN_COLORS[cell.terrain] ?? TERRAIN_COLORS.GRASS);
          }
          source.addChild(terrainGraphics);
        }
        return bakeGroundTexture(source, chunk.chunkX, chunk.chunkY, chunk.size, lod);
      }

      function createInfrastructureOverlayView(chunk: Pick<ChunkDto, "chunkX" | "chunkY" | "size" | "roads" | "surfaces">, lod: MapLod,
        context?: Pick<CityRoadPaddingChunk, "roadContext" | "surfaceContext">): Sprite {
        const source = new Container();
        source.eventMode = "none";
        if (lod === "DETAIL") {
          const surfaces = new Container();
          const roads = new Container();
          const surfaceMap = context?.surfaceContext ?? new Map(chunk.surfaces.map((surface) => [key(surface), surface]));
          for (const surface of chunk.surfaces) {
            const view = drawSurface(surface, surfaceMap);
            if (view) surfaces.addChild(view);
          }
          const roadMap = context?.roadContext ?? new Map(chunk.roads.map((road) => [key(road), road]));
          for (const road of chunk.roads) roads.addChild(drawRoad(road, surfaceMap, roadMap));
          source.addChild(surfaces, roads);
        } else {
          const surfaceGraphics = new Graphics();
          for (const surface of chunk.surfaces) {
            const color = surface.finish === "ASPHALT" ? 0x59636c : surface.finish === "PAVERS" ? 0x8d8f87 : 0x8b6949;
            surfaceGraphics.rect(surface.x * CELL_SIZE + 1, surface.y * CELL_SIZE + 1, CELL_SIZE - 2, CELL_SIZE - 2)
              .fill({ color, alpha: 0.92 });
          }
          const roadGraphics = new Graphics();
          for (const road of chunk.roads) {
            const color = road.roadClass === "HIGHWAY" ? 0x283542 : road.roadClass === "ARTERIAL" ? 0x32414d
              : road.roadClass === "COLLECTOR" ? 0x3e4e58 : 0x4b5a61;
            roadGraphics.rect(road.x * CELL_SIZE, road.y * CELL_SIZE, CELL_SIZE, CELL_SIZE).fill(color);
          }
          source.addChild(surfaceGraphics, roadGraphics);
        }
        return bakeGroundTexture(source, chunk.chunkX, chunk.chunkY, chunk.size, lod);
      }

      /** Synchronous seed terrain: no request, worker, PNG decode or asset wait. */
      function createImmediateSeedGroundView(chunkX: number, chunkY: number, lod: MapLod): { view: Sprite; samples: Uint8Array } {
        const step = lod === "OVERVIEW" ? 4 : 1;
        const originX = chunkX * chunkSize;
        const originY = chunkY * chunkSize;
        const graphics = new Graphics();
        const samples = new Uint8Array((chunkSize / step) ** 2);
        let sampleIndex = 0;
        for (let y = originY; y < originY + chunkSize; y += step) {
          for (let x = originX; x < originX + chunkSize; x += step) {
            const terrain = terrainAt(terrainSeed, x, y, terrainProfile);
            samples[sampleIndex++] = encodeTerrainSample(terrain);
            const presentation = seedTerrainCellPresentation(terrainSeed, { x, y, ...terrain });
            graphics.rect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE * step, CELL_SIZE * step)
              .fill(presentation.fill);
            const accentSize = step === 1 ? 1 : 2;
            for (const accent of presentation.accents) {
              graphics.rect(
                x * CELL_SIZE + accent.x * step,
                y * CELL_SIZE + accent.y * step,
                accentSize,
                accentSize,
              ).fill(accent.color);
            }
          }
        }
        const texture = app.renderer.textureGenerator.generateTexture({
          target: graphics,
          frame: new Rectangle(originX * CELL_SIZE, originY * CELL_SIZE, chunkSize * CELL_SIZE, chunkSize * CELL_SIZE),
          resolution: lod === "OVERVIEW"
            ? desiredKeys.size > GROUND_CACHE_LIMIT ? ULTRA_WIDE_GROUND_TEXTURE_RESOLUTION : OVERVIEW_GROUND_TEXTURE_RESOLUTION
            : 1,
          antialias: false,
        });
        texture.source.scaleMode = "nearest";
        graphics.destroy();
        const view = new Sprite(texture);
        view.position.set(originX * CELL_SIZE, originY * CELL_SIZE);
        view.eventMode = "none";
        return { view, samples };
      }

      function installSeedTerrain(cacheKey: string, view: Sprite, lod: MapLod): void {
        const existing = groundContainers.get(cacheKey);
        if (existing?.lod === lod) {
          destroyGroundView(view);
          return;
        }
        if (existing) removeGround(cacheKey, "replace");
        terrainLayer.addChild(view);
        groundContainers.set(cacheKey, { terrainView: view, lod, usedAt: performance.now() });
        host!.dataset.staticGroundViews = String(groundContainers.size);
        updateGroundLodDiagnostics();
      }

      function installGround(cacheKey: string, prepared: PreparedGround, lod: MapLod, animate = false): void {
        if (!prepared.overlayView) throw new Error(`Infrastructure ${cacheKey}:${lod} is missing from a resident bake`);
        let record = groundContainers.get(cacheKey);
        if (!record || record.lod !== lod) {
          if (!prepared.terrainView) throw new Error(`Terrain ${cacheKey}:${lod} is missing for a new ground record`);
          if (record) removeGround(cacheKey, "replace");
          terrainLayer.addChild(prepared.terrainView);
          record = { terrainView: prepared.terrainView, lod, usedAt: performance.now() };
          groundContainers.set(cacheKey, record);
        } else if (prepared.terrainView) {
          destroyGroundView(prepared.terrainView);
        }
        if (record.overlayView) destroyGroundView(record.overlayView);
        surfaceLayer.addChild(prepared.overlayView);
        if (animate && !reducedMotion) {
          prepared.overlayView.alpha = 0;
          groundFades.push({ containers: [prepared.overlayView], elapsed: 0, duration: 360 });
        }
        record.overlayView = prepared.overlayView;
        record.usedAt = performance.now();
        // Stale/failed generations can install partial ground and never reach
        // the end-of-generation pruning pass. Enforce the GPU bound at the
        // ownership point so rapid pan/LOD churn cannot accumulate textures.
        pruneGroundCache(desiredKeys);
        host!.dataset.staticGroundViews = String(groundContainers.size);
        host!.dataset.infrastructureOverlayViews = String([...groundContainers.values()].filter((item) => item.overlayView).length);
        updateGroundLodDiagnostics();
      }

      const primeSeedGround = (chunkX: number, chunkY: number, lod: MapLod, generation: number): Promise<void> => {
        const cacheKey = chunkKey(chunkX, chunkY);
        if (groundContainers.has(cacheKey)) return Promise.resolve();
        const existing = pendingSeedGrounds.get(cacheKey);
        if (existing) return existing;
        const promise = Promise.resolve().then(() => {
          if (disposed || generation !== loadGeneration || desiredLod !== lod || !desiredKeys.has(cacheKey) || groundContainers.has(cacheKey)) return;
          const immediate = createImmediateSeedGroundView(chunkX, chunkY, lod);
          installSeedTerrain(cacheKey, immediate.view, lod);
          seedTerrainSamples.set(`${cacheKey}:${lod}`, immediate.samples);
          seedGroundKeys.add(cacheKey);
          host!.dataset.seedGroundPrimes = String(Number(host!.dataset.seedGroundPrimes ?? 0) + 1);
          host!.dataset.seedFirstFrame = "true";
          host!.dataset.seedFirstFrameMode = "synchronous";
          host!.dataset.seedTerrainPattern = "procedural-pixel-v2";
          if (!cityScene) {
            setFirstFrameReady(true);
            paintedFrame = true;
          }
          if (reducedMotion && paintedFrame) app.render();
        }).finally(() => pendingSeedGrounds.delete(cacheKey));
        pendingSeedGrounds.set(cacheKey, promise);
        return promise;
      };

      function developmentTexture(kind: string): Texture | undefined {
        if (!Cache.has(PROP_ATLAS.path)) return undefined;
        let texture = propAtlasTextures.get(kind);
        const frame = PROP_ATLAS.frames[kind];
        if (!texture && frame) {
          texture = new Texture({ source: Texture.from(PROP_ATLAS.path).source, frame: new Rectangle(frame.x, frame.y, frame.width, frame.height) });
          propAtlasTextures.set(kind, texture);
        }
        return texture;
      }

      function renderEntities(rebuildMovement: boolean): void {
        syncCityRailway();
        updatePermanentTransitStops();
        const sourceChunks = [...entityChunks].filter(([id]) => entityChunkLods.get(id) === currentLod).map(([, chunk]) => chunk);
        const completedTasks = residentCompletedTasks();
        const collected = collectCityEntities(sourceChunks,completedTasks,currentLod === "DETAIL");
        const canonicalSnapshot = cityScene ? canonicalCityData.current : undefined;
        const canonicalChunks = canonicalSnapshot?.chunks ?? sourceChunks;
        const canonicalCompleted = canonicalSnapshot?.completed ?? [...completedSnapshotTasks.values()];
        const canonical = cityScene ? collectCanonicalCityEntities(canonicalChunks,canonicalCompleted,true) : collected;
        if(!cityScene||cachedMovementSnapshot!==canonicalSnapshot||cachedMovementScene!==canonicalReadyScene){
          cachedMovement=movementDependencies(canonicalChunks,canonicalCompleted,canonicalReadyScene??cityScene);
          cachedMovementSnapshot=canonicalSnapshot;cachedMovementScene=canonicalReadyScene;
        }
        const movement = cachedMovement;
        latestMovement=movement;latestCanonicalTasks=canonical.tasks;
        if(cityScene&&canonicalCityData.pending){movementPreparation.cancel();lifePreparation.cancel();}
        host!.dataset.canonicalTaskCount = String(cityScene?sceneTasks.size:canonical.tasks.size);
        host!.dataset.canonicalDecodedChunks = String(canonicalChunks.length);
        host!.dataset.canonicalProjectionMode = cityScene?"sparse-physical":"visual";
        host!.dataset.canonicalTerrainCells = String(canonical.terrain.size);
        host!.dataset.canonicalSnapshotPending = String(Boolean(cityScene&&canonicalCityData.pending));
        const { districts, tasks, roads, surfaces, features, plannedSites, blockPlaques } = collected;
        const transportFurniture=resolveCityTransportFurniture({airports:cityScene?.airports??[],railway,tasks:canonical.tasks,
          free:p=>isBuildableTerrain(terrainAt(terrainSeed,p.x,p.y,terrainProfile).terrain)
            &&!canonical.roads.has(key(p))&&!canonical.surfaces.has(key(p))});
        const furnitureViews=transportFurnitureView.update(transportFurniture);
        host!.dataset.transportFurniture=JSON.stringify(transportFurniture);
        host!.dataset.transportFurnitureViews=String(furnitureViews.total);
        host!.dataset.transportFurnitureReady=String(furnitureViews.visible);
        // Transport exclusions are local to this render; never mutate the
        // cached geography when a railway/airport presentation changes.
        const excludeTransportDecorations = (source: typeof collected.decorations, taskSource: typeof collected.tasks) => {
          const result = new Map(source);
          const airportCells = new Set([...taskSource.values()].filter(task => task.serviceRole === "AIRPORT" && task.stage >= 3).flatMap(task => task.footprint.map(key)));
          for (const [id, decoration] of result) {
            const footprint = PROP_CATALOG[decoration.kind]?.footprint;
            if (!footprint) continue;
            let overlapsAirport = false;
            for (let y = 0; y < footprint.height; y++) for (let x = 0; x < footprint.width; x++) {
              if (airportCells.has(key({x:decoration.origin.x+x,y:decoration.origin.y+y}))) overlapsAirport = true;
            }
            if (overlapsAirport || railwayIntersectsRect(railway,decoration.origin,footprint.width,footprint.height)
              || portIntersectsRect(decoration.origin,footprint.width,footprint.height)
              || airportSiteIntersectsRect(cityScene?.airports??[],decoration.origin,footprint.width,footprint.height)) result.delete(id);
          }
          return result;
        };
        const decorations = excludeTransportDecorations(collected.decorations,collected.tasks);
        const airportTasks=selectAirportApronTasks(cityScene?.airports,tasks);
        const surfaceAtlasReady=Cache.has(gameAssetUrl('atlas/road-v2/surface.png'));
        const nextAirportGround=JSON.stringify([cityScene?.airports??[],surfaceAtlasReady,
          airportTasks.map(task=>[task.id,task.stage,task.buildingType,task.origin,task.footprint])]);
        if(airportGroundSignature!==nextAirportGround){
          airportGround.clear();let tiles=0;
          for(const task of airportTasks)drawAirportApron(airportGround,task,CELL_SIZE);
          drawCityAirportSites(airportGround,cityScene?.airports??[],CELL_SIZE,(view,x,y,w,h,family)=>{
            if(!surfaceAtlasReady||![x,y,w,h].every(value=>Number.isInteger(value/CELL_SIZE)))return false;
            for(let py=y;py<y+h;py+=CELL_SIZE)for(let px=x;px<x+w;px+=CELL_SIZE){
              const tile=roadAtlasSurfaceTile(family,px/CELL_SIZE,py/CELL_SIZE,15);
              const texture=atlasFrameTexture(gameAssetUrl(tile.url),tile.sourceX,tile.sourceY,tile.tileSize);
              // Graphics local UVs span the entire source atlas. Translate
              // this world cell to its subframe before source normalization.
              view.rect(px,py,CELL_SIZE,CELL_SIZE).fill({texture,textureSpace:'global',matrix:new Matrix().translate(px,py)});tiles++;
            }
            return true;
          });
          airportGroundSignature=nextAirportGround;
          host!.dataset.airportNativeMaterialTiles=String(tiles);
          host!.dataset.airportGroundBuilds=String(Number(host!.dataset.airportGroundBuilds??0)+1);
        }
        host!.dataset.cityAirfields=String(cityScene?.airports?.filter(site=>site.plan).length??0);
        host!.dataset.cityAirportUnavailable=cityScene?.airports?.filter(site=>!site.plan).map(site=>site.taskId).join(",")??"";
        if (latestTaskStatusPatches.size) host!.dataset.realtimeRenderedTasks = JSON.stringify(
          [...tasks.values()].filter(task => latestTaskStatusPatches.has(task.id)).map(task => ({ taskId: task.id, stage: task.stage })),
        );
        // One ground-level batch can span chunk borders; no per-slot textures or
        // opaque platforms hide the terrain while a parcel is only reserved.
        plannedSiteMarks.clear();
        const occupiedTaskCells = new Set([...tasks.values()].flatMap((task) => task.footprint.map(key)));
        const plannedColors: Record<PlannedSiteDto["kind"], number> = {
          BUILDING: 0xa6aa84, PARK: 0x91a574, WATER: 0x789995, PARKING: 0x90988b,
        };
        let visiblePlannedSites = 0;
        for (const site of plannedSites.values()) {
          let occupied = false;
          for (let y = 0; y < site.height && !occupied; y += 1) {
            for (let x = 0; x < site.width; x += 1) {
              if (occupiedTaskCells.has(key({ x: site.origin.x + x, y: site.origin.y + y }))) { occupied = true; break; }
            }
          }
          if (occupied || site.width <= 2 || site.height <= 2) continue;
          const left = site.origin.x * CELL_SIZE + 1;
          const top = site.origin.y * CELL_SIZE + 1;
          const right = (site.origin.x + site.width) * CELL_SIZE - 2;
          const bottom = (site.origin.y + site.height) * CELL_SIZE - 2;
          for (const [x, y, dx, dy] of [[left, top, 1, 1], [right, top, -1, 1], [left, bottom, 1, -1], [right, bottom, -1, -1]] as const) {
            plannedSiteMarks.rect(x + (dx < 0 ? -3 : 0), y, 4, 1)
              .rect(x, y + (dy < 0 ? -3 : 0), 1, 4);
          }
          plannedSiteMarks.fill(plannedColors[site.kind]);
          visiblePlannedSites += 1;
        }
        host!.dataset.plannedSites = String(visiblePlannedSites);
        const plaqueSignature = JSON.stringify([...blockPlaques.values()]);
        if (plaqueSignature !== blockPlaqueSignature) {
          blockPlaqueSignature = plaqueSignature;
          for (const child of blockPlaqueLayer.removeChildren()) child.destroy({ children: true });
          for (const plaque of blockPlaques.values()) {
            const text = blockPlaqueRange(plaque.label);
            const label = new Text({ text, resolution: 2, style: new TextStyle({ fontFamily: "monospace", fontSize: 5, fontWeight: "700", fill: 0xeee0b2 }) });
            label.anchor.set(0.5);
            const panel = new Container();
            panel.position.set(plaque.origin.x * CELL_SIZE, plaque.origin.y * CELL_SIZE + 3);
            panel.addChild(new Graphics().rect(-label.width / 2 - 2, -4, label.width + 4, 8)
              .fill(0x485744).stroke({ color: 0xaca77a, width: 1 }), label);
            blockPlaqueLayer.addChild(panel);
          }
        }
        host!.dataset.blockPlaques = String(blockPlaques.size);
        const reconcile = <T extends RenderNode, D>(
          source: ReadonlyMap<string, D>,
          records: Map<string, EntityViewRecord<T>>,
          layer: Container,
          factory: (item: D) => T | null,
          signatureOf: (item: D) => string = JSON.stringify,
          worldKind?: WorldObjectKind,
        ) => {
          entityReplacementCount += reconcileEntityViews({
            source, records, signatureOf, create: factory,
            attach: (view) => {
              if (worldKind) registerWorldObject(view, worldKind);
              layer.addChild(view);
              if (!reducedMotion) {
                taskFocus.setFadeOpacity(view, 0);
                groundFades.push({ containers: [view], elapsed: 0, duration: 280 });
              }
            },
            dispose: (view) => { view.removeFromParent(); view.destroy({ children: true }); },
          });
        };

        const staticDecorations = currentLod === "DETAIL"
          ? [...decorations.values()].filter((decoration) => !isAnimatedDecoration(decoration.kind))
          : [];
        const lamps = staticDecorations.filter(item => illuminatedPropKey(item.kind) !== item.kind);
        const nextLampSignature = lamps.map(item => item.id).sort().join("|");
        if (lampSignature !== nextLampSignature) {
          lampSignature = nextLampSignature;
          lampGlow.clear();
          for (const lamp of lamps) {
            const metadata = PROP_CATALOG[lamp.kind];
            if (!metadata) continue;
            const anchor = decorationWorldAnchor(lamp.kind, lamp.origin, metadata.footprint, CELL_SIZE);
            // Stepped pools on the ground, below buildings/trees, not blurred
            // full-screen filters or a separate ticker for every lamppost.
            const x = Math.round(anchor.x); const y = Math.round(anchor.y);
            lampGlow.rect(x - 10, y - 6, 20, 12).fill({ color: 0xffcf76, alpha: .12 });
            lampGlow.rect(x - 7, y - 4, 14, 8).fill({ color: 0xffda8b, alpha: .18 });
            lampGlow.rect(x - 3, y - 2, 6, 4).fill({ color: 0xffe6a6, alpha: .28 });
          }
        }
        host!.dataset.illuminatedLamps = String(lamps.length);
        const nextStaticDecorationSignature = staticDecorationRenderSignature(staticDecorations);
        if (nextStaticDecorationSignature !== staticDecorationSignature) {
          for (const layer of staticDecorationLayers) {
            layer.removeFromParent();
            layer.destroy();
          }
          staticDecorationLayers = [];
          lampSprites = [];
          propShadows.clear();
          staticDecorationSignature = nextStaticDecorationSignature;
          staticDecorationParticleCount = 0;
          if (staticDecorations.length > 0) {
            const atlasTexture = Texture.from(PROP_ATLAS.path);
            const spritesByBaseline = new Map<number, Sprite[]>();
            for (const decoration of staticDecorations) {
              const metadata = PROP_CATALOG[decoration.kind];
              const frame = PROP_ATLAS.frames[decoration.kind];
              if (!metadata || !frame) continue;
              let texture = propAtlasTextures.get(decoration.kind);
              if (!texture) {
                texture = pixelAtlasFrame(atlasTexture, frame);
                propAtlasTextures.set(decoration.kind, texture);
              }
              const baseline = decoration.origin.y + metadata.footprint.height;
              const anchorPosition = decorationWorldAnchor(decoration.kind, decoration.origin, metadata.footprint, CELL_SIZE);
              if (decoration.kind.startsWith("tree-") || illuminatedPropKey(decoration.kind) !== decoration.kind) {
                propShadows.rect(Math.round(anchorPosition.x) - 2, Math.round(anchorPosition.y), 5, 2).fill(0x182a2c);
              }
              const view = new Sprite(texture);
              const litKey = illuminatedPropKey(decoration.kind);
              const litFrame = litKey !== decoration.kind ? PROP_ATLAS.frames[litKey] : undefined;
              if (litFrame) {
                let night = propAtlasTextures.get(litKey);
                if (!night) {
                  night = pixelAtlasFrame(atlasTexture, litFrame);
                  propAtlasTextures.set(litKey, night);
                }
                lampSprites.push({ view, day: texture, night });
                if (lampsOn) view.texture = night;
              }
              view.position.set(
                anchorPosition.x,
                anchorPosition.y - baseline * CELL_SIZE,
              );
              view.anchor.set(
                metadata.anchor.x / metadata.size.width,
                metadata.anchor.y / metadata.size.height,
              );
              view.roundPixels = true;
              view.eventMode = "none";
              const sprites = spritesByBaseline.get(baseline) ?? [];
              sprites.push(view);
              spritesByBaseline.set(baseline, sprites);
              staticDecorationParticleCount += 1;
            }
            for (const [baseline, sprites] of spritesByBaseline) {
              const layer = registerWorldObject(new Container({
                isRenderGroup: false,
                label: `static-decoration-band:${baseline}`,
              }), "DECORATION");
              layer.addChild(...sprites);
              layer.y = baseline * CELL_SIZE;
              worldObjectLayer.addChild(layer);
              staticDecorationLayers.push(layer);
            }
          }
          entityReplacementCount += staticDecorationLayers.length;
        }

        reconcile(districts, districtViews, districtLayer, (district) => drawDistrictBoundary(district, districtTooltipLayer));
        const developmentStarted = performance.now();
        if (cityScene && developmentScene !== cityScene) {
          developmentScene = cityScene;
          const geometryStarted=performance.now();
          developmentGeometry = createDistrictDevelopmentGeometry(cityScene);
          host!.dataset.developmentGeometryBuildMs=(performance.now()-geometryStarted).toFixed(3);
        }
        const developmentTasks = developmentGeometry?.tasks ?? tasks;
        attentionTasks = cityScene?sceneTasks:canonical.tasks;
        focusDistrictIds = new Set([...(cityScene?sceneDistricts:canonical.districts).values()].filter(district => district.status === "ACTIVE").map(district => district.id));
        const developmentDistricts = developmentGeometry?.districts ?? districts;
        const districtStatuses = new Map<string, ChunkTaskDto["status"][]>();
        for (const task of developmentTasks.values()) {
          const workDistrictId=task.currentDistrictId??task.districtId;
          const statuses = districtStatuses.get(workDistrictId) ?? [];
          statuses.push(latestTaskStatusPatches.get(task.id)?.status ?? task.status);
          districtStatuses.set(workDistrictId, statuses);
        }
        const developmentBounds=cityResidentBounds?{minX:cityResidentBounds.minX-16,minY:cityResidentBounds.minY-16,
          maxX:cityResidentBounds.maxX+16,maxY:cityResidentBounds.maxY+16}:undefined;
        const activity = [...developmentDistricts.values()].map(district => ({ district,
          state: districtDevelopmentState(district.status, districtStatuses.get(district.id) ?? []),
        })).filter(item => item.state !== "HIDDEN" && item.state !== "FINISHED" && (developmentGeometry
          ? developmentGeometry.hasCells(item.district.id)&&(!developmentBounds||developmentGeometry.intersects(item.district.id,developmentBounds))
          : item.district.cells.length&&(!cityResidentBounds||taskIntersectsResidentBounds({footprint:item.district.cells},cityResidentBounds))));
        if (activity.length && !developmentAssetsRequested) {
          developmentAssetsRequested = true;
          // The ordinary scene asset batch now owns the same prop atlas.
          // Render its district frames below without another full reconciliation.
          if (!Cache.has(PROP_ATLAS.path)) void assetLease.load([PROP_ATLAS.path], loadTextureAssets)
              .then(() => { if (!disposed) { developmentSignature = ""; renderEntities(false); } })
              .catch(() => { if (!disposed) host!.dataset.developmentArt = "unavailable"; });
        }
        const nextDevelopmentSignature = JSON.stringify([cityScene?.sceneRevision, activity.map(({ district, state }) => [district.id, district.status, state]),
          [...entityChunks].map(([id, chunk]) => [id, chunk.worldVersion]), currentLod, railwaySignature]);
        if (developmentSignature !== nextDevelopmentSignature) {
          developmentSignature = nextDevelopmentSignature;
          developmentOccupied.clear();
          for (const child of developmentLayer.removeChildren()) child.destroy({ children: true });
          const blocked = new Set([...roads.keys(), ...surfaces.keys()]);
          for (const feature of features.values()) for (const cell of [...feature.footprint,...feature.accessPath]) blocked.add(key(cell));
          for (const task of tasks.values()) for (const cell of [...task.footprint, ...task.accessPath]) blocked.add(key(cell));
          for (const site of plannedSites.values()) for (let y = 0; y < site.height; y++)
            for (let x = 0; x < site.width; x++) blocked.add(key({ x: site.origin.x + x, y: site.origin.y + y }));
          for (const prop of decorations.values()) {
            const metadata = PROP_CATALOG[prop.kind];
            if (!metadata) continue;
            const bounds = decorationSpriteCellBounds(prop.kind, prop.origin, metadata, CELL_SIZE);
            for (let y = bounds.minY; y <= bounds.maxY; y++)
              for (let x = bounds.minX; x <= bounds.maxX; x++) blocked.add(key({ x, y }));
          }
          for (const district of developmentDistricts.values()) {
            if (developmentEmphasis.get(district.id)?.status !== district.status)
              developmentEmphasis.set(district.id, { status: district.status, until: performance.now() + 3_000 });
          }
          let fenceCount = 0;
          const markers: { districtId: string; x: number; y: number; width: number; height: number }[] = [];
          for (const { district, state } of activity) {
            if(!developmentGeometry)for (const cell of district.cells) if (railwayIntersectsRect(railway, cell, 1, 1)) blocked.add(key(cell));
            const canonical = developmentGeometry?.plan(district.id, state) ?? planDistrictDevelopment(district.cells, blocked, state);
            const safe = (prop: (typeof canonical.fences)[number]) => prop.cells.every(cell => !blocked.has(key(cell))&&!railwayIntersectsRect(railway,cell,1,1));
            const plan = { fences: canonical.fences.filter(safe), marker: canonical.marker && safe(canonical.marker) ? canonical.marker : null };
            // A city-wide ceiling, independent of the number of districts.
            plan.fences = plan.fences.slice(0, Math.max(0, 48 - fenceCount));
            fenceCount += plan.fences.length;
            for (const prop of [...plan.fences, ...(plan.marker ? [plan.marker] : [])])
              for (const cell of prop.cells) developmentOccupied.add(key(cell));
            const view = drawDistrictDevelopment(plan, state, CELL_SIZE, developmentTexture, () => {
              if (performance.now() >= suppressSelectionUntil) onDistrictSelectRef.current?.(district.id);
            });
            const marker = view.getChildByLabel("district-development-marker");
            if (marker) markers.push({ districtId: district.id, x: marker.x, y: marker.y, width: marker.width, height: marker.height });
            const remaining = (developmentEmphasis.get(district.id)?.until ?? 0) - performance.now();
            if (district.status === "ACTIVE" && remaining > 0) {
              const emphasis = developmentGeometry?drawDevelopmentOutline(developmentGeometry.outline(district.id),CELL_SIZE)
                :drawDevelopmentEmphasis(district.cells, CELL_SIZE);
              view.addChildAt(emphasis, 0);
              const timer = window.setTimeout(() => {
                if (!emphasis.destroyed) emphasis.visible = false;
                if (!disposed && reducedMotion && paintedFrame) app.render();
              }, remaining);
              view.once("destroyed", () => window.clearTimeout(timer));
            }
            developmentLayer.addChild(view);
          }
          host!.dataset.developmentMarkers = JSON.stringify(markers);
          host!.dataset.developmentFences = String(fenceCount);
          host!.dataset.developmentDistricts = String(activity.length);
          host!.dataset.developmentStates = JSON.stringify(activity.map(({ district, state }) => ({ id: district.id, state })));
        }
        // Lightweight actors share the existing simulation clock and atlas lease.
        // Construction follows task state; cosmetic completed-site life is independent.
        const constructionBlocked = new Set([...roads.keys(), ...developmentOccupied]);
        for (const decoration of decorations.values()) {
          const size = PROP_CATALOG[decoration.kind]?.size;
          if (!size) continue;
          const width = Math.ceil(size.width / CELL_SIZE), height = Math.ceil(size.height / CELL_SIZE);
          for (let y = decoration.origin.y - height; y <= decoration.origin.y + height; y++)
            for (let x = decoration.origin.x - width; x <= decoration.origin.x + width; x++) constructionBlocked.add(key({ x, y }));
        }
        const materialCells = new Set<string>();
        for (const district of districts.values()) for (const cell of district.cells) {
          if (railwayIntersectsRect(railway, cell, 1, 1)) constructionBlocked.add(key(cell));
          else if (!surfaces.has(key(cell))) materialCells.add(key(cell));
        }
        for (const site of plannedSites.values()) for (let y = 0; y < site.height; y++)
          for (let x = 0; x < site.width; x++) constructionBlocked.add(key({ x: site.origin.x + x, y: site.origin.y + y }));
        const constructionContext=continuationConstructionContext([...tasks.values()],[...features.values()]);
        const life = planConstructionLife(currentLod === "DETAIL" ? constructionContext.tasks : [],
          new Set([...districts.values()].filter(d => d.status === "ACTIVE").map(d => d.id)),
          constructionBlocked, new Set([...tasks.values()].filter(t => incidentMode(t) !== "NONE").map(t => t.id)),
          { reducedMotion, economy, materialCells, features:constructionContext.obstacles });
        const workerIds = new Set<string>(), materialIds = new Set<string>();
        for (const site of life) {
          for (const worker of site.workers) {
            workerIds.add(worker.id);
            const current = constructionWorkers.get(worker.id);
            if (current) { current.worker = worker; continue; }
            const texture = developmentTexture("compact-construction-worker-south-0");
            if (!texture) continue;
            const view = new Sprite({ texture, label: `construction-worker:${worker.id}`, eventMode: "none" });
            view.anchor.set(.5, 1); view.roundPixels = true;
            constructionWorkers.set(worker.id, { worker, view });
            worldObjectLayer.addChild(registerWorldObject(view, "AGENT"));
          }
          for (const material of site.materials) {
            const id = `${site.taskId}:${material.key}:${key(material.cell)}`; materialIds.add(id);
            if (constructionMaterials.has(id)) continue;
            const texture = developmentTexture(material.key); if (!texture) continue;
            const view = new Sprite({ texture, label: `construction-material:${id}`, eventMode: "none" });
            view.anchor.set(0, 1); view.roundPixels = true;
            view.position.set(material.cell.x * CELL_SIZE, (material.cell.y + 1) * CELL_SIZE);
            constructionMaterials.set(id, view); worldObjectLayer.addChild(registerWorldObject(view, "DECORATION"));
          }
        }
        for (const [id, { view }] of constructionWorkers) if (!workerIds.has(id)) {
          view.removeFromParent(); view.destroy(); constructionWorkers.delete(id);
        }
        for (const [id, view] of constructionMaterials) if (!materialIds.has(id)) {
          view.removeFromParent(); view.destroy(); constructionMaterials.delete(id);
        }
        updateConstructionWorkers();
        updateCompletedLife();
        host!.dataset.constructionWorkers = String(constructionWorkers.size);
        host!.dataset.constructionMaterials = String(constructionMaterials.size);
        host!.dataset.developmentUpdateMs = (performance.now() - developmentStarted).toFixed(2);
        host!.dataset.districtBoundaryGroups = String(districtViews.size);
        host!.dataset.districtBoundaryCells = String([...districts.values()].reduce((count, district) => count + district.cells.length, 0));
        host!.dataset.districtBoundaryVisible = String(districtLayer.visible);
        reconcile(
          currentLod === "DETAIL" ? tasks : new Map<string, ChunkTaskDto>(),
          taskPlatformViews,
          platformLayer,
          drawPlatform,
          (task) => JSON.stringify([task.platformType, task.visualKind, task.visualAssetKey, task.stage, task.footprint]),
        );
        reconcile(
          tasks,
          taskBuildingViews,
          worldObjectLayer,
          (task) => currentLod === "DETAIL"
            ? drawBuilding(task, selectTask, buildingTooltipLayer)
            : drawOverviewBuilding(task, selectTask),
          (task) => `${currentLod}:${JSON.stringify(task)}`,
          "BUILDING",
        );
        const visibleIncidentIds = new Set<string>();
        if (currentLod === "DETAIL") {
          const candidates: Array<{
            id: string;
            task: ChunkTaskDto;
            mode: Exclude<IncidentMode, "NONE">;
            burning: boolean;
            smokeStrength: number;
          }> = [];
          for (const [id, task] of tasks) {
            const mode = incidentMode(task);
            if (mode !== "NONE") {
              const profile = incidentVisualProfile(task);
              candidates.push({ id, task, mode, burning: profile.burning, smokeStrength: profile.smokeStrength });
            }
          }
          const engineAllowance = planIncidentEngines(candidates);
          for (const { id, task, mode } of candidates) {
            const fullResponse = engineAllowance.has(id);
            visibleIncidentIds.add(id);
            const signature = incidentRenderSignature(task, fullResponse);
            const current = incidentViews.get(id);
            if (current?.signature === signature) continue;
            if (current) {
              current.container.removeFromParent();
              current.container.destroy({ children: true });
            }
            const view = drawTaskIncident(task, mode, signature, fullResponse);
            worldObjectLayer.addChild(registerWorldObject(view.container, "INCIDENT"));
            incidentViews.set(id, view);
            entityReplacementCount += 1;
          }
        }
        for (const [id, view] of incidentViews) {
          if (visibleIncidentIds.has(id)) continue;
          view.container.removeFromParent();
          view.container.destroy({ children: true });
          incidentViews.delete(id);
        }
        reconcile(
          currentLod === "DETAIL"
            ? new Map([...decorations].filter(([, decoration]) => isAnimatedDecoration(decoration.kind)))
            : new Map<string, ChunkDto["decorations"][number]>(),
          decorationViews,
          worldObjectLayer,
          drawDecoration,
          JSON.stringify,
          "DECORATION",
        );
        const animatedDecorationIds = new Set<string>();
        if (currentLod === "DETAIL") for (const [id, decoration] of decorations) {
          if (!isAnimatedDecoration(decoration.kind)) continue;
          const record = decorationViews.get(id);
          if (!record) continue;
          animatedDecorationIds.add(id);
          if (!ambientDecorationViews.has(id)) {
            const idSeed = [...id].reduce((value, char) => ((value * 33) ^ char.charCodeAt(0)) >>> 0, sessionSeed);
            ambientDecorationViews.set(id, {
              view: record.view, baseX: record.view.x, baseY: record.view.y,
              phase: nextSeededRandom(idSeed).value, kind: decoration.kind,
            });
          }
        }
        for (const id of ambientDecorationViews.keys()) if (!animatedDecorationIds.has(id)) ambientDecorationViews.delete(id);
        host!.dataset.ambientAnimations = String(ambientDecorationViews.size);
        host!.dataset.staticDecorationParticles = String(staticDecorationParticleCount);
        host!.dataset.staticDecorationLayers = String(staticDecorationLayers.length);
        host!.dataset.decorationSpriteViews = String(decorationViews.size);

        for (const [id, record] of featureViews) {
          if (features.has(id)) continue;
          record.platform?.removeFromParent(); record.platform?.destroy({ children: true });
          record.visual?.removeFromParent(); record.visual?.destroy({ children: true });
          featureViews.delete(id);
        }
        for (const [id, feature] of features) {
          const signature = `${currentLod}:${JSON.stringify(feature)}`;
          const current = featureViews.get(id);
          if (current?.signature === signature) continue;
          if (current) {
            current.platform?.removeFromParent(); current.platform?.destroy({ children: true });
            current.visual?.removeFromParent(); current.visual?.destroy({ children: true });
          }
          const parent = feature.parentFeatureId ? features.get(feature.parentFeatureId) : undefined;
          const drawn = drawWorldFeature(feature, currentLod === "DETAIL", selectArchive, selectSite, parent);
          if (!drawn) { featureViews.delete(id); continue; }
          if (drawn.platform && currentLod === "DETAIL") featurePlatformLayer.addChild(drawn.platform);
          else if (drawn.platform) drawn.platform.destroy({ children: true });
          if (drawn.visual) worldObjectLayer.addChild(registerWorldObject(drawn.visual, "FEATURE"));
          featureViews.set(id, {
            signature,
            taskId:feature.continuation?.taskId??undefined,
            platform: currentLod === "DETAIL" ? drawn.platform : undefined,
            visual: drawn.visual,
          });
          entityReplacementCount += 1;
        }
        syncCinematicTargets(features, tasks);
        renderAttention();
        sortWorldObjects();
        host!.dataset.entityViews = String(
          districtViews.size + taskPlatformViews.size + taskBuildingViews.size + incidentViews.size
            + staticDecorationParticleCount + decorationViews.size + featureViews.size,
        );
        host!.dataset.taskBuildingViews = String(taskBuildingViews.size);
        host!.dataset.continuationSites = String([...featureViews.values()].filter(record=>record.taskId).length);
        host!.dataset.continuationStates = JSON.stringify([...features.values()].filter(feature=>feature.continuation).slice(0,24)
          .map(feature=>({id:feature.id,taskId:feature.continuation!.taskId,outcome:feature.continuation!.outcome,progress:feature.continuation!.progress})));
        host!.dataset.siteMarkers = String([...features.values()].filter(feature => feature.siteMarker).length);
        host!.dataset.incidents = String(incidentViews.size);
        host!.dataset.incidentEngines = String([...incidentViews.values()].filter((view) => view.fullResponse).length);
        host!.dataset.hotfixIncidents = String([...incidentViews.values()].filter((view) => view.mode === "HOTFIX_ACTIVE").length);
        host!.dataset.incidentFires = String([...incidentViews.values()].filter((view) => view.profile.burning).length);
        host!.dataset.incidentActiveDefects = String([...incidentViews.values()].reduce((sum, view) => sum + view.profile.activeDefects, 0));
        host!.dataset.incidentSmokeStrength = String(Math.max(0, ...[...incidentViews.values()].map((view) => view.profile.smokeStrength)));
        host!.dataset.incidentWaterJets = String([...incidentViews.values()].filter((view) => view.water.visible).length);
        host!.dataset.incidentWaterTargets = String(Math.max(0, ...[...incidentViews.values()].map((view) => view.waterJet.targets.length)));
        host!.dataset.incidentWaterTargetIndexes = [...incidentViews.values()].filter((view) => view.water.visible).map((view) => view.waterJet.targetIndex).join(",");
        host!.dataset.incidentModes = [...incidentViews.values()].map((view) => view.mode).sort().join(",");
        host!.dataset.entityReplacements = String(entityReplacementCount);

        syncCityAirServices();
        const agentsVisible = currentLod === "DETAIL" && ambientAssetsReady;
        if (agentsVisible && needsMovementPreparation({mobilityReady:!!mobility,authoritativeCity:!!cityScene,
          forced:rebuildMovement,geometryChanged:movement.geometry!==movementGeometry,snapshotReady:!cityScene||!canonicalCityData.pending})) {
          lifePreparation.cancel();
          const existing=mobility,scene=cityScene;
          let preparedLifeRevision=-1;
          const valid=()=>!disposed&&activeRef.current&&!document.hidden
            &&latestMovement.geometry===movement.geometry&&(!cityScene||!canonicalCityData.pending)&&mobility===existing
            &&(!cityScene||canonicalCityData.current===canonicalSnapshot)
            &&(preparedLifeRevision<0||latestMovement.life===preparedLifeRevision);
          let preparationStarted=0;
          // Quality changes population limits, not physical geometry. Retain
          // this preparation and adopt the latest limits in its atomic commit.
          void movementPreparation.request(String(movement.geometry),async signal=>{
            preparationStarted=performance.now();
            host!.dataset.movementPreparing="true";
            const {roads,surfaces,tasks,features}=canonical;
            const terrain=scene?canonicalTerrain:canonical.terrain;
            const decorations=excludeTransportDecorations(scene?new Map([...canonical.decorations,...collected.decorations]):canonical.decorations,canonical.tasks);
            // Facility-owned props are accepted after broad transport clearing.
            // The exact same immutable placements own both image and collision.
            for(const prop of transportFurniture)decorations.set(prop.id,prop);
            const walk=await buildCityWalkNetworkAsync({roads,terrain:scene?sourceChunks.flatMap(chunk=>chunk.terrain):[...canonical.terrain.values()],surfaces:[...surfaces.values()],
              sampleTerrain:scene?cell=>terrain.get(key(cell))?.terrain:undefined,
              tasks:[...tasks.values()],features:[...features.values()],decorations:[...decorations.values()]},{signal});
            const existingCrosswalks=new Set(walk.crosswalks);
            addTransportWalkways(scene,roads,walk.walkGraph,walk.crosswalks,walk.activityCells,walk.blockedCells);
            await yieldPreparationTask(signal);
            const parking=planCityParking([...tasks.values()],roads,[...surfaces.values()],walk.blockedCells);
            const transferProviders=scene?transportPassengerProviders(scene):[];
            const input={roads,walkGraph:walk.walkGraph,crosswalks:walk.crosswalks,activityCells:walk.activityCells,
              transitFleet:true,spawnRegion:populationRegion(),
              buildingEntrances:walk.buildingEntrances,parking,transferCells:new Set(transferProviders.flatMap(provider=>provider.boardingCells.map(key))),
              spawnPriorityCells:[...new Map(transferProviders.filter(provider=>provider.boardingCells.length).map(provider=>[provider.stopId,provider.boardingCells[0]!])).values()],
              carLimit:Math.min(worldDetailProfile(economy).cars,Math.max(5,Math.floor(roads.size/120))),
              walkerLimit:Math.min(worldDetailProfile(economy).walkers,Math.max(6,Math.floor(walk.walkGraph.size/70)))};
            await yieldPreparationTask(signal);
            const next=existing?{prepared:await prepareCityMobilityNetworkAsync(input,{signal}),initial:undefined}
              :{prepared:undefined,initial:await createCityMobilityAsync({...input,seed:sessionSeed},{signal})};
            await yieldPreparationTask(signal);
            const geometry=next.initial?{zones:next.initial.signals,walkingCells:next.initial.walkingCells,
              visitTargets:next.initial.visitTargets,canDrive:next.initial.canPlanDrive}:readPreparedCityMobilityGeometry(next.prepared!);
            const posts=geometry.zones.filter(zone=>zone.signalPosts.length>=3).flatMap(zone=>zone.signalPosts.map(post=>({
              ...post,id:`${zone.id}:${post.approach}`,
            })));
            const postOrigins=new Map(placeCityMobilitySignalPosts({posts,terrain,roads,walkGraph:walk.walkGraph,blocked:walk.blockedCells})
              .map(post=>[post.id,post.origin]));
            for(const origin of postOrigins.values())walk.animalGraph.delete(key(origin));
            await yieldPreparationTask(signal);
            const routes=await createAgentRoutePlannerAsync(walk.animalGraph,{signal});
            const signalArtwork=[PROP_CATALOG["traffic-light-red"]!,PROP_CATALOG["traffic-light-green"]!];
            const signalPlan=createCitySignalPresentation(geometry.zones,postOrigins,roads,{
              width:Math.max(...signalArtwork.map(prop=>prop.size.width))/CELL_SIZE,
              height:Math.max(...signalArtwork.map(prop=>prop.size.height))/CELL_SIZE,
            });
            const everydayParking=new Set(parking.flatMap(plan=>plan.route.map(key)));
            const everydayPosts=new Set([...postOrigins.values()].map(key));
            const lifeBlocked=createCityLifeBlocker(walk.blockedCells,roads,everydayParking);
            const prepareLife=(lifeSignal:AbortSignal,lifeGeometry:LifeGeometry)=>prepareLatestCityLife(
              ()=>({revision:latestMovement.life,state:latestCanonicalTasks}),async currentTasks=>{
                const started=performance.now(),taskList=[...currentTasks.values()];
                const everyday=await prepareEverydayAsync({tasks:taskList,walk:lifeGeometry.walkingCells,safeTargets:lifeGeometry.visitTargets,roads,
                  transitStops: cityScene?.transitStops,transitView: populationRegion(),
                  blocked:{has:id=>walk.blockedCells.has(id)||everydayParking.has(id)||everydayPosts.has(id)},
                  ground:{has:id=>{const cell=terrain.get(id);return !!cell&&(cell.terrain==='GRASS'||cell.terrain==='MEADOW'||cell.terrain==='DIRT');}},
                  decorations:[...decorations.values()]},lifeGeometry.canDrive,{signal:lifeSignal});
                const sites=await cityLifeSitesAsync(taskList,walk.walkGraph,lifeBlocked,{signal:lifeSignal},roads);
                const neighbourhoodIndex = await prepareCityEventSiteIndexAsync(sites, site => site.route.at(-1)!, site => `${site.taskId}:${site.kind}`, { signal: lifeSignal });
                return {tasks:currentTasks,everyday,sites,neighbourhoodIndex,
                  planningMs:performance.now()-started};
              },lifeSignal);
            const life=await prepareLife(signal,geometry);preparedLifeRevision=life.revision;
            const weatherIndex=await prepareWetCellIndexAsync(walk.walkGraph,roads,walk.blockedCells,{signal});
            return {roads,terrain,tasks,decorations,walk,parking,input,next,existingCrosswalks,postOrigins,routes,signalPlan,life,prepareLife,weatherIndex};
          },prepared=>{
          const commitStarted=performance.now();
          const {roads,walk,parking,input,next,existingCrosswalks,postOrigins,routes,signalPlan,life,prepareLife,weatherIndex}=prepared;
          const latestInput={...input,
            spawnRegion:populationRegion(),
            carLimit:Math.min(worldDetailProfile(economy).cars,Math.max(5,Math.floor(roads.size/120))),
            walkerLimit:Math.min(worldDetailProfile(economy).walkers,Math.max(6,Math.floor(walk.walkGraph.size/70)))};
          const {walkGraph,animalGraph,crosswalks,blockedCells}=walk;
          const before=mobilityViews.size+animals.length;
          if(existing&&next.prepared)existing.updateNetworkPrepared(next.prepared,{
            carLimit:latestInput.carLimit,walkerLimit:latestInput.walkerLimit,spawnPriorityCells:latestInput.spawnPriorityCells,spawnRegion:latestInput.spawnRegion,
          });
          else if(next.initial){
            mobility=next.initial;
            mobility.updatePopulationLimits(latestInput);
          }
          transportCrosswalkGround.clear();
          for(const id of crosswalks)if(!existingCrosswalks.has(id)) {
            const cell=roads.get(id);if(!cell)continue;
            const role=roadBandRole(roads,cell);
            const horizontal='axis' in role?role.axis==='H':roads.has(`${cell.x+1},${cell.y}`);
            for(let stripe=1;stripe<CELL_SIZE;stripe+=3)
              transportCrosswalkGround.rect(cell.x*CELL_SIZE+(horizontal?2:stripe),cell.y*CELL_SIZE+(horizontal?stripe:2),horizontal?CELL_SIZE-4:1,horizontal?1:CELL_SIZE-4).fill(0xd8ccb0);
          }
          host!.dataset.walkNetworkBuilds=String(Number(host!.dataset.walkNetworkBuilds??0)+1);
          parkingCells=new Set(parking.flatMap(plan=>plan.route.map(key)));
          host!.dataset.parkingLots=String(parking.length);
          movementInput=latestInput;
          syncTransportPassengers();
          mobilityPostOrigins=postOrigins;signalPresentation=signalPlan;
          host!.dataset.mobilityPostPathConflicts = String([...mobilityPostOrigins.values()]
            .filter(origin => roads.has(key(origin)) || blockedCells.has(key(origin))).length);
          mobilityRoads = roads;
          mobilityWalkGraph = walkGraph;
          everydayView.adopt(weatherIndex);
          prepareLifeSites=prepareLife;
          // The owner validated both revisions immediately before this atomic
          // turn; adoption and life publication cannot interleave with an event.
          commitLifeSites(life,()=>!disposed&&latestMovement.geometry===movement.geometry);
          animalPreparation.cancel();animalSources=sourceChunks;
          adoptAnimalGround(animalGraph,routes);
          resizeAnimals = () => {
            const occupied = new Set(animals.map(agent => key(agent.current)));
            const limit = Math.min(worldDetailProfile(economy).animals, Math.floor(residentAnimalGraph.size / 1400));
            for (const animal of animals.splice(limit)) destroyAnimal(animal);
            for (let attempt = 0; animals.length < limit && attempt < Math.min(64, animalCandidates.length); attempt++) {
              const picked = nextSeededRandom(spawnState); spawnState = picked.state;
              const current = animalCandidates[Math.floor(picked.value * animalCandidates.length)]!;
              if (occupied.has(key(current))) continue;
              const planned = animalRoutes(current, spawnState, 9);
              spawnState = planned.randomState;
              const next = planned.route[1];
              if (!next) continue;
              const variant = MICRO_ANIMAL_SPECIES[animals.length % MICRO_ANIMAL_SPECIES.length]!;
              const position = residentGroundPosition(current, next, 0, CELL_SIZE);
              const view = sprite(microAmbientSprite("animal", variant, microDirection(current, next)).url, position.x, position.y);
              view.anchor.set(0.5);
              worldObjectLayer.addChild(registerWorldObject(view, "AGENT"));
              animals.push({ id: `animal-${nextAgentId++}`, view, graph: residentAnimalGraph, current, next,
                progress: 0, speed: 0.00065 + (attempt % 3) * 0.00008, variant, steps: 0,
                randomState: planned.randomState, route: planned.route, routeIndex: 1 });
              occupied.add(key(current));
            }
          };
          resizeAnimals();
          drawMobility();
          host!.dataset.agentChanges = String(Math.abs(before - mobilityViews.size - animals.length));
          // Asset/motion readiness alone does not change physical paths. Keep
          // the network until immutable geometry, transport or limits change.
          movementGeometry=movement.geometry;movementEconomy=economy;
          if(movementPreparationFailed)setMapLoadError(undefined);
          movementPreparationFailed=false;
          reportMobility();sortWorldObjects();
          if(reducedMotion&&paintedFrame)app.render();
          host!.dataset.movementPrepareMs=(performance.now()-preparationStarted).toFixed(3);
          host!.dataset.movementCommitMs=(performance.now()-commitStarted).toFixed(3);
          host!.dataset.movementPreparationCommits=String(Number(host!.dataset.movementPreparationCommits??0)+1);
          if(cityScene)scheduleEntityReconcile(false);
          },valid,scene?{timeoutMs:cityMovementTimeoutMs(sceneTasks.size,scene.chunks.length)}:undefined).catch(error=>{
            if(disposed||!activeRef.current||latestMovement.geometry!==movement.geometry)return;
            movementPreparationFailed=true;
            setMapLoadError("Не удалось подготовить движение в городе. Повторите загрузку.");
            console.error("City movement preparation failed",error);
          }).finally(()=>{if(!disposed&&!movementPreparation.busy){
            host!.dataset.movementPreparing="false";
            if(activeRef.current&&!document.hidden&&!movementPreparationFailed&&(!cityScene||!canonicalCityData.pending)
              &&(!mobility||movementGeometry!==latestMovement.geometry||movementEconomy!==economy))scheduleEntityReconcile(false);
          }});
        } else if (agentsVisible&&!movementPreparation.busy) {
          if (movementEconomy !== economy && movementInput && mobility) {
            movementInput = {...movementInput,carLimit:Math.min(worldDetailProfile(economy).cars,Math.max(5,Math.floor(movementInput.roads.size/120))),
              walkerLimit:Math.min(worldDetailProfile(economy).walkers,Math.max(6,Math.floor(movementInput.walkGraph.size/70)))};
            updateLocalPopulation();
            mobility.updatePopulationLimits({carLimit:movementInput.carLimit,walkerLimit:movementInput.walkerLimit,spawnRegion:populationRegion()});
            resizeAnimals?.();syncTransportPassengers();
            movementEconomy=economy;
          }
          if ((!cityScene||!canonicalCityData.pending)&&movementLife!==movement.life&&prepareLifeSites&&mobility) {
            const currentMobility=mobility,geometry=movementGeometry,prepare=prepareLifeSites;
            const valid=()=>!disposed&&activeRef.current&&!document.hidden&&!movementPreparation.busy
              &&mobility===currentMobility&&latestMovement.geometry===geometry&&(!cityScene||!canonicalCityData.pending)
              &&(!cityScene||canonicalCityData.current===canonicalSnapshot);
            let revision=-1;
            host!.dataset.lifePreparing="true";
            void lifePreparation.request(`${geometry}:${movement.life}`,async signal=>{
              const result=await prepare(signal,{walkingCells:currentMobility.walkingCells,visitTargets:currentMobility.visitTargets,
                canDrive:currentMobility.canPlanDrive});revision=result.revision;return result;
            },prepared=>{if(commitLifeSites(prepared,valid)&&movementPreparationFailed){movementPreparationFailed=false;setMapLoadError(undefined);}},()=>valid()&&latestMovement.life===revision).catch(error=>{
              if(!valid())return;movementPreparationFailed=true;
              setMapLoadError("Не удалось подготовить события города. Повторите загрузку.");
              console.error("City life preparation failed",error);
            }).finally(()=>{if(!disposed&&!lifePreparation.busy){
              host!.dataset.lifePreparing="false";
              if(valid()&&!movementPreparationFailed&&movementLife!==latestMovement.life)scheduleEntityReconcile(false);
            }});
          }
          drawMobility();
        } else {
          for (const entry of mobilityViews.values()) { entry.view.visible = false; if (entry.marker) entry.marker.visible = false; }
          for (const entry of trafficSignalViews.values()) entry.view.visible = false;
        }
        for (const animal of animals) animal.view.visible = agentsVisible;
        if(cityScene&&agentsVisible&&mobility&&!movementPreparation.busy&&!canonicalCityData.pending
          &&(animalSources.length!==sourceChunks.length||sourceChunks.some((chunk,index)=>animalSources[index]!==chunk))){
          animalSources=sourceChunks;
          const revision=++animalRevision;
          void animalPreparation.request(String(revision),async signal=>{
            const local=await buildCityWalkNetworkAsync({terrain:sourceChunks.flatMap(chunk=>chunk.terrain),roads:collected.roads,
              surfaces:[...collected.surfaces.values()],tasks:[...collected.tasks.values()],features:[...collected.features.values()],
              decorations:[...excludeTransportDecorations(collected.decorations,collected.tasks).values()]},{signal});
            return {graph:local.animalGraph,routes:await createAgentRoutePlannerAsync(local.animalGraph,{signal})};
          },({graph,routes})=>{adoptAnimalGround(graph,routes);resizeAnimals?.();sortWorldObjects();},
          ()=>!disposed&&activeRef.current&&!document.hidden&&revision===animalRevision&&!movementPreparation.busy
            &&canonicalCityData.current===canonicalSnapshot).catch(error=>{
            if(!disposed&&revision===animalRevision){animalSources=[];console.error("Resident animal preparation failed",error);}
          });
        }
        reportMobility();
        sortWorldObjects();
        if (rebuildMovement) host!.dataset.movementRebuilds = String(Number(host!.dataset.movementRebuilds ?? 0) + 1);
        host!.dataset.entityRebuilds = String(Number(host!.dataset.entityRebuilds ?? 0) + 1);
        if (reducedMotion && paintedFrame) {
          app.render();
          host!.dataset.staticRenders = String(Number(host!.dataset.staticRenders ?? 0) + 1);
        }
      }

      const lodForScale = (scale: number): MapLod => {
        if (cityScene) return "DETAIL";
        if (currentLod === "DETAIL") return scale < DETAIL_LOD_EXIT_SCALE ? "OVERVIEW" : "DETAIL";
        return scale >= DETAIL_LOD_ENTER_SCALE ? "DETAIL" : "OVERVIEW";
      };
      const dataKey = (cacheKey: string, lod: MapLod) => `${cacheKey}:${lod}`;
      const storeChunkData = (cacheKey: string, lod: MapLod, chunk: ChunkDto) => {
        const key = dataKey(cacheKey, lod);
        chunkDataCache.delete(key);
        chunkDataCache.set(key, chunk);
        while (chunkDataCache.size > Math.max(CHUNK_DATA_CACHE_LIMIT, desiredKeys.size)) {
          const oldest = chunkDataCache.keys().next().value as string | undefined;
          if (!oldest) break;
          chunkDataCache.delete(oldest);
        }
      };
      const cachedChunkData = (cacheKey: string, lod: MapLod): ChunkDto | undefined => {
        const key = dataKey(cacheKey, lod);
        const cached = chunkDataCache.get(key);
        if (!cached) return undefined;
        chunkDataCache.delete(key);
        chunkDataCache.set(key, cached);
        return cached;
      };
      const storeChunkPayload = (cacheKey: string, lod: MapLod, payload: ChunkPayloadDto) => {
        const key = dataKey(cacheKey, lod);
        chunkPayloadCache.delete(key);
        chunkPayloadCache.set(key, payload);
        while (chunkPayloadCache.size > Math.max(CHUNK_PAYLOAD_CACHE_LIMIT, citySceneChunkCount)) {
          const oldest = chunkPayloadCache.keys().next().value as string | undefined;
          if (!oldest) break;
          chunkPayloadCache.delete(oldest);
        }
      };
      const cachedChunkPayload = (cacheKey: string, lod: MapLod): ChunkPayloadDto | undefined => {
        const key = dataKey(cacheKey, lod);
        const cached = chunkPayloadCache.get(key);
        if (!cached) return undefined;
        chunkPayloadCache.delete(key);
        chunkPayloadCache.set(key, cached);
        return cached;
      };
      if (focusCityId) {
        host.dataset.cityBootstrapMs = (performance.now() - cityBootstrapStartedAt).toFixed(3);
        const scene = rendererAttempt === 0 && initialCitySceneRef.current?.city.id === focusCityId
          ? initialCitySceneRef.current
          : await loadCityScene(countryId, focusCityId, initialWorldRevisionRef.current, rendererAttempt > 0);
        if (scene.schemaVersion !== CITY_SCENE_SCHEMA_VERSION || scene.city.id !== focusCityId || scene.lod !== "DETAIL") {
          throw new Error("Сервер вернул несовместимую сцену города");
        }
        cityScene = scene;
        updatePermanentTransitStops();
        exposeSceneResponse(scene);
        if(initialViewRef.current){const pose=initialViewRef.current;
          world.scale.set(pose.scale);cameraTargetScale=pose.scale;cameraZoomAnchor=undefined;
          world.position.set(app.screen.width/2-pose.center.x*CELL_SIZE*pose.scale,app.screen.height/2-pose.center.y*CELL_SIZE*pose.scale);
          clampCamera();}
        syncCityRailway();
        const cityTerrainKinds: AtlasTerrainKind[] = ["grass", "meadow", "forest", "hill", "mountain", "coast", "river", "stone", "deep_water", "shallow_water"];
        const preloadStarted = performance.now();
        const terrainAssets = assetLease.load([...requiredGroundAssets([], "DETAIL"), ...cityTerrainKinds.map(kind => gameAssetUrl(atlasTerrainTile(kind, "city", 0, 0, 0).url))], loadTextureAssets);
        // Prefetch only the opening viewport and halo's task images. The
        // full canonical city must not eagerly fetch every PNG.
        // Publication still validates the freshly patched final asset set.
        const openingRange=chunkRangeForViewport(world.position,world.scale.x,app.screen,scene.city.bounds,CELL_SIZE,chunkSize);
        const openingResidency=planCityResidency(scene.chunks,openingRange,chunkSize);
        const openingKeys=new Set(openingResidency.wanted.map(([x,y])=>chunkKey(x,y)));
        const openingTasks=new Map(scene.chunks.filter(chunk=>openingKeys.has(chunkKey(chunk.chunkX,chunk.chunkY))).flatMap(chunk=>chunk.tasks)
          .concat(scene.completedDistrictSnapshots.flatMap(snapshot=>snapshot.tasks).filter(task=>taskIntersectsResidentBounds(task,openingResidency.bounds)))
          .map(task=>[task.id,task]));
        host.dataset.cityInitialPrefetchTasks=String(openingTasks.size);
        host.dataset.cityInitialPrefetchChunks=String(openingKeys.size);
        // Terrain takes the first request slots; bounded entity prefetch runs
        // concurrently. Final publication still awaits all required assets.
        void assetLease.load(requiredEntityAssets([],"DETAIL",openingTasks.values()),loadTextureAssets).catch(()=>undefined);
        await terrainAssets;
        cityTerrainAtlasesReady = true;
        host.dataset.cameraPaddingAtlasPreloadMs = (performance.now() - preloadStarted).toFixed(2);
        host.dataset.cameraPaddingAtlasFamilies = String(cityTerrainKinds.length);
        if (disposed) return;
        const installStarted = performance.now();
        installCityRoadPadding(cityScene);
        installCompletedSnapshotTasks(cityScene);
        citySceneChunkCount = cityScene.chunks.length;
        for (const payload of cityScene.chunks) storeChunkPayload(chunkKey(payload.chunkX, payload.chunkY), "DETAIL", payload);
        host!.dataset.citySceneRequests = "1";
        host!.dataset.citySceneRevision = cityScene.sceneRevision;
        host!.dataset.citySceneChunks = String(citySceneChunkCount);
        host!.dataset.panNetworkRequests = "0";
        host.dataset.citySceneInstallMs = (performance.now() - installStarted).toFixed(3);
        host.dataset.citySceneInstalledAtMs = (performance.now() - cityBootstrapStartedAt).toFixed(3);
        sceneRefresh.commit(cityScene);
      }
      let sceneDirty = false;
      let sceneDirtyMovement = false;
      let sceneRenderRequest = 0;
      let sceneRefreshPending = false;
      const sceneChangedKeys = new Set<string>();
      const refreshCityScene = (): Promise<void> => {
        if (!focusCityId) return Promise.resolve();
        return sceneRefresh.request((scene) => {
          if (disposed) return false;
          const previousScene = cityScene;
          const changes = previousScene ? citySceneChanges(previousScene,scene) : undefined;
          cityScene = scene;
          exposeSceneResponse(scene);
          if (!changes || changes.paddingChanged) installCityRoadPadding(cityScene);
          syncCityAirServices();
          installCompletedSnapshotTasks(cityScene);
          citySceneChunkCount = cityScene.chunks.length;
          for (const id of changes?.removedChunks ?? []) {
            sceneChangedKeys.delete(id);
            pendingChunks.get(dataKey(id,"DETAIL"))?.controller.abort();
            pendingChunks.delete(dataKey(id,"DETAIL"));
            chunkPayloadCache.delete(dataKey(id,"DETAIL")); chunkDataCache.delete(dataKey(id,"DETAIL"));
            chunks.delete(id); chunkLods.delete(id); entityChunks.delete(id); entityChunkLods.delete(id);
            dirtyEntityKeys.delete(id);
            removeGround(id,"prune");
          }
          for (const payload of cityScene.chunks) {
            const id = chunkKey(payload.chunkX,payload.chunkY);
            storeChunkPayload(id,"DETAIL",payload);
            if (!changes || changes.changedChunks.has(id)) {
              sceneChangedKeys.add(id);
              chunkDataCache.delete(dataKey(id,"DETAIL"));
              pendingChunks.get(dataKey(id,"DETAIL"))?.controller.abort(); pendingChunks.delete(dataKey(id,"DETAIL"));
              if (!changes || changes.groundChunks.has(id)) invalidatedGroundKeys.add(id);
              if (changes?.terrainChunks.has(id)) removeGround(id,"replace");
            } else {
              // Keep all task and geometry references while advancing the stale
              // publication fence used by realtime patches and worker commits.
              const old = cachedChunkData(id,"DETAIL");
              if (old && payload.publishedVersion > old.worldVersion) {
                const promoted = { ...old, worldVersion: payload.publishedVersion };
                storeChunkData(id,"DETAIL",promoted);
                if (chunks.has(id)) chunks.set(id,promoted);
                if (entityChunks.has(id) && !dirtyEntityKeys.has(id)) entityChunks.set(id,promoted);
              }
            }
          }
          host.dataset.sceneChangedChunks = String(changes?.changedChunks.size ?? cityScene.chunks.length);
          host.dataset.sceneGroundChangedChunks = String(changes?.groundChunks.size ?? cityScene.chunks.length);
          syncCityRailway();
          host!.dataset.citySceneRequests = String(Number(host!.dataset.citySceneRequests ?? 0) + 1);
          host!.dataset.citySceneRefreshRequests = String(Number(host!.dataset.citySceneRefreshRequests ?? 0) + 1);
          host!.dataset.citySceneRevision = cityScene.sceneRevision;
          host!.dataset.citySceneChunks = String(citySceneChunkCount);
        });
      };
      const preloadViewportPayloads = async (wanted: Array<[number, number]>, lod: MapLod): Promise<void> => {
        if (cityScene) return;
        const missing = wanted.filter(([chunkX, chunkY]) => !cachedChunkPayload(chunkKey(chunkX, chunkY), lod));
        if (missing.length < 2) return;
        const minChunkX = Math.min(...missing.map(([chunkX]) => chunkX));
        const maxChunkX = Math.max(...missing.map(([chunkX]) => chunkX));
        const minChunkY = Math.min(...missing.map(([, chunkY]) => chunkY));
        const maxChunkY = Math.max(...missing.map(([, chunkY]) => chunkY));
        if ((maxChunkX - minChunkX + 1) * (maxChunkY - minChunkY + 1) > 100) return;
        const params = new URLSearchParams({
          minChunkX: String(minChunkX), minChunkY: String(minChunkY),
          maxChunkX: String(maxChunkX), maxChunkY: String(maxChunkY), lod: lod.toLowerCase(),
        });
        const response = await apiWithMetrics<ViewportPayloadDto>(`/api/world/viewport?${params}`, {
          cache: "no-cache",
          headers: { accept: "application/vnd.tasktopia.chunk-payload+json; version=2" },
        });
        for (const payload of response.data.chunks) storeChunkPayload(chunkKey(payload.chunkX, payload.chunkY), lod, payload);
        exposeRollingMetric(host!, "viewportPayload", chunkPayloadMetric, response.metrics.decodedBytes, "Bytes");
        exposeRollingMetric(host!, "viewportRequest", chunkRequestMetric, response.metrics.requestMs);
        exposeRollingMetric(host!, "viewportParse", chunkParseMetric, response.metrics.parseMs);
        host!.dataset.viewportBatchChunks = String(response.data.chunks.length);
      };
      const crossesDecorationStage = (before: ChunkPayloadDto, after: ChunkPayloadDto): boolean => {
        const previousStages = new Map(before.decorationContext.tasks.map((task) => [task.id, task.stage]));
        return after.decorationContext.tasks.some((task) => {
          const previousStage = previousStages.get(task.id);
          return previousStage !== undefined && (previousStage >= 3) !== (task.stage >= 3);
        });
      };
      const materializePayload = async (payload: ChunkPayloadDto, signal?: AbortSignal, terrainSamples?: Uint8Array,physicalOnly=false,materializer:Pick<ChunkMaterializer,"materialize">=chunkMaterializer): Promise<ChunkDto> => {
        const materializeStartedAt = performance.now();
        let candidate = patchChunkPayloadTaskStatuses(payload, latestTaskStatusPatches);
        let realtimeDecorationsRematerialized = crossesDecorationStage(payload, candidate);
        let materialized: ChunkDto;
        while (true) {
          materialized = await materializer.materialize(candidate, signal, terrainSamples,physicalOnly);
          const timing=chunkMaterializationMetrics(materialized),prefix=physicalOnly?"physical":"visual";
          for(const [name,value] of [["WorkerQueue",timing?.queueMs],["WorkerRoundTrip",timing?.roundTripMs],["WorkerCompute",timing?.computeMs]] as const){
            if(value===undefined)continue;
            const id=`${prefix}${name}`;let metric=chunkPhaseMetrics.get(id);
            if(!metric){metric=new RollingPerformanceMetric();chunkPhaseMetrics.set(id,metric);}
            exposeRollingMetric(host!,id,metric,value);
          }
          const latest = patchChunkPayloadTaskStatuses(candidate, latestTaskStatusPatches);
          if (latest === candidate) break;
          // A status event can cross the stage-3 frontage-decoration threshold
          // while the worker is running. Re-materialize from the latest context
          // instead of committing deterministic entities from the stale job.
          realtimeDecorationsRematerialized ||= crossesDecorationStage(candidate, latest);
          candidate = latest;
        }
        materialized = patchChunkTaskStatuses(materialized, latestTaskStatusPatches);
        if (realtimeDecorationsRematerialized) host!.dataset.realtimeDecorations = "rematerialized";
        const duration = performance.now() - materializeStartedAt;
        exposeRollingMetric(host!, "chunkMaterialize", chunkMaterializeMetric, duration);
        const phase=physicalOnly?"physicalMaterialize":"visualMaterialize";
        let metric=chunkPhaseMetrics.get(phase);if(!metric){metric=new RollingPerformanceMetric();chunkPhaseMetrics.set(phase,metric);}
        exposeRollingMetric(host!,phase,metric,duration);
        return materialized;
      };
      const prepareCanonicalCity=(force=false):void=>{
        const scene=cityScene;
        if(!scene||disposed||!activeRef.current||document.hidden)return;
        // This flag belongs only to the real CITY atomic app.render below.
        // Seed/placeholder paints and a forced retry must not compete with it.
        if(!firstCityAtomicPresented){host!.dataset.canonicalStartDeferred="true";return;}
        if(!force&&(canonicalRequestedScene===scene
          ||canonicalReadyScene===scene&&!canonicalCityData.pending&&!canonicalProjectionFailed))return;
        canonicalRequestedScene=scene;
        const started=performance.now();
        host!.dataset.canonicalStartedAfterAtomic="true";
        host!.dataset.canonicalStartSinceBootstrapMs=(started-cityBootstrapStartedAt).toFixed(3);
        let projected=0;
        let pool:ChunkMaterializer|undefined;
        const releasePool=()=>{
          if(!pool)return;
          pool.destroy();canonicalPools.delete(pool);
          host!.dataset.canonicalDecodePools=String(canonicalPools.size);
        };
        const request=++canonicalRequestVersion;
        const payloads=scene.chunks.map(payload=>
          chunkPayloadCache.get(dataKey(chunkKey(payload.chunkX,payload.chunkY),"DETAIL"))??payload);
        host!.dataset.canonicalSnapshotPending="true";
        void canonicalCityData.prepare(`${scene.sceneRevision}:${request}`,payloads,[...completedSnapshotTasks.values()],
          (payload,signal)=>{
            if(!pool){pool=new ChunkMaterializer(canonicalReadWidth,undefined,signal);canonicalPools.add(pool);
              host!.dataset.canonicalDecodePools=String(canonicalPools.size);}
            projected++;return materializePayload(payload,signal,undefined,true,pool);
          }).then(committed=>{
          if(!committed||disposed||cityScene!==scene||request!==canonicalRequestVersion)return;
          canonicalReadyScene=scene;
          canonicalTerrainPages=new Map(payloads.map(payload=>[chunkKey(payload.chunkX,payload.chunkY),payload]));
          host!.dataset.canonicalPrepareMs=(performance.now()-started).toFixed(3);
          if(force&&projected)host!.dataset.realtimeDecorations="rematerialized";
          if(canonicalProjectionFailed){canonicalProjectionFailed=false;movementPreparationFailed=false;delete host!.dataset.loadError;setMapLoadError(undefined);}
          scheduleEntityReconcile(false);
        }).catch(error=>{
          if(disposed||cityScene!==scene||request!==canonicalRequestVersion)return;
          // Keep this failed request sticky. Camera/asset reconciliation must
          // not turn an unavailable worker into an unbounded implicit retry.
          canonicalRequestedScene=scene;canonicalProjectionFailed=true;movementPreparationFailed=true;host!.dataset.loadError="true";
          setMapLoadError("Не удалось подготовить движение в городе. Повторите загрузку.");
          console.error("City physical projection failed",error);
        }).finally(releasePool);
      };
      const fetchChunkData = async (chunkX: number, chunkY: number, lod: MapLod): Promise<ChunkDto> => {
        const cacheKey = chunkKey(chunkX, chunkY);
        let chunk = cachedChunkData(cacheKey, lod);
        if (!chunk && lod === "OVERVIEW") {
          const detail = cachedChunkData(cacheKey, "DETAIL");
          if (detail) {
            chunk = overviewFromDetailChunk(detail);
            storeChunkData(cacheKey, lod, chunk);
          }
        }
        if (!chunk) {
          const key = dataKey(cacheKey, lod);
          let pending = pendingChunks.get(key);
          if (!pending) {
            const controller = new AbortController();
            const promise = (async () => {
              let payload = cachedChunkPayload(cacheKey, lod);
              if (!payload) {
                if (cityScene) throw new Error(`В единой сцене отсутствует chunk ${cacheKey}:${lod}`);
                const response = await apiWithMetrics<ChunkPayloadDto>(`/api/chunks/${chunkX}/${chunkY}?lod=${lod.toLowerCase()}`, {
                  signal: controller.signal,
                  cache: "no-cache",
                  headers: { accept: "application/vnd.tasktopia.chunk-payload+json; version=2" },
                });
                const responseWorldVersion = Number(response.headers.get("x-world-version"));
                exposeRollingMetric(host!, "chunkPayload", chunkPayloadMetric, response.metrics.decodedBytes, "Bytes");
                exposeRollingMetric(host!, "chunkRequest", chunkRequestMetric, response.metrics.requestMs);
                exposeRollingMetric(host!, "chunkParse", chunkParseMetric, response.metrics.parseMs);
                payload = Number.isFinite(responseWorldVersion)
                  ? { ...response.data, publishedVersion: responseWorldVersion }
                  : response.data;
                storeChunkPayload(cacheKey, lod, payload);
              }
              const terrainSampleKey = dataKey(cacheKey, lod);
              const terrainSamples = seedTerrainSamples.get(terrainSampleKey);
              const materialized = await materializePayload(payload, controller.signal, terrainSamples);
              if (terrainSamples) {
                seedTerrainSamples.delete(terrainSampleKey);
                host!.dataset.seedTerrainReused = "true";
              }
              return materialized;
            })();
            const request = { controller, promise };
            request.promise = promise.then((materialized) => {
              controller.signal.throwIfAborted();
              if (pendingChunks.get(key) !== request) throw new DOMException("Stale chunk request", "AbortError");
              storeChunkData(cacheKey, lod, materialized);
              return materialized;
            }).finally(() => {
              if (pendingChunks.get(key) === request) pendingChunks.delete(key);
            });
            pending = request;
            pendingChunks.set(key, request);
          }
          // A request can serve both canonical and resident reads, including
          // a later retry. Only its creator validates, caches and removes it.
          chunk = await pending.promise;
        }
        return chunk;
      };

      const scheduleEntityReconcile = (rebuildMovement: boolean) => {
        reconcileMovement ||= rebuildMovement;
        reconcilePending = true;
        if (reconcileFrame || !activeRef.current) return;
        reconcileFrame = requestAnimationFrame(() => {
          reconcileFrame = 0;
          // Optional sprites can finish after navigation. Retain the work for
          // activation instead of rebuilding the hidden city's agent graphs.
          if (!activeRef.current || disposed) return;
          renderEntities(reconcileMovement);
          reconcileMovement = false;
          reconcilePending = false;
        });
      };
      const flushEntityReconcile = (rebuildMovement: boolean): void => {
        reconcileMovement ||= rebuildMovement;
        if (reconcileFrame) cancelAnimationFrame(reconcileFrame);
        reconcileFrame = 0;
        renderEntities(reconcileMovement);
        reconcileMovement = false;
        reconcilePending = false;
      };
      const publishEntityWhenReady = async (
        cacheKey: string,
        baseChunk: ChunkDto,
        lod: MapLod,
        valid: () => boolean,
        rebuildMovement: boolean,
      ): Promise<void> => {
        dirtyEntityKeys.add(cacheKey);
        let candidate = patchChunkTaskStatuses(baseChunk, latestTaskStatusPatches);
        let assetFailures = 0;
        while (valid()) {
          const loadedAssets = requiredEntityAssets([candidate], lod).sort();
          try {
            await withAssetSlot(() => assetLease.load(loadedAssets, loadTextureAssets));
            host!.dataset.sceneAssets = String(assetLease.size);
            host!.dataset.leasedAssets = String(leasedAssetCount());
            assetFailures = 0;
          } catch (error) {
            assetFailures += 1;
            if (assetFailures > 2 || !valid()) throw error;
            await new Promise<void>((resolve) => window.setTimeout(resolve, assetFailures * 250));
            continue;
          }
          if (!valid()) return;
          // A realtime status may arrive while PNG decoding is in progress.
          // Re-read it after every await and load another stage when needed;
          // the final patch + publish below is synchronous.
          const latest = patchChunkTaskStatuses(candidate, latestTaskStatusPatches);
          const latestAssets = requiredEntityAssets([latest], lod).sort();
          if (latestAssets.length !== loadedAssets.length
            || latestAssets.some((asset, index) => asset !== loadedAssets[index])) {
            candidate = latest;
            continue;
          }
          publishEntityChunk(cacheKey, latest, lod);
          scheduleEntityReconcile(rebuildMovement);
          return;
        }
      };
      const publishCitySceneEntities = async (
        sources: Map<string, ChunkDto>,
        lod: MapLod,
        valid: () => boolean,
        rebuildMovement: boolean,
      ): Promise<boolean> => {
        let candidates = new Map([...sources].map(([cacheKey, chunk]) => [
          cacheKey,
          patchChunkTaskStatuses(chunk, latestTaskStatusPatches),
        ]));
        while (valid()) {
          const loadedAssets = requiredEntityAssets(candidates.values(), lod, residentCompletedTasks()).sort();
          const assetsStarted=performance.now();
          await assetLease.load(loadedAssets, loadTextureAssets);
          if(!firstCityAtomicPresented)host!.dataset.cityEntityAssetsMs=String(Number(host!.dataset.cityEntityAssetsMs??0)+performance.now()-assetsStarted);
          host!.dataset.sceneAssets = String(assetLease.size);
          host!.dataset.leasedAssets = String(leasedAssetCount());
          if (!valid()) return false;
          const latest = new Map([...candidates].map(([cacheKey, chunk]) => [
            cacheKey,
            patchChunkTaskStatuses(chunk, latestTaskStatusPatches),
          ]));
          const latestAssets = requiredEntityAssets(latest.values(), lod, residentCompletedTasks()).sort();
          if (latestAssets.length !== loadedAssets.length
            || latestAssets.some((asset, index) => asset !== loadedAssets[index])) {
            candidates = latest;
            continue;
          }
          const renderStarted=performance.now();
          for (const [cacheKey, chunk] of latest) publishEntityChunk(cacheKey, chunk, lod);
          flushEntityReconcile(rebuildMovement);
          if(!firstCityAtomicPresented)host!.dataset.cityEntityRenderMs=(performance.now()-renderStarted).toFixed(3);
          host!.dataset.citySceneEntityChunks = String(latest.size);
          host!.dataset.citySceneEntityCommits = String(Number(host!.dataset.citySceneEntityCommits ?? 0) + 1);
          return true;
        }
        return false;
      };
      const preloadAmbientAssets = (): void => {
        if (ambientAssetsReady || ambientAssetsPromise) return;
        ambientAssetsPromise = assetLease.load(ambientDetailAssets(), loadTextureAssets).then(() => {
          host!.dataset.leasedAssets = String(leasedAssetCount());
          if (disposed) return;
          ambientAssetsReady = true;
          host!.dataset.ambientAssets = "ready";
          scheduleEntityReconcile(true);
        }).catch(() => {
          // Ambient life is optional: a failed plane or animal must never hold
          // terrain, roads and buildings hostage. Allow a later detail load to retry.
          ambientAssetsPromise = undefined;
          if (!disposed) host!.dataset.ambientAssets = "retry";
        });
      };
      const preloadWeatherAssets = (): void => {
        if (!focusCityId || !paintedFrame || weatherAssetsReady || weatherAssetsPromise || !readWorldPreferences().cityLife || reducedMotion) return;
        host.dataset.weatherAssets = 'loading';
        weatherAssetsPromise = assetLease.load(ATLAS_CLOUD_SPRITES, loadTextureAssets).then(() => {
          if (disposed) return;
          weatherAssetsReady = true; host.dataset.weatherAssets = 'ready';
          host.dataset.leasedAssets = String(leasedAssetCount());
          updateEveryday();
        }).catch(() => {
          weatherAssetsPromise = undefined;
          if (!disposed) host.dataset.weatherAssets = 'retry';
        });
      };
      const commitChunk = (
        cacheKey: string,
        chunk: ChunkDto,
        lod: MapLod,
        rebuildMovement: boolean,
        deferStaticRender = false,
        deferEntityRender = false,
        preparedGround?: PreparedGround,
      ) => {
        chunks.set(cacheKey, chunk);
        chunkLods.set(cacheKey, lod);
        if (!deferEntityRender) publishEntityChunk(cacheKey, chunk, lod);
        const ground = groundContainers.get(cacheKey);
        const wasInvalidated = invalidatedGroundKeys.delete(cacheKey);
        const wasSeedGround = seedGroundKeys.delete(cacheKey);
        const rebuildGround = wasInvalidated || wasSeedGround || ground?.lod !== lod || !ground.overlayView;
        if (rebuildGround) {
          const reason = wasInvalidated ? "invalidated" : wasSeedGround ? "seed" : "lod";
          const datasetKey = `groundRebuild${reason[0]!.toUpperCase()}${reason.slice(1)}` as keyof DOMStringMap;
          host!.dataset[datasetKey] = String(Number(host!.dataset[datasetKey] ?? 0) + 1);
        }
        if (!rebuildGround && ground) ground.usedAt = performance.now();
        else if (preparedGround) {
          const retainedSeedTerrain = wasSeedGround && ground?.lod === lod && preparedGround.terrainView === undefined;
          installGround(cacheKey, preparedGround, lod, wasInvalidated);
          if (retainedSeedTerrain) host!.dataset.seedGroundRetained = "true";
        }
        else throw new Error(`Ground ${cacheKey}:${lod} was committed before its queued bake completed`);
        if (!deferEntityRender) scheduleEntityReconcile(rebuildMovement);
        host!.dataset.groundRebuilds = String(Number(host!.dataset.groundRebuilds ?? 0) + (rebuildGround ? 1 : 0));
        host!.dataset.residentChunks = String(chunks.size);
        host!.dataset.mapLod = lod.toLowerCase();
        if (reducedMotion && !deferStaticRender && paintedFrame) {
          app.render();
          host!.dataset.staticRenders = String(Number(host!.dataset.staticRenders ?? 0) + 1);
        }
        if (!cityScene) {
          setFirstFrameReady(true);
          paintedFrame = true;
        }
      };
      function pruneGroundCache(active: Set<string>): void {
        const protectedKeys = cityCamera.pending ? new Set([...active,...presentedCityKeys]) : active;
        const effectiveLimit = Math.max(worldDetailProfile(economy).groundCache, protectedKeys.size);
        const report = () => {
          host!.dataset.groundCache = String(groundContainers.size);
          host!.dataset.groundCacheLimit = String(effectiveLimit);
          host!.dataset.groundRgbaEstimateBytes = String([...groundContainers.values()].reduce((sum,record)=>{
            const area=(view:Sprite)=>view.texture.source.pixelWidth*view.texture.source.pixelHeight*4;
            return sum+area(record.terrainView)+(record.overlayView?area(record.overlayView):0);
          },0));
        };
        if (groundContainers.size <= effectiveLimit) {report();return;}
        const candidates = [...groundContainers.entries()]
          .filter(([cacheKey]) => !protectedKeys.has(cacheKey))
          .sort((left, right) => left[1].usedAt - right[1].usedAt);
        let removedEntitySource = false;
        for (const [cacheKey] of candidates) {
          if (groundContainers.size <= effectiveLimit) break;
          removeGround(cacheKey, "prune");
          chunks.delete(cacheKey);
          chunkLods.delete(cacheKey);
          entityChunks.delete(cacheKey);
          entityChunkLods.delete(cacheKey);
          dirtyEntityKeys.delete(cacheKey);
          removedEntitySource = true;
        }
        if (removedEntitySource) scheduleEntityReconcile(false);
        report();
      }
      const waitForCityPadding = async (valid: () => boolean): Promise<boolean> => {
        const current = () => valid() && !paddingWorkDisposed;
        await waitForVisibleMapWork(paddingWork, () => visiblePaddingKeys, current, subscribePaddingWake);
        if (!current()) return false;
        if ([...visiblePaddingKeys].some(id => !visibleMapPaddingReady(paddingTerrain.get(id)))) {
          host!.dataset.loading = "false";
          host!.dataset.loadError = "true";
          endStreamingFeedback();
          setMapLoadError("Не удалось загрузить материал ландшафта. Повторите загрузку карты.");
          return false;
        }
        return true;
      };
      const commitPreparedCamera = (): boolean => {
        if (!cityCamera.pending) return true;
        const pose = cityCamera.commitPending(cityCameraReady);
        if (!pose) return false;
        world.position.set(pose.x, pose.y); world.scale.set(pose.scale); clampCamera();
        host!.dataset.cameraPresentationCommits = String(Number(host!.dataset.cameraPresentationCommits ?? 0) + 1);
        return true;
      };
      const presentFirstCityFrame = (): void => {
        if (paintedFrame) return;
        // An initial navigation pose may have been staged while preparation
        // awaited. Present its fully prepared viewport before hiding the cover.
        commitPreparedCamera();
        const atomicRenderStarted=performance.now();
        app.render();
        firstCityAtomicPresented=true;
        host!.dataset.cityAtomicRenderMs=(performance.now()-atomicRenderStarted).toFixed(3);
        host!.dataset.cityAtomicSinceBootstrapMs=(performance.now()-cityBootstrapStartedAt).toFixed(3);
        host!.dataset.cameraPaddingInitialChunks = String(paddingTerrain.size);
        paintedFrame = true;
        host!.dataset.citySceneCommit = "atomic";
        host!.dataset.cityFirstFrameRendered = "true";
        setFirstFrameReady(true);
        updateAnimation();
        preloadAmbientAssets();
        preloadWeatherAssets();
        prepareCanonicalCity();
        paddingPrewarmFrame = requestAnimationFrame(() => {
          paddingPrewarmFrame = 0;
          if (!disposed && activeRef.current) refreshCameraPadding();
        });
      };
      const drainVisibleLoads = async (): Promise<void> => {
        if (loadRunning || !activeRef.current) return;
        loadRunning = true;
        try {
          while (!disposed && activeRef.current) {
            const iterationStartedAt=performance.now();
            const generation = loadGeneration;
            const lod = desiredLod;
            const wanted = [...desiredWanted];
            const active = new Set(desiredKeys);
            const rebuildMovement = pendingMovementRebuild;
            const lodTransition = lod !== currentLod;
            const initialGroundSplit = Boolean(cityScene && !paintedFrame);
            const cinematicRefresh = Boolean(cityScene && paintedFrame && cinematicEvents.size
              && !cityCamera.pending && !lodTransition);
            const cameraGroundSplit = Boolean(cityScene && paintedFrame && cityCamera.pending && !lodTransition);
            const splitGround = initialGroundSplit || cinematicRefresh || cameraGroundSplit;
            const initialCamera = cityCamera.pending ?? {x:world.x,y:world.y,scale:world.scale.x};
            const groundPlan = splitGround
              ? planCityGroundReadiness(wanted,cityGroundRangeForViewport(initialCamera,initialCamera.scale,app.screen,cityScene!.city.bounds,CELL_SIZE,chunkSize))
              : {critical:wanted,halo:[]};
            const foregroundCriticalKeys = cinematicRefresh || cameraGroundSplit
              ? new Set(groundPlan.critical.map(coordinate => chunkKey(...coordinate))) : undefined;
            let iterationActive = true;
            const iterationCurrent = () => iterationActive && !disposed && generation === loadGeneration && desiredLod === lod;
            const residentCurrent = (cacheKey: string) => iterationCurrent() && desiredKeys.has(cacheKey);
            const preparedGrounds = new Map<string, PreparedGround>();
            const discardPreparedGrounds = () => {
              for (const prepared of preparedGrounds.values()) {
                if (prepared.terrainView) destroyGroundView(prepared.terrainView);
                if (prepared.overlayView) destroyGroundView(prepared.overlayView);
              }
              preparedGrounds.clear();
            };
            try {
              const fetched = new Map<string, ChunkDto>();
              const groundReady = new Set<string>();
              const withFetchSlot = concurrencyGate(CHUNK_FETCH_CONCURRENCY);
              const dataLoads = new Map<string, Promise<ChunkDto>>();
              const readData = (chunkX: number, chunkY: number, dataLod: MapLod): Promise<ChunkDto> => {
                const key = dataKey(chunkKey(chunkX, chunkY), dataLod);
                let pending = dataLoads.get(key);
                if (!pending) {
                  pending = withFetchSlot(() => {
                    if (!iterationCurrent()) return Promise.reject(new DOMException("Stale viewport", "AbortError"));
                    return fetchChunkData(chunkX, chunkY, dataLod);
                  });
                  dataLoads.set(key, pending);
                }
                return pending;
              };
              // The center-first plan now flows through fetch -> worker decode
              // -> assets -> paint independently. One slow background response
              // can no longer hold the first visible chunk behind a viewport
              // sized Promise.all barrier.
              if (!cityScene) {
                for (const [chunkX, chunkY] of wanted) void primeSeedGround(chunkX, chunkY, lod, generation).catch(() => undefined);
              }
              try {
                await preloadViewportPayloads(wanted, lod);
                host!.dataset.viewportBatch = "ready";
              } catch {
                // Rolling deploy / transient batch failure: individual chunk
                // requests below serve only the unscoped world view.
                host!.dataset.viewportBatch = "fallback";
              }
              if (!iterationCurrent()) continue;
              const prepareResident = async ([chunkX, chunkY]: [number, number]): Promise<void> => {
                if (!iterationCurrent()) return;
                const cacheKey = chunkKey(chunkX, chunkY);
                // Start deterministic terrain immediately and overlap it with
                // the authoritative overlay request. The first visible frame
                // no longer waits for PostgreSQL, MCP work or network latency.
                if (!lodTransition
                  && chunks.has(cacheKey)
                  && chunkLods.get(cacheKey) === lod
                  && groundContainers.get(cacheKey)?.lod === lod
                  && entityChunkLods.get(cacheKey) === lod
                  && !dirtyEntityKeys.has(cacheKey)
                  && !invalidatedGroundKeys.has(cacheKey)) {
                  const ground = groundContainers.get(cacheKey);
                  if (ground) ground.usedAt = performance.now();
                  return;
                }
                let chunk = await readData(chunkX, chunkY, lod);
                if (!residentCurrent(cacheKey)) return;
                fetched.set(cacheKey, chunk);
                if (lod === "DETAIL" && !cityScene) preloadAmbientAssets();
                await withAssetSlot(() => {
                  if (!residentCurrent(cacheKey)) return Promise.resolve();
                  return assetLease.load(requiredGroundAssets([chunk], lod), loadTextureAssets);
                });
                if (!residentCurrent(cacheKey)) return;
                host!.dataset.sceneAssets = String(assetLease.size);
                host!.dataset.leasedAssets = String(leasedAssetCount());
                const ground = groundContainers.get(cacheKey);
                if (invalidatedGroundKeys.has(cacheKey) || seedGroundKeys.has(cacheKey) || ground?.lod !== lod || !ground.overlayView) {
                  const prepared = await scheduleGroundBake(
                    `${generation}:${lod}:${cacheKey}`,
                    () => residentCurrent(cacheKey),
                    () => ({
                      terrainView: ground?.lod === lod ? undefined : createTerrainView(chunk, lod),
                      overlayView: createInfrastructureOverlayView(chunk, lod),
                    }),
                    foregroundCriticalKeys?.has(cacheKey) ? () => -1 : undefined,
                  );
                  if (!prepared) return;
                  if (!residentCurrent(cacheKey)) {
                    if (prepared.terrainView) destroyGroundView(prepared.terrainView);
                    if (prepared.overlayView) destroyGroundView(prepared.overlayView);
                    return;
                  }
                  preparedGrounds.set(cacheKey, prepared);
                }
                groundReady.add(cacheKey);
                // During an LOD transition the previous coherent frame remains
                // until all targets are ready. Ordinary movement paints each
                // central ground as soon as its static assets are complete;
                // buildings and props cannot hold that first paint hostage.
                if (!lodTransition) {
                  chunk = patchChunkTaskStatuses(chunk, latestTaskStatusPatches);
                  fetched.set(cacheKey, chunk);
                  commitChunk(cacheKey, chunk, lod, rebuildMovement, false, true, preparedGrounds.get(cacheKey));
                  preparedGrounds.delete(cacheKey);
                  if (!cityScene) {
                    await publishEntityWhenReady(
                      cacheKey,
                      chunk,
                      lod,
                      () => residentCurrent(cacheKey),
                      rebuildMovement,
                    );
                  }
                }
              };
              const residentWork=Promise.all(groundPlan.critical.map(prepareResident)).then(()=>{
                if(initialGroundSplit&&iterationCurrent())host!.dataset.cityVisibleGroundMs=(performance.now()-iterationStartedAt).toFixed(3);
              });
              // Keep every halo entity source and its authored overhang ready;
              // only invisible ground waits beyond foreground publication.
              const residentDataWork=splitGround?Promise.all(wanted.map(([x,y])=>readData(x,y,lod))).then(()=>{
                if(initialGroundSplit&&iterationCurrent())host!.dataset.cityVisualSourcesMs=(performance.now()-iterationStartedAt).toFixed(3);
              }):undefined;
              // Only visible/halo visual pages belong to this commit. Complete
              // physical topology is prepared and published by its own owner.
              await Promise.all([residentWork,residentDataWork]);

              if (!iterationCurrent()) {
                discardPreparedGrounds();
                continue;
              }
              if (lodTransition) {
                currentLod = lod;
                for (const [chunkX, chunkY] of wanted) {
                  const cacheKey = chunkKey(chunkX, chunkY);
                  let chunk = fetched.get(cacheKey);
                  if (chunk && groundReady.has(cacheKey) && desiredKeys.has(cacheKey)) {
                    chunk = patchChunkTaskStatuses(chunk, latestTaskStatusPatches);
                    fetched.set(cacheKey, chunk);
                    commitChunk(cacheKey, chunk, lod, rebuildMovement, true, true, preparedGrounds.get(cacheKey));
                    preparedGrounds.delete(cacheKey);
                  }
                }
                // Entity payloads from the previous LOD remain cached but are
                // not a valid source for the new renderer while its assets load.
                if (!cityScene) scheduleEntityReconcile(rebuildMovement);
                if (reducedMotion && paintedFrame) {
                  app.render();
                  host!.dataset.staticRenders = String(Number(host!.dataset.staticRenders ?? 0) + 1);
                }
                // The coherent ground swap is complete. Dynamic entities may
                // now stream independently without leaving the old LOD visible.
                for (const [chunkX, chunkY] of wanted) {
                  const cacheKey = chunkKey(chunkX, chunkY);
                  const chunk = fetched.get(cacheKey);
                  if (cityScene || !chunk || !desiredKeys.has(cacheKey)) continue;
                  void publishEntityWhenReady(
                    cacheKey,
                    chunk,
                    lod,
                    () => residentCurrent(cacheKey),
                    rebuildMovement,
                  ).catch(() => undefined);
                }
                if (!iterationCurrent()) continue;
              }
              let cinematicHaloPrepared = false;
              if (cityScene) {
                const sources = new Map<string, ChunkDto>();
                for (const [chunkX, chunkY] of wanted) {
                  const cacheKey = chunkKey(chunkX, chunkY);
                  const chunk = fetched.get(cacheKey) ?? (splitGround?cachedChunkData(cacheKey,lod):undefined) ?? chunks.get(cacheKey);
                  if (chunk && desiredKeys.has(cacheKey)) sources.set(cacheKey, chunk);
                }
                // A live reveal needs real destination assets and fresh entity
                // data, but invisible ground can warm after that publication.
                // A camera change falls back to the complete resident barrier.
                const cinematicPoseCurrent = () => iterationCurrent() && !cityCamera.pending
                  && world.x === initialCamera.x && world.y === initialCamera.y && world.scale.x === initialCamera.scale;
                let published = await publishCitySceneEntities(
                  sources,
                  lod,
                  cinematicRefresh ? cinematicPoseCurrent : iterationCurrent,
                  rebuildMovement || lodTransition,
                );
                if (!published && cinematicRefresh && iterationCurrent()) {
                  await Promise.all(groundPlan.halo.map(prepareResident));
                  cinematicHaloPrepared = true;
                  if (iterationCurrent()) published = await publishCitySceneEntities(sources, lod, iterationCurrent, rebuildMovement);
                }
                if (!published) { discardPreparedGrounds(); continue; }
              }
              if (initialGroundSplit) {
                host!.dataset.cityCriticalGroundCount = String(groundPlan.critical.length);
                const criticalReady = groundPlan.critical.every(coordinate => {
                  const ground=groundContainers.get(chunkKey(...coordinate));
                  return ground?.lod===lod && !!ground.terrainView && !!ground.overlayView;
                });
                host!.dataset.cityCriticalGroundReady = String(criticalReady);
                if (!criticalReady) throw new Error("Первый кадр города ожидает видимую землю");
                if (!await waitForCityPadding(iterationCurrent)) {
                  discardPreparedGrounds();
                  if (!iterationCurrent()) continue;
                  break;
                }
                const latestCamera=cityCamera.pending??{x:world.x,y:world.y,scale:world.scale.x};
                if (latestCamera.x!==initialCamera.x || latestCamera.y!==initialCamera.y || latestCamera.scale!==initialCamera.scale) {
                  // A gesture can precede its scheduled loadVisible RAF. Do not
                  // present that newer pose with this older viewport's ground.
                  discardPreparedGrounds();desiredRange="";loadVisible({isRetry:true});continue;
                }
                host!.dataset.cityHaloGroundPending = String(groundPlan.halo.filter(coordinate =>
                  !groundContainers.get(chunkKey(...coordinate))?.overlayView).length);
                presentedCityBounds = cityResidentBounds;
                presentedCityKeys = new Set(active);
                presentFirstCityFrame();
                // This is the existing bounded queue, started after the exact
                // visible frame. All halo entity sources are whole.
                await Promise.all(groundPlan.halo.map(prepareResident));
                if (!iterationCurrent()) {discardPreparedGrounds();continue;}
                if (lodTransition) for (const coordinate of groundPlan.halo) {
                  const cacheKey=chunkKey(...coordinate);
                  let chunk=fetched.get(cacheKey);
                  if (!chunk || !groundReady.has(cacheKey) || !desiredKeys.has(cacheKey)) continue;
                  chunk=patchChunkTaskStatuses(chunk,latestTaskStatusPatches);
                  commitChunk(cacheKey,chunk,lod,rebuildMovement,true,true,preparedGrounds.get(cacheKey));
                  preparedGrounds.delete(cacheKey);
                }
                host!.dataset.cityHaloGroundPending = "0";
              }
              if (cameraGroundSplit) {
                if (!await waitForCityPadding(iterationCurrent)) {
                  discardPreparedGrounds();
                  if (!iterationCurrent()) continue;
                  break;
                }
                if (!iterationCurrent()) { discardPreparedGrounds(); continue; }
                const latestCamera = cityCamera.pending ?? { x: world.x, y: world.y, scale: world.scale.x };
                if (latestCamera.x !== initialCamera.x || latestCamera.y !== initialCamera.y
                  || latestCamera.scale !== initialCamera.scale || !cityCameraReady(initialCamera) || !commitPreparedCamera()) {
                  discardPreparedGrounds(); desiredRange = ""; loadVisible({ isRetry: true }); continue;
                }
                // All visible ground and the complete resident entity halo are
                // coherent. Publish the pan/history before baking hidden ground.
                presentedCityBounds = cityResidentBounds;
                presentedCityKeys = new Set(active);
                app.render();
                host!.dataset.loading = "false";
                publishSettledView();
                endStreamingFeedback();
                await Promise.all(groundPlan.halo.map(prepareResident));
                if (!iterationCurrent()) { discardPreparedGrounds(); continue; }
              }
              if (cinematicRefresh) {
                if (!cinematicHaloPrepared) await Promise.all(groundPlan.halo.map(prepareResident));
                if (!iterationCurrent()) { discardPreparedGrounds(); continue; }
                // Early entity readiness never acknowledges the whole refresh.
                // Finish resident ground and visible exterior before settling.
                if (!await waitForCityPadding(iterationCurrent)) {
                  discardPreparedGrounds();
                  if (!iterationCurrent()) continue;
                  break;
                }
              }
              discardPreparedGrounds();
            } catch (error) {
              // Fail fast without allowing still-running sibling reads/assets
              // to create or publish ground after this iteration is discarded.
              iterationActive = false;
              discardPreparedGrounds();
              if (!disposed && generation === loadGeneration && !(error instanceof DOMException && error.name === "AbortError")) {
                host!.dataset.loadError = "true";
                host!.dataset.loading = "false";
                endStreamingFeedback();
                loadRetryAttempt += 1;
                if (loadRetryAttempt <= 2) {
                  window.clearTimeout(loadRetryTimer);
                  loadRetryTimer = window.setTimeout(() => {
                    if (disposed || generation !== loadGeneration) return;
                    desiredRange = "";
                    loadVisible({ isRetry: true });
                  }, loadRetryAttempt * 500);
                } else {
                  const message = "Не удалось загрузить карту. Проверьте соединение и повторите попытку.";
                  setMapLoadError(message);
                  // A failed refresh/asset must retain the already published
                  // city and its retry. Only initial entry can fall back out.
                  if (!paintedFrame) onFatalErrorRef.current?.(message);
                }
              }
              if (generation === loadGeneration) break;
              continue;
            }
            if (disposed || generation !== loadGeneration) continue;
            const covered = wanted.every(([chunkX, chunkY]) => {
              const cacheKey = chunkKey(chunkX, chunkY);
              return chunks.has(cacheKey) && chunkLods.get(cacheKey) === lod && groundContainers.get(cacheKey)?.lod === lod;
            });
            if (!covered) continue;
            if (cityScene && (host!.dataset.citySceneCommit !== "atomic" || cityCamera.pending)) {
              // Visible terrain and trees are mandatory; the offscreen halo
              // keeps warming in the background after the first coherent frame.
              if (!await waitForCityPadding(() => !disposed && generation === loadGeneration)) {
                if (disposed || generation !== loadGeneration) continue;
                break;
              }
              presentFirstCityFrame();
            }
            if (cityCamera.pending) {
              if (!commitPreparedCamera()) { desiredRange = ""; loadVisible({isRetry:true}); continue; }
              if (reducedMotion) app.render();
            }
            presentedCityBounds = cityResidentBounds;
            presentedCityKeys = new Set(active);
            let removedEntities = false;
            for (const cacheKey of [...chunks.keys()]) {
              if (active.has(cacheKey)) continue;
              chunks.delete(cacheKey);
              entityChunks.delete(cacheKey);
              entityChunkLods.delete(cacheKey);
              dirtyEntityKeys.delete(cacheKey);
              chunkLods.delete(cacheKey);
              removedEntities = true;
            }
            if (cityScene) {
              if (removedEntities) scheduleEntityReconcile(false);
            } else {
              if (removedEntities) scheduleEntityReconcile(rebuildMovement);
              scheduleEntityReconcile(rebuildMovement || lodTransition);
            }
            if (rebuildMovement) pendingMovementRebuild = false;
            pruneGroundCache(active);
            renderedRange = desiredRange;
            host!.dataset.residentChunks = String(chunks.size);
            host!.dataset.groundCache = String(groundContainers.size);
            host!.dataset.chunkDataCache = String(chunkDataCache.size);
            host!.dataset.materializedResidentChunks = String(chunkDataCache.size);
            host!.dataset.chunkPayloadCache = String(chunkPayloadCache.size);
            host!.dataset.chunkRange = renderedRange;
            host!.dataset.mapLod = currentLod.toLowerCase();
            host!.dataset.loading = "false";
            publishSettledView();
            endStreamingFeedback();
            loadRetryAttempt = 0;
            // An older viewport bake may finish after a newer scene refresh
            // failed. Finishing that old work cannot acknowledge the failure.
            if (!sceneDirty && !movementPreparationFailed) {
              delete host!.dataset.loadError;
              setMapLoadError(undefined);
            }
            break;
          }
        } finally {
          loadRunning = false;
          if (!disposed && activeRef.current && host!.dataset.loading === "true") void drainVisibleLoads();
        }
      };

      function loadVisible(options: { forceKeys?: Set<string>; rebuildMovement?: boolean; isRetry?: boolean } = {}): void {
        // Camera gestures must not dismiss a failed authoritative update by
        // treating the old in-memory scene as a successful reload.
        if (cityScene && sceneDirty) return;
        prepareCanonicalCity();
        if (!options.isRetry) {
          window.clearTimeout(loadRetryTimer);
          loadRetryAttempt = 0;
          if (!movementPreparationFailed) setMapLoadError(undefined);
        }
        const nextLod = lodForScale(world.scale.x);
        const camera = cityCamera.pending ?? {x:world.x,y:world.y,scale:world.scale.x};
        const range = chunkRangeForViewport(
          camera, camera.scale, app.screen, cityScene?.city.bounds ?? currentViewBounds, CELL_SIZE, chunkSize,
        );
        const residency = cityScene ? planCityResidency(cityScene.chunks,range,chunkSize) : undefined;
        const rangeLabel = `${cityScene ? `city:${cityScene.sceneRevision}:` : ""}${range.minChunkX},${range.minChunkY}:${range.maxChunkX},${range.maxChunkY}`;
        if (!options.forceKeys?.size && host!.dataset.loadError !== "true" && nextLod === desiredLod && rangeLabel === desiredRange) {
          host!.dataset.skippedReconciles = String(Number(host!.dataset.skippedReconciles ?? 0) + 1);
          // Reuse resident work, but still publish a staged camera after its padding finishes.
          if (cityCamera.pending) void drainVisibleLoads();
          return;
        }
        const resident = new Set([...chunks.keys()].filter((cacheKey) => (
          chunkLods.get(cacheKey) === nextLod && groundContainers.get(cacheKey)?.lod === nextLod && !invalidatedGroundKeys.has(cacheKey)
          && entityChunkLods.get(cacheKey) === nextLod
          && !dirtyEntityKeys.has(cacheKey)
          && !options.forceKeys?.has(cacheKey)
        )));
        const plan = progressiveChunkPlan(range, resident);
        const wanted = residency
          ? residency.wanted
          : [...plan.critical, ...plan.background] as Array<[number, number]>;
        const activeKeys = new Set<string>();
        if (cityScene) for (const [chunkX, chunkY] of wanted) activeKeys.add(chunkKey(chunkX, chunkY));
        else for (let chunkX = range.minChunkX; chunkX <= range.maxChunkX; chunkX += 1) {
          for (let chunkY = range.minChunkY; chunkY <= range.maxChunkY; chunkY += 1) activeKeys.add(chunkKey(chunkX, chunkY));
        }
        desiredLod = nextLod;
        desiredRange = rangeLabel;
        desiredWanted = wanted;
        desiredKeys = activeKeys;
        cityResidentBounds = residency?.bounds;
        if (residency) {
          host!.dataset.cityResidentChunkBudget = String(wanted.length);
          host!.dataset.cityVisibleChunks = String(residency.visibleKeys.size);
          host!.dataset.cityResidencyHalo = "1";
        }
        if (options.forceKeys?.size) {
          for (const cacheKey of options.forceKeys) {
            for (const lod of ["DETAIL", "OVERVIEW"] as const) {
              chunkDataCache.delete(dataKey(cacheKey, lod));
              if (!cityScene) chunkPayloadCache.delete(dataKey(cacheKey, lod));
              const pending = pendingChunks.get(dataKey(cacheKey, lod));
              pending?.controller.abort();
              pendingChunks.delete(dataKey(cacheKey, lod));
            }
            chunkLods.delete(cacheKey);
          }
        }
        pendingMovementRebuild ||= Boolean(options.rebuildMovement);
        loadGeneration += 1;
        wakePaddingWaiters();
        // Cancel only work that cannot serve the new viewport. Overlapping
        // requests remain useful, while a slow off-screen response no longer
        // holds the single drain loop behind obsolete Promise.all work.
        for (const [key, pending] of pendingChunks) {
          const separator = key.lastIndexOf(":");
          const cacheKey = key.slice(0, separator);
          const lod = key.slice(separator + 1) as MapLod;
          if (lod === nextLod && activeKeys.has(cacheKey)) continue;
          pending.controller.abort();
          pendingChunks.delete(key);
        }
        host!.dataset.loading = "true";
        beginStreamingFeedback();
        void drainVisibleLoads();
      }

      visibleLoaderReady = true;

      const refreshSceneAndRender = (rebuildMovement: boolean, transportOnly = false): void => {
        // A coalesced local update may have fetched its data but not published
        // its entities yet. Only an isolated transport hint can skip rendering.
        const allowTransportReuse = transportOnly && !sceneDirty;
        sceneDirty = true;
        sceneRefreshPending = true;
        sceneDirtyMovement ||= rebuildMovement;
        const request = ++sceneRenderRequest;
        if (!activeRef.current || document.hidden) { sceneRefreshPending = false; return; }
        const previousScene = cityScene;
        void refreshCityScene().then(() => {
          if (disposed || !cityScene || request !== sceneRenderRequest) return;
          sceneDirty = false;
          if (allowTransportReuse && previousScene && sameCitySceneContent(previousScene,cityScene)) {
            prepareCanonicalCity();
            sceneDirtyMovement = false;
            host.dataset.transportOnlyRefreshes = String(Number(host.dataset.transportOnlyRefreshes ?? 0) + 1);
            return;
          }
          const movement = sceneDirtyMovement;
          sceneDirtyMovement = false;
          const forceKeys = new Set(sceneChangedKeys);
          sceneChangedKeys.clear();
          if (!forceKeys.size) scheduleEntityReconcile(movement);
          desiredRange = "";
          loadVisible({ forceKeys, rebuildMovement: movement });
        }).catch(() => {
          if (disposed || request !== sceneRenderRequest) return;
          host!.dataset.loadError = "true";
          setMapLoadError("Не удалось обновить город. Проверьте соединение и повторите попытку.");
        }).finally(() => {
          if (request === sceneRenderRequest) sceneRefreshPending = false;
        });
      };

      runtimeRef.current = {
        setActive(value) {
          activeRef.current = value;
          updateLocalPopulation();
          updateAnimation();
          if (value) {
            applyPreferences();
            prepareCanonicalCity();
            if (cityScene && sceneDirty) {
              // First-frame activation can run in the same React effect pass
              // as transport invalidation. Preserve the in-flight request's
              // scope instead of turning it into a second full scene refresh.
              if (!sceneRefreshPending) refreshSceneAndRender(sceneDirtyMovement);
              return;
            }
            if (host.dataset.loading === "true") void drainVisibleLoads();
            else loadVisible();
            if (reconcilePending) scheduleEntityReconcile(false);
          } else {
            if(movementPreparation.busy){movementPreparation.cancel();reconcilePending=true;host.dataset.movementPreparing="false";}
            if(lifePreparation.busy){lifePreparation.cancel();reconcilePending=true;host.dataset.lifePreparing="false";}
            animalPreparation.cancel();animalSources=[];
            canonicalCityData.cancel();canonicalRequestedScene=undefined;
            stopFollowing();flushCityView();
            sceneRenderRequest++;
            sceneRefreshPending = false;
            sceneRefresh.cancel();
            clearCinematics();
            clearTaskActivity();
            clearCompletedLife();
            clearRoadEvent();
            clearEveryday();
            endStreamingFeedback();
          }
        },
        setViewBounds(bounds) {
          currentViewBounds = bounds;
          redrawBackdrop();
          clampCamera();
          void loadVisible();
        },
        focus(area) {
          stopFollowing();
          restoreQueueRef.current.cancel();
          markExplicitView();cameraZoomAnchor=undefined;
          if (area.taskId) {
            const rect = host.getBoundingClientRect();
            const overlays = [...document.querySelectorAll<HTMLElement>('.task-modal, .map-level-nav')].map(element => {
              const bounds = element.getBoundingClientRect();
              return { x: (bounds.x - rect.x) * app.screen.width / rect.width,
                y: (bounds.y - rect.y) * app.screen.height / rect.height,
                width: bounds.width * app.screen.width / rect.width, height: bounds.height * app.screen.height / rect.height };
            });
            const available = availableMapArea({ x: 0, y: 0, width: app.screen.width, height: app.screen.height }, overlays);
            const task = attentionTasks.get(area.taskId);
            host.dataset.focusX = String(task?.origin.x ?? area.point.x);
            host.dataset.focusY = String(task?.origin.y ?? area.point.y);
            if (!available) return;
            let target: ScreenRect;
            if (task && task.visualKind !== 'PARK') {
              const art = transportBuildingArt(task), entry = getBuilding(art.key);
              const entrance = entry.entrances[0] ?? { side: 'S' as const, offset: Math.floor(entry.footprint.width / 2) };
              const construction = constructionStageLayout(entry.footprint, entrance, task.stage, task.taskNumber);
              const visual = buildingInteractiveBounds(entry, task.stage, construction.padDepth, CELL_SIZE);
              target = { x: art.origin.x * CELL_SIZE + entry.footprint.width * CELL_SIZE / 2 + visual.x,
                y: art.origin.y * CELL_SIZE + entry.footprint.height * CELL_SIZE + visual.y, width: visual.width, height: visual.height };
            } else if (task?.footprint.length) {
              const xs = task.footprint.map(cell => cell.x), ys = task.footprint.map(cell => cell.y);
              target = { x: Math.min(...xs) * CELL_SIZE, y: Math.min(...ys) * CELL_SIZE,
                width: (Math.max(...xs) - Math.min(...xs) + 1) * CELL_SIZE, height: (Math.max(...ys) - Math.min(...ys) + 1) * CELL_SIZE };
            } else target = { x: area.point.x * CELL_SIZE, y: area.point.y * CELL_SIZE, width: CELL_SIZE, height: CELL_SIZE };
            world.position.copyFrom(revealCameraPosition(world.position, world.scale.x, target, available));
            cameraTargetScale = world.scale.x;
            clampCamera(); renderedRange = ''; void loadVisible(); publishSettledView();
            return;
          }
          const scale = pixelPerfectCameraScale(
            fitCameraScale(app.screen, area.bounds, CELL_SIZE),
            cameraMinimumScale(),
          );
          cameraTargetScale = Math.max(
            fitCameraScale(app.screen, area.bounds, CELL_SIZE),
            cameraMinimumScale(),
          );
          const point = position(area.point);
          world.scale.set(scale);
          host.dataset.renderScale = String(scale);
          world.position.set(app.screen.width / 2 - point.x * scale, app.screen.height / 2 - point.y * scale);
          host.dataset.focusX = String(area.point.x);
          host.dataset.focusY = String(area.point.y);
          clampCamera();
          renderedRange = "";
          void loadVisible();
          publishSettledView();
        },
        restoreView(view) {
          const pose=readCityViewState(view);if(!pose)return;
          stopFollowing();viewPublisher.cancel();if(viewPublishTimer)clearTimeout(viewPublishTimer);
          cameraTargetScale=pose.scale;cameraZoomAnchor=undefined;world.scale.set(pose.scale);
          world.position.set(app.screen.width/2-pose.center.x*CELL_SIZE*pose.scale,app.screen.height/2-pose.center.y*CELL_SIZE*pose.scale);
          clampCamera();desiredRange="";loadVisible();if(reducedMotion&&paintedFrame)app.render();
        },
        invalidateBatch(incoming) {
          const scoped = incoming.filter(event => mapInvalidationAffectsCity(event, focusCityId));
          const events = scoped.filter(event => mapInvalidationImpact(event) !== 'NONE');
          if (events.some(event => event.resync || event.type === "country.regenerated" || event.type === "city.deleted")) { clearCinematics(); clearRoadEvent(); clearEveryday(); clearTaskActivity(); }
          const animated = new Set(events.filter(beginCinematic).map(event => event.id));
          for (const event of scoped) {
            if (event.taskId && (animated.has(event.id) || ['task.deleted', 'task.transferred'].includes(event.type))) taskActivity.cancel(event.taskId);
            else {
              const task = event.taskId ? attentionTasks.get(event.taskId) : undefined;
              const options = activityOptions();
              taskActivity.begin(event, task, readServerWorldTime() ?? Date.now(), { ...options,
                reducedMotion: options.reducedMotion || !!task && cinematicView.has(task.id), enabled: options.enabled && activityVisible(task) });
            }
          }
          updateTaskActivity(true);
          if (events.length === 0) return;
          const latest = events.at(-1)!;
          // Completed districts use compact snapshot tasks, not chunk task
          // payloads. Reopening one must replace that authoritative snapshot.
          const sceneEvents = events.filter(event => mapInvalidationImpact(event) === 'SCENE'
            || Boolean(event.taskId && completedSnapshotTasks.has(event.taskId)));
          const event = sceneEvents.length ? { ...sceneEvents.at(-1)!, worldVersion: latest.worldVersion,
            groundChanged: sceneEvents.some(item => item.groundChanged ?? !GROUND_PRESERVING_EVENTS.has(item.type)),
            // Union only when every event has a spatial scope; unknown means a full refresh.
            affectedBounds: sceneEvents.every(item => item.affectedBounds) ? {
              minX: Math.min(...sceneEvents.map(item => item.affectedBounds!.minX)), minY: Math.min(...sceneEvents.map(item => item.affectedBounds!.minY)),
              maxX: Math.max(...sceneEvents.map(item => item.affectedBounds!.maxX)), maxY: Math.max(...sceneEvents.map(item => item.affectedBounds!.maxY)),
            } : undefined,
          } : latest;
          host.dataset.realtimeBatchCount = String(Number(host.dataset.realtimeBatchCount ?? 0) + 1);
          host.dataset.realtimeBatchEvents = String(events.length);
          for (const event of events) {
            if (!animated.has(event.id) && (!event.taskId || !cinematicView.has(event.taskId))) {
              if (event.type === "task.status_changed" && event.status === "COMPLETED" && event.affectedBounds) launchCelebration(event.affectedBounds);
            }
            if (event.type === "task.status_changed" && event.taskId && event.status
            && event.progress !== undefined && event.stage !== undefined) {
            const previous = latestTaskStatusPatches.get(event.taskId);
            if (!previous || event.worldVersion > previous.worldVersion) {
              latestTaskStatusPatches.delete(event.taskId);
              latestTaskStatusPatches.set(event.taskId, {
                status: event.status as ChunkTaskDto["status"],
                progress: event.progress,
                stage: event.stage,
                worldVersion: event.worldVersion,
              });
              const task=sceneTasks.get(event.taskId);
              if(task)sceneTasks.set(event.taskId,{...task,status:event.status as ChunkTaskDto["status"],progress:event.progress,stage:event.stage});
            }
            while (latestTaskStatusPatches.size > TASK_STATUS_PATCH_LIMIT) {
              const oldest = latestTaskStatusPatches.keys().next().value as string | undefined;
              if (!oldest) break;
              latestTaskStatusPatches.delete(oldest);
            }
            }
          }
          if (sceneEvents.length === 0) {
            host.dataset.realtimePatchedTasks = JSON.stringify(events.map(item => ({ taskId: item.taskId, stage: item.stage })));
            let patched = false;
            const patchedChunks = new Map<string, ChunkDto>();
            const decorationRefreshes = new Map<string, { payload: ChunkPayloadDto; lod: MapLod }>();
            for (const [payloadKey, payload] of chunkPayloadCache) {
              const contextChanged = payload.decorationContext.tasks.some(task => {
                const patch = latestTaskStatusPatches.get(task.id);
                return patch && patch.worldVersion >= payload.publishedVersion && (task.stage >= 3) !== (patch.stage >= 3);
              });
              const next = patchChunkPayloadTaskStatuses(payload, latestTaskStatusPatches);
              if (next !== payload) chunkPayloadCache.set(payloadKey, next);
              if (!contextChanged) continue;
              const separator = payloadKey.lastIndexOf(":");
              const cacheKey = payloadKey.slice(0, separator);
              const lod = payloadKey.slice(separator + 1) as MapLod;
              chunkDataCache.delete(payloadKey);
              if (lod === currentLod && chunks.has(cacheKey) && desiredKeys.has(cacheKey)) {
                decorationRefreshes.set(cacheKey, { payload: next, lod });
              }
            }
            for (const [cacheKey, chunk] of chunks) {
              const next = patchChunkTaskStatuses(chunk, latestTaskStatusPatches);
              if (next !== chunk) { chunks.set(cacheKey, next); patchedChunks.set(cacheKey, next); patched = true; }
            }
            for (const [cacheKey, chunk] of chunkDataCache) {
              const next = patchChunkTaskStatuses(chunk, latestTaskStatusPatches);
              if (next !== chunk) {chunkDataCache.set(cacheKey, next);patched=true;}
            }
            if(cityScene)prepareCanonicalCity(true);
            if (patched || decorationRefreshes.size > 0) {
              // A status transition can point at a different authored stage.
              // Use the same entity-only retry path as ordinary streaming so
              // a transient PNG error cannot leave this new stage permanently
              // marked ready or force a ground refetch/rebake.
              if(cityScene && decorationRefreshes.size) {
                const snapshot=cityScene;
                void Promise.all([...decorationRefreshes].map(async([cacheKey,refresh])=>({cacheKey,refresh,
                  chunk:await materializePayload(refresh.payload)}))).then(prepared=>{
                  if(disposed||snapshot!==cityScene)return;
                  // Only resident visual pages allocate sprites and textures.
                  // Complete physical projection has a separate atomic owner.
                  for(const {cacheKey,refresh,chunk} of prepared) {
                    const current=chunkDataCache.get(dataKey(cacheKey,refresh.lod));
                    if(current&&current.worldVersion>chunk.worldVersion)continue;
                    storeChunkData(cacheKey,refresh.lod,chunk);
                    if(!desiredKeys.has(cacheKey)||chunkLods.get(cacheKey)!==refresh.lod)continue;
                    chunks.set(cacheKey,chunk);dirtyEntityKeys.add(cacheKey);
                    void publishEntityWhenReady(cacheKey,chunk,refresh.lod,
                      ()=>!disposed&&desiredKeys.has(cacheKey)&&chunks.get(cacheKey)===chunk,false).catch(()=>{
                      if(!disposed&&snapshot===cityScene)refreshSceneAndRender(false);
                    });
                  }
                  host!.dataset.realtimeDecorations="rematerialized";
                  scheduleEntityReconcile(false);
                }).catch(()=>{if(!disposed&&snapshot===cityScene)refreshSceneAndRender(false);});
              } else for (const [cacheKey, refresh] of decorationRefreshes) {
                dirtyEntityKeys.add(cacheKey);
                void materializePayload(refresh.payload).then(async (chunk) => {
                  if (disposed || !desiredKeys.has(cacheKey) || chunkLods.get(cacheKey) !== refresh.lod) return;
                  const resident = chunks.get(cacheKey);
                  if (resident && resident.worldVersion > chunk.worldVersion) return;
                  chunks.set(cacheKey, chunk);
                  storeChunkData(cacheKey, refresh.lod, chunk);
                  host!.dataset.realtimeDecorations = "rematerialized";
                  await publishEntityWhenReady(
                    cacheKey,
                    chunk,
                    refresh.lod,
                    () => !disposed && desiredKeys.has(cacheKey) && chunks.get(cacheKey) === chunk,
                    false,
                  );
                }).catch(() => {
                  if (disposed || !desiredKeys.has(cacheKey)) return;
                  host!.dataset.realtimeAssets = "retry";
                  desiredRange = "";
                  window.clearTimeout(loadRetryTimer);
                  loadRetryTimer = window.setTimeout(() => {
                    if (!disposed && desiredKeys.has(cacheKey)) loadVisible({ isRetry: true });
                  }, 500);
                });
              }
              for (const [cacheKey, chunk] of patchedChunks) {
                if (decorationRefreshes.has(cacheKey)) continue;
                dirtyEntityKeys.add(cacheKey);
                void publishEntityWhenReady(
                  cacheKey,
                  chunk,
                  currentLod,
                  () => !disposed && desiredKeys.has(cacheKey) && chunks.get(cacheKey) === chunk,
                  false,
                ).catch(() => {
                  if (disposed || chunks.get(cacheKey) !== chunk) return;
                  host!.dataset.realtimeAssets = "retry";
                  desiredRange = "";
                  window.clearTimeout(loadRetryTimer);
                  loadRetryTimer = window.setTimeout(() => {
                    if (!disposed && chunks.get(cacheKey) === chunk) loadVisible({ isRetry: true });
                  }, 500);
                });
              }
              if(cityScene) scheduleEntityReconcile(false);
            }
            return;
          }
          if (cityScene) {
            const movementEvents = new Set([
              "city.created", "city.deleted", "district.created", "district.deleted", "district.activated",
              "task.created", "task.deleted",
            ]);
            const rebuildMovement = events.some(item => movementEvents.has(item.type) || item.resync || item.groundRoadTopologyChanged);
            refreshSceneAndRender(rebuildMovement,events.every(item=>item.type==="transport.changed"));
            return;
          }
          const groundChanged = event.groundChanged ?? !GROUND_PRESERVING_EVENTS.has(event.type);
          const forceKeys = new Set<string>();
          const affectedKeys = new Set<string>();
          if (event.affectedBounds) {
            const minChunkX = Math.floor(event.affectedBounds.minX / chunkSize);
            const maxChunkX = Math.floor(event.affectedBounds.maxX / chunkSize);
            const minChunkY = Math.floor(event.affectedBounds.minY / chunkSize);
            const maxChunkY = Math.floor(event.affectedBounds.maxY / chunkSize);
            for (let chunkX = minChunkX; chunkX <= maxChunkX; chunkX += 1) {
              for (let chunkY = minChunkY; chunkY <= maxChunkY; chunkY += 1) affectedKeys.add(chunkKey(chunkX, chunkY));
            }
          } else {
            for (const cacheKey of chunks.keys()) affectedKeys.add(cacheKey);
            for (const cacheKey of groundContainers.keys()) affectedKeys.add(cacheKey);
            chunkDataCache.clear();
            chunkPayloadCache.clear();
          }
          for (const cacheKey of affectedKeys) {
            if (groundChanged && groundContainers.has(cacheKey)) invalidatedGroundKeys.add(cacheKey);
            for (const lod of ["DETAIL", "OVERVIEW"] as const) {
              const key = dataKey(cacheKey, lod);
              chunkDataCache.delete(key);
              chunkPayloadCache.delete(key);
              pendingChunks.get(key)?.controller.abort();
              pendingChunks.delete(key);
            }
            if (chunks.has(cacheKey) || desiredKeys.has(cacheKey)) forceKeys.add(cacheKey);
          }
          const movementEvents = new Set([
            "city.created", "city.deleted", "district.created", "district.deleted", "district.activated",
            "task.created", "task.deleted",
          ]);
          const rebuildMovement = events.some(item => movementEvents.has(item.type) || item.resync);
          void loadVisible({ forceKeys, rebuildMovement });
        },
        retry() {
          if(cityScene&&canonicalCityData.pending){
            movementPreparationFailed=false;setMapLoadError(undefined);prepareCanonicalCity(true);
          }
          const retry=cityRetryPlan({hasScene:!!cityScene,sceneDirty,sceneDirtyMovement,movementFailed:movementPreparationFailed});
          if(retry.kind==="SCENE"){
            movementPreparationFailed=false;
            refreshSceneAndRender(retry.rebuildMovement);return;
          }
          if(retry.kind==="MOVEMENT"){movementPreparationFailed=false;setMapLoadError(undefined);scheduleEntityReconcile(true);return;}
          if(transportAssetFailures.size){railwaySignature='';portSignature='';syncCityRailway();}
          retryFailedPadding(paddingTerrain);
          refreshCameraPadding();
          desiredRange = "";
          delete host.dataset.loadError;
          void loadVisible();
        },
      };

      const queuedView=restoreQueueRef.current.take();
      if(queuedView)runtimeRef.current.restoreView(queuedView.view);
      else if(pendingFocusRef.current){const area=pendingFocusRef.current;pendingFocusRef.current=undefined;runtimeRef.current.focus(area);}

      const wheel = (event: WheelEvent) => {
        event.preventDefault();
        stopFollowing();restoreQueueRef.current.cancel();markExplicitView();
        const oldScale = world.scale.x;
        const minimumScale = cameraMinimumScale();
        cameraTargetScale = nextCameraTargetScale(cameraTargetScale, event.deltaY);
        const rect = canvas.getBoundingClientRect();
        const mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
        if (wheelNavigationRef.current.consume({ at: event.timeStamp, deltaY: event.deltaY }, event.deltaY > 0 && cameraTargetScale <= minimumScale + .001 && Boolean(onZoomOutToPlanetRef.current))) {
          onZoomOutToPlanetRef.current?.({ x: mouse.x / Math.max(1, rect.width), y: mouse.y / Math.max(1, rect.height) });
          return;
        }
        const local = { x: (mouse.x - world.position.x) / oldScale, y: (mouse.y - world.position.y) / oldScale };
        cameraZoomAnchor = { screenX: mouse.x, screenY: mouse.y, localX: local.x, localY: local.y };
        if (reducedMotion) animateCameraZoom({ deltaMS: 1_000 });
      };
      const keydown=(event:KeyboardEvent)=>{
        if(!activeRef.current||document.activeElement!==canvas)return;
        const element=event.target instanceof Element?event.target:undefined;
        const action=cityMapKeyAction(event,{editable:!!element?.closest('input,textarea,select,[contenteditable="true"]'),
          dialog:!!document.querySelector('[role="dialog"][aria-modal="true"],dialog[open]')});
        if(!action)return;
        event.preventDefault();stopFollowing();restoreQueueRef.current.cancel();markExplicitView();cameraZoomAnchor=undefined;
        if(cityCamera.pending){world.position.set(cityCamera.pending.x,cityCamera.pending.y);world.scale.set(cityCamera.pending.scale);}
        if(action.kind==="HOME"&&homeFocusRef.current){runtimeRef.current?.focus(homeFocusRef.current);return;}
        if(action.kind==="PAN"){
          world.position.x-=action.x*96;world.position.y-=action.y*96;
        }else if(action.kind==="ZOOM"){
          const center=currentCityView();cameraTargetScale=nextCameraTargetScale(world.scale.x,-action.direction*120);
          world.scale.set(cameraTargetScale);world.position.set(app.screen.width/2-center.center.x*CELL_SIZE*cameraTargetScale,
            app.screen.height/2-center.center.y*CELL_SIZE*cameraTargetScale);
        }
        clampCamera();scheduleVisibleLoad();publishSettledView();if(reducedMotion&&paintedFrame)app.render();
      };
      canvas.addEventListener("keydown",keydown);
      startupDisposers.push(()=>canvas.removeEventListener("keydown",keydown));
      canvas.addEventListener("wheel", wheel, { passive: false });
      startupDisposers.push(() => canvas.removeEventListener("wheel", wheel));
      host.dataset.inputReady = "true";
      let intersectsViewport = true;
      const updateAnimation = () => {
        const active = activeRef.current && (!focusCityId || paintedFrame) && !reducedMotion && !document.hidden && intersectsViewport;
        host.dataset.mapActive = String(activeRef.current);
        host.dataset.animationActive = String(active);
        if (active) app.start(); else app.stop();
      };
      const visibility = () => {
        updateLocalPopulation();
        if (document.hidden) {
          if(movementPreparation.busy){movementPreparation.cancel();reconcilePending=true;host.dataset.movementPreparing="false";}
          if(lifePreparation.busy){lifePreparation.cancel();reconcilePending=true;host.dataset.lifePreparing="false";}
          animalPreparation.cancel();animalSources=[];
          canonicalCityData.cancel();canonicalRequestedScene=undefined;
          stopFollowing();
          sceneRenderRequest++; sceneRefreshPending = false; sceneRefresh.cancel();
          silenceCityAudio(); clearRoadEvent(); clearEveryday(); clearTaskActivity(); clearCompletedLife();
        } else {
          preloadWeatherAssets();
          prepareCanonicalCity();
          if (cityScene && sceneDirty && !sceneRefreshPending) refreshSceneAndRender(sceneDirtyMovement);
          updateCinematics();
          if(reconcilePending)scheduleEntityReconcile(false);
        }
        updateAnimation();
      };
      const audioGesture = (event: PointerEvent) => { canvas.focus({preventScroll:true});void unlockCityAudio(event.isTrusted); };
      canvas.addEventListener("pointerdown", audioGesture);
      startupDisposers.push(() => canvas.removeEventListener("pointerdown", audioGesture));
      const motionChanged = () => {
        reducedMotion = motionPreference.matches || readWorldPreferences().reduceMotion;
        updateLocalPopulation();
        if (reducedMotion) {
          clearCinematics(); clearRoadEvent(); clearEveryday(); clearCompletedLife();
          for (const fade of groundFades.splice(0)) for (const container of fade.containers) {
            if (!container.destroyed) taskFocus.setFadeOpacity(container, 1);
          }
          for (const celebration of celebrations.splice(0)) for (const particle of celebration.particles) particle.view.destroy();
          animateCameraZoom({ deltaMS: 1_000 });
        }
        // Restore presentation on the preference event itself. Movement may
        // still be preparing, and its paused ticker must not gate the weather.
        updateEveryday();
        updateTaskActivity(true);
        preloadWeatherAssets();
        updateWorldInspection();
        updateAnimation();
        scheduleEntityReconcile(false);
      };
      startupDisposers.push(subscribeWorldPreferences(motionChanged));
      motionPreference.addEventListener("change", motionChanged);
      startupDisposers.push(() => motionPreference.removeEventListener("change", motionChanged));
      const intersectionObserver = new IntersectionObserver(([entry]) => {
        intersectsViewport = Boolean(entry?.isIntersecting);
        updateAnimation();
      }, { threshold: 0.01 });
      intersectionObserver.observe(host);
      startupDisposers.push(() => intersectionObserver.disconnect());
      document.addEventListener("visibilitychange", visibility);
      startupDisposers.push(() => document.removeEventListener("visibilitychange", visibility));
      loadVisible();
      applyPreferences();
      updateAnimation();
      (host as HTMLElement & { cleanupMap?: () => void }).cleanupMap = () => {
        if (districtLayerRef.current === districtLayer) districtLayerRef.current = null;
        if (districtTooltipLayerRef.current === districtTooltipLayer) districtTooltipLayerRef.current = null;
        if (runtimeRef.current) runtimeRef.current = null;
        transportPassengers?.dispose();
        cleanupStartupResources(); cancelAnimationFrame(resizeFrame); cancelAnimationFrame(panFrame); cancelAnimationFrame(reconcileFrame); window.clearTimeout(loadRetryTimer); window.clearTimeout(streamingTimer);
        cancelGroundBakes();
        for (const pending of pendingChunks.values()) pending.controller.abort();
        pendingChunks.clear();
        for (const cacheKey of [...groundContainers.keys()]) removeGround(cacheKey, "dispose");
        chunkMaterializer.destroy();
      };
    })().catch((error: unknown) => {
      if (disposed) return;
      console.error("World renderer startup failed", error);
      host.dataset.loadError = "true";
      host.dataset.loading = "false";
      setMapLoadError("Не удалось запустить карту. Повторите попытку.");
      onFatalErrorRef.current?.("Не удалось запустить карту. Повторите попытку.");
      cleanupStartupResources();
      destroyApp();
    });

    return () => {
      disposed = true;
      (host as HTMLElement & { cleanupMap?: () => void }).cleanupMap?.();
      cleanupStartupResources();
      destroyApp();
    };
  }, [chunkSize, countryId, focusCityId, rendererAttempt, terrainSeed, terrainProfile, keyboardHelpId, viewReaderRef]);

  return <div className="world-canvas-wrap">
    <span id={keyboardHelpId} style={{position:"absolute",width:1,height:1,padding:0,margin:-1,overflow:"hidden",clipPath:"inset(50%)",whiteSpace:"nowrap",border:0}}>Стрелки или WASD перемещают карту. Плюс и минус меняют масштаб. Home возвращает к центру города.</span>
    <div ref={hostRef} className="world-canvas" data-animation-active="true" />
    {firstFrameReady&&active&&<CityWorldObservation snapshot={inspection} onClose={()=>observationRef.current?.close()} onFollow={()=>observationRef.current?.follow()} onTask={()=>observationRef.current?.task()}/>}
    {!firstFrameReady && !mapLoadError && <div className="app-loading world-first-frame-loading" role="status"><div className="loader-square" /><span>Готовим карту…</span></div>}
    {firstFrameReady && streaming && !mapLoadError && <div className="world-streaming-indicator" role="status"><span className="world-streaming-dot" />Подгружаем карту…</div>}
    {firstFrameReady&&transportLoadError&&!mapLoadError&&<div className="world-streaming-error" role="alert"><span>Не удалось загрузить транспорт. Направления и расписание доступны в развитии города.</span><button type="button" className="map-retry-button" onClick={()=>runtimeRef.current?.retry()}>Повторить загрузку транспорта</button></div>}
    {mapLoadError && <div className={firstFrameReady ? "world-streaming-error" : "app-loading world-first-frame-loading"} role="alert"><span>{mapLoadError}</span><button type="button" className="map-retry-button" onClick={() => {
      if (firstFrameReady) runtimeRef.current?.retry();
      else { setMapLoadError(undefined); setRendererAttempt((attempt) => attempt + 1); }
    }}>Повторить</button></div>}
  </div>;
}
