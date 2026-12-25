// A real-time aircraft cabin drawn with three.js (no video, no downloads):
// every seat can be tapped, and the camera can sit in it. Plain class, so the
// React component around it stays small.
//
// Axes: x runs along the aircraft (front = -x), y is up, +z is the left side
// (seat A). Overview looks in from the left with the roof and near wall off.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const PITCH = 0.84;
const EXIT_GAP = 0.55;
const SEAT_GAP = 0.51; // seat to seat
const AISLE = 0.55; // extra space where people walk
const COLORS = { free: "#a2927f", hover: "#dccbb2", selected: "#2fbdf2", taken: "#5d6468" };
const CLOTHES = ["#3f5f86", "#8a4b46", "#4f6f58", "#77648f", "#b08a4a", "#46565f"];
const SKIN = ["#c99a73", "#8d5b3c", "#e3b994", "#a8734c"];

/** Where everything stands for a layout (see seats.js), whatever the plane's width. */
function measure({ groups, rows }) {
  let exits = 0;
  const xs = rows.map((r, i) => i * PITCH + (exits += r.exit ? 1 : 0) * EXIT_GAP);
  const across = groups.flat().length - 1;
  let z = (across * SEAT_GAP + (groups.length - 1) * AISLE) / 2;
  const WALL_Z = z + 0.35;
  const seatZ = {};
  const aisles = [];
  const blocks = []; // [from, to] of each seat group, for the walls at both ends
  groups.forEach((g, i) => {
    if (i) {
      aisles.push(z + (SEAT_GAP + AISLE) / 2 - AISLE);
      z -= AISLE;
    }
    const top = z;
    g.forEach((l) => {
      seatZ[l] = z;
      z -= SEAT_GAP;
    });
    blocks.push([i === 0 ? WALL_Z : top + 0.17, i === groups.length - 1 ? -WALL_Z : z + SEAT_GAP - 0.17]);
  });
  const seats = rows.flatMap((r, i) =>
    groups.flatMap((g, gi) =>
      g
        .filter((l) => r.seats[l])
        .map((l) => {
          const side = Math.sign(seatZ[l]) || 1;
          const window = (gi === 0 && l === g[0]) || (gi === groups.length - 1 && l === g[g.length - 1]);
          const near = aisles.reduce((a, b) => (Math.abs(b - seatZ[l]) < Math.abs(a - seatZ[l]) ? b : a), aisles[0] ?? 0);
          const edge = l === g[0] || l === g[g.length - 1];
          // Sitting down, turn a little towards the window (or the aisle) so there's something to see.
          return { id: `${r.n}${l}`, x: xs[i], z: seatZ[l], turn: window ? side * 0.42 : edge ? Math.sign(near - seatZ[l]) * 0.35 : side * 0.2 };
        }),
    ),
  );
  return { rows: rows.map((r, i) => ({ ...r, x: xs[i] })), seats, aisles, blocks, WALL_Z, FRONT: -1.3, BACK: xs[xs.length - 1] + 1 };
}

const box = (w, h, d, r, x, y, z, rotZ = 0) => {
  const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
  if (rotZ) g.rotateZ(rotZ);
  g.translate(x, y, z);
  return g;
};
const bare = (g) => {
  const out = g.index ? g.toNonIndexed() : g;
  Object.keys(out.attributes).forEach((k) => !["position", "normal", "uv"].includes(k) && out.deleteAttribute(k));
  return out;
};
const merge = (list) => mergeGeometries(list.map(bare));

function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}
const speckle = (base, dots, n) => (g, w, h) => {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i += 1) {
    g.fillStyle = dots[i % dots.length];
    g.fillRect((i * 73.7) % w, (i * 41.3 + (i % 7) * 13) % h, 2, 2);
  }
};

/* ---------- Seat and passenger shapes (origin: floor under the seat) ---------- */

