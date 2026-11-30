import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { CapsuleCollider, RigidBody, useRapier, type RapierRigidBody, type RapierCollider } from '@react-three/rapier';
import { FLOORS, SPAWN } from '../data/level';
import { FLASHLIGHT, PLAYER } from '../data/gameConfig';
import { input, sampleInput, touchInput } from '../systems/input';
import { runtime, useGame, qualityPreset } from '../systems/store';
import { findTarget, interact, promptFor } from '../systems/interactions';
import { audio } from '../systems/AudioEngine';
import { roomAt } from '../systems/LevelGeometry';
import { getMaterials } from '../systems/materials';

const HALF = 0.52;
const RADIUS = 0.32;
const CENTER_OFFSET = HALF + RADIUS;

export function Player() {
  const body = useRef<RapierRigidBody>(null);
  const collider = useRef<RapierCollider>(null);
  const { world } = useRapier();
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const controller = useRef<any>(null);
  const spot = useRef<THREE.SpotLight | null>(null);
  const flashGroup = useRef<THREE.Group | null>(null);
  const vel = useRef(new THREE.Vector3());
  const vy = useRef(0);
  const grounded = useRef(true);
  const stepDist = useRef(0);
  const bobPhase = useRef(0);
  const bobAmount = useRef(0);
  const sway = useRef({ x: 0, y: 0 });
  const flickerTimer = useRef(0);
  const saveTimer = useRef(0);
  const surface = useRef<'tile' | 'concrete' | 'metal' | 'wood' | 'dirt'>('tile');
  const startFloor = useRef(runtime.floor);

  const quality = qualityPreset();
  const mats = useMemo(() => getMaterials(), []);

  // the camera must live in the scene graph for its child torch/lens to render
  useEffect(() => {
    scene.add(camera);
    return () => { scene.remove(camera); };
  }, [scene, camera]);

  // ---------------------------------------------------------------- physics
  useEffect(() => {
    if (!world) return;
    const c = (world as any).createCharacterController(0.02);
    c.setUp({ x: 0, y: 1, z: 0 });
    c.enableAutostep(0.38, 0.24, true);
    c.enableSnapToGround(0.5);
    c.setMaxSlopeClimbAngle((52 * Math.PI) / 180);
    c.setMinSlopeSlideAngle((36 * Math.PI) / 180);
    c.setApplyImpulsesToDynamicBodies(true);
    c.setCharacterMass(72);
    controller.current = c;
    return () => {
      try { (world as any).removeCharacterController?.(c); } catch { /* ignore */ }
    };
  }, [world]);

  // -------------------------------------------------------------- flashlight
  useEffect(() => {
    const s = new THREE.SpotLight(0xffe9c4, 0, FLASHLIGHT.distance, FLASHLIGHT.angle, FLASHLIGHT.penumbra, FLASHLIGHT.decay);
    s.castShadow = quality.shadows;
    s.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
    s.shadow.bias = -0.0018;
    s.shadow.normalBias = 0.02;
    s.shadow.camera.near = 0.15;
    s.shadow.camera.far = 24;
    const target = new THREE.Object3D();
    target.position.set(0.06, -0.16, -8);
    camera.add(target);
    s.target = target;
    s.position.set(0.2, -0.14, 0.1);
    camera.add(s);
    spot.current = s;

    // viewmodel: torch body + lens
    const g = new THREE.Group();
    const bodyMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.045, 0.26, 12),
      new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.55, metalness: 0.7 }),
    );
    bodyMesh.rotation.x = Math.PI / 2;
    bodyMesh.position.set(0, 0, -0.06);
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.045, 0.1, 14),
      new THREE.MeshStandardMaterial({ color: 0x2c3034, roughness: 0.4, metalness: 0.8 }),
    );
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0, -0.21);
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.05, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: 0.85 }),
    );
    lens.position.set(0, 0, -0.263);
    g.add(bodyMesh, head, lens);
    g.position.set(0.23, -0.19, -0.34);
    g.rotation.set(0.02, 0.06, -0.04);
    camera.add(g);
    flashGroup.current = g;
    return () => {
      camera.remove(s);
      camera.remove(target);
      camera.remove(g);
      s.dispose();
      bodyMesh.geometry.dispose();
      head.geometry.dispose();
      lens.geometry.dispose();
    };
  }, [camera, quality.shadows, quality.shadowMapSize]);

  useEffect(() => {
    if (spot.current) spot.current.castShadow = quality.shadows;
  }, [quality.shadows]);

  // ------------------------------------------------------------- main frame
  useFrame((state, delta) => {
    const s = useGame.getState();
    if (s.phase !== 'playing' || !body.current || !collider.current) return;
    const dt = Math.min(delta, 0.05);
    const cam = camera;
    const st = s.settings;

    // look ---------------------------------------------------------------
    let dx = input.mouseDX;
    let dy = input.mouseDY;
    if (touchInput.active) { dx += touchInput.lookX; dy += touchInput.lookY; }
    input.mouseDX = 0;
    input.mouseDY = 0;
    const sens = 0.0022 * st.sensitivity * (touchInput.active ? 1.35 : 1);
    runtime.yaw -= dx * sens;
    runtime.pitch -= dy * sens * (st.invertY ? -1 : 1);
    runtime.pitch = THREE.MathUtils.clamp(runtime.pitch, -1.32, 1.32);
    touchInput.lookX = 0;
    touchInput.lookY = 0;

    // if something else moved runtime.pos (loading a save, respawn), follow it
    {
      const t0 = body.current.translation();
      const moved = Math.hypot(t0.x - runtime.pos.x, t0.z - runtime.pos.z) > 3 ||
        Math.abs(t0.y - CENTER_OFFSET - runtime.pos.y) > 3;
      if (moved) {
        body.current.setTranslation({ x: runtime.pos.x, y: runtime.pos.y + CENTER_OFFSET, z: runtime.pos.z }, true);
        vel.current.set(0, 0, 0);
        vy.current = 0;
      }
    }

    // movement -----------------------------------------------------------
    const inp = sampleInput();
    const fwd = new THREE.Vector3(-Math.sin(runtime.yaw), 0, -Math.cos(runtime.yaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const wish = new THREE.Vector3()
      .addScaledVector(fwd, inp.forward)
      .addScaledVector(right, inp.right);
    if (wish.lengthSq() > 1) wish.normalize();

    const wantCrouch = inp.crouch;
    runtime.crouching = wantCrouch;
    const canSprint = !wantCrouch && inp.sprint && runtime.stamina > 1 && wish.lengthSq() > 0.05;
    runtime.sprinting = canSprint;

    const targetSpeed = wantCrouch ? PLAYER.crouchSpeed : canSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    const accel = PLAYER.accel;
    const targetVel = wish.clone().multiplyScalar(targetSpeed);
    vel.current.x += (targetVel.x - vel.current.x) * Math.min(1, accel * dt);
    vel.current.z += (targetVel.z - vel.current.z) * Math.min(1, accel * dt);
    if (wish.lengthSq() < 0.001) {
      vel.current.x *= Math.max(0, 1 - 12 * dt);
      vel.current.z *= Math.max(0, 1 - 12 * dt);
    }

    // stamina ------------------------------------------------------------
    if (canSprint) {
      runtime.stamina = Math.max(0, runtime.stamina - PLAYER.staminaDrain * dt);
    } else if (!runtime.sprinting) {
      runtime.stamina = Math.min(PLAYER.maxStamina, runtime.stamina + PLAYER.staminaRegen * dt);
    }

    // gravity ------------------------------------------------------------
    vy.current -= PLAYER.gravity * dt;
    if (grounded.current && vy.current < 0) vy.current = -2;
    vy.current = Math.max(vy.current, -24);

    const desired = {
      x: vel.current.x * dt,
      y: vy.current * dt,
      z: vel.current.z * dt,
    };

    const cc = controller.current;
    if (cc) {
      cc.computeColliderMovement(collider.current, desired);
      const mv = cc.computedMovement();
      const t = body.current.translation();
      const nx = t.x + mv.x;
      const ny = t.y + mv.y;
      const nz = t.z + mv.z;
      body.current.setNextKinematicTranslation({ x: nx, y: ny, z: nz });
      grounded.current = cc.computedGrounded();
      if (grounded.current && vy.current < 0) vy.current = 0;
      runtime.pos.x = nx;
      runtime.pos.y = ny - CENTER_OFFSET;
      runtime.pos.z = nz;
      runtime.speed = Math.hypot(vel.current.x, vel.current.z);
      runtime.moving = runtime.speed > 0.4;
    }

    // fall out of the world
    if (runtime.pos.y < -14) {
      runtime.pos = { x: SPAWN.x, y: 0.2, z: SPAWN.z };
      runtime.yaw = SPAWN.yaw;
      body.current.setTranslation({ x: SPAWN.x, y: CENTER_OFFSET + 0.2, z: SPAWN.z }, true);
      s.notify('You wake up at the gate. You do not remember walking back.', 'warn');
    }

    // floor tracking -----------------------------------------------------
    let bestFloor = runtime.floor;
    let bestDist = Infinity;
    for (const f of FLOORS) {
      const d = Math.abs(runtime.pos.y - f.y);
      if (d < bestDist) { bestDist = d; bestFloor = f.id; }
    }
    if (bestDist < 2.3 && bestFloor !== runtime.floor) {
      runtime.floor = bestFloor;
      startFloor.current = bestFloor;
      const room = roomAt(bestFloor, runtime.pos.x, runtime.pos.z);
      if (room?.subtitle) s.setSubtitle(room.subtitle);
      s.saveNow(true);
    }

    // surface type for footsteps ----------------------------------------
    const room = roomAt(runtime.floor, runtime.pos.x, runtime.pos.z);
    if (room) {
      if (runtime.floor === -1) surface.current = room.id.includes('tunnel') ? 'dirt' : 'concrete';
      else if (room.type === 'corridor') surface.current = 'tile';
      else if (room.id.includes('morgue')) surface.current = 'concrete';
      else if (room.id.includes('storage')) surface.current = 'concrete';
      else surface.current = 'tile';
    }

    // footsteps ----------------------------------------------------------
    const dist = Math.hypot(vel.current.x, vel.current.z) * dt;
    stepDist.current += dist;
    const stride = runtime.crouching ? 1.7 : runtime.sprinting ? 2.5 : 2.0;
    if (stepDist.current > stride && grounded.current) {
      stepDist.current = 0;
      audio.footstep(surface.current, runtime.sprinting, runtime.crouching);
      runtime.lastNoise = performance.now();
      runtime.lastNoiseKind = runtime.crouching ? 'crouch' : runtime.sprinting ? 'sprint' : 'walk';
    }

    // head bob -----------------------------------------------------------
    const moving = runtime.moving && grounded.current;
    const targetBob = moving ? 1 : 0;
    bobAmount.current += (targetBob - bobAmount.current) * Math.min(1, dt * 9);
    bobPhase.current += dt * (runtime.sprinting ? 12 : 8) * (moving ? 1 : 0);
    const bobY = st.headBob ? Math.sin(bobPhase.current) * 0.028 * bobAmount.current : 0;
    const bobX = st.headBob ? Math.cos(bobPhase.current * 0.5) * 0.016 * bobAmount.current : 0;

    // camera -------------------------------------------------------------
    const eye = runtime.crouching ? PLAYER.crouchHeight : PLAYER.eyeHeight;
    cam.position.set(runtime.pos.x + bobX, runtime.pos.y + eye + bobY, runtime.pos.z);
    cam.rotation.order = 'YXZ';
    cam.rotation.y = runtime.yaw;
    cam.rotation.x = runtime.pitch;
    cam.rotation.z = Math.cos(bobPhase.current * 0.5) * 0.006 * bobAmount.current;

    // flashlight ---------------------------------------------------------
    if (input.flashlightPressed) {
      input.flashlightPressed = false;
      if (runtime.battery > 0.5) {
        s.setFlashlight(!runtime.flashlightOn);
        audio.click();
      } else {
        s.notify('The torch is dead. You need a battery cell.', 'warn');
      }
    }
    if (input.reloadPressed) {
      input.reloadPressed = false;
      if (s.hasItem('battery') && runtime.battery < FLASHLIGHT.maxCharge - 2) {
        s.removeItem('battery', 1);
        s.setBattery(Math.min(FLASHLIGHT.maxCharge, runtime.battery + FLASHLIGHT.batteryCharge));
        audio.click();
        s.notify('Battery swapped', 'info');
      } else if (!s.hasItem('battery')) {
        s.notify('No spare battery cells', 'warn');
      } else {
        s.notify('The battery is still full', 'info');
      }
    }

    if (runtime.flashlightOn && runtime.battery > 0) {
      runtime.battery = Math.max(0, runtime.battery - FLASHLIGHT.drainPerSecond * dt);
      if (runtime.battery <= 0) {
        s.setFlashlight(false);
        s.notify('The torch dies.', 'warn');
      }
    }
    if (Math.floor(runtime.battery) !== Math.floor(s.battery)) s.setBattery(runtime.battery);

    const low = runtime.battery < FLASHLIGHT.flickerThreshold;
    flickerTimer.current += dt;
    let intensity = FLASHLIGHT.intensity;
    if (runtime.flashlightOn && runtime.battery > 0) {
      if (low) {
        const jitter = Math.sin(flickerTimer.current * 37) * Math.cos(flickerTimer.current * 13);
        const cut = Math.random() < 0.02 + (1 - runtime.battery / FLASHLIGHT.flickerThreshold) * 0.05;
        intensity *= cut ? 0.15 : 0.65 + jitter * 0.35;
      }
      intensity *= 0.97 + Math.sin(flickerTimer.current * 2.3) * 0.03;
    } else {
      intensity = 0;
    }
    if (spot.current) {
      spot.current.intensity = intensity;
      spot.current.color.setHex(low ? 0xffd8a0 : 0xffe9c4);
    }
    if (flashGroup.current) {
      const swayTarget = new THREE.Vector3(
        THREE.MathUtils.clamp(-vel.current.x * 0.006, -0.02, 0.02),
        THREE.MathUtils.clamp(vel.current.z * 0.004, -0.02, 0.02),
        0,
      );
      sway.current.x += (swayTarget.x - sway.current.x) * Math.min(1, dt * 6);
      sway.current.y += (swayTarget.y - sway.current.y) * Math.min(1, dt * 6);
      flashGroup.current.position.set(0.23 + sway.current.x, -0.19 + sway.current.y + bobY * 0.6, -0.34);
      flashGroup.current.rotation.z = -0.04 + sway.current.x * 0.6;
      flashGroup.current.visible = runtime.flashlightOn && runtime.battery > 0;
    }

    // interaction --------------------------------------------------------
    const target = findTarget();
    runtime.interactionTarget = target ? { id: target.id, label: promptFor(target) ?? target.label, kind: target.kind } : null;
    if (input.interactPressed) {
      input.interactPressed = false;
      if (s.phase === 'playing') interact();
    } else if (touchInput.interact) {
      touchInput.interact = false;
      interact();
    }

    // audio listener -----------------------------------------------------
    const fwdLook = new THREE.Vector3(0, 0, -1).applyEuler(cam.rotation);
    audio.updateListener(
      { x: cam.position.x, y: cam.position.y, z: cam.position.z },
      { x: fwdLook.x, y: fwdLook.y, z: fwdLook.z },
    );

    // autosave -----------------------------------------------------------
    saveTimer.current += dt;
    if (saveTimer.current > 25) {
      saveTimer.current = 0;
      s.saveNow(true);
    }

    // heartbeat driven by proximity --------------------------------------
    const ed = runtime.enemy.distance;
    const desiredBpm = s.phase === 'playing' && ed < 18 ? Math.round(60 + (1 - ed / 18) * 60) : null;
    if (desiredBpm !== null) audio.setHeartbeatRate(desiredBpm);
    else audio.setHeartbeatRate(null);

    // auto quality -------------------------------------------------------
    if (st.autoQuality) {
      const fps = runtime.fps;
      if (fps && fps < 28 && !s.qualityOverride) {
        s.setSettings({ quality: 'low' });
      }
    }
  });

  return (
    <RigidBody
      ref={body}
      type="kinematicPosition"
      colliders={false}
      position={[runtime.pos.x, runtime.pos.y + CENTER_OFFSET, runtime.pos.z]}
      enabledRotations={[false, false, false]}
      canSleep={false}
    >
      <CapsuleCollider ref={collider} args={[HALF, RADIUS]} friction={0.1} restitution={0} />
    </RigidBody>
  );
}
