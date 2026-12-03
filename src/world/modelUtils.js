// AIGEN - Helper bersama untuk normalisasi ukuran & material model GLTF/GLB
import * as THREE from 'three/webgpu';

/**
 * Menormalkan ukuran dan titik pusat model GLTF agar proporsional di dunia 3D.
 */
export function normalizeModel(rawModel, targetSize, initialRotation) {
  const inner = new THREE.Group();
  inner.add(rawModel);
  inner.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(inner);
  const size = new THREE.Vector3();
  box.getSize(size);

  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scale = targetSize / maxDim;
  inner.scale.setScalar(scale);
  inner.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(inner);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  inner.position.sub(scaledCenter);

  // Pastikan material PBR memiliki respons cahaya yang jelas
  rawModel.traverse((child) => {
    if (child.isMesh && child.material) {
      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];
      for (const mat of materials) {
        if (mat.isMeshStandardMaterial && mat.metalness > 0.7) {
          mat.roughness = Math.min(mat.roughness, 0.45);
        }
      }
    }
  });

  const pivot = new THREE.Group();
  pivot.add(inner);
  if (initialRotation) {
    pivot.rotation.set(
      initialRotation.x || 0,
      initialRotation.y || 0,
      initialRotation.z || 0
    );
  }
  return pivot;
}
