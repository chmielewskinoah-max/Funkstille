// Wind und Schneetreiben. Der Wind hier steuert auch Schal, Nebel und Kamerawackeln.
import * as THREE from '../../lib/three.module.js';
import { LUFT, U } from './atmosphaere.js';
import { mische } from './rauschen.js';

const HOECHSTENS = 7000;                               // Flocken
const KASTEN = new THREE.Vector3(26, 15, 26);          // Raum um die Kamera, in dem es schneit

export class Wetter {
  constructor(szene) {
    // Der Wind, den alle anderen Teile lesen
    this.wind = {
      richtung: new THREE.Vector3(0.86, 0, 0.51).normalize(), // von links vorn
      staerke: 0.5,   // 0..1
      boe: 0,         // 0..1, kommt in Schritt 2
      tempo: 8,       // Meter pro Sekunde
    };
    this.zeit = 0;
    this.versatz = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const ort = new Float32Array(HOECHSTENS * 4);
    for (let i = 0; i < HOECHSTENS; i++) ort.set([Math.random(), Math.random(), Math.random(), i % 3 + Math.random() * 0.99], i * 4);
    geo.setAttribute('ort', new THREE.InstancedBufferAttribute(ort, 4));

    this.flocken = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { ...U, uVersatz: { value: this.versatz }, uKasten: { value: KASTEN }, uFlug: { value: new THREE.Vector3() } },
      vertexShader: /* glsl */`
        attribute vec4 ort;
        uniform vec3 uVersatz[3], uKasten, uFlug;
        varying vec2 vE; varying float vA;
        void main() {
          int lage = int(ort.w); float zufall = fract(ort.w);
          vec3 v = lage == 0 ? uVersatz[0] : lage == 1 ? uVersatz[1] : uVersatz[2];
          vec3 p = mod(ort.xyz * uKasten + v - cameraPosition, uKasten) - uKasten * 0.5 + cameraPosition;
          vec4 m = viewMatrix * vec4(p, 1.0);
          vec3 flug = (viewMatrix * vec4(uFlug, 0.0)).xyz;
          vec2 laengs = flug.xy; float l = length(laengs); laengs = l > 0.001 ? laengs / l : vec2(0.0, 1.0);
          float d = -m.z;
          float r = mix(0.007, 0.017, zufall * zufall);
          m.xy += laengs * position.x * (r + l * 0.010) + vec2(-laengs.y, laengs.x) * position.y * r;
          vE = position.xy;
          vA = smoothstep(0.5, 1.6, d) * (1.0 - smoothstep(8.0, 12.5, d)) * mix(0.35, 0.9, zufall);
          gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vE; varying float vA;
        uniform vec3 uHorizont, uSonnenFarbe;
        void main() {
          float a = 1.0 - smoothstep(0.15, 1.0, dot(vE, vE));
          gl_FragColor = vec4(mix(uHorizont * 1.5, uSonnenFarbe, 0.25), a * vA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.flocken.frustumCulled = false;
    this.flocken.renderOrder = 5;
    this.flocken.name = 'flocken';
    szene.add(this.flocken);
  }

  aktualisiere(dt, werte) {
    this.zeit += dt;
    const w = this.wind, t = this.zeit;
    const unruhe = Math.sin(t * 0.7) * 0.5 + Math.sin(t * 1.9 + 1) * 0.3 + Math.sin(t * 4.3 + 2) * 0.2;
    w.staerke = Math.min(1, Math.max(0, werte.sturmstaerke * (1 + 0.18 * unruhe) + w.boe * 0.5));
    w.tempo = mische(0.6, 17, w.staerke);

    const flug = this.flocken.material.uniforms.uFlug.value;
    flug.copy(w.richtung).multiplyScalar(w.tempo);
    flug.y = -mische(0.9, 2.4, w.staerke) + unruhe * w.staerke * 1.2;
    const K = [KASTEN.x, KASTEN.y, KASTEN.z];
    this.versatz.forEach((v, i) => {
      v.addScaledVector(flug, dt * (0.75 + i * 0.25));
      v.x %= K[0]; v.y %= K[1]; v.z %= K[2];
    });
    this.flocken.geometry.instanceCount = Math.round(HOECHSTENS * werte.schneeMenge * mische(0.35, 1, w.staerke));
  }
}
