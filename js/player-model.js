import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const MODEL_URLS = [
  './minecraft_player/scene.gltf',
  './public/minecraft_player/scene.gltf',
];
const FALLBACK_TEXTURE_URLS = [
  './minecraft_player/textures/Material_baseColor.png',
  './public/minecraft_player/textures/Material_baseColor.png',
];

// Total visual height matches the game's PLAYER_BOTTOM (1.25) + PLAYER_TOP (0.25) = 1.5 units.
const MODEL_HEIGHT = 1.5;
const PX = MODEL_HEIGHT / 32;
const TEX_SIZE = 64;
const UV_EPS = 0.002;

function createMinecraftBoxGeometry(w, h, d, u, v, inflate = 0) {
  const geom = new THREE.BoxGeometry(
    (w + inflate * 2) * PX,
    (h + inflate * 2) * PX,
    (d + inflate * 2) * PX,
  );
  const uv = geom.attributes.uv;

  const setFace = (faceIndex, x0, y0, fw, fh) => {
    const u0 = (x0 + UV_EPS) / TEX_SIZE;
    const u1 = (x0 + fw - UV_EPS) / TEX_SIZE;
    const vTop = 1 - (y0 + UV_EPS) / TEX_SIZE;
    const vBot = 1 - (y0 + fh - UV_EPS) / TEX_SIZE;
    const base = faceIndex * 4;
    uv.setXY(base + 0, u0, vTop);
    uv.setXY(base + 1, u1, vTop);
    uv.setXY(base + 2, u0, vBot);
    uv.setXY(base + 3, u1, vBot);
  };

  // Three.js BoxGeometry face order: +X (left), -X (right), +Y (top), -Y (bottom), +Z (front), -Z (back)
  setFace(0, u + d + w, v + d, d, h);
  setFace(1, u, v + d, d, h);
  setFace(2, u + d, v, w, d);
  setFace(3, u + d + w, v, w, d);
  setFace(4, u + d, v + d, w, h);
  setFace(5, u + d + w + d, v + d, w, h);

  uv.needsUpdate = true;
  return geom;
}

function configureSkinTexture(tex) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function extractTextureFromGLTF(gltf) {
  let found = null;
  gltf.scene.traverse((child) => {
    if (found || !child.isMesh || !child.material) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const m of mats) {
      if (m && m.map) {
        found = m.map;
        break;
      }
    }
  });
  return found;
}

