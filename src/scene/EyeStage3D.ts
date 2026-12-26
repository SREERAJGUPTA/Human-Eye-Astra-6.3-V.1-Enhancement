/**
 * Unified Single-Context Three.js Stage (`src/scene/EyeStage3D.ts`).
 *
 * Implements four interactive 3D modes inside ONE shared WebGLRenderer:
 * 1. `globe`    — Intact right eye with polar-mapped hazel iris, live pupil aperture, clearcoat cornea, nasal nerve.
 * 2. `section`  — Superior horizontal cutaway right eye (anterior left, posterior right, nasal up) with live
 *                 Helmholtz accommodation rig (ciliary ring, 32 zonular fibres, morphing biconvex lens, cornea fixed).
 * 3. `exploded` — Eight independently selectable anatomical parts along the optical axis per EXPLODED.md,
 *                 including procedural translucent crystalline lens (replacing opaque 10 lens.png) and procedural
 *                 translucent inner neural retinal cup (replacing misposed 11 retina.png).
 * 4. `retina`   — Microscopic instanced retinal patch (vitreous up -> ganglion -> bipolar -> rods & cones -> RPE),
 *                 supporting Peripheral, Rod-Free Foveola (0 rods!), and Photoreceptor-Free Optic Disc views.
 *                 False-colour emission is strictly OFF until user enables `showRelativeResponse`, restricted
 *                 exclusively to photoreceptor outer-segment meshes with zero full-screen bloom.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import assetsManifest from '../data/assets.json';
import { scheduler } from '../core/loop.js';
import type {
  AnatomyPartId,
  DerivedOpticalSnapshot,
  OculisState,
  RetinaRegion,
  Stage3DMode,
} from '../core/state.js';

export interface RendererStats {
  readonly webglAvailable: boolean;
  readonly rendererString: string;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly geometries: number;
  readonly textures: number;
}

interface CameraPreset {
  readonly pos: [number, number, number];
  readonly target: [number, number, number];
}

const CAMERA_PRESETS: Record<Stage3DMode, CameraPreset> = {
  globe: { pos: [-3.75, 0.42, 2.25], target: [0.08, 0, 0] },
  section: { pos: [0.08, 4.45, 0.08], target: [0.08, 0, 0] },
  exploded: { pos: [-0.85, 0.95, 6.45], target: [0.2, 0, 0] },
  retina: { pos: [0.0, 0.48, 4.35], target: [0.0, -0.08, 0.0] },
};

function assetUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base.replace(/\/$/, '')}/${relPath}`;
}

/** Seeded deterministic PRNG for organic instanced photoreceptor jitter (never an invented regular RGB grid). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Procedural subtle episcleral vascular texture (zero external file overhead). */
function createScleraTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#E8E3DA';
  ctx.fillRect(0, 0, 256, 256);

  const rand = mulberry32(42);
  // Subtle collagen grain
  for (let i = 0; i < 650; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,252,246,0.18)' : 'rgba(180,168,154,0.12)';
    ctx.fillRect(x, y, 2 + rand() * 5, 1);
  }
  // Fine sparse episcleral capillaries
  ctx.strokeStyle = 'rgba(165, 62, 54, 0.24)';
  ctx.lineWidth = 0.8;
  for (let v = 0; v < 14; v++) {
    let x = 30 + rand() * 196;
    let y = rand() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 8; s++) {
      x += (rand() - 0.5) * 24;
      y += (rand() - 0.45) * 20;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Procedural inner retinal vascular arcade + pale nasal optic disc + darker avascular fovea texture. */
function createRetinaInnerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 24, 256, 256, 260);
  grad.addColorStop(0, '#C97A54');
  grad.addColorStop(0.55, '#D48C67');
  grad.addColorStop(1, '#B36647');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle darker avascular macula & fovea slightly temporal from center
  const mac = ctx.createRadialGradient(272, 268, 4, 272, 268, 42);
  mac.addColorStop(0, 'rgba(92, 42, 24, 0.55)');
  mac.addColorStop(0.5, 'rgba(135, 65, 38, 0.25)');
  mac.addColorStop(1, 'rgba(135, 65, 38, 0)');
  ctx.fillStyle = mac;
  ctx.fillRect(220, 216, 110, 110);

  // Pale optic disc nasal (offset from fovea)
  const discX = 186;
  const discY = 236;
  const dg = ctx.createRadialGradient(discX, discY, 4, discX, discY, 22);
  dg.addColorStop(0, '#F6DEC8');
  dg.addColorStop(0.7, '#E8B894');
  dg.addColorStop(1, 'rgba(220, 145, 108, 0)');
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.arc(discX, discY, 24, 0, Math.PI * 2);
  ctx.fill();

  // Superior & inferior temporal vascular arcades avoiding the foveal avascular zone!
  ctx.strokeStyle = 'rgba(148, 36, 28, 0.65)';
  const drawBranch = (pts: [number, number][], width: number) => {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.stroke();
  };
  drawBranch([[discX, discY], [220, 188], [280, 175], [350, 200], [420, 235]], 2.6);
  drawBranch([[discX, discY], [220, 290], [285, 326], [355, 308], [425, 278]], 2.6);
  drawBranch([[280, 175], [310, 130], [360, 105]], 1.4);
  drawBranch([[285, 326], [322, 378], [380, 405]], 1.4);
  drawBranch([[discX, discY], [140, 185], [90, 145]], 1.8);
  drawBranch([[discX, discY], [140, 292], [85, 345]], 1.8);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Procedural annular iris mesh with dynamic inner pupil radius (genuine open hole!). */
