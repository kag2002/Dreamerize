import * as THREE from 'three';

export interface FallbackPmremHandle {
  renderTarget: THREE.WebGLRenderTarget;
  dispose: () => void;
}

export interface FallbackPmremOptions {
  intensity?: number;
  skyTopHex?: number;
  horizonHex?: number;
  groundHex?: number;
  sunHex?: number;
}

/**
 * Generates a lightweight one-shot sky-ground PMREM environment map for worlds
 * that do not already provide a custom `scene.environment`. Zero runtime GPU cost
 * after baking, and dramatically enriches PBR reflections on porcelain, lacquer,
 * bronze, marble, and glazed tiles.
 */
export function attachFallbackPmremEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer | null | undefined,
  options: FallbackPmremOptions = {},
): FallbackPmremHandle | null {
  if (!scene || scene.environment) return null;
  if (typeof document === 'undefined' || !renderer || typeof renderer.getContext !== 'function') {
    return null;
  }

  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  try {
    gl = renderer.getContext();
  } catch {
    return null;
  }
  if (!gl) return null;

  let pmrem: THREE.PMREMGenerator | null = null;
  let domeGeo: THREE.SphereGeometry | null = null;
  let domeMat: THREE.ShaderMaterial | null = null;
  let sunGeo: THREE.CircleGeometry | null = null;
  let sunMat: THREE.MeshBasicMaterial | null = null;

  try {
    const envScene = new THREE.Scene();

    domeGeo = new THREE.SphereGeometry(20, 16, 12);
    domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uSkyTop: { value: new THREE.Color(options.skyTopHex ?? 0x5c89c8) },
        uHorizon: { value: new THREE.Color(options.horizonHex ?? 0xe8dfd0) },
        uGround: { value: new THREE.Color(options.groundHex ?? 0x6b6052) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSkyTop;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        varying vec3 vDir;
        void main() {
          float y = vDir.y;
          vec3 col = y >= 0.0
            ? mix(uHorizon, uSkyTop, pow(clamp(y, 0.0, 1.0), 0.65))
            : mix(uHorizon, uGround, pow(clamp(-y, 0.0, 1.0), 0.75));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    envScene.add(new THREE.Mesh(domeGeo, domeMat));

    // Soft warm sun key disc for crisp specular highlights on glazes and metals
    sunGeo = new THREE.CircleGeometry(3.2, 16);
    sunMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(options.sunHex ?? 0xfff1d6).multiplyScalar(2.4),
      toneMapped: false,
    });
    const sunMesh = new THREE.Mesh(sunGeo, sunMat);
    sunMesh.position.set(10, 12, -10);
    sunMesh.lookAt(0, 0, 0);
    envScene.add(sunMesh);

    pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader?.();
    const rt = pmrem.fromScene(envScene, 0.04);

    scene.environment = rt.texture;
    scene.environmentIntensity = options.intensity ?? 0.52;

    let disposed = false;
    return {
      renderTarget: rt,
      dispose: () => {
        if (disposed) return;
        disposed = true;
        if (scene.environment === rt.texture) {
          scene.environment = null;
        }
        rt.dispose();
      },
    };
  } catch {
    return null;
  } finally {
    sunGeo?.dispose();
    sunMat?.dispose();
    domeGeo?.dispose();
    domeMat?.dispose();
    pmrem?.dispose();
  }
}
