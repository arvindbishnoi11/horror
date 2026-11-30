/**
 * Asset manifest. Every GLB shipped with the game is listed here with the
 * metadata the level builder / renderer needs. Files live in
 * `public/assets/models/` and were produced by `tools/build-assets.sh`
 * (texture down-scale + meshopt + webp) from the original repository assets.
 *
 * `floorY` is the height of the model's walkable floor in model units; it is
 * used to sink each corridor module so its floor lines up with our own floor.
 */
export interface AssetEntry {
  key: string;
  url: string;
  /** category used by the loader to schedule work */
  group: 'corridor' | 'prop' | 'creature' | 'critical';
  /** metres of the model's own floor plane (model units) */
  floorY?: number;
  /** metres of the model's own ceiling plane (model units) */
  ceilingY?: number;
  /** bounding size in model units (measured, not guessed) */
  size?: [number, number, number];
  /** default normalisation scale so 1 unit ≈ 1 metre of intended size */
  unitScale?: number;
  collider?: 'trimesh' | 'none';
  preload?: boolean;
  note?: string;
}

const M = './assets/models';

export const ASSETS: AssetEntry[] = [
  // ---------------------------------------------------------------- corridors
  {
    key: 'corridor_1', url: `${M}/corridor/horror_corridor_1.glb`, group: 'critical',
    floorY: 2.39, ceilingY: 6.5, size: [19.73, 4.94, 17.63], collider: 'trimesh', preload: true,
    note: '4-way junction module with a side room. Used as the Reception core.',
  },
  {
    key: 'corridor_3', url: `${M}/corridor/horror_corridor_3.glb`, group: 'critical',
    floorY: -0.67, ceilingY: 24.9, size: [479.7, 98.52, 293.66], collider: 'none', preload: true,
    note: 'Multi-storey block; used as the hospital exterior silhouette seen from the cemetery.',
  },
  {
    key: 'corridor_4', url: `${M}/corridor/horror_corridor_4.glb`, group: 'critical',
    floorY: 1.41, ceilingY: 3.22, size: [10.94, 1.88, 10.42], collider: 'trimesh', preload: true,
    note: 'Winding L-shaped corridor ruin. Used as the Isolation Hall maze.',
  },

  // ------------------------------------------------------------------- props
  { key: 'tombstone', url: `${M}/props/stone_tombstone.glb`, group: 'prop', preload: true, size: [0.67, 1, 0.93] },
  { key: 'tombstone_celtic', url: `${M}/props/celtic_cross_gravestone.glb`, group: 'prop', size: [0.55, 1, 0.7] },
  { key: 'cross', url: `${M}/props/weathered_cross.glb`, group: 'prop', size: [0.51, 1, 0.63] },
  { key: 'angel', url: `${M}/props/angel_statue.glb`, group: 'prop', preload: true, size: [0.45, 1, 0.32] },
  { key: 'mausoleum', url: `${M}/props/stone_mausoleum.glb`, group: 'prop', preload: true, size: [1, 0.86, 0.85] },
  { key: 'monolith', url: `${M}/props/cracked_stone_monolith.glb`, group: 'prop', size: [0.73, 1, 0.77] },
  { key: 'rock_pile', url: `${M}/props/rock_pile.glb`, group: 'prop', size: [0.81, 0.46, 1] },
  { key: 'digging_pit', url: `${M}/props/digging_pit.glb`, group: 'prop', size: [1, 0.72, 0.99] },
  { key: 'stone_wall', url: `${M}/props/stone_wall.glb`, group: 'prop', size: [1, 0.83, 0.49] },
  { key: 'fence_wood', url: `${M}/props/wooden_fence.glb`, group: 'prop', size: [0.93, 0.87, 1] },
  { key: 'fence_iron', url: `${M}/props/rusted_chain_link_fence.glb`, group: 'prop', size: [0.04, 0.82, 1] },
  { key: 'fence_weathered', url: `${M}/props/weathered_wooden_fence.glb`, group: 'prop', size: [0.09, 0.92, 1] },
  { key: 'gate_ornate', url: `${M}/props/ornate_iron_gate.glb`, group: 'prop', preload: true, size: [0.29, 1, 1] },
  { key: 'gate_rusted', url: `${M}/props/rusted_iron_gate.glb`, group: 'prop', size: [0.13, 0.66, 1] },
  { key: 'tree_barren', url: `${M}/props/barren_tree.glb`, group: 'prop', preload: true, size: [0.42, 1, 0.97] },
  { key: 'tree_birch', url: `${M}/props/birch_tree.glb`, group: 'prop', size: [0.36, 1, 0.54] },
  { key: 'tree_willow', url: `${M}/props/weeping_willow_tree.glb`, group: 'prop', size: [0.76, 0.99, 1] },
  { key: 'tree_autumn', url: `${M}/props/stylized_autumn_tree.glb`, group: 'prop', size: [0.33, 1, 0.72] },
  { key: 'branch_shrub', url: `${M}/props/tangled_branch_shrub.glb`, group: 'prop', size: [0.88, 0.67, 1] },
  { key: 'branch_dead', url: `${M}/props/dead_tree_branch.glb`, group: 'prop', size: [0.57, 0.59, 1] },
  { key: 'stump', url: `${M}/props/tree_stump.glb`, group: 'prop', size: [0.95, 0.73, 1] },

  // --------------------------------------------------------------- creatures
  {
    key: 'warden', url: `${M}/creatures/bone_crawler_creature.glb`, group: 'creature',
    size: [1, 0.82, 0.94], preload: true, note: 'Main enemy — the Warden.',
  },
  { key: 'crawler', url: `${M}/creatures/horror_creature.glb`, group: 'creature', size: [1, 0.73, 0.98] },
  { key: 'spider', url: `${M}/creatures/skeletal_spider.glb`, group: 'creature', size: [0.8, 1, 0.98] },
  { key: 'mummy', url: `${M}/creatures/mummy_prop.glb`, group: 'creature', size: [0.29, 1, 0.38] },
  { key: 'patient_zombie', url: `${M}/creatures/zombie_character_3.glb`, group: 'creature', size: [0.22, 1, 0.75] },
  { key: 'zombie_in_suit', url: `${M}/creatures/zombie_in_suit.glb`, group: 'creature', size: [0.23, 1, 0.34] },
  {
    key: 'demon_creature', url: `${M}/creatures/demon_creature.glb`, group: 'creature',
    size: [1, 1, 1], note: 'ECHO subject — set piece in the experiment hall.',
  },
];

export const ASSET_BY_KEY: Record<string, AssetEntry> = Object.fromEntries(ASSETS.map((a) => [a.key, a]));

export const PRELOAD_KEYS = ASSETS.filter((a) => a.preload || a.group === 'critical').map((a) => a.key);

/** small manifest of the original repository assets that could NOT be shipped, with reasons */
export const REJECTED_ASSETS = [
  {
    file: 'VictorianStreet_Free_UnityPackage/VictorianIndustrialKit_Free.unitypackage',
    reason: 'The file in the repository is only a 134-byte Git LFS pointer, so the actual Unity package bytes are not present. No Unity runtime is used by this project.',
  },
  {
    file: 'horror-monsters-zombies-pack-glb-fbx.zip',
    reason: '134-byte Git LFS pointer — no archive content. The extracted GLB folder is used instead.',
  },
  {
    file: 'freefire_new_gojo_coal_model.glb',
    reason: 'A 1994 hospital horror game does not need an anime character model; unused to avoid breaking the art direction.',
  },
  {
    file: 'horror-monsters-zombies-pack-glb-fbx/GLB/stylized_fantasy_creature.glb',
    reason: '60 MB asset with a stylised fantasy look that clashes with the realistic ward; excluded for performance and art direction.',
  },
];
