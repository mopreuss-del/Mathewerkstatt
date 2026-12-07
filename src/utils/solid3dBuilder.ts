import * as THREE from 'three';
import type {Solid3DSpec, SolidDimensions} from '../types/math';
import {
  clampSolidDimensions,
  formatNum,
  type SemanticAccent,
} from './solidGeometryMath';

export interface DimensionAnchor3D {
  id: string;
  text: string;
  accent: SemanticAccent;
  position: THREE.Vector3;
  onlyXray?: boolean;
  hideWhenUnfolded?: boolean;
}

export interface FaceLabelAnchor3D {
  faceId: number;
  order: number;
  position: THREE.Vector3;
}

export interface BuiltSolid3D {
  root: THREE.Group;
  faceMeshes: THREE.Mesh[];
  totalSelectableFaces: number;
  foldable: boolean;
  setUnfold: (t: number) => void;
  setXray: (enabled: boolean) => void;
  setShowDimensions: (visible: boolean) => void;
  setMarkedFaces: (markedOrder: number[]) => void;
  setHoveredFace: (faceId: number | null) => void;
  getDimensionAnchors: () => DimensionAnchor3D[];
  getFaceLabelAnchors: () => FaceLabelAnchor3D[];
  getFrameInfo: () => {center: THREE.Vector3; radius: number};
  dispose: () => void;
}

const COLORS = {
  // Architectural translucent glass tints
  glassBase: 0xdbeafe, // soft sky-indigo acrylic
  glassBottom: 0xd1fae5, // subtle emerald tint on base G
  glassMarked: 0xf97316, // vivid terracotta-orange when counted
  glassHover: 0x93c5fd, // crisp blue sheen on hover
  glassSeam: 0xd96b38, // internal shared seam on composite solids

  // Crisp semantic wireframe edges
  edgeIndigo: 0x4338ca,
  edgeBase: 0x15803d,
  edgeAccent: 0xd96b38,
  edgeAmber: 0xb45309,
  edgeHidden: 0x6366f1,
  edgeGrid: 0x64748b,
  edgeMarked: 0xc2410c,
};

interface FaceRecord {
  id: number;
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  edgeMat?: THREE.LineBasicMaterial;
  isBase: boolean;
  localCenter: THREE.Vector3;
}

function makeGlassMaterial(
  isSoftware: boolean,
  isBase: boolean,
): THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial {
  const color = isBase ? COLORS.glassBottom : COLORS.glassBase;
  if (isSoftware) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: 0.22,
      metalness: 0.05,
      transparent: true,
      opacity: isBase ? 0.44 : 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
  }
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.14,
    metalness: 0.02,
    clearcoat: 0.65,
    clearcoatRoughness: 0.12,
    reflectivity: 0.65,
    envMapIntensity: 0.9,
    transparent: true,
    opacity: isBase ? 0.42 : 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
}

function createPolygonGeometry2D(points: THREE.Vector2[]): THREE.BufferGeometry {
  const shape = new THREE.Shape(points);
  return new THREE.ShapeGeometry(shape);
}

function createLoopLine(
  points: THREE.Vector3[],
  color: number,
  opacity = 0.95,
): THREE.LineLoop {
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
  });
  return new THREE.LineLoop(geo, mat);
}

function createDashedLoop(
  points: THREE.Vector3[],
  color: number,
  dash = 0.1,
  gap = 0.075,
  opacity = 0.42,
): THREE.Line {
  const closed = [...points, points[0].clone()];
  const geo = new THREE.BufferGeometry().setFromPoints(closed);
  const mat = new THREE.LineDashedMaterial({
    color,
    dashSize: dash,
    gapSize: gap,
    transparent: true,
    opacity,
    depthTest: false,
  });
  const line = new THREE.Line(geo, mat);
  line.computeLineDistances();
  line.renderOrder = 3;
  return line;
}

function createSegmentLine(
  a: THREE.Vector3,
  b: THREE.Vector3,
  color: number,
  dashed = false,
  depthTest = true,
  opacity = 1,
): THREE.Line {
  const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
  const mat = dashed
    ? new THREE.LineDashedMaterial({
        color,
        dashSize: 0.09,
        gapSize: 0.06,
        transparent: true,
        opacity,
        depthTest,
      })
    : new THREE.LineBasicMaterial({
        color,
        transparent: opacity < 1,
        opacity,
        depthTest,
      });
  const line = new THREE.Line(geo, mat);
  if (dashed) {
    line.computeLineDistances();
  }
  if (!depthTest) line.renderOrder = 4;
  return line;
}

function createDimensionBar(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  offsetDir: THREE.Vector3,
  offsetDist: number,
  color: number,
): {group: THREE.Group; midpoint: THREE.Vector3} {
  const group = new THREE.Group();
  const off = offsetDir.clone().normalize().multiplyScalar(offsetDist);
  const tickDir = offsetDir.clone().normalize().multiplyScalar(0.065);
  const a = p1.clone().add(off);
  const b = p2.clone().add(off);

  // Main bar
  group.add(createSegmentLine(a, b, color, false, true, 0.92));
  // Ticks at ends
  group.add(
    createSegmentLine(
      a.clone().sub(tickDir),
      a.clone().add(tickDir),
      color,
      false,
      true,
      0.85,
    ),
  );
  group.add(
    createSegmentLine(
      b.clone().sub(tickDir),
      b.clone().add(tickDir),
      color,
      false,
      true,
      0.85,
    ),
  );
  // Subtle extension hairlines
  if (offsetDist > 0.08) {
    group.add(createSegmentLine(p1, a, color, true, true, 0.35));
    group.add(createSegmentLine(p2, b, color, true, true, 0.35));
  }

  // Tiny crisp endpoint dots
  const dotGeo = new THREE.SphereGeometry(0.028, 10, 10);
  const dotMat = new THREE.MeshBasicMaterial({color});
  const d1 = new THREE.Mesh(dotGeo, dotMat);
  d1.position.copy(a);
  const d2 = new THREE.Mesh(dotGeo, dotMat);
  d2.position.copy(b);
  group.add(d1, d2);

  return {
    group,
    midpoint: a.clone().add(b).multiplyScalar(0.5),
  };
}

function createRightAngleMarker(
  corner: THREE.Vector3,
  dirA: THREE.Vector3,
  dirB: THREE.Vector3,
  size: number,
  color: number,
): THREE.Line {
  const ua = dirA.clone().normalize().multiplyScalar(size);
  const ub = dirB.clone().normalize().multiplyScalar(size);
  const p1 = corner.clone().add(ua);
  const p2 = corner.clone().add(ua).add(ub);
  const p3 = corner.clone().add(ub);
  const geo = new THREE.BufferGeometry().setFromPoints([p1, p2, p3]);
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0.9,
    depthTest: false,
  });
  const line = new THREE.Line(geo, mat);
  line.renderOrder = 5;
  return line;
}

function regularPolygonXZ(n: number, side: number, startAngle = 0): THREE.Vector3[] {
  const radius = side / (2 * Math.sin(Math.PI / n));
  const pts: THREE.Vector3[] = [];
  for (let k = 0; k < n; k++) {
    const theta = startAngle + (k * Math.PI * 2) / n;
    // CCW when viewed from +Y
    pts.push(new THREE.Vector3(radius * Math.cos(theta), 0, -radius * Math.sin(theta)));
  }
  return pts;
}

function centroid3(pts: THREE.Vector3[]): THREE.Vector3 {
  const c = new THREE.Vector3();
  for (const p of pts) c.add(p);
  return pts.length > 0 ? c.divideScalar(pts.length) : c;
}