const LEAN = -0.16; // backrest recline
function seatParts() {
  const fabric = merge([
    box(0.46, 0.13, 0.43, 0.05, -0.02, 0.44, 0), // cushion
    box(0.1, 0.07, 0.42, 0.03, -0.23, 0.42, 0), // front edge
    box(0.11, 0.62, 0.43, 0.05, 0.25, 0.79, 0, LEAN), // back
    box(0.05, 0.5, 0.07, 0.025, 0.185, 0.76, 0.18, LEAN), // side bolsters
    box(0.05, 0.5, 0.07, 0.025, 0.185, 0.76, -0.18, LEAN),
    box(0.1, 0.19, 0.3, 0.045, 0.3, 1.14, 0, LEAN), // headrest
  ]);
  const seams = merge([
    ...[0.68, 0.9].map((y) => box(0.008, 0.005, 0.29, 0.002, 0.193 + (y - 0.79) * 0.162, y, 0, LEAN)), // stitching
    box(0.005, 0.006, 0.38, 0.002, 0.02, 0.503, 0),
  ]);
  const belt = merge([box(0.035, 0.012, 0.42, 0.005, 0.07, 0.508, 0), box(0.045, 0.02, 0.055, 0.006, 0.07, 0.512, 0.02)]);
  const cover = box(0.02, 0.15, 0.27, 0.01, 0.245, 1.16, 0, LEAN);
  const shell = merge([
    box(0.035, 0.68, 0.42, 0.015, 0.325, 0.82, 0, LEAN), // back shell
    box(0.36, 0.035, 0.045, 0.015, -0.01, 0.66, 0.235), // armrests
    box(0.36, 0.035, 0.045, 0.015, -0.01, 0.66, -0.235),
    box(0.04, 0.2, 0.035, 0.012, 0.13, 0.56, 0.235),
    box(0.04, 0.2, 0.035, 0.012, 0.13, 0.56, -0.235),
    box(0.42, 0.05, 0.4, 0.015, 0, 0.35, 0), // frame
    box(0.05, 0.34, 0.04, 0.012, -0.13, 0.17, 0.14),
    box(0.05, 0.34, 0.04, 0.012, -0.13, 0.17, -0.14),
    box(0.05, 0.34, 0.04, 0.012, 0.15, 0.17, 0.14),
    box(0.05, 0.34, 0.04, 0.012, 0.15, 0.17, -0.14),
    box(0.02, 0.2, 0.36, 0.01, 0.318, 0.6, 0, LEAN), // literature pocket
  ]);
  const screen = new THREE.PlaneGeometry(0.27, 0.16);
  screen.rotateY(Math.PI / 2);
  screen.rotateZ(LEAN);
  screen.translate(0.372, 0.99, 0);
  return { fabric, cover, shell, screen, seams, belt };
}

