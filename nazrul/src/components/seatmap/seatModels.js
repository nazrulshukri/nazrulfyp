// The 3D seat of each cabin class. Origin: the floor under the seat; the front
// of the plane is -x. `toAisle` (1 or -1) says on which side the aisle is, so a
// pod opens towards it. These are typical designs, not one airline's own seat.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { cabinStyle } from "./seats";

export const LEAN = -0.16; // backrest recline

export const box = (w, h, d, r, x, y, z, rotZ = 0) => {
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
export const merge = (list) => mergeGeometries(list.map(bare));

/** A screen on the back of a seat, for whoever sits behind it. */
const screenAt = (w, h, x, y, lean = 0) => {
  const g = new THREE.PlaneGeometry(w, h);
  g.rotateY(Math.PI / 2);
  if (lean) g.rotateZ(lean);
  g.translate(x, y, 0);
  return g;
};
const lamp = (x, y, z) => {
  const g = new THREE.SphereGeometry(0.045, 14, 10);
  g.translate(x, y, z);
  return g;
};

function economyLists() {
  return {
    fabric: [
      box(0.46, 0.13, 0.43, 0.05, -0.02, 0.44, 0), // cushion
      box(0.1, 0.07, 0.42, 0.03, -0.23, 0.42, 0), // front edge
      box(0.11, 0.62, 0.43, 0.05, 0.25, 0.79, 0, LEAN), // back
      box(0.05, 0.5, 0.07, 0.025, 0.185, 0.76, 0.18, LEAN), // side bolsters
      box(0.05, 0.5, 0.07, 0.025, 0.185, 0.76, -0.18, LEAN),
      box(0.1, 0.19, 0.3, 0.045, 0.3, 1.14, 0, LEAN), // headrest
    ],
    seams: [
      ...[0.68, 0.9].map((y) => box(0.008, 0.005, 0.29, 0.002, 0.193 + (y - 0.79) * 0.162, y, 0, LEAN)), // stitching
      box(0.005, 0.006, 0.38, 0.002, 0.02, 0.503, 0),
    ],
    belt: [box(0.035, 0.012, 0.42, 0.005, 0.07, 0.508, 0), box(0.045, 0.02, 0.055, 0.006, 0.07, 0.512, 0.02)],
    cover: [box(0.02, 0.15, 0.27, 0.01, 0.245, 1.16, 0, LEAN)],
    shell: [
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
    ],
  };
}
const mergeAll = (lists) => Object.fromEntries(Object.entries(lists).map(([k, list]) => [k, merge(list)]));

function economyParts() {
  return { ...mergeAll(economyLists()), screen: screenAt(0.27, 0.16, 0.372, 0.99, LEAN) };
}

function premiumParts() {
  const lists = economyLists();
  Object.values(lists).flat().forEach((g) => g.scale(1, 1, 1.18));
  lists.fabric.push(box(0.07, 0.3, 0.44, 0.03, -0.27, 0.27, 0, -0.35), box(0.08, 0.17, 0.06, 0.028, 0.25, 1.15, 0.2, LEAN), box(0.08, 0.17, 0.06, 0.028, 0.25, 1.15, -0.2, LEAN)); // leg rest, headrest wings
  lists.wood = [0.285, -0.285].map((z) => box(0.38, 0.022, 0.075, 0.008, -0.01, 0.688, z));
  lists.trim = [box(0.045, 0.012, 0.5, 0.005, 0.39, 1.165, 0, LEAN), box(0.03, 0.03, 0.42, 0.01, 0.36, 0.2, 0)]; // metal edge, foot bar for the row behind
  return { ...mergeAll(lists), screen: screenAt(0.34, 0.2, 0.372, 0.99, LEAN) };
}

/** Business: a pod with a side table, footrest and large screen. */
function businessParts(toAisle) {
  const W = 0.9; // the pod, wall to wall
  const c = toAisle * 0.08; // the seat sits a little towards the aisle
  const table = -toAisle * (W / 2 - 0.115);
  return {
    ...mergeAll({
      fabric: [
        box(0.58, 0.14, 0.52, 0.06, -0.05, 0.44, c),
        box(0.13, 0.66, 0.52, 0.06, 0.27, 0.8, c, LEAN),
        box(0.06, 0.54, 0.08, 0.03, 0.195, 0.77, c + 0.225, LEAN),
        box(0.06, 0.54, 0.08, 0.03, 0.195, 0.77, c - 0.225, LEAN),
        box(0.1, 0.2, 0.36, 0.048, 0.31, 1.15, c, LEAN),
        box(0.34, 0.12, 0.46, 0.05, -1.0, 0.42, c), // footrest
      ],
      seams: [...[0.62, 0.76, 0.9].map((y) => box(0.008, 0.005, 0.36, 0.002, 0.193 + (y - 0.79) * 0.162, y, c, LEAN)), box(0.005, 0.006, 0.46, 0.002, 0.02, 0.513, c), box(0.005, 0.006, 0.4, 0.002, -1.0, 0.483, c)],
      belt: [box(0.035, 0.012, 0.5, 0.005, 0.07, 0.517, c), box(0.045, 0.02, 0.055, 0.006, 0.07, 0.522, c + 0.02)],
      cover: [box(0.02, 0.16, 0.32, 0.01, 0.252, 1.17, c, LEAN)],
      shell: [
        box(0.06, 1.18, W, 0.028, 0.5, 0.6, 0), // back
        box(0.92, 0.92, 0.045, 0.02, 0.07, 0.47, toAisle * (W / 2 - 0.02)), // privacy wall, aisle side
        box(1.62, 0.8, 0.045, 0.02, -0.28, 0.41, -toAisle * (W / 2 - 0.02)), // the other side
        box(0.95, 0.56, 0.2, 0.03, 0.02, 0.28, table), // side table
        box(0.32, 0.34, 0.42, 0.03, -1.0, 0.18, c),
        box(0.44, 0.05, 0.05, 0.02, -0.03, 0.62, c + toAisle * 0.29),
        box(0.5, 0.3, 0.46, 0.03, -0.02, 0.2, c), // seat base
      ],
      wood: [box(0.97, 0.03, 0.215, 0.01, 0.02, 0.572, table)],
      trim: [box(0.07, 0.018, W + 0.01, 0.006, 0.5, 1.196, 0), box(0.93, 0.016, 0.055, 0.006, 0.07, 0.938, toAisle * (W / 2 - 0.02)), box(0.016, 0.18, 0.016, 0.006, 0.36, 0.67, table)],
      glow: [lamp(0.36, 0.79, table)],
    }),
    screen: screenAt(0.52, 0.3, 0.533, 0.93),
  };
}

/** First: a suite with walls, a sliding door and an armchair. */
function firstParts(toAisle) {
  const W = 1.28;
  const c = toAisle * 0.13;
  const table = -toAisle * (W / 2 - 0.17);
  const door = toAisle * (W / 2 - 0.02);
  return {
    ...mergeAll({
      fabric: [
        box(0.66, 0.16, 0.66, 0.07, -0.07, 0.43, c),
        box(0.16, 0.72, 0.68, 0.07, 0.29, 0.82, c, LEAN),
        box(0.07, 0.56, 0.1, 0.034, 0.2, 0.79, c + 0.29, LEAN),
        box(0.07, 0.56, 0.1, 0.034, 0.2, 0.79, c - 0.29, LEAN),
        box(0.11, 0.21, 0.44, 0.05, 0.33, 1.19, c, LEAN),
        box(0.62, 0.2, 0.11, 0.05, -0.04, 0.58, c + 0.385), // soft arms
        box(0.62, 0.2, 0.11, 0.05, -0.04, 0.58, c - 0.385),
        box(0.44, 0.14, 0.62, 0.06, -1.5, 0.42, c), // footstool
      ],
      seams: [...[0.6, 0.74, 0.88, 1.0].map((y) => box(0.008, 0.005, 0.46, 0.002, 0.196 + (y - 0.79) * 0.162, y, c, LEAN)), box(0.005, 0.006, 0.6, 0.002, -0.02, 0.513, c), box(0.4, 0.006, 0.005, 0.002, -1.5, 0.493, c)],
      belt: [box(0.035, 0.012, 0.62, 0.005, 0.07, 0.516, c), box(0.045, 0.02, 0.055, 0.006, 0.07, 0.521, c + 0.02)],
      cover: [box(0.02, 0.17, 0.38, 0.01, 0.268, 1.21, c, LEAN)],
      shell: [
        box(0.07, 1.32, W, 0.03, 0.62, 0.67, 0),
        box(1.04, 1.12, 0.05, 0.02, 0.12, 0.57, door), // wall behind the door
        box(0.8, 1.12, 0.04, 0.015, -1.31, 0.57, door - toAisle * 0.03), // sliding door
        box(2.24, 0.82, 0.05, 0.02, -0.48, 0.42, -door),
        box(1.6, 0.54, 0.3, 0.035, -0.18, 0.27, table), // long side table
        box(0.42, 0.34, 0.58, 0.03, -1.5, 0.18, c),
        box(0.58, 0.3, 0.62, 0.03, -0.04, 0.19, c),
      ],
      wood: [box(1.62, 0.035, 0.32, 0.012, -0.18, 0.556, table), box(0.012, 0.5, 0.9, 0.004, 0.662, 0.34, 0)], // table top, panel under the screen
      trim: [
        box(0.085, 0.022, W + 0.01, 0.008, 0.62, 1.338, 0),
        box(1.05, 0.02, 0.062, 0.007, 0.12, 1.138, door),
        box(0.81, 0.02, 0.052, 0.007, -1.31, 1.138, door - toAisle * 0.03),
        box(0.03, 0.2, 0.02, 0.008, -0.96, 0.7, door - toAisle * 0.055), // door handle
        box(0.018, 0.22, 0.018, 0.007, 0.42, 0.68, table),
      ],
      glow: [lamp(0.42, 0.82, table)],
    }),
    screen: screenAt(0.84, 0.47, 0.662, 0.96),
  };
}

// pitch: row to row. gap: seat to seat. side: seat to wall. front: legroom of
// row 1. shift: how far the seat is from the middle of its pod.
export const SEATS_3D = {
  Economy: {
    parts: economyParts, pitch: 0.84, gap: 0.51, aisle: 0.55, side: 0.35, front: 1.3, back: 1, shift: 0, hit: [0.72, 0.5, 0.02],
    hover: "#dccbb2", shell: "#6d6a65", seam: "#6f6355", carpet: ["#263543", ["#2e4152", "#1f2d3a", "#35495a"]],
  },
  "Premium Economy": {
    parts: premiumParts, pitch: 1.02, gap: 0.62, aisle: 0.55, side: 0.42, front: 1.45, back: 1, shift: 0, hit: [0.8, 0.6, 0.02],
    hover: "#b4c8dc", shell: "#4c5763", seam: "#cfdbe6", trim: "#c9d4de", wood: "#6b5140", carpet: ["#1f3146", ["#284059", "#1a293b", "#31496a"]],
  },
  Business: {
    parts: businessParts, pod: true, pitch: 1.74, gap: 0.94, aisle: 0.58, side: 0.5, front: 1.62, back: 1.05, shift: 0.08, hit: [1.6, 0.9, -0.3],
    hover: "#f1e0bf", shell: "#22344c", seam: "#8f7650", trim: "#d9b878", wood: "#6a4427", carpet: ["#18263a", ["#22344e", "#121d2d", "#2a3d58"]],
  },
  First: {
    parts: firstParts, pod: true, pitch: 2.4, gap: 1.32, aisle: 0.62, side: 0.69, front: 2.05, back: 1.15, shift: 0.13, hit: [2.2, 1.26, -0.5],
    hover: "#fff3da", shell: "#2b2521", seam: "#a98d5e", trim: "#e0bd7a", wood: "#53341f", carpet: ["#231d1a", ["#2f2722", "#1a1513", "#3a302a"]],
  },
};
export const seat3dOf = (cabin) => ({ ...(SEATS_3D[cabin] || SEATS_3D.Economy), free: cabinStyle(cabin).free });
