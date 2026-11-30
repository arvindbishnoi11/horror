#!/usr/bin/env bash
set -u
OUT=public/assets/models
mkdir -p "$OUT" /tmp/assetwork
G=graveyard-haunted-nature-free-glb-fbx/GLB
M=horror-monsters-zombies-pack-glb-fbx/GLB
log(){ echo "[assets] $*"; }

# static architectural modules (textures 1024, meshopt)
for f in horror_corridor_1 horror_corridor_3 horror_corridor_4; do
  log "corridor $f"
  gltf-transform resize "$f.glb" "/tmp/assetwork/$f.r.glb" --width 1024 --height 1024 >/dev/null 2>&1
  gltf-transform optimize "/tmp/assetwork/$f.r.glb" "$OUT/corridor/$f.glb" --compress meshopt --texture-compress webp >/dev/null 2>&1 || echo "FAILED $f"
done

# graveyard props (textures 512)
for f in stone_tombstone celtic_cross_gravestone weathered_cross angel_statue stone_mausoleum stone_wall \
         dead_tree_branch barren_tree birch_tree weeping_willow_tree stylized_autumn_tree tangled_branch_shrub \
         tree_stump rock_pile digging_pit ornate_iron_gate rusted_iron_gate rusted_chain_link_fence \
         weathered_wooden_fence wooden_fence cracked_stone_monolith; do
  log "prop $f"
  gltf-transform resize "$G/$f.glb" "/tmp/assetwork/$f.r.glb" --width 512 --height 512 >/dev/null 2>&1
  gltf-transform optimize "/tmp/assetwork/$f.r.glb" "$OUT/props/$f.glb" --compress meshopt --texture-compress webp >/dev/null 2>&1 || echo "FAILED $f"
done

# creatures (keep skin/armature: no flatten/join; textures 512)
for f in demon_creature horror_creature zombie_in_suit mummy_prop skeletal_spider bone_crawler_creature zombie_character_3; do
  log "creature $f"
  gltf-transform resize "$M/$f.glb" "/tmp/assetwork/$f.r.glb" --width 512 --height 512 >/dev/null 2>&1
  gltf-transform optimize "/tmp/assetwork/$f.r.glb" "$OUT/creatures/$f.glb" --compress meshopt --texture-compress webp --flatten false --join false --simplify false --instance false >/dev/null 2>&1 || echo "FAILED $f"
done
du -sh public/assets/models/*
find public/assets/models -name '*.glb' | wc -l
