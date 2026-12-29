// Fußspuren im Schnee. Die ältesten verschwinden zuerst.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere } from './atmosphaere.js';

const ANZAHL = 90;

export class Spuren {
  constructor(szene) {
    const n = 32, daten = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n * 2 - 1, v = (y + 0.5) / n * 2 - 1;
      const r = Math.hypot(u * (v > 0 ? 1.05 : 1.3), v);
      daten.set([255, 255, 255, 255 * (1 - THREE.MathUtils.smoothstep(r, 0.55, 0.95))], (y * n + x) * 4);
    }
    const bild = new THREE.DataTexture(daten, n, n);
    bild.magFilter = bild.minFilter = THREE.LinearFilter;
    bild.needsUpdate = true;
    const mat = mitAtmosphaere(new THREE.MeshLambertMaterial({
      color: 0x6c86a6, map: bild, transparent: true, opacity: 0.6, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.netz = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.15, 0.34).rotateX(-Math.PI / 2), mat, ANZAHL);
    this.netz.frustumCulled = false;
    this.netz.receiveShadow = true;
    this.netz.name = 'spuren';
    this.naechste = 0;
    this.leeren();
    szene.add(this.netz);
    this._m = new THREE.Matrix4(); this._x = new THREE.Vector3(); this._y = new THREE.Vector3(); this._z = new THREE.Vector3();
  }

  leeren() {
    const m = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < ANZAHL; i++) this.netz.setMatrixAt(i, m);
    this.netz.instanceMatrix.needsUpdate = true;
  }

  /** boden(x, z) liefert die Bodenhöhe */
  setze(x, z, blick, boden) {
    const e = 0.12, sx = Math.sin(blick), sz = Math.cos(blick);
    const h = boden(x, z);
    this._z.set(sx * e, boden(x + sx * e, z + sz * e) - h, sz * e).normalize().negate();
    this._x.set(-sz * e, boden(x - sz * e, z + sx * e) - h, sx * e).normalize();
    this._y.crossVectors(this._z, this._x).normalize();
    this._m.makeBasis(this._x, this._y, this._z).setPosition(x, h + 0.015, z);
    this.netz.setMatrixAt(this.naechste, this._m);
    this.netz.instanceMatrix.needsUpdate = true;
    this.naechste = (this.naechste + 1) % ANZAHL;
  }
}
