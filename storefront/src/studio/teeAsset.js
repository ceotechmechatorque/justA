// Loads the 3D T-shirt mockups: the store's own .glb models (public/models/mockups/<id>.glb), each with a
// .map made by scripts/prep-mockups.mjs that says which triangles are the shirt (not the hanger or mannequin) and
// where each of them lies on the flat pattern pieces (shared/pattern.js). The studio paints the design on the
// pieces; the shirt shows it through those coordinates (uv1), so prints follow every fold of the model.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { pattern } from '../../../shared/pattern.js';

export { mockupsFor } from './mockups.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const VERSION = 4; // bump after running scripts/prep-mockups.mjs again

const cache = new Map();

async function load(id) {
  const [glbBuf, mapBuf] = await Promise.all(['glb', 'map'].map((ext) => fetch(`/models/mockups/${id}.${ext}?v=${VERSION}`).then((r) => {
    if (!r.ok) throw new Error('Could not load the 3D T-shirt');
    return r.arrayBuffer();
  })));
  const gltf = await new GLTFLoader().parseAsync(glbBuf, '');
  let src = null;
  gltf.scene.traverse((o) => { if (o.isMesh && !src) src = o; });
  if (!src) throw new Error('The 3D T-shirt has no mesh');

  const dv = new DataView(mapBuf);
  const hlen = dv.getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(mapBuf, 4, hlen)).trim());
  const nt = header.triangles;
  const flags = new Uint8Array(mapBuf, 4 + hlen, nt);
  const uvq = new Uint16Array(mapBuf, 4 + hlen + Math.ceil(nt / 4) * 4, nt * 6);

  const geo = src.geometry;
  const idx = geo.index ? geo.index.array : null;
  const { position, normal, uv } = geo.attributes;
  if (nt !== (idx ? idx.length : position.count) / 3) throw new Error('The 3D T-shirt does not match its print map — run scripts/prep-mockups.mjs again');
  const { scale, offset } = header;

  // Split into the shirt (printable) and the rest (hanger, mannequin), as plain triangle lists.
  const split = (want) => {
    let n = 0; for (let t = 0; t < nt; t++) if (flags[t] === want) n++;
    const P = new Float32Array(n * 9); const N = new Float32Array(n * 9); const T = new Float32Array(n * 6);
    const T1 = want ? new Float32Array(n * 6) : null;
    let o = 0;
    for (let t = 0; t < nt; t++) {
      if (flags[t] !== want) continue;
      for (let k = 0; k < 3; k++) {
        const v = idx ? idx[t * 3 + k] : t * 3 + k;
        P[o * 3] = position.getX(v) * scale + offset[0];
        P[o * 3 + 1] = position.getY(v) * scale + offset[1];
        P[o * 3 + 2] = position.getZ(v) * scale + offset[2];
        N[o * 3] = normal.getX(v); N[o * 3 + 1] = normal.getY(v); N[o * 3 + 2] = normal.getZ(v);
        T[o * 2] = uv.getX(v); T[o * 2 + 1] = uv.getY(v);
        if (T1) { T1[o * 2] = uvq[t * 6 + k * 2] / 65535; T1[o * 2 + 1] = uvq[t * 6 + k * 2 + 1] / 65535; }
        o++;
      }
    }
    if (!n) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(T, 2));
    if (T1) g.setAttribute('uv1', new THREE.BufferAttribute(T1, 2));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  };
  const shirt = split(1);
  shirt.computeBoundsTree();
  const rest = split(0);
  const bbox = new THREE.Box3().setFromBufferAttribute(shirt.attributes.position);
  if (rest) bbox.union(new THREE.Box3().setFromBufferAttribute(rest.attributes.position));

  const m = src.material;
  return {
    id, fit: header.fit, pattern: pattern(header.fit), shirt, rest, bbox, onFloor: header.onFloor, refL: header.refL,
    baseMap: m.map, normalMap: m.normalMap, normalScale: m.normalScale.clone(), restMaterial: m,
  };
}

/** Promise of a mockup by id (cached). */
export function loadMockup(id) {
  if (!cache.has(id)) cache.set(id, load(id).catch((e) => { cache.delete(id); throw e; }));
  return cache.get(id);
}

/**
 * The shirt's fabric: the model's own texture (its folds and shading), recoloured to the garment colour, with the
 * design (a pattern-atlas texture, sampled through uv1) printed into it and shaded by the same folds.
 */
export function shirtMaterial(tee, design) {
  const mat = new THREE.MeshPhysicalMaterial({
    map: tee.baseMap, normalMap: tee.normalMap, normalScale: tee.normalScale,
    roughness: 0.88, metalness: 0, sheen: 0.3, sheenRoughness: 0.6,
  });
  const uniforms = { uDesign: { value: design }, uTint: { value: new THREE.Color('#ffffff') }, uRefL: { value: tee.refL } };
  mat.userData.uniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n#ifndef USE_UV1\nattribute vec2 uv1;\n#endif\nvarying vec2 vDesignUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvDesignUv = uv1;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDesignUv;\nuniform sampler2D uDesign;\nuniform vec3 uTint;\nuniform float uRefL;')
      .replace('#include <map_fragment>', `
        vec4 baseTex = texture2D( map, vMapUv );
        float lum = dot( baseTex.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
        float hi = max( baseTex.r, max( baseTex.g, baseTex.b ) );
        float sat = hi > 0.0 ? ( hi - min( baseTex.r, min( baseTex.g, baseTex.b ) ) ) / hi : 0.0;
        float cloth = smoothstep( 0.05, 0.13, lum ) * ( 1.0 - smoothstep( 0.35, 0.55, sat ) );
        float shadeK = clamp( lum / uRefL, 0.0, 1.25 );
        vec4 ink = texture2D( uDesign, vDesignUv ); // premultiplied
        vec3 fabric = ( uTint * ( 1.0 - ink.a ) + ink.rgb ) * shadeK;
        diffuseColor.rgb *= mix( baseTex.rgb, fabric, cloth );
      `);
  };
  mat.customProgramCacheKey = () => 'mockup-shirt-1';
  return mat;
}
