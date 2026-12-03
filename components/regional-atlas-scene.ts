import * as THREE from "three";

export interface AtlasScene {
  select(index: number): void;
  dispose(): void;
}

// A schematic city made of shared paper-like solids. Positions are illustrative.
const lots = [[-2, 1], [2, -1]] as const;
const riverX = (z: number) => 0.54 * Math.sin(z * 0.78);

export function createAtlas(host: HTMLDivElement, initial: number): AtlasScene {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera();
  const sky = new THREE.HemisphereLight(0xffefd3, 0x859f9d, 2);
  const sun = new THREE.DirectionalLight(0xffe1af, 2.4);
  scene.add(sky, sun);
  const clay = new THREE.MeshStandardMaterial({ roughness: 0.92 });
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const tree = new THREE.IcosahedronGeometry(1, 0);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  type Part = [number, number, number, number, number, number, string];
  const blocks: Part[] = [];
  const crowns: Part[] = [];
  const featuredFacades: number[][] = lots.map(() => []);

  blocks.push([0, -0.18, 0, 7.58, 0.36, 6.52, "#a38762"]);
  blocks.push([0, 0.01, 0, 7.6, 0.09, 6.54, "#dbc9a6"]);
  for (let x = -3; x <= 3; x++) {
    for (let z = -2; z <= 2; z++) {
      if (Math.abs(x - riverX(z)) < 0.9) continue;
      const lot = lots.findIndex(([lx, lz]) => x === lx && z === lz);
      const feature = lot >= 0;
      const hash = Math.abs(x * 41 + z * 29 + x * z * 3);
      blocks.push([x, 0.09, z, 0.9, 0.09, 0.9, "#ece0c3"]);
      if (!feature && hash % 4 === 0) {
        blocks.push([x, 0.15, z, 0.77, 0.05, 0.73, "#96a781"]);
        for (const dx of [-0.2, 0.2]) {
          blocks.push([x + dx, 0.23, z + dx, 0.06, 0.21, 0.06, "#8e7759"]);
          crowns.push([x + dx, 0.35, z + dx, 0.18, 0.29, 0.18, "#657e66"]);
        }
        continue;
      }
      const floors = feature ? 5 : 1 + hash % 5;
      const w = feature ? 0.61 : 0.35 + (hash % 3) * 0.09;
      const h = floors * 0.19;
      const facade = ["#a5afa7", "#e2cdab", "#b8bac1"][hash % 3];
      if (feature) featuredFacades[lot].push(blocks.length);
      blocks.push([x, 0.14 + h / 2, z, w, h, 0.61, facade]);
      for (let level = 1; level <= floors; level++) {
        blocks.push([x, 0.14 + level * 0.19, z, w + 0.045, 0.035, 0.65, "#f0e5c9"]);
      }
      if (feature) featuredFacades[lot].push(blocks.length);
      blocks.push([x - 0.035, h + 0.20, z, w * 0.57, 0.10, 0.34, facade]);
      if (x % 2 === 0 && z % 2 === 0) {
        for (let stripe = -2; stripe <= 2; stripe++) {
          blocks.push([x + stripe * 0.066, 0.065, z + 0.5, 0.032, 0.012, 0.11, "#fff2d8"]);
        }
      }
    }
  }
  // River ribbon and two low bridges divide the street grid.
  const bank: number[] = [];
  for (let i = 0; i <= 56; i++) {
    const z = (i / 56 - 0.5) * 6.54;
    for (const side of [-1, 1]) bank.push(riverX(z) + side * 0.47, 0.062, z);
  }
  const water = new THREE.BufferGeometry();
  water.setAttribute("position", new THREE.Float32BufferAttribute(bank, 3));
  const indices: number[] = [];
  for (let i = 0; i < 112; i += 2) indices.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
  water.setIndex(indices);
  water.computeVertexNormals();
  const waterMaterial = new THREE.MeshStandardMaterial({ color: 0x719c9e, roughness: 0.65 });
  scene.add(new THREE.Mesh(water, waterMaterial));
  for (const z of [-1.5, 1.5]) {
    const x = riverX(z);
    blocks.push([x, 0.18, z, 1.55, 0.13, 0.28, "#e3ceb2"]);
    for (const edge of [-0.14, 0.14]) blocks.push([x, 0.28, z + edge, 1.55, 0.09, 0.035, "#a6815e"]);
  }
  function batch(geometry: THREE.BufferGeometry, parts: Part[]) {
    const mesh = new THREE.InstancedMesh(geometry, clay, parts.length);
    parts.forEach(([x, y, z, w, h, d, tint], i) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color.set(tint));
    });
    scene.add(mesh);
    return mesh;
  }
  const buildings = batch(cube, blocks);
  function highlight(index: number) {
    featuredFacades.forEach((ids, lot) => {
      for (const id of ids) buildings.setColorAt(id, color.set(lot === index ? "#bd4822" : blocks[id][6]));
    });
    if (buildings.instanceColor) buildings.instanceColor.needsUpdate = true;
  }
  highlight(initial);
  const trees = batch(tree, crowns);
  const markMaterial = new THREE.MeshBasicMaterial({ color: 0xc74720 });
  const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.19), markMaterial);
  pin.scale.y = 1.55;
  const rippleMaterial = new THREE.MeshBasicMaterial({ color: 0xb5421e, side: THREE.DoubleSide, transparent: true });
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.43, 52), rippleMaterial);
  ripple.rotation.x = -Math.PI / 2;
  scene.add(pin, ripple);

  let selected = initial;
  let phaseStart = performance.now();
  let visible = true;
  let frame = 0;
  const daylight = new THREE.Color(0xffe1af);
  const sunset = new THREE.Color(0xf18a62);
  const hero = host.closest("section[aria-labelledby]") ?? host;
  function draw(now: number) {
    frame = 0;
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height || !visible) return;
    const progress = THREE.MathUtils.clamp(-hero.getBoundingClientRect().top / (window.innerHeight * 0.7), 0, 1);
    const halfWidth = Math.max(5.45, 3.55 * rect.width / rect.height);
    const halfHeight = halfWidth * rect.height / rect.width;
    Object.assign(camera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight, near: 0.1, far: 60 });
    camera.position.set(6.7 - progress * 1.1, 7.6, 9.3);
    camera.lookAt(0, 0.48, 0);
    camera.updateProjectionMatrix();
    sun.position.set(-4, 7 - progress * 4, 3);
    sun.color.lerpColors(daylight, sunset, progress);
    sky.intensity = 2 - progress * 0.8;
    const [x, z] = lots[selected];
    const phase = Math.min(1, (now - phaseStart) / 860);
    pin.position.set(x, 1.78 + 0.18 * (1 - phase), z);
    ripple.position.set(x, 0.16, z);
    ripple.scale.setScalar(1 + phase * 0.84);
    rippleMaterial.opacity = 0.95 - phase * 0.48;
    renderer.render(scene, camera);
    if (phase < 1) requestDraw();
  }
  function requestDraw() {
    if (!frame && visible) frame = requestAnimationFrame(draw);
  }
  function resize() {
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    requestDraw();
  }
  const resizeObserver = new ResizeObserver(resize);
  const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; requestDraw(); });
  resizeObserver.observe(host);
  visibility.observe(host);
  window.addEventListener("scroll", requestDraw, { passive: true });
  host.appendChild(renderer.domElement);
  resize();
  // The poster beneath the canvas remains available if the GPU context is lost.
  const onLoss = () => { renderer.domElement.hidden = true; };
  const onRestore = () => { renderer.domElement.hidden = false; requestDraw(); };
  renderer.domElement.addEventListener("webglcontextlost", onLoss);
  renderer.domElement.addEventListener("webglcontextrestored", onRestore);
  return {
    select(index) { selected = index; highlight(index); phaseStart = performance.now(); requestDraw(); },
    dispose() {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibility.disconnect();
      window.removeEventListener("scroll", requestDraw);
      renderer.domElement.removeEventListener("webglcontextlost", onLoss);
      renderer.domElement.removeEventListener("webglcontextrestored", onRestore);
      renderer.domElement.remove();
      buildings.dispose(); trees.dispose();
      for (const resource of [cube, tree, water, waterMaterial, clay, pin.geometry, markMaterial, ripple.geometry, rippleMaterial]) resource.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
