import { describe, expect, it } from "vitest";
import { compileBlockLayout } from "../src/server/world/block-layout-compiler";
import { CITY_SCENE_MAX_CHUNKS, citySceneChunkRange } from "../src/shared/city-capacity";
import {createHash} from 'node:crypto';

const scale = process.env.TEST_SCALE === "true";

const input = (count: number, seed = 7, archetype = "MIXED_URBAN") => ({
  countryId: "capacity-country", cityId: "capacity-city", seed, revision: 1,
  districts: [{ id: "capacity-district", sequence: 0, archetype,
    tasks: Array.from({ length: count }, (_, index) => ({ id: `capacity-task-${index + 1}`, taskNumber: index + 1,
      buildingFamily: "compact-apartment-v1", facadeVariant: "south", constructionStage: 1 as const, autoVisualKind: true })) }],
});

describe("compiler capacity performance without geometry changes", () => {
  it("evaluates each exact trusted terrain rectangle at most once per compilation", () => {
    const calls = new Map<string, number>();
    const layout = compileBlockLayout({ ...input(200), canPlaceBlock(bounds) {
      const key = JSON.stringify(bounds); calls.set(key, (calls.get(key) ?? 0) + 1);
      return bounds.minY >= -2 && bounds.maxY <= 26;
    } });
    expect(layout.placements).toHaveLength(200);
    expect(Math.max(...calls.values()), "Repeated rejected frontier rectangles must reuse their trusted terrain result").toBe(1);
  });

  it("preserves the frozen native 200-task layout checksum", () => {
    expect(compileBlockLayout(input(200)).checksum).toBe("045fd1f5977bea19c461dc86cf61e416e102df95feb8a81d44618065f1fcf06d");
  });

  it.runIf(scale)("preserves the frozen native 1000-task layout checksum", () => {
    expect(compileBlockLayout(input(1000, 424242, "NEW_BUILD")).checksum).toBe("6464ee6cc3907ee04b45ef7944be6ed75e4d2c24e5d3c2df251fa9664988c014");
  });

  it.runIf(scale)("keeps the exact pre-index 10k layout while exceeding the legacy chunk limit", () => {
    const layout = compileBlockLayout(input(10_000, 424242, "NEW_BUILD"));
    expect(layout.placements).toHaveLength(10_000);
    expect(layout.checksum).toBe("d224f56c9d3a5954ca59c62fd920b5e77e9531e5a7e4e1f643438e730c775956");
    expect(citySceneChunkRange(layout.bounds).count).toBeGreaterThan(256);
    expect(citySceneChunkRange(layout.bounds).count).toBeLessThanOrEqual(CITY_SCENE_MAX_CHUNKS);
  }, 30_000);

  it.runIf(scale)('keeps canonical 10k geography and roads with distributed services and local characters enabled',()=>{
    const layout=compileBlockLayout({...input(10000,424242,'NEW_BUILD'),localServices:'DISTRIBUTED_V1',localCharacters:'LOCAL_V1'});
    expect(layout.placements).toHaveLength(10000);expect(layout.blocks).toHaveLength(1939);
    const geography=createHash('sha256').update(JSON.stringify(layout.blocks.map(b=>[b.id,b.origin,b.width,b.height,b.parameters.sitePlan]))).digest('hex');
    // Independent frozen geometry from the pre-character native compiler pair.
    expect(geography).toBe('166ef60f180b974151005fa723d886caff3956005b26084287928252c709798d');
    expect(layout.roadNetwork.checksum).toBe('8175bdf74c2144c8903427bfc1696eba4c0c9f90b5ca183ff01bd0333d24c0d5');
    expect(new Set(layout.blocks.map(b=>b.parameters.quarterCharacter))).toEqual(new Set(['TERRACOTTA','SLATE','GARDENS']));
    expect(citySceneChunkRange(layout.bounds).count).toBeLessThanOrEqual(CITY_SCENE_MAX_CHUNKS);
  },30000);
});
