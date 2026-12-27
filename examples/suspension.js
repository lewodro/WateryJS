import { InstancedMesh, Matrix4, Vector3, MeshBasicMaterial, PlaneGeometry } from 'three'

// WebGPU point primitives cannot sample a sprite using gl_PointCoord.
// A shared quad gives both renderers explicit UVs and the same world size.
export function suspension(scene, camera, positions, map, size, opacity, attenuate = false) {
  const mesh = new InstancedMesh(
    new PlaneGeometry(size, size),
    new MeshBasicMaterial({ map, opacity, transparent: true, depthWrite: false }),
    positions.count
  )
  mesh.frustumCulled = false
  mesh.renderOrder = -1
  scene.add(mesh)
  const matrix = new Matrix4(), facing = new Matrix4(), scale = new Vector3()
  return () => {
    facing.makeRotationFromQuaternion(camera.quaternion)
    matrix.copy(facing)
    for (let i = 0; i < positions.count; i++) {
      if (attenuate) {
        const depth = Math.max(0, -positions.getY(i))
        const radius = (.55 + .67 * ((i * 73) % 97) / 97) / (1 + depth * 1.8)
        matrix.copy(facing).scale(scale.setScalar(radius))
      }
      matrix.setPosition(positions.getX(i), positions.getY(i), positions.getZ(i))
      mesh.setMatrixAt(i, matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
}
