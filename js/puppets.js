// Muita gente com pouco peso: as peças rígidas de todas as pessoas (tronco, pernas, braços) vão para uma só malha,
// com um osso por peça, e desenham-se de uma vez.

/**
 * parts: malhas soltas, que passam a servir só de guia ao seu osso. As medidas delas são as de parent.
 * Devolve a malha e sync(), que leva os ossos para onde as peças estão.
 */
export function fuseParts(scene, name, parts, parent) {
  const [positions, normals, colors, indices, bones, weights] = [[], [], [], [], [], []];
  const skeleton = new BABYLON.Skeleton(name, name, scene);
  const limbs = parts.map((part, i) => {
    const first = positions.length / 3;
    const count = part.getTotalVertices();
    const append = (list, kind) => { for (const n of part.getVerticesData(kind)) list.push(n); };
    append(positions, 'position');
    append(normals, 'normal');
    append(colors, 'color');
    for (const n of part.getIndices()) indices.push(n + first);
    for (let v = 0; v < count; v++) {
      bones.push(i, 0, 0, 0);
      weights.push(1, 0, 0, 0);
    }
    part.setEnabled(false);
    return { part, bone: new BABYLON.Bone(`${name}-${i}`, skeleton, null, BABYLON.Matrix.Identity()) };
  });
  const mesh = new BABYLON.Mesh(name, scene);
  const data = new BABYLON.VertexData();
  Object.assign(data, { positions, normals, colors, indices, matricesIndices: bones, matricesWeights: weights });
  data.applyToMesh(mesh);
  mesh.skeleton = skeleton;
  mesh.numBoneInfluencers = 1;
  mesh.material = parts[0].material;
  mesh.parent = parent;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  return {
    mesh,
    /** indices: que peças mudaram. */
    sync(from, to) {
      for (let i = from; i < to; i++) limbs[i].bone.updateMatrix(limbs[i].part.computeWorldMatrix(true), false, true);
    },
  };
}
