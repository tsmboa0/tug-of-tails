// Verlet rope pinned to the geckos' hands. Sags when slack, goes taut and shivers under tension.
import { el, g, set } from "./svg";
import { smoothPath, f1, clamp, noise1, DEG } from "./math";
import { GROUND } from "./gecko";

export interface PinSpec {
  x: number;
  y: number;
}

export class Rope {
  n = 0;
  x = new Float64Array(0);
  y = new Float64Array(0);
  px = new Float64Array(0);
  py = new Float64Array(0);
  rest = new Float64Array(0);
  baseRest = new Float64Array(0);
  pinIdx: number[] = [];
  pinOn: boolean[] = [];
  centerSeg: [number, number] = [0, 0];
  centerIdx = 0;
  cutAt = -1;
  travel = 0;
  private lastCenterX = 0;
  tension = 0.5;

  private gO: SVGPathElement;
  private gB: SVGPathElement;
  private gT: SVGPathElement;
  private gH: SVGPathElement;
  private ribbon: SVGGElement;
  private ribA: SVGPathElement;
  private ribB: SVGPathElement;
  private shadowPath: SVGPathElement;

  constructor(layer: SVGGElement, shadowLayer: SVGGElement) {
    this.shadowPath = el("path", { fill: "none", stroke: "#3b2210", "stroke-width": 7, "stroke-linecap": "round", opacity: 0.12 }, shadowLayer);
    const r = g(layer);
    this.gO = el("path", { fill: "none", stroke: "#4f2d14", "stroke-width": 13, "stroke-linecap": "round", "stroke-linejoin": "round" }, r);
    this.gB = el("path", { fill: "none", stroke: "#d9a55e", "stroke-width": 8.6, "stroke-linecap": "round", "stroke-linejoin": "round" }, r);
    this.gT = el("path", { fill: "none", stroke: "#a8702f", "stroke-width": 8.6, "stroke-dasharray": "2.6 5.4", "stroke-linecap": "butt", opacity: 0.75 }, r);
    this.gH = el("path", { fill: "none", stroke: "#ffe7b5", "stroke-width": 2.2, "stroke-linecap": "round", opacity: 0.75, transform: "translate(0 -2.2)" }, r);
    this.ribbon = g(r);
    this.ribA = el("path", { fill: "#e5484d", stroke: "#4f2d14", "stroke-width": 2.2, "stroke-linejoin": "round" }, this.ribbon);
    this.ribB = el("path", { fill: "#fff3dc", stroke: "#4f2d14", "stroke-width": 2.2, "stroke-linejoin": "round" }, this.ribbon);
    el("circle", { r: 6, fill: "#e5484d", stroke: "#4f2d14", "stroke-width": 2.2 }, this.ribbon);
    el("circle", { r: 2, cx: -1.5, cy: -1.5, fill: "#fff", opacity: 0.7 }, this.ribbon);
  }

  /**
   * Lay out the rope through ordered pins (left → right).
   * `centerPair` is the index of the pin pair that spans the middle (left front hand → right front hand).
   */
  layout(pins: PinSpec[], centerPair: number, tail = 120, seg = 9) {
    if (pins.length < 2) {
      // nobody holding it yet: the rope lies on the ground across the arena
      const x0 = pins[0]?.x ?? 640;
      pins = [{ x: Math.min(x0, 640), y: GROUND - 5 }, { x: 1280, y: GROUND - 5 }];
      centerPair = 0;
    }
    const xs: number[] = [];
    const ys: number[] = [];
    const rests: number[] = [];
    const pinIdx: number[] = [];
    // left free tail
    const tailN = Math.round(tail / seg);
    for (let i = tailN; i >= 1; i--) {
      xs.push(pins[0].x - i * seg);
      ys.push(GROUND - 4);
      rests.push(seg);
    }
    let cs = 0;
    let ce = 0;
    for (let k = 0; k < pins.length; k++) {
      pinIdx.push(xs.length);
      xs.push(pins[k].x);
      ys.push(pins[k].y);
      if (k < pins.length - 1) {
        const a = pins[k];
        const b = pins[k + 1];
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        const m = Math.max(1, Math.round(d / seg));
        const slack = k === centerPair ? 1.004 : 1.008;
        if (k === centerPair) cs = xs.length - 1;
        for (let j = 1; j < m; j++) {
          xs.push(a.x + ((b.x - a.x) * j) / m);
          ys.push(a.y + ((b.y - a.y) * j) / m);
        }
        for (let j = 0; j < m; j++) rests.push((d * slack) / m);
        if (k === centerPair) ce = xs.length;
      }
    }
    for (let i = 1; i <= tailN; i++) {
      rests.push(seg);
      xs.push(pins[pins.length - 1].x + i * seg);
      ys.push(GROUND - 4);
    }
    this.n = xs.length;
    this.x = Float64Array.from(xs);
    this.y = Float64Array.from(ys);
    this.px = Float64Array.from(xs);
    this.py = Float64Array.from(ys);
    this.rest = Float64Array.from(rests);
    this.baseRest = Float64Array.from(rests);
    this.pinIdx = pinIdx;
    this.pinOn = pins.map(() => true);
    this.centerSeg = [cs, ce];
    this.centerIdx = Math.round((cs + ce) / 2);
    this.cutAt = -1;
    this.lastCenterX = this.x[this.centerIdx];
  }

  setPin(k: number, x: number, y: number, on: boolean) {
    if (k >= this.pinIdx.length) return;
    this.pinOn[k] = on;
    if (!on) return;
    const i = this.pinIdx[k];
    if (i === undefined) return;
    this.x[i] = x;
    this.y[i] = y;
    this.px[i] = x;
    this.py[i] = y;
  }

