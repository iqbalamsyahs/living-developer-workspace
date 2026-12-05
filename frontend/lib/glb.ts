export interface GltfJson {
  scenes: { nodes: number[] }[];
  nodes: { name?: string; mesh?: number; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[]; extras?: Record<string, unknown> }[];
  meshes: { primitives: { attributes: { POSITION: number } }[] }[];
  accessors: { min: number[]; max: number[] }[];
  materials: { name?: string }[];
}

/** The JSON chunk of a binary glTF (header: magic, version, length; then chunk 0 = JSON). */
export function readGlbJson(buf: Uint8Array): GltfJson {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error("not a GLB");
  const length = view.getUint32(12, true);
  if (view.getUint32(16, true) !== 0x4e4f534a) throw new Error("first GLB chunk is not JSON");
  return JSON.parse(new TextDecoder().decode(buf.subarray(20, 20 + length))) as GltfJson;
}
