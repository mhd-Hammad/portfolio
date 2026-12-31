// Loads the shared character once and hands every scene the same handle.
// Scenes wrap it with js/robot.js (createRobot), which clones it via instance().
//
// Handle shape (or null when there is no character):
//   {
//     url,                 // where it was loaded from
//     gltf,                // the full GLTF result
//     scene,               // gltf.scene (the original; do not add it to a scene directly)
//     animations,          // gltf.animations
//     instance(),          // returns a new skeleton-safe clone you can add to your own scene
//   }
// Two scenes can be on screen at once during a crossfade, so each scene should
// use instance() rather than the shared `scene` object.

import { CHARACTER } from './config.js';

let pending = null;

export function characterUrl() {
  const q = new URLSearchParams(location.search).get('character');
  if (q === '0') return '';
  if (q === '1') return CHARACTER.url;
  if (q && /^[\w./-]+\.glb$/i.test(q)) return q; // same-origin relative paths only
  return CHARACTER.enabled ? 'auto' : '';
}

async function exists(url) {
  try {
    const r = await fetch(url, { method: 'HEAD', cache: 'no-cache' });
    return r.ok && !/text\/html/i.test(r.headers.get('content-type') || '');
  } catch { return false; }
}

async function resolveUrl() {
  if (!CHARACTER.probe) return CHARACTER.fallback || CHARACTER.url;
  if (await exists(CHARACTER.url)) return CHARACTER.url;
  return CHARACTER.fallback || '';
}

export function loadCharacter() {
  if (pending) return pending;
  const url = characterUrl();
  if (!url) pending = Promise.resolve(null);
  else if (url === 'auto') pending = resolveUrl().then((u) => (u ? load(u) : null));
  else pending = load(url);
  return pending;
}

async function load(url) {
  try {
    const [{ GLTFLoader }, { clone }] = await Promise.all([
      import('three/addons/loaders/GLTFLoader.js'),
      import('three/addons/utils/SkeletonUtils.js'),
    ]);
    const gltf = await new GLTFLoader().loadAsync(url);
    gltf.scene.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.frustumCulled = !o.isSkinnedMesh; }
    });
    window.__character = { url, clips: gltf.animations.map((a) => a.name) };
    return Object.freeze({
      url,
      gltf,
      scene: gltf.scene,
      animations: gltf.animations || [],
      instance: () => clone(gltf.scene),
    });
  } catch (err) {
    console.warn('[character] not loaded, scenes will run without it:', url, err && err.message);
    return null;
  }
}
