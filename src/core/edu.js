import * as THREE from 'three';

// Letters and numbers drawn onto 3D things.

const texCache = new Map();

/** Big chunky glyph on a transparent canvas, for letters and numbers in 3D. */
export function glyphTexture(text, { fg = '#ffffff', stroke = '#2b2340', size = 256, disc = null } = {}) {
  const key = `${text}|${fg}|${stroke}|${disc}`;
  let tex = texCache.get(key);
  if (tex) return tex;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  if (disc) {
    g.fillStyle = disc;
    g.beginPath();
    g.arc(size / 2, size / 2, size * 0.47, 0, Math.PI * 2);
    g.fill();
  }
  const fs = text.length > 2 ? size * 0.42 : text.length > 1 ? size * 0.52 : size * 0.64;
  g.font = `700 ${fs}px Fredoka, "Trebuchet MS", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = size * 0.07;
  g.strokeStyle = stroke;
  g.strokeText(text, size / 2, size * 0.54);
  g.fillStyle = fg;
  g.fillText(text, size / 2, size * 0.54);
  tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.shared = true;
  texCache.set(key, tex);
  return tex;
}

const matCache = new Map();
/** Shared transparent material showing a glyph; never disposed. */
export function glyphMaterial(text, opts = {}) {
  const key = `${text}|${JSON.stringify(opts)}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ map: glyphTexture(text, opts), transparent: true, depthWrite: false });
    m.userData.shared = true;
    matCache.set(key, m);
  }
  return m;
}
