// The 3D T-shirt: one of the store's mockup models (teeAsset.js). The design is painted onto the shirt's flat
// pattern pieces, and the model shows that painting through its print coordinates, so prints bend into every fold
// like real ink on fabric. Elements can also be picked and dragged right on the 3D shirt.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { fromAtlasUV, insidePanel } from '../../../shared/pattern.js';
import { loadMockup, mockupsFor, shirtMaterial } from './teeAsset.js';
import { sizeOf, paintPieces, elementOnPiece } from './draw.js';

function shade(hex, amt) {
  const c = new THREE.Color(hex);
  const hsl = {}; c.getHSL(hsl);
  return c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amt)));
}

const VIEW_DIRS = {
  front: [0, 0.07, 1], back: [0, 0.07, -1], left: [1, 0.08, 0.04], right: [-1, 0.08, 0.04], angle: [0.72, 0.3, 0.9],
};

// Floor: a fine grid that fades out, plus a soft contact shadow under the shirt (both baked into textures).
let floorTex = null;
function floorTextures() {
  if (floorTex) return floorTex;
  const N = 2048; const SPAN = 8; // metres covered by the texture
  const g = document.createElement('canvas'); g.width = g.height = N;
  const c = g.getContext('2d');
  const px = N / SPAN;
  for (const [step, alpha, lw] of [[0.06, 0.2, 1], [0.3, 0.38, 1.5]]) {
    c.strokeStyle = `rgba(150,156,166,${alpha})`; c.lineWidth = lw;
    for (let x = 0; x <= SPAN + 1e-6; x += step) {
      const p = Math.round(x * px) + 0.5;
      c.beginPath(); c.moveTo(p, 0); c.lineTo(p, N); c.stroke();
      c.beginPath(); c.moveTo(0, p); c.lineTo(N, p); c.stroke();
    }
  }
  c.globalCompositeOperation = 'destination-in';
  const fade = c.createRadialGradient(N / 2, N / 2, N * 0.05, N / 2, N / 2, N * 0.42);
  fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = fade; c.fillRect(0, 0, N, N);
  const grid = new THREE.CanvasTexture(g); grid.colorSpace = THREE.SRGBColorSpace; grid.anisotropy = 8;
  const b = document.createElement('canvas'); b.width = b.height = 256;
  const bc = b.getContext('2d');
  const blob = bc.createRadialGradient(128, 128, 10, 128, 128, 128);
  blob.addColorStop(0, 'rgba(0,0,0,0.5)'); blob.addColorStop(0.55, 'rgba(0,0,0,0.18)'); blob.addColorStop(1, 'rgba(0,0,0,0)');
  bc.fillStyle = blob; bc.fillRect(0, 0, 256, 256);
  floorTex = { grid, blob: new THREE.CanvasTexture(b), span: SPAN };
  return floorTex;
}

