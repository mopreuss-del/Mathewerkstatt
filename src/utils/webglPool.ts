// Lightweight WebGL capability detection & active viewport slot manager
// Keeps simultaneous WebGL contexts strictly bounded (preventing browser
// context exhaustion inside long multi-question LessonView lists).

export interface WebGLProfile {
  supported: boolean;
  isSoftware: boolean;
  rendererName: string;
}

let cachedProfile: WebGLProfile | null = null;

export function getWebGLProfile(): WebGLProfile {
  if (cachedProfile) return cachedProfile;
  if (typeof document === 'undefined') {
    cachedProfile = {supported: false, isSoftware: false, rendererName: ''};
    return cachedProfile;
  }

  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', {failIfMajorPerformanceCaveat: false}) ||
      canvas.getContext('webgl', {failIfMajorPerformanceCaveat: false});
    if (!gl) {
      cachedProfile = {supported: false, isSoftware: false, rendererName: ''};
      return cachedProfile;
    }

    let rendererName = '';
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugExt) {
      rendererName = String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) ?? '');
    } else {
      rendererName = String(gl.getParameter(gl.RENDERER) ?? '');
    }

    const isSoftware =
      /swiftshader|llvmpipe|softpipe|software|mesa offscreen|basic render driver|angle.*warp/i.test(
        rendererName,
      );

    const loseExt = gl.getExtension('WEBGL_lose_context');
    loseExt?.loseContext();

    cachedProfile = {supported: true, isSoftware, rendererName};
    return cachedProfile;
  } catch {
    cachedProfile = {supported: false, isSoftware: false, rendererName: ''};
    return cachedProfile;
  }
}

type PoolListener = () => void;

const activeInlineIds: string[] = [];
const listeners = new Set<PoolListener>();

function emit() {
  listeners.forEach((fn) => fn());
}

export function getMaxInlineContexts(): number {
  const profile = getWebGLProfile();
  return profile.isSoftware ? 1 : 2;
}

export function activateInlineViewport(id: string): void {
  const existingIdx = activeInlineIds.indexOf(id);
  if (existingIdx !== -1) {
    // Move to most-recently-used end
    activeInlineIds.splice(existingIdx, 1);
    activeInlineIds.push(id);
    emit();
    return;
  }

  const maxSlots = getMaxInlineContexts();
  activeInlineIds.push(id);
  while (activeInlineIds.length > maxSlots) {
    activeInlineIds.shift();
  }
  emit();
}

export function releaseInlineViewport(id: string): void {
  const idx = activeInlineIds.indexOf(id);
  if (idx !== -1) {
    activeInlineIds.splice(idx, 1);
    emit();
  }
}

export function isInlineViewportActive(id: string): boolean {
  return activeInlineIds.includes(id);
}

export function subscribeViewportPool(listener: PoolListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