function passengerParts() {
  const limb = (r, len, x, y, z, rx, rz) => {
    const g = new THREE.CapsuleGeometry(r, len, 4, 10);
    g.rotateX(rx);
    g.rotateZ(rz);
    g.translate(x, y, z);
    return g;
  };
  const clothes = merge([
    box(0.21, 0.5, 0.36, 0.1, 0.1, 0.76, 0, LEAN),
    limb(0.05, 0.24, 0.02, 0.8, 0.19, 0, -0.7),
    limb(0.05, 0.24, 0.02, 0.8, -0.19, 0, -0.7),
  ]);
  const trousers = merge([
    limb(0.072, 0.3, -0.12, 0.55, 0.095, 0, Math.PI / 2),
    limb(0.072, 0.3, -0.12, 0.55, -0.095, 0, Math.PI / 2),
    limb(0.055, 0.3, -0.31, 0.32, 0.095, 0, 0.05),
    limb(0.055, 0.3, -0.31, 0.32, -0.095, 0, 0.05),
  ]);
  const head = new THREE.SphereGeometry(0.098, 20, 16);
  head.scale(0.98, 1.2, 0.86);
  head.translate(0.12, 1.17, 0);
  const neck = new THREE.CylinderGeometry(0.045, 0.05, 0.12, 12);
  neck.translate(0.13, 1.04, 0);
  const hands = [0.12, -0.12].map((z) => {
    const g = new THREE.SphereGeometry(0.042, 10, 8);
    g.translate(-0.12, 0.66, z);
    return g;
  });
  const hair = new THREE.SphereGeometry(0.107, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
  hair.scale(1, 1.2, 0.9);
  hair.rotateZ(-0.45);
  hair.translate(0.133, 1.18, 0);
  return { clothes, trousers, skin: merge([head, neck, ...hands]), hair };
}

export default class CabinScene {
  /** callbacks: onHover(id|null), onPick(id), onFrame({ pin, letters, progress }) */
  constructor(canvas, { layout, occupied, route, reducedMotion, onHover, onPick, onFrame }) {
    this.canvas = canvas;
    this.plan = measure(layout);
    this.occupied = new Set(occupied);
    this.selected = new Set();
    this.reducedMotion = reducedMotion;
    this.on = { onHover, onPick, onFrame };
    this.trash = [];
    this.seats = [];
    this.hover = null;
    this.seatView = null;
    this.mode = "overview";

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#0c1924");
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.env = pmrem.fromScene(room, 0.04).texture;
    this.scene.environment = this.env;
    this.scene.environmentIntensity = 0.55;
    room.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
    this.travel = 0; // where along the cabin we're looking, 0 (front) to 1 (back)
    this.look = { yaw: 0, pitch: 0 };
    this.eye = new THREE.Vector3();
    this.aim = new THREE.Vector3();
    this.fov = 30;

    this.buildCabin();
    this.buildSeats(route);
    this.buildLights();
    this.bind();
    this.resize();
    this.placeCamera(true);
    this.paint();
  }

  keep(...things) {
    this.trash.push(...things);
    return things[0];
  }
  material(options) {
    return this.keep(new THREE.MeshStandardMaterial(options));
  }

  /* ---------- Building ---------- */

  buildLights() {
    const { FRONT, BACK } = this.plan;
    this.scene.add(new THREE.HemisphereLight("#fff6e6", "#4a5450", 0.75));
    const sun = new THREE.DirectionalLight("#fff1d8", 2.6);
    const mid = (FRONT + BACK) / 2;
    sun.position.set(mid - 5, 9, -5);
    sun.target.position.set(mid, 0, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 2048);
    const half = (BACK - FRONT) / 2 + 1;
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: 5, bottom: -5, near: 1, far: 24 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 5;
    this.scene.add(sun, sun.target);
    this.sun = sun;
  }

  buildCabin() {
    const { FRONT, BACK, WALL_Z, rows, aisles, blocks } = this.plan;
    const widen = WALL_Z / 1.9; // compared with a small plane
    const len = BACK - FRONT;
    const mid = (FRONT + BACK) / 2;
    const add = (geo, mat, parent = this.scene, shadow = true) => {
      const m = new THREE.Mesh(this.keep(geo), mat);
      m.receiveShadow = true;
      m.castShadow = shadow;
      parent.add(m);
      return m;
    };

    const carpet = this.keep(canvasTexture(256, 256, speckle("#263543", ["#2e4152", "#1f2d3a", "#35495a"], 5200), [len * 1.4, 5]));
    const floor = add(new THREE.PlaneGeometry(len, WALL_Z * 2 + 0.5), this.material({ map: carpet, roughness: 1 }), this.scene, false);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(mid, 0, 0.25); // sticks out under seat A: room for row numbers
    const aisle = this.keep(canvasTexture(128, 128, speckle("#364c5f", ["#3f5a71", "#304456"], 1500), [len * 2, 1]));
    aisles.forEach((at) => {
      const strip = add(new THREE.PlaneGeometry(len, 0.46), this.material({ map: aisle, roughness: 1 }), this.scene, false);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(mid, 0.004, at);
      [0.25, -0.25].forEach((z) => {
        const guide = add(new THREE.BoxGeometry(len, 0.006, 0.018), this.material({ color: "#09141d", emissive: "#5bd1ff", emissiveIntensity: 0.7 }), this.scene, false);
        guide.position.set(mid, 0.006, at + z);
      });
    });

    // Row numbers and exit signs on the aisle floor, readable from the overview.
    const decal = (text, x, w, h, style) => {
      const map = this.keep(
        canvasTexture(256, Math.round((256 * h) / w), (g, cw, ch) => {
          g.clearRect(0, 0, cw, ch);
          if (style.bg) {
            g.fillStyle = style.bg;
            g.fillRect(0, 0, cw, ch);
          }
          g.fillStyle = style.fg;
          g.font = `700 ${Math.round(ch * 0.78)}px Inter, Arial, sans-serif`;
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText(text, cw / 2, ch * 0.54);
        }),
      );
      const m = add(new THREE.PlaneGeometry(w, h), this.material({ map, transparent: true, roughness: 0.9, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.25 }), this.scene, false);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.008, style.z || 0);
      if (!style.bg) this.rowMarks.push(m);
    };
    this.rowMarks = [];
    rows.forEach((r) => decal(String(r.n), r.x - 0.05, 0.5, 0.3, { fg: "#f3f7fb", z: WALL_Z + 0.16 }));
    rows.filter((r) => r.exit).forEach((r) => aisles.forEach((z) => decal("EXIT", r.x - 0.62, 0.42, 0.17, { fg: "#ffffff", bg: "#b8482b", z })));

    // Side walls: one panel per half row, each with a real window opening.
    const step = PITCH / 2;
    const count = Math.ceil(len / step);
    const panel = new THREE.Shape();
    panel.moveTo(-step / 2, 0);
    panel.lineTo(step / 2, 0);
    panel.lineTo(step / 2, 1.62);
    panel.lineTo(-step / 2, 1.62);
    panel.closePath();
    const oval = (w, h, r, path) => {
      const y0 = 1.02 - h / 2;
      path.moveTo(-w / 2 + r, y0);
      path.lineTo(w / 2 - r, y0);
      path.quadraticCurveTo(w / 2, y0, w / 2, y0 + r);
      path.lineTo(w / 2, y0 + h - r);
      path.quadraticCurveTo(w / 2, y0 + h, w / 2 - r, y0 + h);
      path.lineTo(-w / 2 + r, y0 + h);
      path.quadraticCurveTo(-w / 2, y0 + h, -w / 2, y0 + h - r);
      path.lineTo(-w / 2, y0 + r);
      path.quadraticCurveTo(-w / 2, y0, -w / 2 + r, y0);
      return path;
    };
    panel.holes.push(oval(0.23, 0.34, 0.1, new THREE.Path()));
    const wallGeo = this.keep(new THREE.ExtrudeGeometry(panel, { depth: 0.08, bevelEnabled: false, curveSegments: 10 }));
    const frame = oval(0.29, 0.4, 0.125, new THREE.Shape());
    frame.holes.push(oval(0.22, 0.33, 0.1, new THREE.Path()));
    const frameGeo = this.keep(new THREE.ExtrudeGeometry(frame, { depth: 0.018, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 10 }));
    const wallMat = this.material({ color: "#e9e3d8", roughness: 0.75 });
    const frameMat = this.material({ color: "#fbf8f1", roughness: 0.5 });
    const m4 = new THREE.Matrix4();
    const side = (sign) => {
      const g = new THREE.Group();
      const walls = new THREE.InstancedMesh(wallGeo, wallMat, count);
      const frames = new THREE.InstancedMesh(frameGeo, frameMat, count);
      for (let i = 0; i < count; i += 1) {
        const x = FRONT + step * (i + 0.5);
        m4.makeRotationY(sign > 0 ? Math.PI : 0).setPosition(x, 0, sign > 0 ? WALL_Z + 0.08 : -WALL_Z - 0.08);
        walls.setMatrixAt(i, m4);
        m4.makeRotationY(sign > 0 ? Math.PI : 0).setPosition(x, 0, sign * WALL_Z);
        frames.setMatrixAt(i, m4);
      }
      walls.receiveShadow = true;
      frames.receiveShadow = true;
      g.add(walls, frames);
      const skirt = add(new THREE.BoxGeometry(len, 0.3, 0.05), this.material({ color: "#8f8b82", roughness: 0.9 }), g, false);
      skirt.position.set(mid, 0.15, sign * (WALL_Z - 0.02));
      const rail = add(new THREE.BoxGeometry(len, 0.03, 0.04), this.material({ color: "#cfc6b5", roughness: 0.5 }), g, false);
      rail.position.set(mid, 0.66, sign * (WALL_Z - 0.01));
      this.scene.add(g);
      return g;
    };
    side(-1);
    this.nearWall = side(1);

    // Sky seen through the windows.
    const sky = this.keep(
      canvasTexture(1024, 256, (g, w, h) => {
        const grad = g.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, "#3f86cf");
        grad.addColorStop(0.5, "#a9d3f2");
        grad.addColorStop(0.62, "#f6fbff");
        grad.addColorStop(1, "#dce9f3");
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 90; i += 1) {
          const x = (i * 137.5) % w;
          const y = h * 0.62 + ((i * 53) % (h * 0.34));
          const r = 16 + ((i * 29) % 34);
          const puff = g.createRadialGradient(x, y, 0, x, y, r);
          puff.addColorStop(0, "rgba(255, 255, 255,0.75)");
          puff.addColorStop(1, "rgba(255, 255, 255,0)");
          g.fillStyle = puff;
          g.fillRect(x - r, y - r, r * 2, r * 2);
        }
      }),
    );
    const skyMat = this.keep(new THREE.MeshBasicMaterial({ map: sky, toneMapped: false }));
    const skyAt = (sign, parent) => {
      const m = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(len + 26, 9)), skyMat);
      m.position.set(mid, 1.1, sign * (WALL_Z + 5));
      if (sign > 0) m.rotation.y = Math.PI;
      parent.add(m);
    };
    // The far-side sky is close behind the windows in the overview, so the
    // backdrop doesn't show above the wall.
    const strip2 = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(len, 0.7)), skyMat);
    strip2.position.set(mid, 1.02, -WALL_Z - 0.12);
    this.scene.add(strip2);
    this.overviewSky = strip2;

    // Front and rear bulkheads with a galley-style wood panel.
    const wood = this.keep(
      canvasTexture(256, 256, (g, w, h) => {
        g.fillStyle = "#9a6a3f";
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 70; i += 1) {
          g.strokeStyle = i % 3 ? "rgba(70, 40, 18,0.22)" : "rgba(214, 160, 104,0.25)";
          g.beginPath();
          const x = (i * 11.7) % w;
          g.moveTo(x, 0);
          g.bezierCurveTo(x + 9, h * 0.3, x - 9, h * 0.6, x + 5, h);
          g.stroke();
        }
      }),
    );
    const woodMat = this.material({ map: wood, roughness: 0.45 });
    [FRONT, BACK].forEach((x) =>
      blocks.forEach(([a, z]) => {
        const b = add(new THREE.BoxGeometry(0.1, 1.5, a - z), woodMat);
        b.position.set(x, 0.75, (a + z) / 2);
        const top = add(new THREE.BoxGeometry(0.14, 0.05, a - z + 0.02), frameMat);
        top.position.set(x, 1.52, b.position.z);
      }),
    );

    // Only drawn when you're sitting in a seat: near wall, roof and lockers.
    this.shell = new THREE.Group();
    const roofMat = this.material({ color: "#f4f0e8", roughness: 0.85, side: THREE.DoubleSide });
    // A shallow arch from wall top to wall top (2.2 m high over the aisle).
    const arch = new THREE.CylinderGeometry(3.4, 3.4, len, 40, 1, true, Math.PI / 2 - 0.64, 1.28);
    arch.rotateZ(Math.PI / 2);
    const roof = add(arch, roofMat, this.shell, false);
    roof.position.set(mid, -1.2, 0);
    roof.scale.z = widen;
    [1, -1].forEach((s) => {
      const bin = add(new RoundedBoxGeometry(len, 0.36, 0.62, 4, 0.12), roofMat, this.shell, false);
      bin.position.set(mid, 1.78, s * (WALL_Z - 0.4));
      const glow = add(new THREE.BoxGeometry(len, 0.02, 0.05), this.material({ color: "#fff", emissive: "#ffe9c4", emissiveIntensity: 1.6 }), this.shell, false);
      glow.position.set(mid, 1.97, s * (WALL_Z - 0.76));
      skyAt(s, this.shell);
      for (let x = FRONT + 1; x < BACK; x += 1.1) {
        const seam = add(new THREE.BoxGeometry(0.008, 0.33, 0.012), this.material({ color: "#c9c2b4" }), this.shell, false);
        seam.position.set(x, 1.78, s * (WALL_Z - 0.714));
      }
    });
    [FRONT - 0.06, BACK + 0.06].forEach((x) => {
      const end = add(new THREE.BoxGeometry(0.06, 2.4, WALL_Z * 2 + 0.2), roofMat, this.shell, false);
      end.position.set(x, 1.2, 0);
    });
    this.scene.add(this.shell);
  }

  buildSeats(route) {
    const parts = seatParts();
    Object.values(parts).forEach((g) => this.keep(g));
    const ids = this.plan.seats;
    this.seats = ids;
    const screenMap = this.keep(
      canvasTexture(256, 152, (g, w, h) => {
        const grad = g.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, "#072034");
        grad.addColorStop(1, "#124167");
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
        g.fillStyle = "#7bdcff";
        g.font = "700 24px Inter, Arial, sans-serif";
        g.fillText("BookingFlex", 18, 38);
        g.fillStyle = "#ffffff";
        g.font = "600 30px Inter, Arial, sans-serif";
        g.fillText(route || "Welcome aboard", 18, 126);
        g.strokeStyle = "rgba(123, 220, 255,0.9)";
        g.lineWidth = 3;
        g.setLineDash([7, 6]);
        g.beginPath();
        g.moveTo(20, 88);
        g.quadraticCurveTo(w / 2, 34, w - 22, 80);
        g.stroke();
      }),
    );
    const at = (geo, mat, list, shadow = true) => {
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      const m4 = new THREE.Matrix4();
      list.forEach((s, i) => mesh.setMatrixAt(i, m4.makeTranslation(s.x, 0, s.z)));
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      return mesh;
    };
    this.fabric = at(parts.fabric, this.material({ roughness: 0.58 }), ids);
    at(parts.seams, this.material({ color: "#6f6355", roughness: 0.9 }), ids, false);
    at(parts.belt, this.material({ color: "#2f363a", roughness: 0.6, metalness: 0.2 }), ids, false);
    at(parts.cover, this.material({ color: "#f5f1e6", roughness: 0.95 }), ids, false);
    at(parts.shell, this.material({ color: "#6d6a65", roughness: 0.5, metalness: 0.15 }), ids);
    at(parts.screen, this.keep(new THREE.MeshBasicMaterial({ map: screenMap })), ids, false);

    const people = passengerParts();
    Object.values(people).forEach((g) => this.keep(g));
    const taken = ids.filter((s) => this.occupied.has(s.id));
    if (taken.length) {
      const paint = (mesh, colours) => taken.forEach((_, i) => mesh.setColorAt(i, new THREE.Color(colours[i % colours.length])));
      paint(at(people.clothes, this.material({ roughness: 0.9 }), taken), CLOTHES);
      paint(at(people.trousers, this.material({ roughness: 0.9 }), taken), ["#2c3440", "#3d3a36", "#28364d"]);
      paint(at(people.skin, this.material({ roughness: 0.7 }), taken), SKIN);
      paint(at(people.hair, this.material({ roughness: 0.85 }), taken), ["#241a15", "#15110f", "#5a3a22"]);
    }

    // Simple boxes for tapping: easier to hit than the seat's own shape.
    this.targets = new THREE.InstancedMesh(this.keep(new THREE.BoxGeometry(0.72, 1.2, 0.5)), this.keep(new THREE.MeshBasicMaterial()), ids.length);
    const m4 = new THREE.Matrix4();
    ids.forEach((s, i) => this.targets.setMatrixAt(i, m4.makeTranslation(s.x + 0.02, 0.6, s.z)));
    this.targets.visible = false;
    this.targets.computeBoundingSphere();
    this.scene.add(this.targets);
  }

  /* ---------- Seat colours ---------- */

  paint() {
    const c = new THREE.Color();
    this.seats.forEach((s, i) => {
      const key = this.selected.has(s.id) ? "selected" : this.occupied.has(s.id) ? "taken" : this.hover === s.id ? "hover" : "free";
      this.fabric.setColorAt(i, c.set(COLORS[key]));
    });
    this.fabric.instanceColor.needsUpdate = true;
    this.wake();
  }
  setSelected(ids) {
    this.selected = new Set(ids);
    this.paint();
  }

  /* ---------- Camera ---------- */

  goTo(progress, instant) {
    this.travel = Math.min(1, Math.max(0, progress));
    if (instant) this.placeCamera(true);
    this.wake();
  }
  showSeat(id, instant) {
    const s = this.seats.find((x) => x.id === id);
    if (s) this.goTo((s.x - this.minX) / Math.max(0.01, this.maxX - this.minX), instant);
  }
  sitIn(id) {
    this.seatView = this.seats.find((s) => s.id === id) || null;
    this.look = { yaw: this.seatView ? this.seatView.turn : 0, pitch: -0.1 };
    this.mode = "seat";
    this.setHover(null);
    this.wake();
  }
  standUp() {
    this.mode = "overview";
    this.wake();
  }

  /** Where the camera should be; `instant` skips the glide there. */
  placeCamera(instant) {
    const eye = new THREE.Vector3();
    const aim = new THREE.Vector3();
    let fov;
    if (this.mode === "seat" && this.seatView) {
      const { x, z } = this.seatView;
      eye.set(x + 0.13, 1.25, z);
      const { yaw, pitch } = this.look;
      aim.set(eye.x - Math.cos(yaw) * Math.cos(pitch), eye.y + Math.sin(pitch), eye.z + Math.sin(yaw) * Math.cos(pitch));
      fov = this.portrait ? 84 : 72;
    } else {
      const x = this.minX + (this.maxX - this.minX) * this.travel;
      aim.set(x, 0.42, 0.36 + (this.plan.WALL_Z - 1.9) * 0.2); // keeps the row numbers in view
      eye.set(x - 1.1, 6.4 * this.dist, 5.3 * this.dist);
      fov = 30;
    }
    if (instant || this.reducedMotion) {
      this.eye.copy(eye);
      this.aim.copy(aim);
      this.fov = fov;
      return false;
    }
    const k = this.drag ? 0.5 : 0.13;
    this.eye.lerp(eye, k);
    this.aim.lerp(aim, k);
    this.fov += (fov - this.fov) * k;
    const moving = this.eye.distanceTo(eye) > 0.002 || this.aim.distanceTo(aim) > 0.002 || Math.abs(this.fov - fov) > 0.05;
    if (!moving) {
      this.eye.copy(eye);
      this.aim.copy(aim);
      this.fov = fov;
    }
    return moving;
  }

  resize() {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.portrait = w / h < 1.1;
    // Always fit the full width of the cabin; phones see fewer rows at once.
    const { FRONT, BACK, WALL_Z } = this.plan;
    this.dist = (this.portrait ? 1.1 : 1) * (1 + (Math.max(1, WALL_Z / 1.9) - 1) * 0.8);
    const seen = Math.tan(THREE.MathUtils.degToRad(15)) * 7.9 * this.dist * (w / h);
    const inset = Math.min(seen * 0.86, (BACK - FRONT) / 2);
    this.minX = Math.max(FRONT + inset, 0.35);
    this.maxX = Math.max(this.minX, BACK - inset);
    this.unitsPerPixel = (seen * 2) / w;
    this.placeCamera(true);
    this.wake();
  }

  /* ---------- Drawing: only while something changes, to save battery ---------- */

  wake() {
    if (!this.frame && !this.dead) this.frame = requestAnimationFrame(() => this.draw());
  }
  draw() {
    this.frame = 0;
    if (this.dead) return;
    const moving = this.placeCamera(false);
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.aim);
    if (Math.abs(this.camera.fov - this.fov) > 0.001) this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    // The roof and near wall appear once the camera is inside the cabin.
    const inside = this.eye.y < 1.6 && Math.abs(this.eye.z) < this.plan.WALL_Z;
    this.shell.visible = inside;
    this.nearWall.visible = inside;
    this.rowMarks.forEach((m) => (m.visible = !inside));
    this.overviewSky.visible = !inside;
    this.renderer.render(this.scene, this.camera);
    this.report();
    if (moving) this.wake();
  }
  toScreen(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - v.y) / 2) * this.canvas.clientHeight };
  }
  report() {
    if (!this.on.onFrame) return;
    const overview = this.mode === "overview" && this.eye.y > 3;
    const pins = overview
      ? this.seats.filter((s) => this.selected.has(s.id) || s.id === this.hover).map((s) => ({ id: s.id, ...this.toScreen(s.x + 0.2, 1.32, s.z) }))
      : [];
    this.on.onFrame({ pins, progress: this.travel });
  }

  /* ---------- Mouse, touch ---------- */

  seatAt(e) {
    const r = this.canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    const hit = ray.intersectObject(this.targets)[0];
    return hit ? this.seats[hit.instanceId].id : null;
  }
  setHover(id) {
    if (id === this.hover) return;
    this.hover = id;
    if (this.on.onHover) this.on.onHover(id);
    this.paint();
  }
  bind() {
    const c = this.canvas;
    const down = (e) => {
      if (e.button) return;
      this.drag = { x: e.clientX, y: e.clientY, moved: false, travel: this.travel, look: { ...this.look } };
      if (c.setPointerCapture) c.setPointerCapture(e.pointerId);
    };
    const move = (e) => {
      const d = this.drag;
      if (!d) {
        if (e.pointerType === "mouse" && this.mode === "overview") this.setHover(this.seatAt(e));
        return;
      }
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) < 6) return;
      d.moved = true;
      if (this.mode === "seat") {
        this.look.yaw = Math.max(-1.9, Math.min(1.9, d.look.yaw + dx * 0.005));
        this.look.pitch = Math.max(-0.7, Math.min(0.5, d.look.pitch + dy * 0.004));
        this.wake();
      } else {
        this.setHover(null);
        this.goTo(d.travel - (dx * this.unitsPerPixel) / Math.max(0.01, this.maxX - this.minX));
      }
    };
    const up = (e) => {
      const d = this.drag;
      this.drag = null;
      if (d && !d.moved && this.mode === "overview") {
        const id = this.seatAt(e);
        if (id && this.on.onPick) this.on.onPick(id);
      }
    };
    const cancel = () => {
      this.drag = null;
    };
    const leave = () => this.setHover(null);
    c.addEventListener("pointerdown", down);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", cancel);
    c.addEventListener("pointerleave", leave);
    this.watch = new ResizeObserver(() => this.resize());
    this.watch.observe(c);
    this.unbind = () => {
      c.removeEventListener("pointerdown", down);
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerup", up);
      c.removeEventListener("pointercancel", cancel);
      c.removeEventListener("pointerleave", leave);
      this.watch.disconnect();
    };
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.frame);
    this.unbind();
    this.scene.traverse((o) => o.isInstancedMesh && o.dispose());
    this.trash.forEach((t) => t.dispose());
    this.env.dispose();
    this.sun.shadow.dispose();
    this.renderer.dispose();
  }
}