function buildRigFromTexture(skinTex) {
  configureSkinTexture(skinTex);

  const innerMat = new THREE.MeshLambertMaterial({
    map: skinTex,
    emissive: 0xffe2b8,
    emissiveMap: skinTex,
    emissiveIntensity: 0,
    side: THREE.FrontSide,
    transparent: false,
    depthWrite: true,
  });

  const outerMat = new THREE.MeshLambertMaterial({
    map: skinTex,
    emissive: 0xffe2b8,
    emissiveMap: skinTex,
    emissiveIntensity: 0,
    alphaTest: 0.5,
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  const root = new THREE.Group();
  root.name = 'player_zip_rig';

  // Inner motion group so walk bobbing does not disturb world ground contact.
  const bodyRoot = new THREE.Group();
  bodyRoot.position.set(0, 12 * PX, 0);
  root.add(bodyRoot);

  // Torso (8x12x4 px, spanning y = 12..24 px -> local y = 0..12 px)
  const torsoMesh = new THREE.Mesh(createMinecraftBoxGeometry(8, 12, 4, 16, 16), innerMat);
  torsoMesh.position.set(0, 6 * PX, 0);
  const torsoOut = new THREE.Mesh(createMinecraftBoxGeometry(8, 12, 4, 16, 32, 0.25), outerMat);
  torsoOut.position.copy(torsoMesh.position);
  bodyRoot.add(torsoMesh, torsoOut);

  // Head pivot at neck (y = 24 px -> local y = 12 px)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 12 * PX, 0);
  const headMesh = new THREE.Mesh(createMinecraftBoxGeometry(8, 8, 8, 0, 0), innerMat);
  headMesh.position.set(0, 4 * PX, 0);
  const headOut = new THREE.Mesh(createMinecraftBoxGeometry(8, 8, 8, 32, 0, 0.5), outerMat);
  headOut.position.copy(headMesh.position);
  headPivot.add(headMesh, headOut);
  bodyRoot.add(headPivot);

  // Left arm pivot at shoulder (x = +6 px, y = 22 px -> local y = 10 px)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(6 * PX, 10 * PX, 0);
  const leftArmMesh = new THREE.Mesh(createMinecraftBoxGeometry(4, 12, 4, 32, 48), innerMat);
  leftArmMesh.position.set(0, -4 * PX, 0);
  const leftArmOut = new THREE.Mesh(createMinecraftBoxGeometry(4, 12, 4, 48, 48, 0.25), outerMat);
  leftArmOut.position.copy(leftArmMesh.position);
  leftArmPivot.add(leftArmMesh, leftArmOut);
  bodyRoot.add(leftArmPivot);

  // Right arm pivot at shoulder (x = -6 px, y = 22 px -> local y = 10 px)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-6 * PX, 10 * PX, 0);
  const rightArmMesh = new THREE.Mesh(createMinecraftBoxGeometry(4, 12, 4, 40, 16), innerMat);
  rightArmMesh.position.set(0, -4 * PX, 0);
  const rightArmOut = new THREE.Mesh(createMinecraftBoxGeometry(4, 12, 4, 40, 32, 0.25), outerMat);
  rightArmOut.position.copy(rightArmMesh.position);
  rightArmPivot.add(rightArmMesh, rightArmOut);
  bodyRoot.add(rightArmPivot);

  // Left leg pivot at hip (x = +2 px, y = 12 px)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(2 * PX, 12 * PX, 0);
  const leftLegMesh = new THREE.Mesh(createMinecraftBoxGeometry(4, 12, 4, 16, 48), innerMat);
  leftLegMesh.position.set(0, -6 * PX, 0);
  const leftLegOut = new THREE.Mesh(createMinecraftBoxGeometry(4, 12, 4, 0, 48, 0.25), outerMat);
  leftLegOut.position.copy(leftLegMesh.position);
  leftLegPivot.add(leftLegMesh, leftLegOut);
  root.add(leftLegPivot);

  // Right leg pivot at hip (x = -2 px, y = 12 px)
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(-2 * PX, 12 * PX, 0);
  const rightLegMesh = new THREE.Mesh(createMinecraftBoxGeometry(4, 12, 4, 0, 16), innerMat);
  rightLegMesh.position.set(0, -6 * PX, 0);
  const rightLegOut = new THREE.Mesh(createMinecraftBoxGeometry(4, 12, 4, 0, 32, 0.25), outerMat);
  rightLegOut.position.copy(rightLegMesh.position);
  rightLegPivot.add(rightLegMesh, rightLegOut);
  root.add(rightLegPivot);

  // Ensure no frustum culling pops the character at steep orthographic angles.
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      obj.frustumCulled = false;
      obj.renderOrder = 1;
    }
  });

  let walkPhase = 0;
  let idleTime = 0;
  let blendMove = 0;
  let swingPhase = 0;

  function triggerSwing() {
    swingPhase = 1;
  }

  function update(dt, moveSpeed, grounded, flying) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    idleTime += safeDt;

    const targetMove = Math.min(1, moveSpeed / 4.5);
    blendMove += (targetMove - blendMove) * (1 - Math.exp(-12 * safeDt));

    if (blendMove > 0.01) {
      walkPhase += safeDt * (5.5 + targetMove * 5.2);
    }

    const walkSin = Math.sin(walkPhase);
    const armSwing = walkSin * 0.72 * blendMove;
    const legSwing = walkSin * 0.78 * blendMove;

    // Gentle idle breathing sway
    const idleArmZ = 0.045 + Math.sin(idleTime * 2.1) * 0.02;
    const idleArmX = Math.sin(idleTime * 1.4) * 0.03;

    // Airborne / flying lift
    const airFactor = (!grounded && !flying) ? 1 : 0;
    const flyFactor = flying ? 1 : 0;

    // Subtle body bob while walking
    bodyRoot.position.y = 12 * PX + Math.abs(Math.cos(walkPhase)) * 0.035 * blendMove + Math.sin(idleTime * 2.1) * 0.008 * (1 - blendMove);
    bodyRoot.rotation.x = flyFactor * 0.14 * blendMove + blendMove * 0.04;

    // Legs
    leftLegPivot.rotation.x = -legSwing + airFactor * 0.18 + flyFactor * 0.28;
    rightLegPivot.rotation.x = legSwing - airFactor * 0.18 + flyFactor * 0.12;

    // Arms (right arm also supports mining/placing swing)
    let actionSwing = 0;
    if (swingPhase > 0) {
      swingPhase = Math.max(0, swingPhase - safeDt * 5.5);
      actionSwing = -Math.sin(swingPhase * Math.PI) * 1.25;
    }

    leftArmPivot.rotation.x = armSwing + idleArmX * (1 - blendMove) - airFactor * 0.25 - flyFactor * 0.2;
    leftArmPivot.rotation.z = -idleArmZ * (1 - blendMove) - flyFactor * 0.12;

    rightArmPivot.rotation.x = -armSwing - idleArmX * (1 - blendMove) + actionSwing - airFactor * 0.25 - flyFactor * 0.2;
    rightArmPivot.rotation.z = idleArmZ * (1 - blendMove) + flyFactor * 0.12;

    // Subtle head nod while moving/breathing
    headPivot.rotation.x = Math.sin(idleTime * 1.5) * 0.025 * (1 - blendMove) + Math.abs(walkSin) * 0.03 * blendMove;
    headPivot.rotation.z = Math.cos(walkPhase) * 0.02 * blendMove;
  }

  function setLight(intensity) {
    const clamped = Math.max(0, Math.min(1.5, Number(intensity) || 0));
    innerMat.emissiveIntensity = clamped;
    outerMat.emissiveIntensity = clamped;
  }

  return { group: root, update, triggerSwing, setLight };
}

function disposeGLTFResources(gltf) {
  gltf.scene.traverse((obj) => {
    if (!obj.isMesh) return;
    if (obj.geometry) obj.geometry.dispose();
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m) m.dispose();
    }
  });
}

export async function loadPlayerModel() {
  const loader = new GLTFLoader();
  for (const url of MODEL_URLS) {
    try {
      const gltf = await loader.loadAsync(url);
      const skinTex = extractTextureFromGLTF(gltf);
      disposeGLTFResources(gltf);
      if (skinTex) {
        return buildRigFromTexture(skinTex);
      }
    } catch (err) {
      console.warn(`Could not load player GLTF from ${url}:`, err);
    }
  }

  const texLoader = new THREE.TextureLoader();
  let lastErr = null;
  for (const url of FALLBACK_TEXTURE_URLS) {
    try {
      const fallbackTex = await texLoader.loadAsync(url);
      fallbackTex.flipY = false;
      return buildRigFromTexture(fallbackTex);
    } catch (err) {
      lastErr = err;
      console.warn(`Could not load fallback player texture from ${url}:`, err);
    }
  }
  throw lastErr || new Error('Failed to load player model assets');
}
