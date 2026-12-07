import {useCallback, useEffect, useId, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowUpRight,
  Box,
  Eye,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Ruler,
  Trash2,
} from 'lucide-react';
import type {Solid3DSpec} from '../types/math';
import {buildSolid3D, type BuiltSolid3D} from '../utils/solid3dBuilder';
import {
  SOLID_DEFINITIONS,
  type SemanticAccent,
} from '../utils/solidGeometryMath';
import {
  activateInlineViewport,
  getWebGLProfile,
  isInlineViewportActive,
  releaseInlineViewport,
  subscribeViewportPool,
} from '../utils/webglPool';
import {SolidSvgPreview} from './SolidSvgPreview';

export type CameraPreset = 'iso' | 'front' | 'top' | 'side';

export interface Solid3DViewportProps {
  spec: Solid3DSpec;
  mode?: 'exercise' | 'exam' | 'explorer';
  size?: 'compact' | 'large' | 'hero';
  autoActivate?: boolean;
  onOpenInExplorer?: (spec: Solid3DSpec) => void;
  // Optional controlled state (used by standalone SolidExplorerView)
  xray?: boolean;
  onXrayChange?: (v: boolean) => void;
  showDimensions?: boolean;
  onShowDimensionsChange?: (v: boolean) => void;
  unfold?: number;
  onUnfoldChange?: (v: number) => void;
  isPlayingNet?: boolean;
  onPlayingNetChange?: (v: boolean) => void;
  markedFaces?: number[];
  onMarkedFacesChange?: (next: number[]) => void;
  cameraCommand?: {preset: CameraPreset; seq: number} | null;
  hideInlineToolbar?: boolean;
  className?: string;
}