function Scene(props) {
  const { tee, color, preview, apiRef, view, autoRotate, compact } = props;
  const { gl, camera, scene, size, raycaster, invalidate } = useThree();
  const pat = tee.pattern;
  const controls = useRef(); const bodyRef = useRef(); const keyLight = useRef();
  const live = useRef({}); live.current = props;
  const drag = useRef(null);
  const box = tee.bbox;
  const floorY = box.min.y - (tee.onFloor ? 0 : 0.035);

  // ---------- the printed fabric: pattern pieces painted into the shirt's texture ----------
  const atlas = useMemo(() => {
    const max = gl.capabilities.maxTextureSize;
    const px = max >= 4096 && Math.min(window.innerWidth, window.innerHeight) > 600 ? 4096 : 2048;
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = px;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace; tex.premultiplyAlpha = true; tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    return { canvas, tex, scale: px / pat.atlas.size };
  }, [gl, pat]);
  useEffect(() => () => atlas.tex.dispose(), [atlas]);
  const paint = (selectedId) => {
    const p = live.current;
    const ctx = atlas.canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, atlas.canvas.width, atlas.canvas.height); // only the prints: the shirt is tinted in its shader
    ctx.setTransform(atlas.scale, 0, 0, atlas.scale, 0, 0);
    const done = paintPieces(ctx, pat, {
      color: 'rgba(0,0,0,0)', elements: p.elements, images: p.images, onFont: p.onFont,
      outline: selectedId ? (c, panel, zone) => {
        const el = p.elements.find((e) => e.id === selectedId && e.zone === zone);
        if (!el) return;
        const s = sizeOf(el, p.onFont);
        c.save(); c.translate(el.x, el.y); c.rotate(((el.rotation || 0) * Math.PI) / 180);
        c.strokeStyle = '#e8472b'; c.lineWidth = 1.6; c.setLineDash([5, 3.5]);
        c.strokeRect(-s.w / 2 - 2, -s.h / 2 - 2, s.w + 4, s.h + 4);
        c.restore();
      } : null,
    });
    atlas.tex.needsUpdate = true;
    invalidate();
    return done;
  };
  // Repaint once per frame at most.
  const dirty = useRef(true);
  useLayoutEffect(() => { dirty.current = true; invalidate(); });
  useFrame(() => {
    if (!dirty.current) return;
    dirty.current = false;
    paint(live.current.preview ? null : live.current.selectedId);
  });

  // ---------- materials ----------
  const shirtMat = useMemo(() => shirtMaterial(tee, atlas.tex), [tee, atlas]);
  useEffect(() => () => shirtMat.dispose(), [shirtMat]);
  useLayoutEffect(() => {
    shirtMat.userData.uniforms.uTint.value.set(color);
    shirtMat.sheenColor.copy(shade(color, 0.2));
    invalidate();
  }, [color, shirtMat]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- picking on the 3D shirt ----------
  const pieceAt = (sx, sy) => {
    raycaster.setFromCamera(new THREE.Vector2((sx / size.width) * 2 - 1, -(sy / size.height) * 2 + 1), camera);
    raycaster.firstHitOnly = true;
    const hit = raycaster.intersectObject(bodyRef.current, false)[0];
    if (!hit?.uv1) return null;
    const p = fromAtlasUV(pat, hit.uv1.x, hit.uv1.y);
    return p && { zone: p.panel, x: p.x, y: p.y };
  };
  const local = (ev) => { const r = gl.domElement.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };

  useEffect(() => {
    const move = (ev) => {
      const g = drag.current;
      if (!g) return;
      const p = local(ev);
      if (!g.moved && Math.hypot(p.x - g.start.x, p.y - g.start.y) < 3) return;
      g.moved = true;
      const at = pieceAt(p.x, p.y);
      if (!at) return;
      const patch = at.zone === g.zone
        ? { x: Math.round((at.x + g.off.x) * 10) / 10, y: Math.round((at.y + g.off.y) * 10) / 10 }
        : { zone: at.zone, x: Math.round(at.x * 10) / 10, y: Math.round(at.y * 10) / 10 };
      if (patch.zone) { g.zone = patch.zone; g.off = { x: 0, y: 0 }; }
      live.current.onChange(g.id, patch, { live: true });
    };
    const up = () => {
      const g = drag.current;
      if (!g) return;
      drag.current = null;
      if (controls.current) controls.current.enabled = true;
      gl.domElement.style.cursor = 'grab';
      if (g.moved) live.current.onCommit();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }); // re-bound each render so it always sees the current camera/size

  // ---------- camera ----------
  const target = useMemo(() => box.getCenter(new THREE.Vector3()).add(new THREE.Vector3(0, -0.01, 0)), [box]);
  const viewFor = (name, aspect = size.width / Math.max(1, size.height)) => {
    const dir = new THREE.Vector3(...(VIEW_DIRS[name] || VIEW_DIRS.front)).normalize();
    const tanHalf = Math.tan(((camera.fov / 2) * Math.PI) / 180);
    const halfW = (name === 'left' || name === 'right' ? (box.max.z - box.min.z) / 2 + 0.06 : (box.max.x - box.min.x) / 2) + 0.04;
    const halfH = (box.max.y - box.min.y) / 2 + 0.07;
    const dist = Math.max(halfW / (tanHalf * aspect), halfH / tanHalf) * (compact ? 1.04 : 1.1);
    return [target.clone().addScaledVector(dir, dist), target.clone()];
  };
  const flyTo = useRef(null);
  useEffect(() => {
    if (!view) return;
    const [pos, tgt] = viewFor(view.name);
    if (view.n === 0) { camera.position.copy(pos); controls.current?.target.copy(tgt); controls.current?.update(); return; }
    flyTo.current = { pos, target: tgt }; invalidate();
  }, [view, tee]); // eslint-disable-line react-hooks/exhaustive-deps
  // Re-frame when the canvas changes size (card ↔ large view), keeping the direction the user chose.
  const lastSize = useRef(null);
  useEffect(() => {
    const key = `${size.width}x${size.height}`;
    if (lastSize.current && lastSize.current !== key && controls.current) {
      const d = camera.position.clone().sub(controls.current.target).normalize();
      const [pos] = viewFor('front');
      const dist = pos.distanceTo(target);
      flyTo.current = { pos: target.clone().addScaledVector(d, dist), target: target.clone() }; invalidate();
    }
    lastSize.current = key;
  }, [size.width, size.height]); // eslint-disable-line react-hooks/exhaustive-deps
  // The key light stays above and to the right of the camera, so every side of the shirt is lit like the front.
  const camDir = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const L = keyLight.current;
    if (!L) return;
    camDir.copy(camera.position).sub(target).setY(0);
    if (camDir.lengthSq() < 1e-6) camDir.set(0, 0, 1);
    camDir.normalize();
    const ang = Math.atan2(camDir.x, camDir.z) + 0.6;
    L.position.set(target.x + Math.sin(ang) * 3, 3.1, target.z + Math.cos(ang) * 3);
    L.target.position.copy(target); L.target.updateMatrixWorld();
  });
  useFrame((_, dt) => {
    const f = flyTo.current; const c = controls.current;
    if (!f || !c) return;
    const k = 1 - Math.exp(-dt * 7);
    camera.position.lerp(f.pos, k);
    c.target.lerp(f.target, k);
    c.update();
    if (camera.position.distanceTo(f.pos) < 0.002 && c.target.distanceTo(f.target) < 0.002) flyTo.current = null;
    else invalidate();
  });

  // ---------- API for the page ----------
  useEffect(() => {
    apiRef.current = {
      /** Square image of the shirt from a view, without the selection outline. */
      capture(viewName, px = 900) {
        const c = controls.current;
        const savedPos = camera.position.clone(); const savedTarget = c.target.clone();
        const pr = gl.getPixelRatio(); const sz = gl.getSize(new THREE.Vector2());
        paint(null);
        gl.setPixelRatio(1); gl.setSize(px, px, false);
        camera.aspect = 1; camera.updateProjectionMatrix();
        const [pos, tgt] = viewFor(viewName, 1);
        camera.position.copy(pos); c.target.copy(tgt); c.update(); camera.updateMatrixWorld();
        gl.render(scene, camera);
        const url = gl.domElement.toDataURL('image/png');
        gl.setPixelRatio(pr); gl.setSize(sz.x, sz.y, false);
        camera.aspect = sz.x / Math.max(1, sz.y); camera.updateProjectionMatrix();
        camera.position.copy(savedPos); c.target.copy(savedTarget); c.update();
        dirty.current = true;
        invalidate();
        return url;
      },
      zoom(f) {
        const c = controls.current;
        const pos = c.target.clone().addScaledVector(camera.position.clone().sub(c.target), f);
        const d = pos.distanceTo(c.target);
        if (d >= c.minDistance && d <= c.maxDistance) { flyTo.current = { pos, target: c.target.clone() }; invalidate(); }
      },
      /** Piece and point (mm) on the shirt under a screen point (for drops), or null. */
      pick(clientX, clientY) {
        const r = gl.domElement.getBoundingClientRect();
        const at = pieceAt(clientX - r.left, clientY - r.top);
        return at && insidePanel(pat.panels[at.zone], at.x, at.y) ? at : null;
      },
    };
  });

  return (
    <>
      <color attach="background" args={['#eceef1']} />
      <hemisphereLight args={['#ffffff', '#c9ccd3', 0.32]} />
      <directionalLight ref={keyLight} position={[1.7, 2.7, 2.5]} intensity={2.3} castShadow shadow-mapSize={[2048, 2048]} shadow-radius={5}
        shadow-bias={-0.00015} shadow-normalBias={0.012} shadow-camera-left={-1.1} shadow-camera-right={1.1}
        shadow-camera-top={1.4} shadow-camera-bottom={-0.7} shadow-camera-near={0.5} shadow-camera-far={8} />
      <directionalLight position={[-2.4, 1.2, 1.2]} intensity={0.55} />
      <directionalLight position={[-0.6, 1.6, -2.6]} intensity={0.7} />
      <Environment resolution={256} environmentIntensity={0.5}>
        <Lightformer form="rect" intensity={2} position={[0, 3, 2.2]} scale={[5, 2, 1]} target={[0, 0.4, 0]} />
        <Lightformer form="rect" intensity={1.1} position={[-3, 1.2, 1]} scale={[2, 4, 1]} target={[0, 0.4, 0]} />
        <Lightformer form="rect" intensity={1.1} position={[3, 1.2, -1]} scale={[2, 4, 1]} target={[0, 0.4, 0]} />
        <Lightformer form="rect" intensity={0.8} position={[0, 1.2, -3]} scale={[4, 2, 1]} target={[0, 0.4, 0]} />
      </Environment>

      <group>
        <mesh ref={bodyRef} geometry={tee.shirt} material={shirtMat} castShadow receiveShadow
          onPointerDown={(e) => {
            const p = live.current;
            if (e.button !== 0 || p.preview || !e.uv1) return;
            flyTo.current = null;
            const at = fromAtlasUV(pat, e.uv1.x, e.uv1.y);
            const hit = at && elementOnPiece(p.elements, at.panel, at.x, at.y, p.onFont);
            if (!hit) { p.onSelect(null); return; }
            e.stopPropagation();
            p.onSelect(hit.id);
            drag.current = { id: hit.id, zone: hit.zone, off: { x: hit.x - at.x, y: hit.y - at.y }, start: local(e.nativeEvent), moved: false };
            if (controls.current) controls.current.enabled = false;
            gl.domElement.style.cursor = 'grabbing';
          }}
          onPointerMove={(e) => {
            const p = live.current;
            if (drag.current || p.preview || !e.uv1) return;
            const at = fromAtlasUV(pat, e.uv1.x, e.uv1.y);
            gl.domElement.style.cursor = at && elementOnPiece(p.elements, at.panel, at.x, at.y, p.onFont) ? 'move' : 'grab';
          }}
          onPointerOut={() => { if (!drag.current) gl.domElement.style.cursor = 'grab'; }} />
        {tee.rest && <mesh geometry={tee.rest} material={tee.restMaterial} castShadow receiveShadow raycast={() => null} />}
      </group>

      <mesh rotation-x={-Math.PI / 2} position={[0, floorY, 0]} raycast={() => null} renderOrder={1}>
        <planeGeometry args={[floorTextures().span, floorTextures().span]} />
        <meshBasicMaterial map={floorTextures().grid} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, floorY + 0.0004, 0]} raycast={() => null} renderOrder={2}>
        <planeGeometry args={[(box.max.x - box.min.x + 0.16) * 1.6, 0.75]} />
        <meshBasicMaterial map={floorTextures().blob} transparent depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, floorY + 0.0008, 0]} receiveShadow raycast={() => null} renderOrder={3}>
        <planeGeometry args={[14, 14]} />
        <shadowMaterial opacity={0.16} depthWrite={false} />
      </mesh>
      <OrbitControls ref={controls} makeDefault target={target} enableDamping dampingFactor={0.09}
        minDistance={0.35} maxDistance={4} enablePan={false} autoRotate={autoRotate} autoRotateSpeed={2}
        maxPolarAngle={Math.PI * 0.62} onStart={() => { flyTo.current = null; }} />
    </>
  );
}

export default function TeeScene(props) {
  const [tee, setTee] = useState(null);
  const [error, setError] = useState('');
  const choices = mockupsFor(props.fit);
  const id = (choices.find((m) => m.id === props.mockup) || choices[0]).id;
  useEffect(() => {
    let alive = true;
    setError('');
    loadMockup(id).then((t) => { if (alive) setTee(t); }).catch((e) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [id]);

  return (
    <div className="tee-wrap">
      <Canvas frameloop="demand" shadows={{ type: THREE.PCFShadowMap }} dpr={[1, 2]} camera={{ position: [0, 0.5, 2.6], fov: 30, near: 0.02, far: 40 }}
        gl={{ preserveDrawingBuffer: true, antialias: true, toneMapping: THREE.NeutralToneMapping }}
        onPointerMissed={() => props.onSelect(null)} style={{ cursor: 'grab', touchAction: 'none' }}>
        {tee && <Scene key={tee.id} {...props} tee={tee} />}
      </Canvas>
      {(!tee || tee.id !== id) && !error && <div className="studio-loading over"><div className="spinner" /><span>Loading the 3D T-shirt…</span></div>}
      {error && <div className="studio-loading over"><span>{error}</span></div>}
    </div>
  );
}
