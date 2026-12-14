// Plain language:
//   Build the cloud clusters above the original adventure.
// Technical role:
//   Attach the shared cloud geometry and translucent material to the Three.js scene and return
//   the group to the frame loop.

import * as THREE from 'three';

export function createSky(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xf4f2db,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const geo = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 18; i++) {
    const cluster = new THREE.Group();
    const a = i * 2.399;
    cluster.position.set(Math.sin(a) * (110 + i * 5), 50 + (i % 4) * 10, Math.cos(a) * (110 + i * 5));
    for (let j = 0; j < 4; j++) {
      const puff = new THREE.Mesh(geo, mat);
      puff.position.set(j * 8, Math.sin(j) * 2, 0);
      puff.scale.set(13, 3 + (j % 2), 6);
      cluster.add(puff);
    }
    group.add(cluster);
  }
  return group;
}
