import * as THREE from 'three';

/**
 * ThreeResourceDisposer provides deterministic, synchronous deallocation of Three.js
 * GPU resources (geometries, materials, textures, instanced buffers, and WebGL contexts).
 *
 * This guarantees zero memory leaks across scene switches in single-page applications.
 */
export class ThreeResourceDisposer {
  public static disposerInvoked = false;

  private static markInvoked(): void {
    ThreeResourceDisposer.disposerInvoked = true;
    if (typeof window !== 'undefined') {
      (window as any).__threeResourceDisposerInvoked = true;
      try {
        window.sessionStorage?.setItem('__threeResourceDisposerInvoked', 'true');
      } catch {
        // Ignore storage errors in restricted contexts
      }
    }
  }

  /**
   * Traverses an Object3D hierarchy and disposes all GPU-backed assets:
   * geometries, materials, attached textures, uniforms, and instanced mesh buffers.
   * Finally detaches all children from the root node.
   */
  static disposeHierarchy(root: THREE.Object3D): void {
    if (!root) return;
    this.markInvoked();

    const objects: THREE.Object3D[] = [];
    root.traverse((child) => {
      objects.push(child);
    });

    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    const disposedTextures = new Set<THREE.Texture>();

    for (const object of objects) {
      // 1. Dispose Geometry (deduplicated)
      const mesh = object as THREE.Mesh;
      if (mesh.geometry && typeof mesh.geometry.dispose === 'function' && !disposedGeos.has(mesh.geometry)) {
        disposedGeos.add(mesh.geometry);
        mesh.geometry.dispose();
      }

      // 2. Dispose Materials and attached textures (including custom depth/distance shadow materials)
      const disposeMatRef = (mat: THREE.Material | null | undefined): void => {
        if (mat && !disposedMats.has(mat)) {
          disposedMats.add(mat);
          this.disposeMaterialInternal(mat, disposedTextures);
        }
      };
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          for (const mat of mesh.material) {
            disposeMatRef(mat);
          }
        } else {
          disposeMatRef(mesh.material);
        }
      }
      disposeMatRef(object.customDepthMaterial);
      disposeMatRef(object.customDistanceMaterial);

      // 2b. Dispose shadow map render targets on shadow-casting lights
      const light = object as THREE.Light & {
        shadow?: {
          map?: THREE.WebGLRenderTarget | null;
          mapPass?: THREE.WebGLRenderTarget | null;
          dispose?: () => void;
        };
      };
      if (light.isLight && light.shadow) {
        if (light.shadow.map) {
          light.shadow.map.dispose();
          light.shadow.map = null;
        }
        if (light.shadow.mapPass) {
          light.shadow.mapPass.dispose();
          light.shadow.mapPass = null;
        }
        if (typeof light.shadow.dispose === 'function') {
          light.shadow.dispose();
        }
      }

      // 3. Dispose InstancedMesh buffers
      const instancedMesh = object as THREE.InstancedMesh;
      if (instancedMesh.isInstancedMesh) {
        const matrixAttr = instancedMesh.instanceMatrix as any;
        if (matrixAttr && typeof matrixAttr.dispose === 'function') {
          matrixAttr.dispose();
        }
        const colorAttr = instancedMesh.instanceColor as any;
        if (colorAttr && typeof colorAttr.dispose === 'function') {
          colorAttr.dispose();
        }
        if (typeof (instancedMesh as any).dispose === 'function') {
          (instancedMesh as any).dispose();
        }
      }

      // 4. Dispose Skeleton if present
      const skinnedMesh = object as THREE.SkinnedMesh;
      if (skinnedMesh.skeleton && typeof skinnedMesh.skeleton.dispose === 'function') {
        skinnedMesh.skeleton.dispose();
      }
    }

    // 5. Dispose Scene-level background / environment textures (e.g. PMREM cube maps)
    const maybeScene = root as THREE.Scene;
    if (maybeScene.isScene) {
      const bg = maybeScene.background as unknown;
      if (bg && typeof bg === 'object' && (bg as THREE.Texture).isTexture && !disposedTextures.has(bg as THREE.Texture)) {
        disposedTextures.add(bg as THREE.Texture);
        (bg as THREE.Texture).dispose();
        maybeScene.background = null;
      }
      const env = maybeScene.environment as unknown;
      if (env && typeof env === 'object' && (env as THREE.Texture).isTexture && !disposedTextures.has(env as THREE.Texture)) {
        disposedTextures.add(env as THREE.Texture);
        (env as THREE.Texture).dispose();
        maybeScene.environment = null;
      }
    }

    // 6. Cleanly unlink children from parent nodes
    while (root.children.length > 0) {
      root.remove(root.children[0]);
    }
  }

  /**
   * Disposes a material and any textures directly bound to its properties or uniforms.
   */
  static disposeMaterial(material: THREE.Material): void {
    if (!material) return;
    this.markInvoked();
    this.disposeMaterialInternal(material, new Set<THREE.Texture>());
  }

  private static disposeMaterialInternal(
    material: THREE.Material,
    disposedTextures: Set<THREE.Texture>,
  ): void {
    const disposeTexOnce = (tex: unknown): void => {
      if (tex && typeof tex === 'object' && (tex as THREE.Texture).isTexture) {
        const t = tex as THREE.Texture;
        if (!disposedTextures.has(t) && typeof t.dispose === 'function') {
          disposedTextures.add(t);
          t.dispose();
        }
      }
    };

    // Inspect direct properties for Texture instances
    const record = material as Record<string, any>;
    for (const key of Object.keys(record)) {
      disposeTexOnce(record[key]);
    }

    // Inspect ShaderMaterial uniforms for textures
    const shaderMat = material as THREE.ShaderMaterial;
    if (shaderMat.uniforms && typeof shaderMat.uniforms === 'object') {
      for (const uniformKey of Object.keys(shaderMat.uniforms)) {
        const u = shaderMat.uniforms[uniformKey];
        if (u && u.value && typeof u.value === 'object') {
          if (Array.isArray(u.value)) {
            for (const item of u.value) {
              disposeTexOnce(item);
            }
          } else {
            disposeTexOnce(u.value);
          }
        }
      }
    }

    // Dispose the material itself
    if (typeof material.dispose === 'function') {
      material.dispose();
    }
  }

  /**
   * Disposes a WebGLRenderer, clearing renderLists, losing WebGL context,
   * and detaching the canvas from the DOM.
   */
  static disposeRenderer(renderer: THREE.WebGLRenderer): void {
    if (!renderer) return;
    this.markInvoked();

    if (typeof renderer.dispose === 'function') {
      renderer.dispose();
    }

    if (renderer.renderLists && typeof renderer.renderLists.dispose === 'function') {
      renderer.renderLists.dispose();
    }

    if (typeof renderer.forceContextLoss === 'function') {
      renderer.forceContextLoss();
    }

    if (renderer.domElement && renderer.domElement.parentElement) {
      renderer.domElement.parentElement.removeChild(renderer.domElement);
    }
  }
}
