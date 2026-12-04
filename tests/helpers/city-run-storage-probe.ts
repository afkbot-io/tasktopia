import type { CitySceneDto } from "../../src/shared/city-scene-contract";
import { packCitySceneTransfer, hydrateCitySceneTransfer } from "../../src/client/city-scene-transfer";

const mode = process.argv[2];
if (!["eager", "packed"].includes(mode) || typeof globalThis.gc !== "function") {
  throw new Error("Explicit isolated GC mode required");
}
const options = mode === "packed" ? { runStorage: "PACKED_IMMUTABLE" as const } : {};
const runCount = 50_000;
const runs = [{ start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, orientation: "vertical" }];
const carrier = packCitySceneTransfer({
  schemaVersion: 5, sceneRevision: "retained-runs", city: { id: "city" },
  chunks: [{
    roadRuns: runs, surfaceRuns: runs, districts: [{ id: "d", cellRuns: runs }],
    tasks: [], decorationContext: { surfaceHaloRuns: runs, blockedCellRuns: runs, districts: [], tasks: [] },
  }],
  completedDistrictSnapshots: [],
} as unknown as CitySceneDto);

// Start at the worker boundary. Building reference run objects in this
// process would add temporary JS heap to the same measurement.
carrier.arrays[0]!.length = runCount;
carrier.coordinates = new Float64Array(runCount * 4);
carrier.metadataIndices = new Uint32Array(runCount);
for (let index = 0; index < runCount; index++) {
  carrier.coordinates.set([-index, index, -index, index + 1], index * 4);
}

async function collect() {
  for (let pass = 0; pass < 3; pass++) await globalThis.gc!({ type: "major", execution: "async" });
}

function usage() {
  const { heapUsed, arrayBuffers } = process.memoryUsage();
  return { heap: heapUsed, buffers: arrayBuffers, total: heapUsed + arrayBuffers };
}

await hydrateCitySceneTransfer(carrier, options);
await collect();
const before = usage();
const scene = await hydrateCitySceneTransfer(carrier, options);
await collect();
const after = usage();

// Both modes start with the same live transfer buffers. Read the runs after
// measuring so the packed reader's temporary materialization is excluded.
const count = scene.chunks[0]!.roadRuns.length;
if (count !== runCount || carrier.coordinates.length !== count * 4) throw new Error("Incomplete retained geometry");
console.log(JSON.stringify({ mode, count, before, after, retainedBytes: after.total - before.total }));