  cut() {
    this.cutAt = this.centerIdx;
  }

  step(dt: number, tension: number, t: number) {
    if (this.n === 0) return;
    this.tension = tension;
    const sub = 2;
    const h = Math.min(dt, 1 / 30) / sub;
    const gravity = 1100;
    // taut center span when tension is high
    const [cs, ce] = this.centerSeg;
    const slackK = clamp(1 - tension * 0.85, 0.05, 1);
    for (let i = cs; i < ce; i++) this.rest[i] = this.baseRest[i] * (1 - (1 - slackK) * 0.0115);
    const pinned = new Uint8Array(this.n);
    this.pinIdx.forEach((idx, k) => {
      if (this.pinOn[k]) pinned[idx] = 1;
    });
    const shiver = tension > 0.6 ? (tension - 0.6) * 2.2 : 0;
    for (let s = 0; s < sub; s++) {
      for (let i = 0; i < this.n; i++) {
        if (pinned[i]) continue;
        const vx = (this.x[i] - this.px[i]) * 0.985;
        const vy = (this.y[i] - this.py[i]) * 0.985;
        this.px[i] = this.x[i];
        this.py[i] = this.y[i];
        this.x[i] += vx;
        const gk = i > cs && i < ce ? 1 - tension * 0.8 : 1 - tension * 0.4;
        this.y[i] += vy + gravity * gk * h * h;
        if (shiver > 0 && i > cs && i < ce) this.y[i] += noise1(t * 40 + i * 0.7) * shiver * 0.35;
      }
      for (let it = 0; it < 24; it++) {
        for (let i = 0; i < this.n - 1; i++) {
          if (i === this.cutAt) continue;
          const dx = this.x[i + 1] - this.x[i];
          const dy = this.y[i + 1] - this.y[i];
          const d = Math.hypot(dx, dy) || 0.0001;
          const r = this.rest[i];
          if (d <= r && it > 3) continue; // ropes don't push
          const diff = (d - r) / d;
          const pa = pinned[i];
          const pb = pinned[i + 1];
          if (pa && pb) continue;
          const wa = pa ? 0 : pb ? 1 : 0.5;
          const wb = pb ? 0 : pa ? 1 : 0.5;
          this.x[i] += dx * diff * wa;
          this.y[i] += dy * diff * wa;
          this.x[i + 1] -= dx * diff * wb;
          this.y[i + 1] -= dy * diff * wb;
        }
        const floor = GROUND - 4.5;
        for (let i = 0; i < this.n; i++) {
          if (!pinned[i] && this.y[i] > floor) {
            this.y[i] = floor;
            // ground friction
            this.px[i] = this.px[i] + (this.x[i] - this.px[i]) * 0.35;
          }
        }
      }
    }
    const cx = this.x[this.centerIdx];
    this.travel += cx - this.lastCenterX;
    this.lastCenterX = cx;
  }

  render(t: number) {
    if (this.n === 0) return;
    let d: string;
    if (this.cutAt >= 0) {
      const a = Array.from({ length: (this.cutAt + 1) * 2 }, (_, k) => (k % 2 ? this.y[k >> 1] : this.x[k >> 1]));
      const bN = this.n - this.cutAt - 1;
      const b = Array.from({ length: bN * 2 }, (_, k) => (k % 2 ? this.y[this.cutAt + 1 + (k >> 1)] : this.x[this.cutAt + 1 + (k >> 1)]));
      d = smoothPath(a, a.length / 2) + smoothPath(b, b.length / 2);
    } else {
      const pts = new Float64Array(this.n * 2);
      for (let i = 0; i < this.n; i++) {
        pts[i * 2] = this.x[i];
        pts[i * 2 + 1] = this.y[i];
      }
      d = smoothPath(pts, this.n);
    }
    set(this.gO, { d });
    set(this.gB, { d });
    set(this.gT, { d, "stroke-dashoffset": f1(-this.travel) });
    set(this.gH, { d });
    // ground shadow: flatten the rope onto the floor
    let sd = "";
    for (let i = 0; i < this.n; i += 3) {
      const h = GROUND - this.y[i];
      sd += `${i === 0 ? "M" : "L"}${f1(this.x[i] + h * 0.25)} ${f1(GROUND + 2 + Math.min(10, h * 0.02))}`;
    }
    set(this.shadowPath, { d: sd, opacity: 0.1 });
    // ribbon at the centre
    const c = this.centerIdx;
    const ax = this.x[c];
    const ay = this.y[c];
    const ang = Math.atan2(this.y[c + 1] - this.y[c - 1], this.x[c + 1] - this.x[c - 1]) * DEG;
    const fl = Math.sin(t * 7) * 8 + noise1(t * 3) * 6;
    const fl2 = Math.sin(t * 6.3 + 1) * 8 + noise1(t * 3 + 5) * 6;
    set(this.ribbon, { transform: `translate(${f1(ax)} ${f1(ay)}) rotate(${f1(ang * 0.6)})` });
    set(this.ribA, { d: `M-2 2L${f1(-10 + fl * 0.3)} ${f1(30)}L${f1(-3 + fl * 0.4)} ${f1(24)}L${f1(2 + fl * 0.5)} ${f1(34)}Z` });
    set(this.ribB, { d: `M2 2L${f1(12 + fl2 * 0.3)} ${f1(26)}L${f1(5 + fl2 * 0.4)} ${f1(21)}L${f1(0 + fl2 * 0.5)} ${f1(30)}Z` });
  }

  centerX() {
    return this.n ? this.x[this.centerIdx] : 960;
  }
}