function makeHingeBasis(p1: THREE.Vector3, p2: THREE.Vector3): THREE.Group {
  const hinge = new THREE.Group();
  const mid = p1.clone().add(p2).multiplyScalar(0.5);
  const u = p2.clone().sub(p1).normalize(); // local +X along edge
  const up = new THREE.Vector3(0, 1, 0); // local +Y up
  const nOut = new THREE.Vector3().crossVectors(u, up).normalize(); // local +Z outward
  const basis = new THREE.Matrix4().makeBasis(u, up, nOut);
  hinge.position.copy(mid);
  hinge.quaternion.setFromRotationMatrix(basis);
  return hinge;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function computeVisualScale(
  spec: Solid3DSpec,
  dims: SolidDimensions,
  fixedScaleReference?: number,
): number {
  if (fixedScaleReference && fixedScaleReference > 0) {
    // Explorer mode: softly reflect actual slider growth while clamping extremes
    const raw = estimateRawExtent(spec, dims);
    const refScale = 2.35 / fixedScaleReference;
    const unclamped = raw * refScale;
    const clampedVisual = THREE.MathUtils.clamp(unclamped, 1.05, 3.15);
    return clampedVisual / Math.max(0.5, raw);
  }
  const raw = estimateRawExtent(spec, dims);
  return 2.3 / Math.max(0.8, raw);
}

function estimateRawExtent(spec: Solid3DSpec, d: SolidDimensions): number {
  switch (spec.solid) {
    case 'cube':
      return (d.a ?? 4) * 1.1;
    case 'cuboid':
      return Math.max(d.a ?? 5, d.b ?? 3, d.h ?? 4);
    case 'triangularPrism':
      return Math.max(d.a ?? 4, d.h ?? 5);
    case 'pentagonalPrism':
      return Math.max((d.a ?? 3) * 1.75, d.h ?? 5);
    case 'hexagonalPrism':
      return Math.max((d.a ?? 3) * 2.0, d.h ?? 5);
    case 'tetrahedron':
      return (d.a ?? 5) * 1.05;
    case 'squarePyramid':
      return Math.max(d.a ?? 4, d.b ?? d.a ?? 4, d.h ?? 6);
    case 'cylinder':
      return Math.max((d.r ?? 2.5) * 2, d.h ?? 5);
    case 'cone':
      return Math.max((d.r ?? 3) * 2, d.h ?? 5);
    case 'coneFrustum':
      return Math.max((d.R ?? 4) * 2, d.h ?? 4);
    case 'pyramidFrustum':
      return Math.max(d.a ?? 5, d.h ?? 4);
    case 'sphere':
      return (d.r ?? 3) * 2.05;
    case 'doubleCube':
      return (d.a ?? 3) * 2.05;
    case 'lComposite':
      return (d.a ?? 2.5) * 2.15;
  }
}

export function buildSolid3D(
  spec: Solid3DSpec,
  options: {isSoftware: boolean; responsiveExplorerScale?: boolean},
): BuiltSolid3D {
  const {isSoftware, responsiveExplorerScale = false} = options;
  const dims = clampSolidDimensions(spec.solid, spec.dimensions);
  const unit = dims.unit ?? 'cm';
  const scale = computeVisualScale(
    spec,
    dims,
    responsiveExplorerScale ? 5.5 : undefined,
  );

  const root = new THREE.Group();
  const faceRecords: FaceRecord[] = [];
  const xrayGroup = new THREE.Group();
  const dashedBackEdgesGroup = new THREE.Group();
  const dimensionGroup = new THREE.Group();
  const unitGridGroup = new THREE.Group();
  const dimAnchors: DimensionAnchor3D[] = [];

  root.add(xrayGroup);
  root.add(dashedBackEdgesGroup);
  root.add(dimensionGroup);
  root.add(unitGridGroup);

  let unfoldValue = 0;
  let xrayEnabled = false;
  let dimsVisible = spec.showDimensions ?? true;
  let markedOrder: number[] = [];
  let hoveredFaceId: number | null = null;
  let unfoldUpdater: (t: number) => void = () => {};
  let foldable = false;

  const registerFace = (
    geometry: THREE.BufferGeometry,
    parent: THREE.Object3D,
    edgePoints: THREE.Vector3[] | null,
    opts: {
      isBase?: boolean;
      edgeColor?: number;
      localCenter?: THREE.Vector3;
      addDashedBack?: boolean;
    } = {},
  ): FaceRecord => {
    const id = faceRecords.length;
    const isBase = Boolean(opts.isBase);
    const mat = makeGlassMaterial(isSoftware, isBase);
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.userData.faceId = id;
    mesh.renderOrder = 1;
    parent.add(mesh);

    let edgeMat: THREE.LineBasicMaterial | undefined;
    if (edgePoints && edgePoints.length >= 2) {
      const col = opts.edgeColor ?? (isBase ? COLORS.edgeBase : COLORS.edgeIndigo);
      const loop = createLoopLine(edgePoints, col, 0.96);
      loop.renderOrder = 2;
      edgeMat = loop.material as THREE.LineBasicMaterial;
      parent.add(loop);

      if (opts.addDashedBack !== false) {
        const dashed = createDashedLoop(edgePoints, COLORS.edgeHidden, 0.085, 0.065, 0.36);
        // Attach inside same parent so it moves with folding net!
        dashed.userData.isDashedBack = true;
        dashed.visible = false;
        parent.add(dashed);
      }
    }

    let center = opts.localCenter?.clone();
    if (!center) {
      geometry.computeBoundingBox();
      center = new THREE.Vector3();
      geometry.boundingBox?.getCenter(center);
    }

    const rec: FaceRecord = {id, mesh, material: mat, edgeMat, isBase, localCenter: center};
    faceRecords.push(rec);
    return rec;
  };

  // Helper to create flat polygon face in XZ plane at y = 0
  const addFlatXZFace = (
    ptsXZ: THREE.Vector3[],
    parent: THREE.Object3D,
    isBase: boolean,
    edgeColor?: number,
  ) => {
    const pts2 = ptsXZ.map((p) => new THREE.Vector2(p.x, -p.z));
    const geo = createPolygonGeometry2D(pts2);
    geo.rotateX(-Math.PI / 2);
    return registerFace(geo, parent, ptsXZ, {
      isBase,
      edgeColor,
      localCenter: centroid3(ptsXZ),
    });
  };

  // Helper to build a generic right prism (cube, cuboid, n-gon prism) with TRUE hinge net
  const buildPrismWithNet = (
    basePtsXZ: THREE.Vector3[],
    height: number,
    topEdgeIndex = 0,
  ) => {
    foldable = true;
    const baseGroup = new THREE.Group();
    root.add(baseGroup);

    // Base face fixed on y = 0
    addFlatXZFace(basePtsXZ, baseGroup, true, COLORS.edgeBase);

    const sideHinges: THREE.Group[] = [];
    let topHinge: THREE.Group | null = null;

    const n = basePtsXZ.length;
    for (let k = 0; k < n; k++) {
      const p1 = basePtsXZ[k];
      const p2 = basePtsXZ[(k + 1) % n];
      const edgeLen = p1.distanceTo(p2);

      // Wrapper holds basis orientation; inner flap rotates around local X
      const basisHolder = makeHingeBasis(p1, p2);
      const flap = new THREE.Group();
      basisHolder.add(flap);
      root.add(basisHolder);

      const hw = edgeLen / 2;
      const rectGeo = new THREE.PlaneGeometry(edgeLen, height);
      rectGeo.translate(0, height / 2, 0);
      const rectPts = [
        new THREE.Vector3(-hw, 0, 0),
        new THREE.Vector3(hw, 0, 0),
        new THREE.Vector3(hw, height, 0),
        new THREE.Vector3(-hw, height, 0),
      ];
      registerFace(rectGeo, flap, rectPts, {
        isBase: false,
        localCenter: new THREE.Vector3(0, height / 2, 0),
      });
      sideHinges.push(flap);

      if (k === topEdgeIndex) {
        const mid = p1.clone().add(p2).multiplyScalar(0.5);
        const u = p2.clone().sub(p1).normalize();
        const nOut = new THREE.Vector3().crossVectors(u, new THREE.Vector3(0, 1, 0)).normalize();

        topHinge = new THREE.Group();
        topHinge.position.set(0, height, 0);
        flap.add(topHinge);

        const top2D = basePtsXZ.map((pt) => {
          const rel = pt.clone().sub(mid);
          return new THREE.Vector2(rel.dot(u), -rel.dot(nOut));
        });
        const topGeo = createPolygonGeometry2D(top2D);
        const topPts3 = top2D.map((v) => new THREE.Vector3(v.x, v.y, 0));
        registerFace(topGeo, topHinge, topPts3, {
          isBase: false,
          localCenter: centroid3(topPts3),
        });
      }
    }

    unfoldUpdater = (t: number) => {
      const ang = t * (Math.PI / 2);
      for (const h of sideHinges) {
        h.rotation.x = ang;
      }
      if (topHinge) {
        topHinge.rotation.x = -(1 - t) * (Math.PI / 2);
      }
    };
  };

  // Helper to build a generic pyramid (tetrahedron, squarePyramid) with TRUE hinge net
  const buildPyramidWithNet = (basePtsXZ: THREE.Vector3[], apexHeight: number) => {
    foldable = true;
    const baseGroup = new THREE.Group();
    root.add(baseGroup);

    addFlatXZFace(basePtsXZ, baseGroup, true, COLORS.edgeBase);

    const apex = new THREE.Vector3(0, apexHeight, 0);
    const hinges: {flap: THREE.Group; closedAngle: number}[] = [];

    const n = basePtsXZ.length;
    for (let k = 0; k < n; k++) {
      const p1 = basePtsXZ[k];
      const p2 = basePtsXZ[(k + 1) % n];
      const edgeLen = p1.distanceTo(p2);
      const mid = p1.clone().add(p2).multiplyScalar(0.5);
      const u = p2.clone().sub(p1).normalize();
      const nOut = new THREE.Vector3().crossVectors(u, new THREE.Vector3(0, 1, 0)).normalize();

      const relApex = apex.clone().sub(mid);
      const ax = relApex.dot(u);
      const dIn = -relApex.dot(nOut);
      const slant = Math.sqrt(apexHeight * apexHeight + dIn * dIn);
      const closedAngle = -Math.atan2(dIn, apexHeight);

      const basisHolder = makeHingeBasis(p1, p2);
      const flap = new THREE.Group();
      basisHolder.add(flap);
      root.add(basisHolder);

      const hw = edgeLen / 2;
      const tri2D = [
        new THREE.Vector2(-hw, 0),
        new THREE.Vector2(hw, 0),
        new THREE.Vector2(ax, slant),
      ];
      const triGeo = createPolygonGeometry2D(tri2D);
      const triPts3 = [
        new THREE.Vector3(-hw, 0, 0),
        new THREE.Vector3(hw, 0, 0),
        new THREE.Vector3(ax, slant, 0),
      ];
      registerFace(triGeo, flap, triPts3, {
        isBase: false,
        localCenter: new THREE.Vector3(ax / 3, slant / 3, 0),
      });

      hinges.push({flap, closedAngle});
    }

    unfoldUpdater = (t: number) => {
      for (const item of hinges) {
        item.flap.rotation.x = THREE.MathUtils.lerp(item.closedAngle, Math.PI / 2, t);
      }
    };
  };

  // Build specific solid geometry, internal X-ray lines, & semantic dimension bars
  switch (spec.solid) {
    case 'cube': {
      const aRaw = dims.a ?? 4;
      const a = aRaw * scale;
      const h = a / 2;
      const basePts = [
        new THREE.Vector3(-h, 0, h),
        new THREE.Vector3(h, 0, h),
        new THREE.Vector3(h, 0, -h),
        new THREE.Vector3(-h, 0, -h),
      ];
      buildPrismWithNet(basePts, a, 2); // top unfolds from back edge

      // Optional unit cube lattice (Karel 3D!)
      if (spec.unitGrid && spec.unitGrid >= 2 && spec.unitGrid <= 10) {
        const n = Math.round(spec.unitGrid);
        const step = a / n;
        const pts: THREE.Vector3[] = [];
        for (let i = 1; i < n; i++) {
          const p = -h + i * step;
          const py = i * step;
          // Front/back/top/bottom/left/right subdivisions
          pts.push(new THREE.Vector3(p, 0, h), new THREE.Vector3(p, a, h));
          pts.push(new THREE.Vector3(p, 0, -h), new THREE.Vector3(p, a, -h));
          pts.push(new THREE.Vector3(-h, py, h), new THREE.Vector3(h, py, h));
          pts.push(new THREE.Vector3(-h, py, -h), new THREE.Vector3(h, py, -h));
          pts.push(new THREE.Vector3(h, 0, p), new THREE.Vector3(h, a, p));
          pts.push(new THREE.Vector3(-h, 0, p), new THREE.Vector3(-h, a, p));
          pts.push(new THREE.Vector3(h, py, -h), new THREE.Vector3(h, py, h));
          pts.push(new THREE.Vector3(-h, py, -h), new THREE.Vector3(-h, py, h));
          pts.push(new THREE.Vector3(p, a, -h), new THREE.Vector3(p, a, h));
          pts.push(new THREE.Vector3(-h, a, p), new THREE.Vector3(h, a, p));
          pts.push(new THREE.Vector3(p, 0, -h), new THREE.Vector3(p, 0, h));
          pts.push(new THREE.Vector3(-h, 0, p), new THREE.Vector3(h, 0, p));
        }
        const gGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const gMat = new THREE.LineBasicMaterial({
          color: COLORS.edgeIndigo,
          transparent: true,
          opacity: 0.34,
        });
        unitGridGroup.add(new THREE.LineSegments(gGeo, gMat));
      }

      // Internal height & space diagonal in X-ray
      xrayGroup.add(
        createSegmentLine(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, a, 0),
          COLORS.edgeAccent,
          true,
          false,
          0.95,
        ),
      );
      xrayGroup.add(
        createRightAngleMarker(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(1, 0, 0),
          new THREE.Vector3(0, 1, 0),
          Math.min(0.18, a * 0.14),
          COLORS.edgeAccent,
        ),
      );
      xrayGroup.add(
        createSegmentLine(
          new THREE.Vector3(-h, 0, h),
          new THREE.Vector3(h, a, -h),
          COLORS.edgeAmber,
          true,
          false,
          0.75,
        ),
      );

      // Dimension bar for a
      const barA = createDimensionBar(
        new THREE.Vector3(-h, 0, h),
        new THREE.Vector3(h, 0, h),
        new THREE.Vector3(0, 0, 1),
        0.26,
        COLORS.edgeIndigo,
      );
      dimensionGroup.add(barA.group);
      const uLabel = unit === 'E' ? 'E' : unit;
      dimAnchors.push({
        id: 'a',
        text: `a = ${formatNum(aRaw)} ${uLabel}`,
        accent: 'indigo',
        position: barA.midpoint.clone().add(new THREE.Vector3(0, 0.04, 0.12)),
      });

      const barH = createDimensionBar(
        new THREE.Vector3(h, 0, h),
        new THREE.Vector3(h, a, h),
        new THREE.Vector3(1, 0, 0),
        0.24,
        COLORS.edgeAccent,
      );
      dimensionGroup.add(barH.group);
      dimAnchors.push({
        id: 'h',
        text: `a = ${formatNum(aRaw)} ${uLabel}`,
        accent: 'accent',
        position: barH.midpoint.clone().add(new THREE.Vector3(0.14, 0, 0)),
        hideWhenUnfolded: true,
      });
      break;
    }

    case 'cuboid': {
      const aRaw = dims.a ?? 5;
      const bRaw = dims.b ?? 3;
      const hRaw = dims.h ?? 4;
      const a = aRaw * scale;
      const b = bRaw * scale;
      const h = hRaw * scale;
      const ha = a / 2;
      const hb = b / 2;
      const basePts = [
        new THREE.Vector3(-ha, 0, hb),
        new THREE.Vector3(ha, 0, hb),
        new THREE.Vector3(ha, 0, -hb),
        new THREE.Vector3(-ha, 0, -hb),
      ];
      buildPrismWithNet(basePts, h, 2);

      // X-ray internal height & base diagonal
      xrayGroup.add(
        createSegmentLine(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, h, 0),
          COLORS.edgeAccent,
          true,
          false,
          0.95,
        ),
      );
      xrayGroup.add(
        createRightAngleMarker(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(1, 0, 0),
          new THREE.Vector3(0, 1, 0),
          Math.min(0.18, Math.min(a, b, h) * 0.16),
          COLORS.edgeAccent,
        ),
      );
      xrayGroup.add(
        createSegmentLine(
          new THREE.Vector3(-ha, 0, hb),
          new THREE.Vector3(ha, 0, -hb),
          COLORS.edgeBase,
          true,
          false,
          0.7,
        ),
      );
      xrayGroup.add(
        createSegmentLine(
          new THREE.Vector3(-ha, 0, hb),
          new THREE.Vector3(ha, h, -hb),
          COLORS.edgeAmber,
          true,
          false,
          0.7,
        ),
      );

      if (dims.baseAreaLabel) {
        dimAnchors.push({
          id: 'G',
          text: `G = ${dims.baseAreaLabel}`,
          accent: 'emerald',
          position: new THREE.Vector3(0, 0.05, 0),
        });
      } else {
        const barA = createDimensionBar(
          new THREE.Vector3(-ha, 0, hb),
          new THREE.Vector3(ha, 0, hb),
          new THREE.Vector3(0, 0, 1),
          0.26,
          COLORS.edgeIndigo,
        );
        dimensionGroup.add(barA.group);
        dimAnchors.push({
          id: 'a',
          text: `a = ${formatNum(aRaw)} ${unit}`,
          accent: 'indigo',
          position: barA.midpoint.clone().add(new THREE.Vector3(0, 0.04, 0.12)),
        });

        const barB = createDimensionBar(
          new THREE.Vector3(ha, 0, hb),
          new THREE.Vector3(ha, 0, -hb),
          new THREE.Vector3(1, 0, 0),
          0.26,
          COLORS.edgeBase,
        );
        dimensionGroup.add(barB.group);
        dimAnchors.push({
          id: 'b',
          text: `b = ${formatNum(bRaw)} ${unit}`,
          accent: 'emerald',
          position: barB.midpoint.clone().add(new THREE.Vector3(0.14, 0.04, 0)),
        });
      }

      const barH = createDimensionBar(
        new THREE.Vector3(ha, 0, -hb),
        new THREE.Vector3(ha, h, -hb),
        new THREE.Vector3(1, 0, 0),
        0.24,
        COLORS.edgeAccent,
      );
      dimensionGroup.add(barH.group);
      dimAnchors.push({
        id: 'h',
        text: `h = ${formatNum(hRaw)} ${unit}`,
        accent: 'accent',
        position: barH.midpoint.clone().add(new THREE.Vector3(0.15, 0, 0)),
        hideWhenUnfolded: true,
      });
      break;
    }

    case 'triangularPrism':
    case 'pentagonalPrism':
    case 'hexagonalPrism': {
      const n =
        spec.solid === 'triangularPrism'
          ? 3
          : spec.solid === 'pentagonalPrism'
            ? 5
            : 6;
      const aRaw = dims.a ?? (n === 3 ? 4 : 3);
      const hRaw = dims.h ?? 5;
      const a = aRaw * scale;
      const h = hRaw * scale;
      // Orient so one edge faces nicely toward the front (+Z)
      const startAngle = -Math.PI / 2 - Math.PI / n;
      const basePts = regularPolygonXZ(n, a, startAngle);
      buildPrismWithNet(basePts, h, Math.floor(n / 2));

      xrayGroup.add(
        createSegmentLine(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, h, 0),
          COLORS.edgeAccent,
          true,
          false,
          0.95,
        ),
      );
      xrayGroup.add(
        createRightAngleMarker(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(1, 0, 0),
          new THREE.Vector3(0, 1, 0),
          Math.min(0.18, a * 0.16),
          COLORS.edgeAccent,
        ),
      );

      if (dims.baseAreaLabel) {
        dimAnchors.push({
          id: 'G',
          text: `G = ${dims.baseAreaLabel}`,
          accent: 'emerald',
          position: new THREE.Vector3(0, 0.05, 0),
        });
      } else {
        const p1 = basePts[0];
        const p2 = basePts[1];
        const u = p2.clone().sub(p1).normalize();
        const nOut = new THREE.Vector3().crossVectors(u, new THREE.Vector3(0, 1, 0)).normalize();
        const barA = createDimensionBar(p1, p2, nOut, 0.25, COLORS.edgeIndigo);
        dimensionGroup.add(barA.group);
        dimAnchors.push({
          id: 'a',
          text: `a = ${formatNum(aRaw)} ${unit}`,
          accent: 'indigo',
          position: barA.midpoint.clone().addScaledVector(nOut, 0.14),
        });
      }

      // Height bar on rightmost vertex
      let rightPt = basePts[0];
      for (const p of basePts) {
        if (p.x > rightPt.x) rightPt = p;
      }
      const barH = createDimensionBar(
        rightPt,
        new THREE.Vector3(rightPt.x, h, rightPt.z),
        new THREE.Vector3(1, 0, 0),
        0.26,
        COLORS.edgeAccent,
      );
      dimensionGroup.add(barH.group);
      dimAnchors.push({
        id: 'h',
        text: `h = ${formatNum(hRaw)} ${unit}`,
        accent: 'accent',
        position: barH.midpoint.clone().add(new THREE.Vector3(0.14, 0, 0)),
        hideWhenUnfolded: true,
      });
      break;
    }

    case 'tetrahedron': {
      const aRaw = dims.a ?? 5;
      const a = aRaw * scale;
      const h = a * Math.sqrt(2 / 3);
      const basePts = regularPolygonXZ(3, a, -Math.PI / 2 - Math.PI / 3);
      buildPyramidWithNet(basePts, h);

      const frontMid = basePts[0].clone().add(basePts[1]).multiplyScalar(0.5);
      xrayGroup.add(
        createSegmentLine(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, h, 0),
          COLORS.edgeAccent,
          true,
          false,
          0.95,
        ),
      );
      xrayGroup.add(
        createSegmentLine(
          new THREE.Vector3(0, 0, 0),
          frontMid,
          COLORS.edgeBase,
          true,
          false,
          0.85,
        ),
      );
      xrayGroup.add(
        createSegmentLine(
          frontMid,
          new THREE.Vector3(0, h, 0),
          COLORS.edgeAmber,
          true,
          false,
          0.85,
        ),
      );
      xrayGroup.add(
        createRightAngleMarker(
          new THREE.Vector3(0, 0, 0),
          frontMid,
          new THREE.Vector3(0, 1, 0),
          Math.min(0.16, a * 0.12),
          COLORS.edgeAccent,
        ),
      );

      const barA = createDimensionBar(
        basePts[0],
        basePts[1],
        new THREE.Vector3(0, 0, 1),
        0.25,
        COLORS.edgeIndigo,
      );
      dimensionGroup.add(barA.group);
      dimAnchors.push({
        id: 'a',
        text: `a = ${formatNum(aRaw)} ${unit}`,
        accent: 'indigo',
        position: barA.midpoint.clone().add(new THREE.Vector3(0, 0.04, 0.14)),
      });
      dimAnchors.push({
        id: 'h',
        text: `h ≈ ${formatNum(aRaw * Math.sqrt(2 / 3))} ${unit}`,
        accent: 'accent',
        position: new THREE.Vector3(0.08, h * 0.52, 0),
        onlyXray: true,
        hideWhenUnfolded: true,
      });
      break;
    }

    case 'squarePyramid': {
      const aRaw = dims.a ?? 4;
      const bRaw = dims.b ?? aRaw;
      const hRaw = dims.h ?? 6;
      const a = aRaw * scale;
      const b = bRaw * scale;
      const h = hRaw * scale;
      const ha = a / 2;
      const hb = b / 2;
      const basePts = [
        new THREE.Vector3(-ha, 0, hb),
        new THREE.Vector3(ha, 0, hb),
        new THREE.Vector3(ha, 0, -hb),
        new THREE.Vector3(-ha, 0, -hb),
      ];
      buildPyramidWithNet(basePts, h);

      // Right triangle inside: (0,0,0) -> (ha,0,0) -> (0,h,0)
      const rightMid = new THREE.Vector3(ha, 0, 0);
      const apex = new THREE.Vector3(0, h, 0);
      xrayGroup.add(
        createSegmentLine(new THREE.Vector3(0, 0, 0), apex, COLORS.edgeAccent, true, false, 0.95),
      );
      xrayGroup.add(
        createSegmentLine(new THREE.Vector3(0, 0, 0), rightMid, COLORS.edgeBase, true, false, 0.9),
      );
      xrayGroup.add(
        createSegmentLine(rightMid, apex, COLORS.edgeAmber, true, false, 0.9),
      );
      xrayGroup.add(
        createRightAngleMarker(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(1, 0, 0),
          new THREE.Vector3(0, 1, 0),
          Math.min(0.18, Math.min(ha, h) * 0.25),
          COLORS.edgeAccent,
        ),
      );

      // Also always show subtle internal vertical height line when closed!
      dimensionGroup.add(
        createSegmentLine(new THREE.Vector3(0, 0, 0), apex, COLORS.edgeAccent, true, false, 0.72),
      );
      dimAnchors.push({
        id: 'h',
        text: `h = ${formatNum(hRaw)} ${unit}`,
        accent: 'accent',
        position: new THREE.Vector3(-0.08, h * 0.52, 0),
        hideWhenUnfolded: true,
      });

      const hsRaw = Math.sqrt(hRaw * hRaw + (aRaw / 2) ** 2);
      dimAnchors.push({
        id: 'hs',
        text: `hₛ ≈ ${formatNum(hsRaw)} ${unit}`,
        accent: 'amber',
        position: rightMid.clone().add(apex).multiplyScalar(0.5).add(new THREE.Vector3(0.15, 0, 0)),
        onlyXray: true,
        hideWhenUnfolded: true,
      });

      if (dims.baseAreaLabel) {
        dimAnchors.push({
          id: 'G',
          text: `G = ${dims.baseAreaLabel}`,
          accent: 'emerald',
          position: new THREE.Vector3(0, 0.05, hb * 0.45),
        });
      } else {
        const barA = createDimensionBar(
          new THREE.Vector3(-ha, 0, hb),
          new THREE.Vector3(ha, 0, hb),
          new THREE.Vector3(0, 0, 1),
          0.25,
          COLORS.edgeIndigo,
        );
        dimensionGroup.add(barA.group);
        dimAnchors.push({
          id: 'a',
          text: `a = ${formatNum(aRaw)} ${unit}`,
          accent: 'indigo',
          position: barA.midpoint.clone().add(new THREE.Vector3(0, 0.04, 0.13)),
        });
      }
      break;
    }

    case 'cylinder': {
      foldable = true;
      const rRaw = dims.r ?? 2.5;
      const hRaw = dims.h ?? 5;
      const r = rRaw * scale;
      const h = hRaw * scale;
      const segs = isSoftware ? 28 : 40;

      // Bottom circle flat on y = 0
      const botGeo = new THREE.CircleGeometry(r, segs);
      botGeo.rotateX(-Math.PI / 2);
      const botRing: THREE.Vector3[] = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        botRing.push(new THREE.Vector3(r * Math.cos(a), 0, r * Math.sin(a)));
      }
      registerFace(botGeo, root, botRing, {
        isBase: true,
        edgeColor: COLORS.edgeBase,
        localCenter: new THREE.Vector3(0, 0.02, 0),
      });

      // Mantle pivot anchored at back edge (0, 0, -r)
      const mantlePivot = new THREE.Group();
      mantlePivot.position.set(0, 0, -r);
      root.add(mantlePivot);

      // Parametric unrolling rectangle (segs + 1 columns, 2 rows)
      const cols = segs + 1;
      const posArr = new Float32Array(cols * 2 * 3);
      const indices: number[] = [];
      for (let i = 0; i < segs; i++) {
        const b0 = i * 2;
        const t0 = i * 2 + 1;
        const b1 = (i + 1) * 2;
        const t1 = (i + 1) * 2 + 1;
        indices.push(b0, b1, t1, b0, t1, t0);
      }
      const mantleGeo = new THREE.BufferGeometry();
      mantleGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      mantleGeo.setIndex(indices);

      const mantleRec = registerFace(mantleGeo, mantlePivot, null, {
        isBase: false,
        localCenter: new THREE.Vector3(0, h / 2, r),
        addDashedBack: false,
      });

      // Dynamic border curves for mantle (bottom, top, left seam, right seam)
      const mantleBorderGeo = new THREE.BufferGeometry();
      const borderPos = new Float32Array((cols * 2 + 1) * 3);
      mantleBorderGeo.setAttribute('position', new THREE.BufferAttribute(borderPos, 3));
      const mantleBorderMat = new THREE.LineBasicMaterial({color: COLORS.edgeIndigo});
      const mantleBorder = new THREE.Line(mantleBorderGeo, mantleBorderMat);
      mantleBorder.renderOrder = 2;
      mantlePivot.add(mantleBorder);
      mantleRec.edgeMat = mantleBorderMat;

      // Top cap pivot anchored at (0, h, 0) in mantlePivot
      const topCapPivot = new THREE.Group();
      topCapPivot.position.set(0, h, 0);
      mantlePivot.add(topCapPivot);

      const topGeo = new THREE.CircleGeometry(r, segs);
      topGeo.translate(0, r, 0);
      const topRing: THREE.Vector3[] = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        topRing.push(new THREE.Vector3(r * Math.cos(a), r + r * Math.sin(a), 0));
      }
      registerFace(topGeo, topCapPivot, topRing, {
        isBase: false,
        edgeColor: COLORS.edgeIndigo,
        localCenter: new THREE.Vector3(0, r, 0),
      });

      const arcLen = Math.PI * 2 * r;
      const updateCylinderMantle = (uRoll: number) => {
        const thetaTotal = THREE.MathUtils.lerp(Math.PI * 2, 0.0008, uRoll);
        const rho = arcLen / thetaTotal;
        const pos = mantleGeo.attributes.position as THREE.BufferAttribute;
        const bPos = mantleBorderGeo.attributes.position as THREE.BufferAttribute;

        for (let i = 0; i < cols; i++) {
          const s = i / segs - 0.5;
          const ang = s * thetaTotal;
          const x = rho * Math.sin(ang);
          const z = rho * (1 - Math.cos(ang));
          pos.setXYZ(i * 2, x, 0, z);
          pos.setXYZ(i * 2 + 1, x, h, z);
          // Bottom edge forward, then top edge backward to form closed outline
          bPos.setXYZ(i, x, 0, z);
          bPos.setXYZ(cols * 2 - 1 - i, x, h, z);
        }
        // Close border loop back to start
        bPos.setXYZ(cols * 2, bPos.getX(0), bPos.getY(0), bPos.getZ(0));
        pos.needsUpdate = true;
        bPos.needsUpdate = true;
        mantleGeo.computeVertexNormals();
        mantleGeo.computeBoundingSphere();

        // Keep label centered on front/middle of mantle
        mantleRec.localCenter.set(0, h / 2, THREE.MathUtils.lerp(r * 0.9, 0.02, uRoll));
      };

      unfoldUpdater = (t: number) => {
        const uRoll = smoothstep(0, 0.85, t);
        const uTilt = smoothstep(0.18, 1, t);
        updateCylinderMantle(uRoll);
        mantlePivot.rotation.x = -uTilt * (Math.PI / 2);
        topCapPivot.rotation.x = (1 - uTilt) * (Math.PI / 2);
      };
      updateCylinderMantle(0);

      // X-ray internal axis & radius
      xrayGroup.add(
        createSegmentLine(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, h, 0),
          COLORS.edgeAccent,
          true,
          false,
          0.95,
        ),
      );
      xrayGroup.add(
        createSegmentLine(
          new THREE.Vector3(0, h, 0),
          new THREE.Vector3(r, h, 0),
          COLORS.edgeBase,
          true,
          false,
          0.85,
        ),
      );
      xrayGroup.add(
        createRightAngleMarker(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(1, 0, 0),
          new THREE.Vector3(0, 1, 0),
          Math.min(0.18, Math.min(r, h) * 0.25),
          COLORS.edgeAccent,
        ),
      );

      // Radius bar on base
      dimensionGroup.add(
        createSegmentLine(
          new THREE.Vector3(0, 0.01, 0),
          new THREE.Vector3(r, 0.01, 0),
          COLORS.edgeBase,
          false,
          false,
          0.95,
        ),
      );
      const centerDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 10, 10),
        new THREE.MeshBasicMaterial({color: COLORS.edgeBase}),
      );
      dimensionGroup.add(centerDot);
      dimAnchors.push({
        id: 'r',
        text: `r = ${formatNum(rRaw)} ${unit}`,
        accent: 'emerald',
        position: new THREE.Vector3(r * 0.52, 0.07, 0.08),
      });

      const barH = createDimensionBar(
        new THREE.Vector3(r, 0, 0),
        new THREE.Vector3(r, h, 0),
        new THREE.Vector3(1, 0, 0),
        0.26,
        COLORS.edgeAccent,
      );
      dimensionGroup.add(barH.group);
      dimAnchors.push({
        id: 'h',
        text: `h = ${formatNum(hRaw)} ${unit}`,
        accent: 'accent',
        position: barH.midpoint.clone().add(new THREE.Vector3(0.15, 0, 0)),
        hideWhenUnfolded: true,
      });
      break;
    }

    case 'cone': {
      foldable = true;
      const rRaw = dims.r ?? 3;
      const hRaw = dims.h ?? 5;
      const sRaw = Math.sqrt(rRaw * rRaw + hRaw * hRaw);
      const r = rRaw * scale;
      const h = hRaw * scale;
      const slant = Math.sqrt(r * r + h * h);
      const segs = isSoftware ? 28 : 40;

      // Base disk on y = 0
      const botGeo = new THREE.CircleGeometry(r, segs);
      botGeo.rotateX(-Math.PI / 2);
      const botRing: THREE.Vector3[] = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        botRing.push(new THREE.Vector3(r * Math.cos(a), 0, r * Math.sin(a)));
      }
      registerFace(botGeo, root, botRing, {
        isBase: true,
        edgeColor: COLORS.edgeBase,
        localCenter: new THREE.Vector3(0, 0.02, 0),
      });

      // Cone pivot anchored at back rim (0, 0, -r)
      const conePivot = new THREE.Group();
      conePivot.position.set(0, 0, -r);
      root.add(conePivot);

      const cols = segs + 1;
      // Vertex 0 = apex, vertices 1..cols = rim arc
      const posArr = new Float32Array((cols + 1) * 3);
      const indices: number[] = [];
      for (let i = 0; i < segs; i++) {
        indices.push(0, i + 1, i + 2);
      }
      const coneGeo = new THREE.BufferGeometry();
      coneGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      coneGeo.setIndex(indices);

      const mantleRec = registerFace(coneGeo, conePivot, null, {
        isBase: false,
        localCenter: new THREE.Vector3(0, slant * 0.45, 0.2),
        addDashedBack: false,
      });

      const borderGeo = new THREE.BufferGeometry();
      const borderArr = new Float32Array((cols + 2) * 3);
      borderGeo.setAttribute('position', new THREE.BufferAttribute(borderArr, 3));
      const borderMat = new THREE.LineBasicMaterial({color: COLORS.edgeIndigo});
      const borderLine = new THREE.Line(borderGeo, borderMat);
      borderLine.renderOrder = 2;
      conePivot.add(borderLine);
      mantleRec.edgeMat = borderMat;

      const beta0 = Math.asin(THREE.MathUtils.clamp(r / slant, 0.05, 0.99));
      const closedTilt = Math.atan2(r, h);

      const updateConeMantle = (uRoll: number) => {
        const beta = THREE.MathUtils.lerp(beta0, Math.PI / 2, uRoll);
        const sinB = Math.sin(beta);
        const cosB = Math.cos(beta);
        const rB = slant * sinB;
        const hB = slant * cosB;
        const phiTotal = (Math.PI * 2 * r) / rB;

        const pos = coneGeo.attributes.position as THREE.BufferAttribute;
        const bPos = borderGeo.attributes.position as THREE.BufferAttribute;

        // Apex at (0, slant, 0) in conePivot
        pos.setXYZ(0, 0, slant, 0);
        bPos.setXYZ(0, 0, slant, 0);

        for (let i = 0; i < cols; i++) {
          const u = i / segs - 0.5;
          const ang = u * phiTotal;
          const px = rB * Math.sin(ang);
          const py = -hB;
          const pz = -rB * Math.cos(ang);

          // Rotate by -beta around X so u=0 lands at (0, -slant, 0)
          const yr = py * cosB + pz * sinB;
          const zr = -py * sinB + pz * cosB;

          const fx = px;
          const fy = slant + yr;
          const fz = zr;

          pos.setXYZ(i + 1, fx, fy, fz);
          bPos.setXYZ(i + 1, fx, fy, fz);
        }
        bPos.setXYZ(cols + 1, 0, slant, 0);
        pos.needsUpdate = true;
        bPos.needsUpdate = true;
        coneGeo.computeVertexNormals();
        coneGeo.computeBoundingSphere();

        mantleRec.localCenter.set(0, slant * 0.45, THREE.MathUtils.lerp(r * 0.55, 0.02, uRoll));
      };

      unfoldUpdater = (t: number) => {
        const uTilt = smoothstep(0, 0.72, t);
        const uRoll = smoothstep(0.18, 1, t);
        updateConeMantle(uRoll);
        conePivot.rotation.x = THREE.MathUtils.lerp(closedTilt, -Math.PI / 2, uTilt);
      };
      updateConeMantle(0);

      // Right triangle inside: (0,0,0) -> (r,0,0) -> (0,h,0)
      xrayGroup.add(
        createSegmentLine(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, h, 0),
          COLORS.edgeAccent,
          true,
          false,
          0.95,
        ),
      );
      xrayGroup.add(
        createSegmentLine(
          new THREE.Vector3(r, 0, 0),
          new THREE.Vector3(0, h, 0),
          COLORS.edgeAmber,
          true,
          false,
          0.95,
        ),
      );
      xrayGroup.add(
        createRightAngleMarker(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(1, 0, 0),
          new THREE.Vector3(0, 1, 0),
          Math.min(0.18, Math.min(r, h) * 0.25),
          COLORS.edgeAccent,
        ),
      );

      // Internal height dashed always visible when showDimensions
      dimensionGroup.add(
        createSegmentLine(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, h, 0),
          COLORS.edgeAccent,
          true,
          false,
          0.75,
        ),
      );
      dimAnchors.push({
        id: 'h',
        text: `h = ${formatNum(hRaw)} ${unit}`,
        accent: 'accent',
        position: new THREE.Vector3(-0.1, h * 0.5, 0),
        hideWhenUnfolded: true,
      });

      if (dims.baseAreaLabel) {
        dimAnchors.push({
          id: 'G',
          text: `G = ${dims.baseAreaLabel}`,
          accent: 'emerald',
          position: new THREE.Vector3(0, 0.05, r * 0.42),
        });
      } else {
        dimensionGroup.add(
          createSegmentLine(
            new THREE.Vector3(0, 0.01, 0),
            new THREE.Vector3(r, 0.01, 0),
            COLORS.edgeBase,
            false,
            false,
            0.95,
          ),
        );
        dimAnchors.push({
          id: 'r',
          text: `r = ${formatNum(rRaw)} ${unit}`,
          accent: 'emerald',
          position: new THREE.Vector3(r * 0.55, 0.07, 0.08),
        });
      }

      dimAnchors.push({
        id: 's',
        text: `s ≈ ${formatNum(sRaw)} ${unit}`,
        accent: 'amber',
        position: new THREE.Vector3(r * 0.58, h * 0.55, 0),
        onlyXray: true,
        hideWhenUnfolded: true,
      });
      break;
    }

    case 'coneFrustum': {
      foldable = false;
      const RRaw = dims.R ?? 4;
      const rRaw = dims.r ?? 2;
      const hRaw = dims.h ?? 4;
      const sRaw = Math.sqrt((RRaw - rRaw) ** 2 + hRaw * hRaw);
      const R = RRaw * scale;
      const r = rRaw * scale;
      const h = hRaw * scale;
      const segs = isSoftware ? 28 : 44;

      // Bottom circle
      const botGeo = new THREE.CircleGeometry(R, segs);
      botGeo.rotateX(-Math.PI / 2);
      const botRing: THREE.Vector3[] = [];
      const topRing: THREE.Vector3[] = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        botRing.push(new THREE.Vector3(R * Math.cos(a), 0, R * Math.sin(a)));
        topRing.push(new THREE.Vector3(r * Math.cos(a), h, r * Math.sin(a)));
      }
      registerFace(botGeo, root, botRing, {
        isBase: true,
        edgeColor: COLORS.edgeBase,
        localCenter: new THREE.Vector3(0, 0.02, 0),
      });

      // Top circle
      const topGeo = new THREE.CircleGeometry(r, segs);
      topGeo.rotateX(-Math.PI / 2);
      topGeo.translate(0, h, 0);
      registerFace(topGeo, root, topRing, {
        isBase: false,
        edgeColor: COLORS.edgeIndigo,
        localCenter: new THREE.Vector3(0, h, 0),
      });

      // Side conical surface
      const sideGeo = new THREE.CylinderGeometry(r, R, h, segs, 1, true);
      sideGeo.translate(0, h / 2, 0);
      registerFace(sideGeo, root, null, {
        isBase: false,
        localCenter: new THREE.Vector3(0, h / 2, (R + r) * 0.5),
        addDashedBack: false,
      });

      // 4 crisp profile meridian lines
      for (const ang of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
        const p1 = new THREE.Vector3(R * Math.cos(ang), 0, R * Math.sin(ang));
        const p2 = new THREE.Vector3(r * Math.cos(ang), h, r * Math.sin(ang));
        root.add(createSegmentLine(p1, p2, COLORS.edgeIndigo, false, true, 0.35));
      }

      // X-ray trapezoid helper (h, r, R, drop height, slant s)
      xrayGroup.add(
        createSegmentLine(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h, 0), COLORS.edgeAccent, true, false, 0.95),
      );
      xrayGroup.add(
        createSegmentLine(new THREE.Vector3(r, 0, 0), new THREE.Vector3(r, h, 0), COLORS.edgeAccent, true, false, 0.7),
      );
      xrayGroup.add(
        createSegmentLine(new THREE.Vector3(r, h, 0), new THREE.Vector3(R, 0, 0), COLORS.edgeAmber, true, false, 0.95),
      );
      xrayGroup.add(
        createRightAngleMarker(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(1, 0, 0),
          new THREE.Vector3(0, 1, 0),
          Math.min(0.16, Math.min(R, h) * 0.2),
          COLORS.edgeAccent,
        ),
      );

      // Dimensions R, r, h
      dimensionGroup.add(
        createSegmentLine(new THREE.Vector3(0, 0.01, 0), new THREE.Vector3(R, 0.01, 0), COLORS.edgeBase, false, false, 0.95),
      );
      dimensionGroup.add(
        createSegmentLine(new THREE.Vector3(0, h + 0.01, 0), new THREE.Vector3(r, h + 0.01, 0), COLORS.edgeIndigo, false, false, 0.95),
      );
      dimensionGroup.add(
        createSegmentLine(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h, 0), COLORS.edgeAccent, true, false, 0.75),
      );

      dimAnchors.push(
        {
          id: 'R',
          text: `R = ${formatNum(RRaw)} ${unit}`,
          accent: 'emerald',
          position: new THREE.Vector3(R * 0.55, 0.06, 0.1),
        },
        {
          id: 'r',
          text: `r = ${formatNum(rRaw)} ${unit}`,
          accent: 'indigo',
          position: new THREE.Vector3(r * 0.52, h + 0.12, 0),
        },
        {
          id: 'h',
          text: `h = ${formatNum(hRaw)} ${unit}`,
          accent: 'accent',
          position: new THREE.Vector3(-0.14, h * 0.5, 0),
        },
        {
          id: 's',
          text: `s ≈ ${formatNum(sRaw)} ${unit}`,
          accent: 'amber',
          position: new THREE.Vector3((R + r) * 0.5 + 0.14, h * 0.5, 0),
          onlyXray: true,
        },
      );
      break;
    }

    case 'pyramidFrustum': {
      foldable = false;
      const aRaw = dims.a ?? 5;
      const bRaw = dims.b ?? 2.5;
      const hRaw = dims.h ?? 4;
      const hsRaw = Math.sqrt(hRaw * hRaw + ((aRaw - bRaw) / 2) ** 2);
      const ha = (aRaw * scale) / 2;
      const hb = (bRaw * scale) / 2;
      const h = hRaw * scale;

      const bot = [
        new THREE.Vector3(-ha, 0, ha),
        new THREE.Vector3(ha, 0, ha),
        new THREE.Vector3(ha, 0, -ha),
        new THREE.Vector3(-ha, 0, -ha),
      ];
      const top = [
        new THREE.Vector3(-hb, h, hb),
        new THREE.Vector3(hb, h, hb),
        new THREE.Vector3(hb, h, -hb),
        new THREE.Vector3(-hb, h, -hb),
      ];

      addFlatXZFace(bot, root, true, COLORS.edgeBase);

      const topGeo = new THREE.PlaneGeometry(hb * 2, hb * 2);
      topGeo.rotateX(-Math.PI / 2);
      topGeo.translate(0, h, 0);
      registerFace(topGeo, root, top, {
        isBase: false,
        localCenter: new THREE.Vector3(0, h, 0),
      });

      for (let k = 0; k < 4; k++) {
        const p0 = bot[k];
        const p1 = bot[(k + 1) % 4];
        const p2 = top[(k + 1) % 4];
        const p3 = top[k];
        const quadGeo = new THREE.BufferGeometry();
        quadGeo.setAttribute(
          'position',
          new THREE.BufferAttribute(
            new Float32Array([
              p0.x, p0.y, p0.z,
              p1.x, p1.y, p1.z,
              p2.x, p2.y, p2.z,
              p0.x, p0.y, p0.z,
              p2.x, p2.y, p2.z,
              p3.x, p3.y, p3.z,
            ]),
            3,
          ),
        );
        quadGeo.computeVertexNormals();
        registerFace(quadGeo, root, [p0, p1, p2, p3], {
          isBase: false,
          localCenter: centroid3([p0, p1, p2, p3]),
        });
      }

      // X-ray helpers
      xrayGroup.add(
        createSegmentLine(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h, 0), COLORS.edgeAccent, true, false, 0.95),
      );
      xrayGroup.add(
        createSegmentLine(new THREE.Vector3(hb, 0, 0), new THREE.Vector3(hb, h, 0), COLORS.edgeAccent, true, false, 0.7),
      );
      xrayGroup.add(
        createSegmentLine(new THREE.Vector3(hb, h, 0), new THREE.Vector3(ha, 0, 0), COLORS.edgeAmber, true, false, 0.95),
      );
      xrayGroup.add(
        createRightAngleMarker(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(1, 0, 0),
          new THREE.Vector3(0, 1, 0),
          Math.min(0.16, h * 0.2),
          COLORS.edgeAccent,
        ),
      );

      const barA = createDimensionBar(bot[0], bot[1], new THREE.Vector3(0, 0, 1), 0.25, COLORS.edgeBase);
      dimensionGroup.add(barA.group);
      const barB = createDimensionBar(top[0], top[1], new THREE.Vector3(0, 0, 1), 0.2, COLORS.edgeIndigo);
      dimensionGroup.add(barB.group);
      dimensionGroup.add(
        createSegmentLine(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h, 0), COLORS.edgeAccent, true, false, 0.75),
      );

      dimAnchors.push(
        {id: 'a', text: `a = ${formatNum(aRaw)} ${unit}`, accent: 'emerald', position: barA.midpoint.clone().add(new THREE.Vector3(0, 0.04, 0.12))},
        {id: 'b', text: `b = ${formatNum(bRaw)} ${unit}`, accent: 'indigo', position: barB.midpoint.clone().add(new THREE.Vector3(0, 0.08, 0.1))},
        {id: 'h', text: `h = ${formatNum(hRaw)} ${unit}`, accent: 'accent', position: new THREE.Vector3(-0.12, h * 0.5, 0)},
        {id: 'hs', text: `hₛ ≈ ${formatNum(hsRaw)} ${unit}`, accent: 'amber', position: new THREE.Vector3((ha + hb) * 0.5 + 0.14, h * 0.5, 0), onlyXray: true},
      );
      break;
    }

    case 'sphere': {
      foldable = false;
      const rRaw = dims.r ?? 3;
      const r = rRaw * scale;
      const segs = isSoftware ? 28 : 44;

      const sGeo = new THREE.SphereGeometry(r, segs, Math.round(segs * 0.75));
      sGeo.translate(0, r, 0);
      registerFace(sGeo, root, null, {
        isBase: false,
        localCenter: new THREE.Vector3(0, r * 1.15, r * 0.6),
        addDashedBack: false,
      });

      // Crisp colored great-circle rings (equator emerald, 2 meridians indigo)
      const makeCirclePts = (axis: 'xz' | 'xy' | 'yz') => {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i < 64; i++) {
          const a = (i / 64) * Math.PI * 2;
          if (axis === 'xz') pts.push(new THREE.Vector3(r * Math.cos(a), r, r * Math.sin(a)));
          else if (axis === 'xy') pts.push(new THREE.Vector3(r * Math.cos(a), r + r * Math.sin(a), 0));
          else pts.push(new THREE.Vector3(0, r + r * Math.sin(a), r * Math.cos(a)));
        }
        return pts;
      };
      root.add(createLoopLine(makeCirclePts('xz'), COLORS.edgeBase, 0.92));
      root.add(createLoopLine(makeCirclePts('xy'), COLORS.edgeIndigo, 0.72));
      root.add(createLoopLine(makeCirclePts('yz'), COLORS.edgeIndigo, 0.42));

      // Subtle translucent equatorial disk inside in X-ray
      const eqGeo = new THREE.CircleGeometry(r, 40);
      eqGeo.rotateX(-Math.PI / 2);
      eqGeo.translate(0, r, 0);
      const eqMat = new THREE.MeshBasicMaterial({
        color: COLORS.edgeBase,
        transparent: true,
        opacity: 0.1,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      xrayGroup.add(new THREE.Mesh(eqGeo, eqMat));
      xrayGroup.add(
        createSegmentLine(
          new THREE.Vector3(-r, r, 0),
          new THREE.Vector3(r, r, 0),
          COLORS.edgeAmber,
          true,
          false,
          0.75,
        ),
      );
      xrayGroup.add(
        createSegmentLine(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 2 * r, 0),
          COLORS.edgeAccent,
          true,
          false,
          0.65,
        ),
      );

      // Radius vector r
      const center = new THREE.Vector3(0, r, 0);
      const rim = new THREE.Vector3(r, r, 0);
      dimensionGroup.add(createSegmentLine(center, rim, COLORS.edgeBase, false, false, 0.98));
      const cDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.04, 12, 12),
        new THREE.MeshBasicMaterial({color: COLORS.edgeBase}),
      );
      cDot.position.copy(center);
      dimensionGroup.add(cDot);

      dimAnchors.push(
        {
          id: 'r',
          text: `r = ${formatNum(rRaw)} ${unit}`,
          accent: 'emerald',
          position: new THREE.Vector3(r * 0.52, r + 0.13, 0.06),
        },
        {
          id: 'd',
          text: `d = ${formatNum(rRaw * 2)} ${unit}`,
          accent: 'amber',
          position: new THREE.Vector3(-r * 0.48, r - 0.16, 0),
          onlyXray: true,
        },
      );
      break;
    }

    case 'doubleCube':
    case 'lComposite': {
      foldable = false;
      const aRaw = dims.a ?? (spec.solid === 'doubleCube' ? 3 : 2.5);
      const a = aRaw * scale;

      const coords: [number, number, number][] =
        spec.solid === 'doubleCube'
          ? [
              [-0.5, 0, 0],
              [0.5, 0, 0],
            ]
          : [
              [-0.5, 0, 0],
              [0.5, 0, 0],
              [-0.5, 1, 0],
            ];

      const coordKey = (x: number, y: number, z: number) =>
        `${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}`;
      const occupied = new Set(coords.map(([x, y, z]) => coordKey(x, y, z)));

      const dirs: {
        dx: number;
        dy: number;
        dz: number;
        rot: [number, number, number];
        isBase?: boolean;
      }[] = [
        {dx: 0, dy: -1, dz: 0, rot: [Math.PI / 2, 0, 0], isBase: true},
        {dx: 0, dy: 1, dz: 0, rot: [-Math.PI / 2, 0, 0]},
        {dx: 0, dy: 0, dz: 1, rot: [0, 0, 0]},
        {dx: 0, dy: 0, dz: -1, rot: [0, Math.PI, 0]},
        {dx: 1, dy: 0, dz: 0, rot: [0, Math.PI / 2, 0]},
        {dx: -1, dy: 0, dz: 0, rot: [0, -Math.PI / 2, 0]},
      ];

      const seenSeams = new Set<string>();
      const half = a / 2;

      for (const [cx, cy, cz] of coords) {
        const wx = cx * a;
        const wy = cy * a + half;
        const wz = cz * a;

        for (const d of dirs) {
          const nx = cx + d.dx;
          const ny = cy + d.dy;
          const nz = cz + d.dz;
          const isShared = occupied.has(coordKey(nx, ny, nz));

          if (isShared) {
            const pairKey = [coordKey(cx, cy, cz), coordKey(nx, ny, nz)].sort().join('|');
            if (!seenSeams.has(pairKey)) {
              seenSeams.add(pairKey);
              const seamGeo = new THREE.PlaneGeometry(a * 0.98, a * 0.98);
              const seamMat = new THREE.MeshBasicMaterial({
                color: COLORS.glassSeam,
                transparent: true,
                opacity: 0.24,
                side: THREE.DoubleSide,
                depthWrite: false,
              });
              const seamMesh = new THREE.Mesh(seamGeo, seamMat);
              seamMesh.position.set(wx + d.dx * half, wy + d.dy * half, wz + d.dz * half);
              seamMesh.rotation.set(d.rot[0], d.rot[1], d.rot[2]);
              root.add(seamMesh);

              const seamBorder = createDashedLoop(
                [
                  new THREE.Vector3(-half, -half, 0),
                  new THREE.Vector3(half, -half, 0),
                  new THREE.Vector3(half, half, 0),
                  new THREE.Vector3(-half, half, 0),
                ],
                COLORS.edgeAccent,
                0.08,
                0.05,
                0.85,
              );
              seamBorder.position.copy(seamMesh.position);
              seamBorder.rotation.copy(seamMesh.rotation);
              root.add(seamBorder);
            }
            continue;
          }

          const holder = new THREE.Group();
          holder.position.set(wx + d.dx * half, wy + d.dy * half, wz + d.dz * half);
          holder.rotation.set(d.rot[0], d.rot[1], d.rot[2]);
          root.add(holder);

          const pGeo = new THREE.PlaneGeometry(a, a);
          const loopPts = [
            new THREE.Vector3(-half, -half, 0),
            new THREE.Vector3(half, -half, 0),
            new THREE.Vector3(half, half, 0),
            new THREE.Vector3(-half, half, 0),
          ];
          registerFace(pGeo, holder, loopPts, {
            isBase: Boolean(d.isBase && cy === 0),
            localCenter: new THREE.Vector3(0, 0, 0),
          });
        }
      }

      const barA = createDimensionBar(
        new THREE.Vector3(-a, 0, half),
        new THREE.Vector3(0, 0, half),
        new THREE.Vector3(0, 0, 1),
        0.26,
        COLORS.edgeIndigo,
      );
      dimensionGroup.add(barA.group);
      dimAnchors.push({
        id: 'a',
        text: `a = ${formatNum(aRaw)} ${unit}`,
        accent: 'indigo',
        position: barA.midpoint.clone().add(new THREE.Vector3(0, 0.04, 0.13)),
      });

      const barTotal = createDimensionBar(
        new THREE.Vector3(a, 0, half),
        new THREE.Vector3(a, a, half),
        new THREE.Vector3(1, 0, 0),
        0.24,
        COLORS.edgeAccent,
      );
      dimensionGroup.add(barTotal.group);
      dimAnchors.push({
        id: 'h',
        text: `a = ${formatNum(aRaw)} ${unit}`,
        accent: 'accent',
        position: barTotal.midpoint.clone().add(new THREE.Vector3(0.14, 0, 0)),
      });
      break;
    }
  }

  const refreshMaterials = () => {
    const markedSet = new Set(markedOrder);
    for (const rec of faceRecords) {
      const isMarked = markedSet.has(rec.id);
      const isHover = hoveredFaceId === rec.id;

      if (isMarked) {
        rec.material.color.setHex(COLORS.glassMarked);
        rec.material.opacity = xrayEnabled ? 0.42 : 0.62;
        if (rec.edgeMat) rec.edgeMat.color.setHex(COLORS.edgeMarked);
      } else if (isHover) {
        rec.material.color.setHex(COLORS.glassHover);
        rec.material.opacity = xrayEnabled ? 0.28 : 0.5;
        if (rec.edgeMat) {
          rec.edgeMat.color.setHex(rec.isBase ? COLORS.edgeBase : COLORS.edgeIndigo);
        }
      } else {
        rec.material.color.setHex(rec.isBase ? COLORS.glassBottom : COLORS.glassBase);
        if (xrayEnabled) {
          rec.material.opacity = rec.isBase ? 0.16 : 0.1;
        } else {
          rec.material.opacity = rec.isBase ? 0.44 : 0.34;
        }
        if (rec.edgeMat) {
          rec.edgeMat.color.setHex(rec.isBase ? COLORS.edgeBase : COLORS.edgeIndigo);
        }
      }
      rec.material.needsUpdate = true;
    }

    // Show/hide dashed hidden back-edges attached to folding flaps
    root.traverse((obj) => {
      if (obj.userData.isDashedBack) {
        obj.visible = xrayEnabled;
      }
    });
    xrayGroup.visible = xrayEnabled && unfoldValue < 0.08;
    dimensionGroup.visible = dimsVisible && unfoldValue < 0.12;
    unitGridGroup.visible = unfoldValue < 0.04;
  };

  const setUnfold = (t: number) => {
    unfoldValue = THREE.MathUtils.clamp(t, 0, 1);
    if (foldable) {
      unfoldUpdater(unfoldValue);
    }
    root.updateMatrixWorld(true);
    refreshMaterials();
  };

  const setXray = (enabled: boolean) => {
    xrayEnabled = enabled;
    refreshMaterials();
  };

  const setShowDimensions = (visible: boolean) => {
    dimsVisible = visible;
    refreshMaterials();
  };

  const setMarkedFaces = (order: number[]) => {
    markedOrder = [...order];
    refreshMaterials();
  };

  const setHoveredFace = (faceId: number | null) => {
    if (hoveredFaceId === faceId) return;
    hoveredFaceId = faceId;
    refreshMaterials();
  };

  const getDimensionAnchors = (): DimensionAnchor3D[] => {
    if (!dimsVisible && !xrayEnabled) return [];
    const unknownKey = spec.dimensions?.unknownDimension;
    return dimAnchors
      .filter((a) => {
        if (a.onlyXray && !xrayEnabled) return false;
        if (!a.onlyXray && !dimsVisible) return false;
        if (a.hideWhenUnfolded && unfoldValue >= 0.12) return false;
        if (unfoldValue >= 0.12 && a.id !== 'a' && a.id !== 'r' && a.id !== 'G') return false;
        return true;
      })
      .map((a) => {
        if (unknownKey && a.id === unknownKey) {
          return {
            ...a,
            text: `${unknownKey} = ?`,
            accent: 'accent' as SemanticAccent,
          };
        }
        return a;
      });
  };

  const getFaceLabelAnchors = (): FaceLabelAnchor3D[] => {
    if (markedOrder.length === 0) return [];
    root.updateMatrixWorld(true);
    const out: FaceLabelAnchor3D[] = [];
    markedOrder.forEach((faceId, idx) => {
      const rec = faceRecords[faceId];
      if (!rec) return;
      const worldPos = rec.localCenter.clone().applyMatrix4(rec.mesh.matrixWorld);
      out.push({faceId, order: idx + 1, position: worldPos});
    });
    return out;
  };

  const getFrameInfo = (): {center: THREE.Vector3; radius: number} => {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const rec of faceRecords) {
      box.expandByObject(rec.mesh);
    }
    if (box.isEmpty()) {
      return {center: new THREE.Vector3(0, 0.9, 0), radius: 1.6};
    }
    const sphere = new THREE.Sphere();
    box.getBoundingSphere(sphere);
    return {
      center: sphere.center,
      radius: Math.max(0.85, sphere.radius),
    };
  };

  const dispose = () => {
    root.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh ||
        obj instanceof THREE.Line ||
        obj instanceof THREE.LineSegments ||
        obj instanceof THREE.LineLoop
      ) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  // Apply initial state
  setUnfold(spec.initialUnfold ?? 0);
  setXray(spec.initialXray ?? false);
  setShowDimensions(spec.showDimensions ?? true);

  return {
    root,
    faceMeshes: faceRecords.map((r) => r.mesh),
    totalSelectableFaces: faceRecords.length,
    foldable,
    setUnfold,
    setXray,
    setShowDimensions,
    setMarkedFaces,
    setHoveredFace,
    getDimensionAnchors,
    getFaceLabelAnchors,
    getFrameInfo,
    dispose,
  };
}