const ACCENT_LABEL_CLASS: Record<SemanticAccent, string> = {
  indigo: 'text-indigo-math border-indigo-math/30 bg-white/95',
  accent: 'text-accent border-accent/35 bg-white/95',
  emerald: 'text-emerald-ok border-emerald-ok/35 bg-white/95',
  amber: 'text-amber-hint border-amber-hint/35 bg-white/95',
};

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.04,
      size / 2,
      size / 2,
      size * 0.48,
    );
    grad.addColorStop(0, 'rgba(30, 41, 59, 0.16)');
    grad.addColorStop(0.52, 'rgba(30, 41, 59, 0.06)');
    grad.addColorStop(1, 'rgba(30, 41, 59, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function presetDirection(preset: CameraPreset): THREE.Vector3 {
  switch (preset) {
    case 'front':
      return new THREE.Vector3(0, 0.18, 1).normalize();
    case 'top':
      return new THREE.Vector3(0.01, 0.99, 0.12).normalize();
    case 'side':
      return new THREE.Vector3(1, 0.2, 0.02).normalize();
    case 'iso':
    default:
      return new THREE.Vector3(0.72, 0.56, 0.84).normalize();
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function Solid3DViewport({
  spec,
  mode = 'exercise',
  size = 'compact',
  autoActivate = false,
  onOpenInExplorer,
  xray: controlledXray,
  onXrayChange,
  showDimensions: controlledDims,
  onShowDimensionsChange,
  unfold: controlledUnfold,
  onUnfoldChange,
  isPlayingNet: controlledPlaying,
  onPlayingNetChange,
  markedFaces: controlledMarked,
  onMarkedFacesChange,
  cameraCommand,
  hideInlineToolbar = false,
  className = '',
}: Solid3DViewportProps) {
  const uid = useId();
  const profile = useMemo(() => getWebGLProfile(), []);
  const def = SOLID_DEFINITIONS[spec.solid];
  const isPrioritySlot = mode === 'explorer' || mode === 'exam';

  // Internal uncontrolled state fallbacks
  const [innerXray, setInnerXray] = useState(Boolean(spec.initialXray));
  const [innerDims, setInnerDims] = useState(spec.showDimensions ?? true);
  const [innerUnfold, setInnerUnfold] = useState(spec.initialUnfold ?? 0);
  const [innerPlaying, setInnerPlaying] = useState(false);
  const [innerMarked, setInnerMarked] = useState<number[]>([]);
  const [showNetBar, setShowNetBar] = useState((spec.initialUnfold ?? 0) > 0);
  const [contextLost, setContextLost] = useState(false);
  const [poolActive, setPoolActive] = useState<boolean>(() =>
    isPrioritySlot ? true : isInlineViewportActive(uid),
  );

  // Sync uncontrolled state when task spec changes
  const specSignature = useMemo(
    () =>
      JSON.stringify({
        s: spec.solid,
        d: spec.dimensions,
        u: spec.initialUnfold ?? 0,
        x: Boolean(spec.initialXray),
        sd: spec.showDimensions ?? true,
        ug: spec.unitGrid ?? 0,
      }),
    [spec],
  );

  useEffect(() => {
    if (controlledXray === undefined) setInnerXray(Boolean(spec.initialXray));
    if (controlledDims === undefined) setInnerDims(spec.showDimensions ?? true);
    if (controlledUnfold === undefined) setInnerUnfold(spec.initialUnfold ?? 0);
    if (controlledPlaying === undefined) setInnerPlaying(false);
    if (controlledMarked === undefined) setInnerMarked([]);
    setShowNetBar((spec.initialUnfold ?? 0) > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specSignature]);

  const xray = controlledXray ?? innerXray;
  const setXray = useCallback(
    (v: boolean) => {
      if (onXrayChange) onXrayChange(v);
      else setInnerXray(v);
    },
    [onXrayChange],
  );

  const showDimensions = controlledDims ?? innerDims;
  const setShowDimensions = useCallback(
    (v: boolean) => {
      if (onShowDimensionsChange) onShowDimensionsChange(v);
      else setInnerDims(v);
    },
    [onShowDimensionsChange],
  );

  const unfold = controlledUnfold ?? innerUnfold;
  const setUnfold = useCallback(
    (v: number) => {
      if (onUnfoldChange) onUnfoldChange(v);
      else setInnerUnfold(v);
    },
    [onUnfoldChange],
  );

  const isPlayingNet = controlledPlaying ?? innerPlaying;
  const setIsPlayingNet = useCallback(
    (v: boolean) => {
      if (onPlayingNetChange) onPlayingNetChange(v);
      else setInnerPlaying(v);
    },
    [onPlayingNetChange],
  );

  const markedFaces = controlledMarked ?? innerMarked;
  const setMarkedFaces = useCallback(
    (next: number[]) => {
      if (onMarkedFacesChange) onMarkedFacesChange(next);
      else setInnerMarked(next);
    },
    [onMarkedFacesChange],
  );

  // Pool management for inline multi-card lists
  useEffect(() => {
    if (isPrioritySlot) {
      setPoolActive(true);
      return;
    }
    const unsub = subscribeViewportPool(() => {
      setPoolActive(isInlineViewportActive(uid));
    });
    if (autoActivate && profile.supported) {
      activateInlineViewport(uid);
    }
    return () => {
      unsub();
      releaseInlineViewport(uid);
    };
  }, [uid, isPrioritySlot, autoActivate, profile.supported]);

  const isWebGLMounted = profile.supported && poolActive && !contextLost;

  // Refs for Three.js scene
  const stageRef = useRef<HTMLDivElement>(null);
  const dimLayerRef = useRef<HTMLDivElement>(null);
  const faceLayerRef = useRef<HTMLDivElement>(null);

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const builtRef = useRef<BuiltSolid3D | null>(null);
  const shadowMeshRef = useRef<THREE.Mesh | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const frameCameraRef = useRef<(preset: CameraPreset, instant?: boolean) => void>(() => {});

  // Keep latest values accessible inside event handlers without rebuilding WebGL
  const markedRef = useRef<number[]>(markedFaces);
  markedRef.current = markedFaces;
  const setMarkedRef = useRef(setMarkedFaces);
  setMarkedRef.current = setMarkedFaces;
  const unfoldRef = useRef(unfold);
  unfoldRef.current = unfold;
  const setUnfoldRef = useRef(setUnfold);
  setUnfoldRef.current = setUnfold;
  const setPlayingRef = useRef(setIsPlayingNet);
  setPlayingRef.current = setIsPlayingNet;

  // Store projected label metadata only when anchor count/text changes
  const [dimLabelKeys, setDimLabelKeys] = useState<
    {id: string; text: string; accent: SemanticAccent}[]
  >([]);
  const dimNodesRef = useRef<Map<string, HTMLSpanElement>>(new Map());
  const faceNodesRef = useRef<Map<number, HTMLSpanElement>>(new Map());

  const projectLabels = useCallback(() => {
    const camera = cameraRef.current;
    const stage = stageRef.current;
    const built = builtRef.current;
    if (!camera || !stage || !built) return;

    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (w <= 0 || h <= 0) return;

    const tmp = new THREE.Vector3();

    const anchors = built.getDimensionAnchors();
    const activeIds = new Set<string>();
    for (const a of anchors) {
      activeIds.add(a.id);
      const el = dimNodesRef.current.get(a.id);
      if (!el) continue;
      tmp.copy(a.position).project(camera);
      const inFront = tmp.z > -1 && tmp.z < 1;
      const sx = (tmp.x * 0.5 + 0.5) * w;
      const sy = (-tmp.y * 0.5 + 0.5) * h;
      const inBounds = sx > 22 && sx < w - 22 && sy > 16 && sy < h - 16;
      if (inFront && inBounds) {
        el.style.opacity = '1';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      } else {
        el.style.opacity = '0';
      }
    }
    dimNodesRef.current.forEach((el, id) => {
      if (!activeIds.has(id)) el.style.opacity = '0';
    });

    const faceAnchors = built.getFaceLabelAnchors();
    const activeFaces = new Set<number>();
    for (const fa of faceAnchors) {
      activeFaces.add(fa.faceId);
      const el = faceNodesRef.current.get(fa.faceId);
      if (!el) continue;
      tmp.copy(fa.position).project(camera);
      const inFront = tmp.z > -1 && tmp.z < 1;
      const sx = (tmp.x * 0.5 + 0.5) * w;
      const sy = (-tmp.y * 0.5 + 0.5) * h;
      if (inFront && sx > 12 && sx < w - 12 && sy > 12 && sy < h - 12) {
        el.style.opacity = '1';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      } else {
        el.style.opacity = '0';
      }
    }
    faceNodesRef.current.forEach((el, id) => {
      if (!activeFaces.has(id)) el.style.opacity = '0';
    });
  }, []);

  const syncAnchorList = useCallback(() => {
    const built = builtRef.current;
    if (!built) {
      setDimLabelKeys([]);
      return;
    }
    const next = built.getDimensionAnchors().map((a) => ({
      id: a.id,
      text: a.text,
      accent: a.accent,
    }));
    setDimLabelKeys((prev) => {
      if (
        prev.length === next.length &&
        prev.every(
          (p, i) =>
            p.id === next[i].id && p.text === next[i].text && p.accent === next[i].accent,
        )
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  // Main WebGL lifecycle
  useEffect(() => {
    if (!isWebGLMounted) return;
    const container = stageRef.current;
    if (!container) return;

    const width = Math.max(100, container.clientWidth);
    const height = Math.max(100, container.clientHeight);
    const reduced = prefersReducedMotion();
    const isSoft = profile.isSoftware;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoft,
        alpha: true,
        powerPreference: isSoft ? 'low-power' : 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.setPixelRatio(isSoft ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.insertBefore(renderer.domElement, container.firstChild);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Subtle procedural studio environment for crisp optical glass highlights
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envTarget = pmrem.fromScene(envScene, 0.04);
    scene.environment = envTarget.texture;
    envScene.dispose();
    pmrem.dispose();

    // Balanced 3-point warm/cool studio lighting
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0xe7e5e4, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
    keyLight.position.set(5, 8, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0e7ff, 0.75);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    // Subtle architectural drafting grid on y = -0.006
    const grid = new THREE.GridHelper(12, 24, 0xd4d0c5, 0xe9e6de);
    grid.position.y = -0.006;
    const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.72;
      m.depthWrite = false;
    });
    scene.add(grid);

    // Soft radial contact shadow under solid
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(4.2, 4.2);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = -0.003;
    scene.add(shadowMesh);
    shadowMeshRef.current = shadowMesh;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(4.2, 3.2, 4.8);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.enableRotate = true;
    controls.enableDamping = !isSoft && !reduced;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.6;
    controls.maxDistance = 24;
    controls.minPolarAngle = 0.05;
    controls.maxPolarAngle = Math.PI * 0.92; // lets students inspect & click bottom face!
    controlsRef.current = controls;

    // Camera transition state
    let camLerpActive = false;
    const camStartPos = new THREE.Vector3();
    const camEndPos = new THREE.Vector3();
    const tgtStart = new THREE.Vector3();
    const tgtEnd = new THREE.Vector3();
    let camLerpStartTime = 0;
    const camLerpDuration = 340;

    // Coalesced on-demand renderer
    let rafId = 0;
    let disposed = false;

    const renderNow = () => {
      if (disposed) return;
      rafId = 0;

      let needMore = false;
      if (camLerpActive) {
        const elapsed = performance.now() - camLerpStartTime;
        const p = Math.min(1, elapsed / camLerpDuration);
        const eased = 1 - Math.pow(1 - p, 3);
        camera.position.lerpVectors(camStartPos, camEndPos, eased);
        controls.target.lerpVectors(tgtStart, tgtEnd, eased);
        controls.update();
        if (p < 1) needMore = true;
        else camLerpActive = false;
      } else if (controls.enableDamping) {
        if (controls.update()) {
          needMore = true;
        }
      }

      renderer.render(scene, camera);
      projectLabels();

      if (needMore && !disposed) {
        rafId = requestAnimationFrame(renderNow);
      }
    };

    const requestRender = () => {
      if (disposed || rafId !== 0) return;
      rafId = requestAnimationFrame(renderNow);
    };
    requestRenderRef.current = requestRender;

    const frameCamera = (preset: CameraPreset, instant = false) => {
      const built = builtRef.current;
      if (!built) return;
      const {center, radius} = built.getFrameInfo();
      const fovRad = THREE.MathUtils.degToRad(camera.fov);
      const aspect = Math.max(0.5, camera.aspect);
      const fitH = radius / Math.sin(fovRad / 2);
      const fitW = radius / Math.sin(Math.atan(Math.tan(fovRad / 2) * aspect));
      const pad = unfoldRef.current > 0.25 ? 1.24 : 1.18;
      const dist = Math.max(fitH, fitW) * pad;

      const dir = presetDirection(preset);
      // Slightly higher vantage when unfolded so the flat net reads clearly
      if (preset === 'iso' && unfoldRef.current > 0.35) {
        dir.set(0.38, 0.88, 0.56).normalize();
      }
      const nextPos = center.clone().addScaledVector(dir, dist);

      if (shadowMeshRef.current) {
        const s = Math.max(2.2, radius * 2.15);
        shadowMeshRef.current.scale.set(s / 4.2, 1, s / 4.2);
        shadowMeshRef.current.position.set(center.x, -0.003, center.z);
        (shadowMeshRef.current.material as THREE.MeshBasicMaterial).opacity =
          unfoldRef.current > 0.4 ? 0.35 : 0.72;
      }

      if (instant || isSoft || reduced) {
        camLerpActive = false;
        camera.position.copy(nextPos);
        controls.target.copy(center);
        controls.update();
        requestRender();
      } else {
        camStartPos.copy(camera.position);
        camEndPos.copy(nextPos);
        tgtStart.copy(controls.target);
        tgtEnd.copy(center);
        camLerpStartTime = performance.now();
        camLerpActive = true;
        requestRender();
      }
    };
    frameCameraRef.current = frameCamera;

    const handleControlChange = () => {
      requestRender();
    };
    const handleControlStart = () => {
      camLerpActive = false;
    };
    controls.addEventListener('change', handleControlChange);
    controls.addEventListener('start', handleControlStart);

    // Raycaster for hover + click-to-count face selection
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let downTime = 0;
    let lastHoverTime = 0;

    const setPointerFromEvent = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const pickFace = (e: PointerEvent): number | null => {
      const built = builtRef.current;
      if (!built) return null;
      setPointerFromEvent(e);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(built.faceMeshes, false);
      if (hits.length === 0) return null;
      const fid = hits[0].object.userData.faceId;
      return typeof fid === 'number' ? fid : null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      downX = e.clientX;
      downY = e.clientY;
      downTime = performance.now();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const dx = e.clientX - downX;
      const dy = e.clientY - downY;
      const dist = Math.hypot(dx, dy);
      const dt = performance.now() - downTime;
      if (dist < 6 && dt < 420) {
        const fid = pickFace(e);
        if (fid !== null) {
          const prev = markedRef.current;
          const next = prev.includes(fid)
            ? prev.filter((id) => id !== fid)
            : [...prev, fid];
          setMarkedRef.current(next);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.buttons !== 0 || isSoft) return;
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;
      const fid = pickFace(e);
      const built = builtRef.current;
      if (built) {
        built.setHoveredFace(fid);
        renderer.domElement.style.cursor = fid !== null ? 'pointer' : 'grab';
        requestRender();
      }
    };

    const onPointerLeave = () => {
      const built = builtRef.current;
      if (built) {
        built.setHoveredFace(null);
        requestRender();
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    // WebGL context loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // ResizeObserver for responsive canvas
    const ro = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const nw = Math.max(80, Math.floor(entry.contentRect.width));
        const nh = Math.max(80, Math.floor(entry.contentRect.height));
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
        requestRender();
      }
    });
    ro.observe(container);

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('change', handleControlChange);
      controls.removeEventListener('start', handleControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      if (builtRef.current) {
        scene.remove(builtRef.current.root);
        builtRef.current.dispose();
        builtRef.current = null;
      }
      grid.geometry.dispose();
      gridMats.forEach((m) => m.dispose());
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      shadowMeshRef.current = null;
    };
  }, [isWebGLMounted, profile.isSoftware, projectLabels]);

  // Build / rebuild 3D solid whenever spec (solid kind or dimensions) changes
  const prevSolidKindRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isWebGLMounted) return;
    const scene = sceneRef.current;
    if (!scene) return;

    if (builtRef.current) {
      scene.remove(builtRef.current.root);
      builtRef.current.dispose();
      builtRef.current = null;
    }

    const built = buildSolid3D(spec, {
      isSoftware: profile.isSoftware,
      responsiveExplorerScale: mode === 'explorer',
    });
    built.setUnfold(unfoldRef.current);
    built.setXray(xray);
    built.setShowDimensions(showDimensions);
    built.setMarkedFaces(markedRef.current);
    scene.add(built.root);
    builtRef.current = built;

    const kindChanged = prevSolidKindRef.current !== spec.solid;
    prevSolidKindRef.current = spec.solid;

    syncAnchorList();
    // Reframe cleanly when first mounted or solid type changed; keep user's angle while dragging dimension sliders!
    if (kindChanged || mode !== 'explorer') {
      frameCameraRef.current('iso', true);
    } else {
      // Gently keep target centered & contact shadow scaled
      const {center, radius} = built.getFrameInfo();
      if (controlsRef.current) {
        controlsRef.current.target.copy(center);
        controlsRef.current.update();
      }
      if (shadowMeshRef.current) {
        const s = Math.max(2.2, radius * 2.15);
        shadowMeshRef.current.scale.set(s / 4.2, 1, s / 4.2);
        shadowMeshRef.current.position.set(center.x, -0.003, center.z);
      }
      requestRenderRef.current();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isWebGLMounted, specSignature, mode, profile.isSoftware]);

  // Update visual flags without rebuilding geometry
  useEffect(() => {
    const built = builtRef.current;
    if (!built) return;
    built.setXray(xray);
    syncAnchorList();
    requestRenderRef.current();
  }, [xray, syncAnchorList]);

  useEffect(() => {
    const built = builtRef.current;
    if (!built) return;
    built.setShowDimensions(showDimensions);
    syncAnchorList();
    requestRenderRef.current();
  }, [showDimensions, syncAnchorList]);

  useEffect(() => {
    const built = builtRef.current;
    if (!built) return;
    built.setMarkedFaces(markedFaces);
    requestRenderRef.current();
  }, [markedFaces]);

  useEffect(() => {
    const built = builtRef.current;
    if (!built) return;
    built.setUnfold(unfold);
    syncAnchorList();
    if (shadowMeshRef.current) {
      const {center, radius} = built.getFrameInfo();
      const s = Math.max(2.2, radius * 2.15);
      shadowMeshRef.current.scale.set(s / 4.2, 1, s / 4.2);
      shadowMeshRef.current.position.set(center.x, -0.003, center.z);
      (shadowMeshRef.current.material as THREE.MeshBasicMaterial).opacity =
        unfold > 0.4 ? 0.35 : 0.72;
    }
    requestRenderRef.current();
  }, [unfold, syncAnchorList]);

  // Re-project once React inserts freshly mounted label spans
  useEffect(() => {
    if (!isWebGLMounted) return;
    const id = requestAnimationFrame(() => projectLabels());
    return () => cancelAnimationFrame(id);
  }, [dimLabelKeys, markedFaces, isWebGLMounted, projectLabels]);

  // Handle external camera commands (explorer presets)
  useEffect(() => {
    if (!cameraCommand || !isWebGLMounted) return;
    frameCameraRef.current(cameraCommand.preset, false);
  }, [cameraCommand, isWebGLMounted]);

  // Animated net fold / unfold playback
  const playDirRef = useRef<1 | -1>(1);
  useEffect(() => {
    if (!isPlayingNet || !def.foldable) return;
    // If already near ends, reverse naturally
    if (unfoldRef.current >= 0.98) playDirRef.current = -1;
    else if (unfoldRef.current <= 0.02) playDirRef.current = 1;

    let raf = 0;
    let last = performance.now();
    const speed = profile.isSoftware ? 0.55 : 0.48; // full unfold in ~2s

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const next = unfoldRef.current + playDirRef.current * speed * dt;
      if (next >= 1) {
        setUnfoldRef.current(1);
        setPlayingRef.current(false);
        // Reframe comfortably to inspect flat net
        frameCameraRef.current('iso', false);
        return;
      }
      if (next <= 0) {
        setUnfoldRef.current(0);
        setPlayingRef.current(false);
        frameCameraRef.current('iso', false);
        return;
      }
      setUnfoldRef.current(next);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlayingNet, def.foldable, profile.isSoftware]);

  const heightClass =
    size === 'hero'
      ? 'h-[430px] sm:h-[520px] lg:h-[590px]'
      : size === 'large'
        ? 'h-[270px] sm:h-[310px]'
        : 'h-[235px] sm:h-[260px]';

  const canJumpExplorer =
    mode === 'exercise' &&
    spec.allowExplorerLink !== false &&
    Boolean(onOpenInExplorer);

  const handleActivate = () => {
    if (!profile.supported || contextLost) return;
    activateInlineViewport(uid);
  };

  return (
    <div
      className={`relative w-full rounded-2xl border border-border overflow-hidden bg-gradient-to-b from-[#FFFFFF] via-[#FAF9F6] to-[#F2F0EA] select-none ${className}`}
    >
      {/* Interactive 3D Stage or Crisp Vector Glass Preview */}
      <div
        ref={stageRef}
        onClick={!isWebGLMounted ? handleActivate : undefined}
        className={`relative w-full ${heightClass} ${
          !isWebGLMounted && profile.supported ? 'cursor-pointer group' : ''
        }`}
        aria-label={`Interaktive 3D-Ansicht: ${spec.label ?? def.name}`}
      >
        {!isWebGLMounted && (
          <div className="w-full h-full flex flex-col items-center justify-center p-4">
            <SolidSvgPreview
              solid={spec.solid}
              unfolded={(spec.initialUnfold ?? 0) > 0.3}
              unitGrid={Boolean(spec.unitGrid)}
              className="w-56 h-40 sm:w-64 sm:h-44 transition-transform duration-200 group-hover:scale-[1.03]"
            />
            {profile.supported && !contextLost ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleActivate();
                }}
                className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-white px-3 py-1.5 text-xs font-semibold text-indigo-math hover:border-indigo-math/40 hover:bg-indigo-soft/50 transition-colors"
              >
                <Box className="w-3.5 h-3.5" aria-hidden="true" />
                <span>3D-Ansicht aktivieren</span>
              </button>
            ) : (
              <span className="mt-1 text-[11px] text-ink-subtle font-medium">
                {spec.label ?? def.name} · 2D-Glasvorschau
              </span>
            )}
          </div>
        )}

        {/* Projected crisp DOM dimension labels (never rendered into canvas pixels) */}
        {isWebGLMounted && (
          <div
            ref={dimLayerRef}
            className="pointer-events-none absolute inset-0 overflow-hidden z-10"
            aria-hidden="true"
          >
            {dimLabelKeys.map((item) => (
              <span
                key={item.id}
                ref={(el) => {
                  if (el) dimNodesRef.current.set(item.id, el);
                  else dimNodesRef.current.delete(item.id);
                }}
                style={{opacity: 0}}
                className={`absolute top-0 left-0 px-1.5 py-0.5 rounded-md border font-mono text-[11px] font-semibold tabular-nums leading-none whitespace-nowrap shadow-xs ${ACCENT_LABEL_CLASS[item.accent]}`}
              >
                {item.text}
              </span>
            ))}
          </div>
        )}

        {/* Projected crisp face-count numbers on marked faces */}
        {isWebGLMounted && markedFaces.length > 0 && (
          <div
            ref={faceLayerRef}
            className="pointer-events-none absolute inset-0 overflow-hidden z-10"
            aria-hidden="true"
          >
            {markedFaces.map((faceId, idx) => (
              <span
                key={faceId}
                ref={(el) => {
                  if (el) faceNodesRef.current.set(faceId, el);
                  else faceNodesRef.current.delete(faceId);
                }}
                style={{opacity: 0}}
                className="absolute top-0 left-0 w-5 h-5 rounded-full bg-accent text-white font-mono text-[10px] font-bold tabular-nums grid place-items-center shadow-xs border border-white"
              >
                {idx + 1}
              </span>
            ))}
          </div>
        )}

        {/* Subtle top-left title & interaction hint (no pill clutter, no backdrop-blur) */}
        <div className="pointer-events-none absolute top-2.5 left-3 z-20 flex items-center gap-2">
          <span className="px-2 py-1 rounded-md bg-white/94 border border-border text-[11px] font-display font-bold text-ink leading-none">
            {spec.label ?? def.name}
          </span>
          {isWebGLMounted && mode !== 'explorer' && (
            <span className="hidden sm:inline text-[11px] text-ink-subtle font-medium">
              Ziehen zum Drehen · Fläche klicken zum Zählen
            </span>
          )}
        </div>

        {/* Top-right jump to standalone 3D-Entdecker (disabled during active exams) */}
        {canJumpExplorer && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenInExplorer?.(spec);
            }}
            className="absolute top-2.5 right-3 z-20 inline-flex items-center gap-1 rounded-md border border-border bg-white/95 hover:bg-indigo-soft hover:border-indigo-math/35 px-2 py-1 text-[11px] font-semibold text-indigo-math transition-colors"
            title="Diesen Körper mit eigenen Maßen und Formeln im 3D-Entdecker öffnen"
          >
            <span>Im 3D-Entdecker</span>
            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Compact inline toolbar for exercise & exam cards */}
      {!hideInlineToolbar && (
        <div className="border-t border-border bg-white px-2.5 py-2 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (!isWebGLMounted) handleActivate();
                  setXray(!xray);
                }}
                aria-pressed={xray}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold border transition-colors ${
                  xray
                    ? 'bg-accent-soft border-accent/40 text-accent'
                    : 'bg-canvas border-border text-ink-muted hover:text-ink hover:bg-surface-muted'
                }`}
                title="Röntgen-Modus mit verdeckten Kanten & Innenlinien"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Röntgen</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isWebGLMounted) handleActivate();
                  setShowDimensions(!showDimensions);
                }}
                aria-pressed={showDimensions}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold border transition-colors ${
                  showDimensions
                    ? 'bg-indigo-soft border-indigo-math/35 text-indigo-math'
                    : 'bg-canvas border-border text-ink-muted hover:text-ink hover:bg-surface-muted'
                }`}
                title="Maß-Linien und Beschriftungen ein-/ausblenden"
              >
                <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Maße</span>
              </button>

              {def.foldable && (
                <button
                  type="button"
                  onClick={() => {
                    if (!isWebGLMounted) handleActivate();
                    if (!showNetBar) {
                      setShowNetBar(true);
                      if (unfold < 0.05) setIsPlayingNet(true);
                    } else {
                      setIsPlayingNet(false);
                      setUnfold(0);
                      setShowNetBar(false);
                    }
                  }}
                  aria-pressed={showNetBar || unfold > 0}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold border transition-colors ${
                    showNetBar || unfold > 0
                      ? 'bg-emerald-soft border-emerald-ok/35 text-emerald-ok'
                      : 'bg-canvas border-border text-ink-muted hover:text-ink hover:bg-surface-muted'
                  }`}
                  title="Körpernetz animiert auf- und zuklappen"
                >
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Netz</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {/* Face count tally (respects anti-spoiler hideFaceTotal!) */}
              <span
                className="font-mono text-[11px] tabular-nums text-ink-muted px-1.5"
                title="Klicke Flächen am 3D-Körper an, um sie zu zählen"
              >
                {spec.hideFaceTotal
                  ? `${markedFaces.length} markiert`
                  : `${markedFaces.length}/${def.selectableFaces} Flächen`}
              </span>
              {markedFaces.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMarkedFaces([])}
                  aria-label="Markierte Flächen zurücksetzen"
                  title="Markierungen löschen"
                  className="w-6 h-6 rounded-md border border-border bg-canvas hover:bg-surface-muted grid place-items-center text-ink-muted hover:text-ink"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
              {isWebGLMounted && (
                <button
                  type="button"
                  onClick={() => frameCameraRef.current('iso', false)}
                  aria-label="Kameraansicht zurücksetzen"
                  title="Ansicht zurücksetzen"
                  className="w-6 h-6 rounded-md border border-border bg-canvas hover:bg-surface-muted grid place-items-center text-ink-muted hover:text-ink"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {def.foldable && showNetBar && (
            <div className="flex items-center gap-2 pt-1 border-t border-border/70">
              <button
                type="button"
                onClick={() => {
                  if (!isWebGLMounted) handleActivate();
                  setIsPlayingNet(!isPlayingNet);
                }}
                aria-label={isPlayingNet ? 'Animation pausieren' : 'Netz auf- oder zuklappen'}
                className="w-6 h-6 rounded-md bg-emerald-soft text-emerald-ok border border-emerald-ok/30 grid place-items-center shrink-0 hover:bg-emerald-ok hover:text-white transition-colors"
              >
                {isPlayingNet ? (
                  <Pause className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <Play className="w-3 h-3 ml-0.5" aria-hidden="true" />
                )}
              </button>
              <label htmlFor={`${uid}-net`} className="text-[11px] font-medium text-ink-muted shrink-0">
                Netz
              </label>
              <input
                id={`${uid}-net`}
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(unfold * 100)}
                onChange={(e) => {
                  if (!isWebGLMounted) handleActivate();
                  setIsPlayingNet(false);
                  setUnfold(Number(e.target.value) / 100);
                }}
                className="flex-1 h-1.5 accent-emerald-ok cursor-pointer"
              />
              <span className="font-mono text-[11px] tabular-nums text-ink font-semibold w-9 text-right">
                {Math.round(unfold * 100)} %
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