function createDynamicIrisGeometry(innerR: number, outerR: number, segs = 64): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const positions = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const theta = (i / segs) * Math.PI * 2;
    const c = Math.cos(theta);
    const s = Math.sin(theta);

    // Inner pupillary rim (vertex 2*i)
    const iPos = i * 2 * 3;
    positions[iPos] = 0.04; // slight anterior conical bulge
    positions[iPos + 1] = innerR * s;
    positions[iPos + 2] = innerR * c;

    // Outer limbal root (vertex 2*i + 1)
    positions[iPos + 3] = 0.0;
    positions[iPos + 4] = outerR * s;
    positions[iPos + 5] = outerR * c;

    // Map cleanly to 01-iris.webp (pupil radius = 0.155, limbus radius = 0.456 of UV [0..1])
    const iUv = i * 2 * 2;
    uvs[iUv] = 0.5 + 0.165 * c;
    uvs[iUv + 1] = 0.5 + 0.165 * s;
    uvs[iUv + 2] = 0.5 + 0.452 * c;
    uvs[iUv + 3] = 0.5 + 0.452 * s;

    if (i < segs) {
      const a = i * 2;
      const b = a + 1;
      const d = a + 2;
      const e = a + 3;
      indices.push(a, b, d, b, e, d);
    }
  }

  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export class EyeStage3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls | null = null;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  private webglAvailable = false;
  private paused = false;
  private rendererString = 'unavailable';
  private visible = true;
  private dirty = true;
  private cameraAnimating = false;
  private targetCamPos = new THREE.Vector3(...CAMERA_PRESETS.globe.pos);
  private targetCamLook = new THREE.Vector3(...CAMERA_PRESETS.globe.target);

  // Damped physiological parameters (smoothly animated in normal motion, snapped in reducedMotion)
  private currentPupilR = 0.22;
  private targetPupilR = 0.22;
  private currentAccommNorm = 0;
  private targetAccommNorm = 0;
  private currentExplode = 0;
  private targetExplode = 0;
  private currentLensExtra = 0;
  private targetLensExtra = 0;
  private currentMode: Stage3DMode = 'globe';
  private currentRetinaRegion: RetinaRegion = 'peripheral';

  // Scene sub-groups
  private eyeGroup = new THREE.Group();
  private retinaGroup = new THREE.Group();

  // Named pickable part meshes/groups for intact, section & exploded views
  private partGroups = new Map<AnatomyPartId, THREE.Group>();
  private pickableMeshes: Array<{ mesh: THREE.Object3D; part: AnatomyPartId }> = [];
  private partMaterials = new Map<AnatomyPartId, THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial>();

  // Dynamic rig references
  private irisMesh: THREE.Mesh | null = null;
  private lensMesh: THREE.Mesh | null = null;
  private ciliaryRingMesh: THREE.Mesh | null = null;
  private zonuleLines: THREE.LineSegments | null = null;
  private zonulePosAttr: THREE.BufferAttribute | null = null;
  private scleraIntactMesh: THREE.Mesh | null = null;
  private pupilDarkBackdrop: THREE.Mesh | null = null;
  private sectionClipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0.002);
  private choroidCutMesh: THREE.Mesh | null = null;
  private retinaCutMesh: THREE.Mesh | null = null;
  private cutCapGroup = new THREE.Group();

  // Instanced retinal section meshes (localized emission on outer segments ONLY!)
  private rodOuterMesh: THREE.InstancedMesh | null = null;
  private coneLOuterMesh: THREE.InstancedMesh | null = null;
  private coneMOuterMesh: THREE.InstancedMesh | null = null;
  private coneSOuterMesh: THREE.InstancedMesh | null = null;
  private rodOuterMat: THREE.MeshStandardMaterial | null = null;
  private coneLOuterMat: THREE.MeshStandardMaterial | null = null;
  private coneMOuterMat: THREE.MeshStandardMaterial | null = null;
  private coneSOuterMat: THREE.MeshStandardMaterial | null = null;
  private retinaFoveolaNoteMesh: THREE.Group | null = null;
  private retinaDiscNerveMesh: THREE.Group | null = null;

  private textures: THREE.Texture[] = [];
  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;
  private unregisterLoop: (() => void) | null = null;
  private onSelectPart: ((part: AnatomyPartId) => void) | null = null;
  private onFallbackNotice: ((reason: string) => void) | null = null;

  constructor(
    container: HTMLElement,
    opts?: {
      onSelectPart?: (part: AnatomyPartId) => void;
      onFallbackNotice?: (reason: string) => void;
    },
  ) {
    this.container = container;
    this.onSelectPart = opts?.onSelectPart ?? null;
    this.onFallbackNotice = opts?.onFallbackNotice ?? null;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf8f5ef);

    const rect = container.getBoundingClientRect();
    const aspect = Math.max(0.5, (rect.width || 800) / Math.max(1, rect.height || 520));
    this.camera = new THREE.PerspectiveCamera(34, aspect, 0.1, 40);
    this.camera.position.set(...CAMERA_PRESETS.globe.pos);

    this.initRenderer();
    if (this.webglAvailable && this.renderer) {
      this.setupLighting();
      this.buildEyeAssembly();
      this.buildRetinalSection();
      this.scene.add(this.eyeGroup);
      this.scene.add(this.retinaGroup);
      this.retinaGroup.visible = false;
      this.setupInteraction();
      this.setupObservers();
      this.unregisterLoop = scheduler.register({
        id: 'three-eye-stage',
        isActive: () => !this.paused && this.visible && (this.dirty || this.cameraAnimating || this.needsDamping()),
        tick: (dt) => this.tick(dt),
      });
    }
  }

  private initRenderer(): void {
    try {
      const canvas = document.createElement('canvas');
      canvas.className = 'stage3d-canvas';
      canvas.setAttribute('aria-label', 'Interactive 3D anatomical right eye stage');
      const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.04;
      // Keep a permanent 1-plane clipping array so Three.js NEVER recompiles shaders when toggling Superior Section!
      this.sectionClipPlane.constant = 100.0;
      renderer.clippingPlanes = [this.sectionClipPlane];
      renderer.setPixelRatio(scheduler.getDprCap());
      const rect = this.container.getBoundingClientRect();
      renderer.setSize(Math.max(240, rect.width || 800), Math.max(240, rect.height || 520), false);

      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      this.rendererString = dbg
        ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
        : String(gl.getParameter(gl.RENDERER));

      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.webglAvailable = false;
        this.onFallbackNotice?.('WebGL context lost; switched to 2D anatomical fallback.');
      });
      canvas.addEventListener('webglcontextrestored', () => {
        this.webglAvailable = true;
        this.onFallbackNotice?.('');
        this.dirty = true;
        scheduler.wake();
      });

      this.container.appendChild(canvas);
      this.renderer = renderer;
      this.webglAvailable = true;
    } catch {
      this.webglAvailable = false;
      this.onFallbackNotice?.('WebGL unavailable; displaying cleaned 2D cutaway and Canvas rays.');
    }
  }

  private setupLighting(): void {
    if (!this.renderer) return;
    // Bake studio IBL once and immediately dispose RoomEnvironment + PMREMGenerator (Auris memory optimization!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = new RoomEnvironment();
    const envTex = pmrem.fromScene(env, 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.42;
    env.dispose();
    pmrem.dispose();

    // Restrained upper-left softbox key + narrow neutral edge light (Oculis-Blueprint.md §03)
    const key = new THREE.DirectionalLight(0xfff6ea, 1.85);
    key.position.set(-3.2, 4.0, 2.8);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0xd2dff0, 0.72);
    rim.position.set(3.5, 1.2, -2.5);
    this.scene.add(rim);

    const fill = new THREE.HemisphereLight(0xfaf5ec, 0x161920, 0.35);
    this.scene.add(fill);
  }

  private registerPart(part: AnatomyPartId, group: THREE.Group, mat?: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial): void {
    this.partGroups.set(part, group);
    this.eyeGroup.add(group);
    if (mat) this.partMaterials.set(part, mat);
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        this.pickableMeshes.push({ mesh: obj, part });
      }
    });
  }

  private buildEyeAssembly(): void {
    const texLoader = new THREE.TextureLoader();
    const irisTexPath = assetsManifest.assets.iris.derivatives['800'].path;
    const irisTex = texLoader.load(assetUrl(irisTexPath), () => {
      this.dirty = true;
      scheduler.wake();
    });
    irisTex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(irisTex);

    const scleraTex = createScleraTexture();
    const retinaTex = createRetinaInnerTexture();
    this.textures.push(scleraTex, retinaTex);

    const R = 1.0; // 1.0 unit ≈ 12 mm globe radius

    // 1. CORNEA (anterior left at -X, single-pass translucent clearcoat glass — never two-pass transmission!)
    const corneaGrp = new THREE.Group();
    const corneaGeom = new THREE.SphereGeometry(0.62, 44, 28, 0, Math.PI * 2, 0, Math.PI * 0.42);
    corneaGeom.rotateZ(Math.PI / 2); // dome apex pointing -X (anterior LEFT)
    const corneaMat = new THREE.MeshPhysicalMaterial({
      color: 0xdcebf7,
      roughness: 0.06,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      sheen: 0.35,
      sheenColor: new THREE.Color(0xfaf5ec),
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const corneaMesh = new THREE.Mesh(corneaGeom, corneaMat);
    corneaMesh.position.set(-0.56, 0, 0);
    corneaGrp.add(corneaMesh);
    this.registerPart('cornea', corneaGrp, corneaMat);

    // 2. IRIS (annular diaphragm with real open pupil hole, textured with cleaned 01-iris.webp)
    const irisGrp = new THREE.Group();
    const irisMat = new THREE.MeshStandardMaterial({
      map: irisTex,
      roughness: 0.52,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    this.irisMesh = new THREE.Mesh(createDynamicIrisGeometry(0.20, 0.56, 64), irisMat);
    this.irisMesh.position.set(-0.80, 0, 0);
    irisGrp.add(this.irisMesh);
    this.registerPart('iris', irisGrp, irisMat);

    // 3. CILIARY BODY & 32 ZONULAR FIBRES (accommodation support)
    const ciliaryGrp = new THREE.Group();
    const ciliaryGeom = new THREE.TorusGeometry(0.61, 0.075, 16, 48);
    ciliaryGeom.rotateY(Math.PI / 2);
    const ciliaryMat = new THREE.MeshStandardMaterial({
      color: 0x7c3e2f,
      roughness: 0.65,
      metalness: 0.05,
    });
    this.ciliaryRingMesh = new THREE.Mesh(ciliaryGeom, ciliaryMat);
    this.ciliaryRingMesh.position.set(-0.56, 0, 0);
    ciliaryGrp.add(this.ciliaryRingMesh);

    const zonuleCount = 32;
    const zPos = new Float32Array(zonuleCount * 2 * 3);
    const zGeom = new THREE.BufferGeometry();
    this.zonulePosAttr = new THREE.BufferAttribute(zPos, 3);
    zGeom.setAttribute('position', this.zonulePosAttr);
    const zMat = new THREE.LineBasicMaterial({
      color: 0xe6dccb,
      transparent: true,
      opacity: 0.58,
    });
    this.zonuleLines = new THREE.LineSegments(zGeom, zMat);
    ciliaryGrp.add(this.zonuleLines);
    this.registerPart('ciliary', ciliaryGrp, ciliaryMat);

    // 4. CRYSTALLINE LENS (procedural single-pass translucent asymmetric biconvex mesh — replaces opaque 10 lens.png!)
    const lensGrp = new THREE.Group();
    const lensGeom = new THREE.SphereGeometry(0.42, 40, 28);
    lensGeom.scale(0.42, 1.0, 1.0); // flatter biconvex relaxed profile along X axis
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0xeef5fa,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      sheen: 0.55,
      sheenColor: new THREE.Color(0xdbeaf8),
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    });
    this.lensMesh = new THREE.Mesh(lensGeom, lensMat);
    this.lensMesh.position.set(-0.56, 0, 0);
    lensGrp.add(this.lensMesh);
    this.registerPart('lens', lensGrp, lensMat);

    // 5. INNER NEURAL RETINA CUP (procedural translucent peach cup with inner vessels, nasal disc & temporal fovea — replaces failed 11 retina.png!)
    const retinaGrp = new THREE.Group();
    const retMat = new THREE.MeshStandardMaterial({
      map: retinaTex,
      roughness: 0.55,
      metalness: 0.02,
      transparent: true,
      opacity: 0.90,
      side: THREE.DoubleSide,
    });
    // Hemisphere open anteriorly toward -X (phi rotated so concavity faces left!)
    const retCupGeom = new THREE.SphereGeometry(R * 0.88, 44, 28, 0, Math.PI * 2, 0, Math.PI * 0.68);
    retCupGeom.rotateZ(-Math.PI / 2); // apex at +X (posterior right), open toward -X (anterior left)
    this.retinaCutMesh = new THREE.Mesh(retCupGeom, retMat);
    retinaGrp.add(this.retinaCutMesh);
    this.registerPart('retina', retinaGrp, retMat);

    // 6. MIDDLE VASCULAR CHOROID CUP (dark russet vascular coat)
    const choroidGrp = new THREE.Group();
    const choMat = new THREE.MeshStandardMaterial({
      color: 0x5c2b1e,
      roughness: 0.72,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const choGeom = new THREE.SphereGeometry(R * 0.935, 44, 28, 0, Math.PI * 2, 0, Math.PI * 0.72);
    choGeom.rotateZ(-Math.PI / 2);
    this.choroidCutMesh = new THREE.Mesh(choGeom, choMat);
    choroidGrp.add(this.choroidCutMesh);
    this.registerPart('choroid', choroidGrp, choMat);

    // 7. OUTER FIBROUS SCLERA (hollow shell cleanly sliced at y <= 0 by sectionClipPlane in Superior Section mode)
    const scleraGrp = new THREE.Group();
    const sclMat = new THREE.MeshStandardMaterial({
      map: scleraTex,
      roughness: 0.42,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const sclFullGeom = new THREE.SphereGeometry(R, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.81);
    sclFullGeom.rotateZ(-Math.PI / 2);
    this.scleraIntactMesh = new THREE.Mesh(sclFullGeom, sclMat);
    scleraGrp.add(this.scleraIntactMesh);

    // Light-absorbing dark pupil cavity backdrop visible strictly in intact globe mode (simulates dark choroidal absorption behind open pupil)
    const backdropGeom = new THREE.CircleGeometry(0.46, 36);
    backdropGeom.rotateY(-Math.PI / 2);
    this.pupilDarkBackdrop = new THREE.Mesh(
      backdropGeom,
      new THREE.MeshBasicMaterial({ color: 0x040305, side: THREE.DoubleSide }),
    );
    this.pupilDarkBackdrop.position.set(-0.74, 0, 0);
    this.eyeGroup.add(this.pupilDarkBackdrop);

    // Clean cut-rim rings visible in section mode at y = 0.001 (inner peach retina, middle russet choroid, outer ivory sclera)
    const rimScl = new THREE.Mesh(
      new THREE.RingGeometry(R * 0.935, R * 1.005, 56, 1, -Math.PI * 0.68, Math.PI * 1.36),
      new THREE.MeshBasicMaterial({ color: 0xe6e0d6, side: THREE.DoubleSide }),
    );
    rimScl.rotation.x = -Math.PI / 2;
    rimScl.position.y = 0.001;
    const rimCho = new THREE.Mesh(
      new THREE.RingGeometry(R * 0.88, R * 0.935, 56, 1, -Math.PI * 0.66, Math.PI * 1.32),
      new THREE.MeshBasicMaterial({ color: 0x6f3122, side: THREE.DoubleSide }),
    );
    rimCho.rotation.x = -Math.PI / 2;
    rimCho.position.y = 0.001;
    const rimRet = new THREE.Mesh(
      new THREE.RingGeometry(R * 0.855, R * 0.88, 56, 1, -Math.PI * 0.62, Math.PI * 1.24),
      new THREE.MeshBasicMaterial({ color: 0xd9875d, side: THREE.DoubleSide }),
    );
    rimRet.rotation.x = -Math.PI / 2;
    rimRet.position.y = 0.001;
    this.cutCapGroup.add(rimScl, rimCho, rimRet);
    this.cutCapGroup.visible = false;
    scleraGrp.add(this.cutCapGroup);
    this.registerPart('sclera', scleraGrp, sclMat);

    // 8. OPTIC NERVE (exits ~15 deg NASAL = -Z in superior view so nasal sits UP on screen when camera looks from +Y!)
    // Verify orientation: camera at (0, +3.65, 0) looking at (0,0,0) with up=(0,0,-1) or default up=(0,1,0):
    // When camera is at (0, 3.65, 0.08) looking at (0, 0, 0), +Y is toward viewer, -X is LEFT (anterior), +X is RIGHT (posterior), -Z is UP on screen (NASAL)!
    const nerveGrp = new THREE.Group();
    const nerveMat = new THREE.MeshStandardMaterial({
      color: 0xdccbb4,
      roughness: 0.56,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const nerveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.95, 0.0, -0.25),
      new THREE.Vector3(1.24, 0.0, -0.33),
      new THREE.Vector3(1.56, 0.0, -0.44),
    ]);
    const nerveGeom = new THREE.TubeGeometry(nerveCurve, 16, 0.145, 16, false);
    const nerveMesh = new THREE.Mesh(nerveGeom, nerveMat);
    nerveGrp.add(nerveMesh);

    // Optic disc marker pad on inner nasal retina
    const discPad = new THREE.Mesh(
      new THREE.CircleGeometry(0.11, 24),
      new THREE.MeshBasicMaterial({ color: 0xf0d6b8, side: THREE.DoubleSide }),
    );
    discPad.position.set(0.84, 0.0, -0.23);
    discPad.lookAt(0, 0, 0);
    nerveGrp.add(discPad);
    this.registerPart('opticNerve', nerveGrp, nerveMat);

    this.updateZonules(0);
  }

  private buildRetinalSection(): void {
    // Microscopic retinal slab: Vitreous UP (+Y), RPE & Choroid DOWN (-Y)
    // Layer 0 (bottom): Vascular choroid & dark brown RPE base
    const choroidBase = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.14, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x4b1f16, roughness: 0.78 }),
    );
    choroidBase.position.set(0, -0.78, 0);
    this.retinaGroup.add(choroidBase);

    const rpeLayer = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.12, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x2c1c15, roughness: 0.72 }),
    );
    rpeLayer.position.set(0, -0.65, 0);
    this.retinaGroup.add(rpeLayer);

    // Translucent inner neural layers (bipolar & ganglion cell somas facing vitreous at top)
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0xc2b29c,
      roughness: 0.65,
      transparent: true,
      opacity: 0.42,
    });
    const innerSlab = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.46, 1.46), innerMat);
    innerSlab.position.set(0, 0.42, 0);
    this.retinaGroup.add(innerSlab);

    // Instanced bipolar & ganglion cell bodies (non-emissive biological beige-ivory)
    const somaGeom = new THREE.SphereGeometry(0.068, 12, 10);
    const somaMat = new THREE.MeshStandardMaterial({ color: 0xd2c4af, roughness: 0.62 });
    const somas = new THREE.InstancedMesh(somaGeom, somaMat, 54);
    const dummy = new THREE.Object3D();
    const rand = mulberry32(101);
    for (let i = 0; i < 54; i++) {
      const layer = i < 20 ? 0.56 : 0.25;
      dummy.position.set((rand() - 0.5) * 2.85, layer + (rand() - 0.5) * 0.08, (rand() - 0.5) * 1.18);
      const s = 0.75 + rand() * 0.45;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      somas.setMatrixAt(i, dummy.matrix);
    }
    somas.instanceMatrix.needsUpdate = true;
    this.retinaGroup.add(somas);

    // Photoreceptor outer segments pointing DOWN into RPE — InstancedMesh by receptor class!
    // Unlit biological beige-grey at rest; localized emissive mask activates ONLY on user toggle!
    const rodGeom = new THREE.CylinderGeometry(0.028, 0.03, 0.58, 8);
    const coneGeom = new THREE.ConeGeometry(0.062, 0.48, 10);
    coneGeom.rotateX(Math.PI); // tapered tip points DOWN into RPE!

    this.rodOuterMat = new THREE.MeshStandardMaterial({ color: 0xbdb4a6, roughness: 0.55, emissive: 0x000000, emissiveIntensity: 0 });
    this.coneLOuterMat = new THREE.MeshStandardMaterial({ color: 0xc9b8a0, roughness: 0.52, emissive: 0x000000, emissiveIntensity: 0 });
    this.coneMOuterMat = new THREE.MeshStandardMaterial({ color: 0xc1baa6, roughness: 0.52, emissive: 0x000000, emissiveIntensity: 0 });
    this.coneSOuterMat = new THREE.MeshStandardMaterial({ color: 0xbcb5ae, roughness: 0.52, emissive: 0x000000, emissiveIntensity: 0 });

    this.rodOuterMesh = new THREE.InstancedMesh(rodGeom, this.rodOuterMat, 140);
    this.coneLOuterMesh = new THREE.InstancedMesh(coneGeom, this.coneLOuterMat, 48);
    this.coneMOuterMesh = new THREE.InstancedMesh(coneGeom, this.coneMOuterMat, 36);
    this.coneSOuterMesh = new THREE.InstancedMesh(coneGeom, this.coneSOuterMat, 14);

    this.retinaGroup.add(
      this.rodOuterMesh,
      this.coneLOuterMesh,
      this.coneMOuterMesh,
      this.coneSOuterMesh,
    );

    // Optic disc converging axon bundle group (visible ONLY in 'disc' view, zero photoreceptors!)
    this.retinaDiscNerveMesh = new THREE.Group();
    const axonMat = new THREE.MeshStandardMaterial({ color: 0xd8c6a8, roughness: 0.58 });
    for (let i = 0; i < 12; i++) {
      const x0 = -1.35 + (i / 11) * 2.7;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x0, 0.62, ((i % 3) - 1) * 0.32),
        new THREE.Vector3(x0 * 0.35, 0.25, ((i % 3) - 1) * 0.14),
        new THREE.Vector3(x0 * 0.12, -0.75, ((i % 3) - 1) * 0.08),
      ]);
      this.retinaDiscNerveMesh.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.032, 8, false), axonMat));
    }
    this.retinaDiscNerveMesh.visible = false;
    this.retinaGroup.add(this.retinaDiscNerveMesh);

    this.retinaFoveolaNoteMesh = new THREE.Group();
    this.retinaGroup.add(this.retinaFoveolaNoteMesh);

    this.layoutRetinaRegion('peripheral');
  }

  private layoutRetinaRegion(region: RetinaRegion): void {
    this.currentRetinaRegion = region;
    if (!this.rodOuterMesh || !this.coneLOuterMesh || !this.coneMOuterMesh || !this.coneSOuterMesh) return;

    const dummy = new THREE.Object3D();
    const rand = mulberry32(region === 'foveola' ? 777 : 202);

    if (region === 'disc') {
      // Optic disc has STRICTLY ZERO photoreceptors!
      this.rodOuterMesh.visible = false;
      this.coneLOuterMesh.visible = false;
      this.coneMOuterMesh.visible = false;
      this.coneSOuterMesh.visible = false;
      if (this.retinaDiscNerveMesh) this.retinaDiscNerveMesh.visible = true;
      return;
    }

    if (this.retinaDiscNerveMesh) this.retinaDiscNerveMesh.visible = false;

    if (region === 'foveola') {
      // Rod-free central foveola (0.350 mm): STRICTLY ZERO RODS, densely packed slender cones!
      this.rodOuterMesh.visible = false;
      this.coneLOuterMesh.visible = true;
      this.coneMOuterMesh.visible = true;
      this.coneSOuterMesh.visible = true;
      const placeCones = (mesh: THREE.InstancedMesh, count: number, zSpread: number) => {
        mesh.count = count;
        for (let i = 0; i < count; i++) {
          dummy.position.set((rand() - 0.5) * 2.5, -0.26, (rand() - 0.5) * zSpread);
          dummy.scale.set(0.72, 1.18, 0.72);
          dummy.rotation.set(0, rand() * Math.PI, 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      };
      placeCones(this.coneLOuterMesh, 48, 1.15);
      placeCones(this.coneMOuterMesh, 36, 1.15);
      // Central foveola is nearly tritanopic (very sparse S cones only near edge)
      placeCones(this.coneSOuterMesh, 4, 1.2);
      return;
    }

    // Peripheral extrafoveal patch: crowded elongated rods interspersed with fewer L, M, S cones (organic jitter!)
    this.rodOuterMesh.visible = true;
    this.coneLOuterMesh.visible = true;
    this.coneMOuterMesh.visible = true;
    this.coneSOuterMesh.visible = true;

    this.rodOuterMesh.count = 140;
    for (let i = 0; i < 140; i++) {
      dummy.position.set((rand() - 0.5) * 2.85, -0.28, (rand() - 0.5) * 1.24);
      dummy.scale.set(1, 0.94 + rand() * 0.12, 1);
      dummy.rotation.set((rand() - 0.5) * 0.04, 0, (rand() - 0.5) * 0.04);
      dummy.updateMatrix();
      this.rodOuterMesh.setMatrixAt(i, dummy.matrix);
    }
    this.rodOuterMesh.instanceMatrix.needsUpdate = true;

    const placeSparseCones = (mesh: THREE.InstancedMesh, count: number) => {
      mesh.count = count;
      for (let i = 0; i < count; i++) {
        dummy.position.set((rand() - 0.5) * 2.75, -0.26, (rand() - 0.5) * 1.16);
        dummy.scale.set(1.05, 1.0, 1.05);
        dummy.rotation.set(0, rand() * Math.PI, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    placeSparseCones(this.coneLOuterMesh, 18);
    placeSparseCones(this.coneMOuterMesh, 14);
    placeSparseCones(this.coneSOuterMesh, 8);
  }

  private updateZonules(accommNorm: number): void {
    if (!this.zonulePosAttr) return;
    const arr = this.zonulePosAttr.array as Float32Array;
    const count = 32;
    const rCiliary = 0.58 - accommNorm * 0.045; // ciliary ring contracts inward at near!
    const rLensEq = 0.42 - accommNorm * 0.025; // lens equator narrows slightly as axial thickness rounds
    const xBase = -0.56;

    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const o = i * 6;
      arr[o] = xBase;
      arr[o + 1] = rCiliary * s;
      arr[o + 2] = rCiliary * c;
      arr[o + 3] = xBase + (i % 2 === 0 ? -0.025 : 0.025);
      arr[o + 4] = rLensEq * s;
      arr[o + 5] = rLensEq * c;
    }
    this.zonulePosAttr.needsUpdate = true;
  }

  private setupInteraction(): void {
    if (!this.renderer) return;
    const dom = this.renderer.domElement;
    this.controls = new OrbitControls(this.camera, dom);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 8.0;

    // Camera presets yield IMMEDIATELY to manual orbit drag or wheel!
    this.controls.addEventListener('start', () => {
      this.cameraAnimating = false;
      this.dirty = true;
      scheduler.wake();
    });
    this.controls.addEventListener('change', () => {
      this.dirty = true;
      scheduler.wake();
    });

    // Click picking on the 8 anatomical components
    let downX = 0;
    let downY = 0;
    dom.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });
    dom.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      if (this.currentMode === 'retina') return;
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const meshes = this.pickableMeshes.map((p) => p.mesh);
      const hits = this.raycaster.intersectObjects(meshes, false);
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        const found = this.pickableMeshes.find((p) => p.mesh === hitObj);
        if (found) {
          this.onSelectPart?.(found.part);
        }
      }
    });
  }

  private setupObservers(): void {
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        this.visible = entries[0]?.isIntersecting ?? true;
        if (this.visible) {
          this.dirty = true;
          scheduler.wake();
        }
      },
      { threshold: 0.02 },
    );
    this.intersectionObserver.observe(this.container);
  }

  handleResize(): void {
    if (!this.renderer) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(220, Math.round(rect.height));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(scheduler.getDprCap());
    this.renderer.setSize(w, h, false);
    this.dirty = true;
    scheduler.wake();
  }

  syncState(state: OculisState, snapshot: DerivedOpticalSnapshot): void {
    if (!this.webglAvailable) return;

    // Mode switch & camera preset
    if (state.stage3DMode !== this.currentMode) {
      this.currentMode = state.stage3DMode;
      const preset = CAMERA_PRESETS[this.currentMode];
      this.targetCamPos.set(...preset.pos);
      this.targetCamLook.set(...preset.target);
      if (state.reducedMotion || state.screenshotMode) {
        this.camera.position.copy(this.targetCamPos);
        this.controls?.target.copy(this.targetCamLook);
        this.controls?.update();
        this.cameraAnimating = false;
      } else {
        this.cameraAnimating = true;
      }
    }

    const isRetina = this.currentMode === 'retina';
    this.eyeGroup.visible = !isRetina;
    this.retinaGroup.visible = isRetina;

    // Cutaway vs intact vs exploded visibility (move constant on persistent clipping plane -> ZERO shader recompile!)
    const isSection = this.currentMode === 'section';
    const isExploded = this.currentMode === 'exploded';
    this.sectionClipPlane.constant = isSection ? 0.002 : 100.0;
    this.cutCapGroup.visible = isSection;
    if (this.pupilDarkBackdrop) {
      this.pupilDarkBackdrop.visible = this.currentMode === 'globe';
    }

    // Target physiological rig parameters
    const pupilNorm = (state.pupil_m - 0.002) / (0.007 - 0.002);
    this.targetPupilR = 0.13 + Math.max(0, Math.min(1, pupilNorm)) * 0.24;

    const achievedA = snapshot.coupled.A_lens_achieved_D ?? state.manualA_D;
    this.targetAccommNorm = Math.max(0, Math.min(1, achievedA / 8.0));
    this.targetExplode = isExploded ? Math.max(0.0, state.explodedSeparation) : 0;
    this.targetLensExtra = isExploded && state.lensSchematicallySeparated ? 1 : 0;

    // Highlight selected anatomical part subtly with matte gold tint
    for (const [part, mat] of this.partMaterials.entries()) {
      if ('emissive' in mat) {
        if (state.selectedPart === part) {
          mat.emissive.setHex(0x4a391f);
          mat.emissiveIntensity = 0.65;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      }
    }

    // Retinal region & localized false-colour outer-segment response
    if (state.retinaRegion !== this.currentRetinaRegion) {
      this.layoutRetinaRegion(state.retinaRegion);
    }
    this.updateRetinalEmission(state.showRelativeResponse, snapshot);

    if (state.reducedMotion || state.screenshotMode) {
      this.currentPupilR = this.targetPupilR;
      this.currentAccommNorm = this.targetAccommNorm;
      this.currentExplode = this.targetExplode;
      this.currentLensExtra = this.targetLensExtra;
      this.applyRigTransforms();
    }

    this.dirty = true;
    scheduler.wake();
  }

  private updateRetinalEmission(enabled: boolean, snapshot: DerivedOpticalSnapshot): void {
    if (!this.rodOuterMat || !this.coneLOuterMat || !this.coneMOuterMat || !this.coneSOuterMat) return;
    if (!enabled) {
      this.rodOuterMat.emissive.setHex(0x000000);
      this.rodOuterMat.emissiveIntensity = 0;
      this.coneLOuterMat.emissive.setHex(0x000000);
      this.coneLOuterMat.emissiveIntensity = 0;
      this.coneMOuterMat.emissive.setHex(0x000000);
      this.coneMOuterMat.emissiveIntensity = 0;
      this.coneSOuterMat.emissive.setHex(0x000000);
      this.coneSOuterMat.emissiveIntensity = 0;
      return;
    }

    const r = snapshot.receptor;
    // Restrained legend-code channels strictly on outer segments (amber L, cyan M, violet S, neutral pearl rod).
    // Strictly zero emission when radiant drive is zero; monotonic gamma-lifted display mapping so CIE wavelength differences read clearly.
    const lift = (v: number | null, gain: number) => (v !== null && v > 1e-4 ? Math.pow(v, 0.55) * gain : 0);

    this.coneLOuterMat.emissive.setHex(0xe89b32);
    this.coneLOuterMat.emissiveIntensity = lift(r.L.response, 2.2);

    this.coneMOuterMat.emissive.setHex(0x2ec8c8);
    this.coneMOuterMat.emissiveIntensity = lift(r.M.response, 2.2);

    this.coneSOuterMat.emissive.setHex(0x9a6ef0);
    this.coneSOuterMat.emissiveIntensity = lift(r.S.response, 2.3);

    this.rodOuterMat.emissive.setHex(0xd8e8f8);
    this.rodOuterMat.emissiveIntensity = lift(r.rodProxy.response, 1.85);
  }

  private applyRigTransforms(): void {
    // 1. Live iris pupil opening (rebuild inner ring vertices in place — zero allocation!)
    if (this.irisMesh) {
      const posAttr = this.irisMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const segs = 64;
      for (let i = 0; i <= segs; i++) {
        const theta = (i / segs) * Math.PI * 2;
        const o = i * 2 * 3;
        arr[o + 1] = this.currentPupilR * Math.sin(theta);
        arr[o + 2] = this.currentPupilR * Math.cos(theta);
      }
      posAttr.needsUpdate = true;
    }

    // 2. Live Helmholtz accommodation morph (cornea stays fixed; lens rounds axially while conserving volume!)
    if (this.lensMesh) {
      const a = this.currentAccommNorm;
      const sx = 1.0 + a * 0.28; // axial rounding (thicker along optical axis)
      const sRad = 1 / Math.sqrt(sx); // volume-conserving equatorial contraction!
      this.lensMesh.scale.set(sx, sRad, sRad);
    }
    if (this.ciliaryRingMesh) {
      const sCil = 1.0 - this.currentAccommNorm * 0.065;
      this.ciliaryRingMesh.scale.set(1, sCil, sCil);
    }
    this.updateZonules(this.currentAccommNorm);

    // 3. Exploded axial separation along optical axis (EXPLODED.md exact anatomical order!)
    const t = this.currentExplode;
    const setX = (part: AnatomyPartId, x: number) => {
      const g = this.partGroups.get(part);
      if (g) g.position.x = x;
    };
    setX('cornea', -1.85 * t);
    setX('iris', -1.18 * t);
    setX('ciliary', -0.46 * t);
    // Lens moves together with ciliary body first; separates only when explicit schematic disassembly is enabled!
    setX('lens', -0.46 * t - 0.42 * this.currentLensExtra * t);
    setX('retina', +0.42 * t);
    setX('choroid', +1.12 * t);
    setX('sclera', +1.82 * t);
    setX('opticNerve', +2.38 * t);

    if (this.zonuleLines) {
      this.zonuleLines.visible = this.currentLensExtra < 0.35;
    }
  }

  private needsDamping(): boolean {
    return (
      Math.abs(this.targetPupilR - this.currentPupilR) > 0.0005 ||
      Math.abs(this.targetAccommNorm - this.currentAccommNorm) > 0.0005 ||
      Math.abs(this.targetExplode - this.currentExplode) > 0.0005 ||
      Math.abs(this.targetLensExtra - this.currentLensExtra) > 0.0005
    );
  }

  private tick(dt_s: number): boolean {
    if (!this.renderer || !this.webglAvailable) return false;
    const k = 1 - Math.exp(-dt_s * 11);

    if (this.needsDamping()) {
      this.currentPupilR += (this.targetPupilR - this.currentPupilR) * k;
      this.currentAccommNorm += (this.targetAccommNorm - this.currentAccommNorm) * k;
      this.currentExplode += (this.targetExplode - this.currentExplode) * k;
      this.currentLensExtra += (this.targetLensExtra - this.currentLensExtra) * k;
      this.applyRigTransforms();
      this.dirty = true;
    }

    if (this.cameraAnimating && this.controls) {
      this.camera.position.lerp(this.targetCamPos, k);
      this.controls.target.lerp(this.targetCamLook, k);
      if (
        this.camera.position.distanceTo(this.targetCamPos) < 0.005 &&
        this.controls.target.distanceTo(this.targetCamLook) < 0.005
      ) {
        this.camera.position.copy(this.targetCamPos);
        this.controls.target.copy(this.targetCamLook);
        this.cameraAnimating = false;
      }
      this.controls.update();
      this.dirty = true;
    } else if (this.controls) {
      const moved = this.controls.update();
      if (moved) this.dirty = true;
    }

    if (!this.dirty) return false;
    this.renderer.render(this.scene, this.camera);
    this.dirty = false;
    return true;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) {
      this.dirty = true;
      scheduler.wake();
    }
  }

  simulateContextLoss(): boolean {
    if (!this.renderer) return false;
    const gl = this.renderer.getContext();
    const ext = gl.getExtension('WEBGL_lose_context');
    if (!ext) return false;
    ext.loseContext();
    setTimeout(() => ext.restoreContext(), 150);
    return true;
  }

  getRendererStats(): RendererStats {
    const info = this.renderer?.info;
    return {
      webglAvailable: this.webglAvailable,
      rendererString: this.rendererString,
      drawCalls: info?.render.calls ?? 0,
      triangles: info?.render.triangles ?? 0,
      geometries: info?.memory.geometries ?? 0,
      textures: info?.memory.textures ?? 0,
    };
  }

  dispose(): void {
    this.unregisterLoop?.();
    this.resizeObserver?.disconnect();
    this.intersectionObserver?.disconnect();
    this.controls?.dispose();
    for (const tex of this.textures) tex.dispose();
    this.scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
      else if (m.material) m.material.dispose();
    });
    this.renderer?.dispose();
    this.renderer = null;
  }
}
