"use client";

import { useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import Snowfall from "react-snowfall";
import * as THREE from "three";

const WHATSAPP = "https://wa.me/94712463619";

const FRAME_COUNT = 180;
const FRAMES = Array.from(
  { length: FRAME_COUNT },
  (_, i) => `/mack/f/${String(i + 1).padStart(3, "0")}.jpg`
);
const BOX_IMG = "/mack/box.jpg";

const SEAL_START = 144;
const SEAL_END = 179;
const SEAL_DURATION_MS = 1600;
const DROP_DURATION_MS = 650;

const STORIES = [
  { at: 0, title: "Sweet gifts, packed with love", sub: "Scroll to fill your box" },
  { at: 0.07, title: "KitKat and Dairy Milk", sub: "The favourites go in first" },
  { at: 0.24, title: "Pringles and Nutella", sub: "Something salty, something creamy" },
  { at: 0.38, title: "Mars, Milka and Toblerone", sub: "Big bars for big smiles" },
  { at: 0.57, title: "Toffees", sub: "The finishing sprinkle" },
  { at: 0.82, title: "Wrapped with a ribbon", sub: "Ready to gift" },
];

const BOXES = [
  { name: "Mini", price: 14500, was: 17000 },
  { name: "Classic", price: 19500, was: 23000 },
  { name: "Festive", price: 24500, was: 28000 },
  { name: "Premium", price: 29500, was: 33000 },
  { name: "Deluxe", price: 34500, was: 40000 },
  { name: "Grand", price: 39500, was: 44000 },
];

const CHOCOLATES = [
  { img: "/mack/img2.png", name: "Dairy Milk", price: 1200 },
  { img: "/mack/img3.png", name: "KitKat", price: 1200 },
  { img: "/mack/img4.png", name: "Snickers", price: 1300 },
  { img: "/mack/img5.png", name: "Mars", price: 1300 },
  { img: "/mack/img6.png", name: "Milka", price: 1500 },
  { img: "/mack/img7.png", name: "Toblerone", price: 1800 },
  { img: "/mack/img8.png", name: "Pringles", price: 2200 },
  { img: "/mack/img9.png", name: "Nutella", price: 2800 },
];

const rs = (n: number) => `Rs. ${n.toLocaleString("en-US")}`;
const wa = (text: string) => `${WHATSAPP}?text=${encodeURIComponent(text)}`;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerpK = (speed: number, dt: number) => 1 - Math.pow(speed, dt);
const softEase = (t: number) => {
  const edge = 0.08;
  if (t < edge) return (t / edge) ** 2 * edge;
  if (t > 1 - edge) {
    const x = (1 - t) / edge;
    return 1 - x * x * edge;
  }
  return t;
};

type Flyer = {
  id: number;
  img: string;
  name: string;
  left: number;
  top: number;
  width: number;
  height: number;
  targetLeft: number;
  targetTop: number;
  targetWidth: number;
  targetHeight: number;
  flying: boolean;
};

type ChipUnit = { key: string; name: string; img: string };

const TruckIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="h-3.5 w-3.5"
    aria-hidden="true"
  >
    <path d="M1 3h13v13H1z" />
    <path d="M14 8h4l3 3v5h-7V8z" />
    <circle cx="5.5" cy="18.5" r="2.5" />
    <circle cx="17.5" cy="18.5" r="2.5" />
  </svg>
);

/* ---------- Real 3D box and items (units are centimetres) ---------- */
const BARS: Record<string, { l: number; w: number; t: number; c: number; turn?: number }> = {
  "Dairy Milk": { l: 17, w: 8, t: 1.3, c: 0x3b1a7a },
  KitKat: { l: 12, w: 6.4, t: 1.6, c: 0xc4101a },
  Snickers: { l: 13, w: 4, t: 2.3, c: 0x4a2318 },
  Mars: { l: 13, w: 4.2, t: 2.3, c: 0x141010 },
  Milka: { l: 18, w: 8, t: 1.3, c: 0x7d6bb5 },
  Toblerone: { l: 21, w: 6, t: 3.6, c: 0xd9a52b },
};
const JARS: Record<string, { r: number; h: number; base: number; cap: number; shape: number[][] }> = {
  Pringles: { r: 3.8, h: 23.5, base: 0xc8141c, cap: 0xd9d9d9, shape: [[0.96, 0], [1, 0.02], [1, 0.97], [0.96, 1]] },
  Nutella: { r: 5.4, h: 13.5, base: 0x4a2410, cap: 0xf4f2ee, shape: [[0.85, 0], [1, 0.08], [1, 0.62], [0.8, 0.79], [0.83, 0.8], [0.83, 1]] },
};

function makeItem(name: string, tex: THREE.Texture) {
  const g = new THREE.Group();
  const solid = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.1 });
  const print = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, roughness: 0.4, side: THREE.DoubleSide });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const bar = BARS[name];
  if (bar) {
    const geo = new THREE.PlaneGeometry(bar.l, bar.w, 40, 12);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = Math.abs(p.getX(i)) / (bar.l / 2);
      const z = Math.abs(p.getZ(i)) / (bar.w / 2);
      const end = x > 0.82 ? Math.max(0.1, 1 - (x - 0.82) * 5) : 1;
      const side = name === "Toblerone" ? 1 - z * 0.85 : 1 - Math.pow(z, 6);
      p.setY(i, 0.15 + bar.t * end * side);
    }
    geo.computeVertexNormals();
    add(geo, print).rotation.y = bar.turn ?? 0;
    add(new THREE.BoxGeometry(bar.l * 0.78, bar.t * 0.6, bar.w * 0.6), solid(bar.c)).position.y = bar.t * 0.3;
  } else {
    const jar = JARS[name];
    const lathe = (k: number) =>
      new THREE.LatheGeometry(jar.shape.map(([r, y]) => new THREE.Vector2(r * jar.r * k, y * jar.h)), 48);
    add(lathe(0.985), solid(jar.base));
    const skin = lathe(1);
    const p = skin.attributes.position;
    const uv = skin.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) / jar.r + 1) / 2, p.getY(i) / jar.h);
    add(skin, print);
    const top = jar.shape[jar.shape.length - 1][0] * jar.r;
    add(new THREE.CylinderGeometry(top, top, 0.5, 48), solid(jar.cap)).position.y = jar.h;
    add(new THREE.CylinderGeometry(jar.r * 0.9, jar.r * 0.9, 0.3, 48), solid(jar.base)).position.y = 0.15;
    // lay it down with the printed side facing up
    const lying = new THREE.Group();
    [...g.children].forEach((child) => {
      child.position.y -= jar.h / 2;
      lying.add(child);
    });
    lying.rotation.set(-Math.PI / 2, 0, name === "Pringles" ? Math.PI / 2 : 0);
    lying.position.y = jar.r;
    g.add(lying);
  }
  return g;
}

const WALL = 16; // wall height: nothing may rise above this

// Find where the next item lands: the lowest free spot, always ON TOP of anything below it.
type Placed = { name: string; x: number; z: number; w: number; d: number; top: number };

function findSpot(name: string, placed: Placed[]) {
  const jar = JARS[name];
  const [width, depth, height] = jar
    ? name === "Pringles" ? [jar.h, jar.r * 2, jar.r * 2] : [jar.r * 2, jar.h, jar.r * 2]
    : [BARS[name].l, BARS[name].w, BARS[name].t + 0.2];
  let best = { x: 0, z: 0, turn: 0, y: 0, w: width, d: depth, height, score: Infinity };
  [0, Math.PI / 2].forEach((turn) => {
    const w = turn ? depth : width;
    const d = turn ? width : depth;
    for (let x = -15 + w / 2; x <= 15 - w / 2; x += 0.75) {
      for (let z = -15 + d / 2; z <= 15 - d / 2; z += 0.75) {
        let y = 0;
        let twin = 0;
        let covers = 0;
        for (const p of placed) {
          if (Math.abs(x - p.x) < (w + p.w) / 2 && Math.abs(z - p.z) < (d + p.d) / 2) {
            y = Math.max(y, p.top);
            if (jar && p.name === name) twin = 1; // don't put a jar on its twin
            if (!jar && p.name in JARS) covers = 1; // keep jars visible
          }
        }
        // low first, then from the back of the box to the front
        const tooHigh = y + height > WALL ? 100000 : 0;
        const score = tooHigh + twin * 10000 + covers * 2000 + y * 100 + (x + z) * 0.5 + (turn ? 3 : 0);
        if (score < best.score) best = { x, z, turn, y, w, d, height, score };
      }
    }
  });
  return best;
}

type CanFit = (names: string[]) => boolean;

function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
}

function BoxContents({ items, canFitRef }: { items: ChipUnit[]; canFitRef: { current: CanFit } }) {
  const ref = useRef<HTMLDivElement>(null);
  const world = useRef<any>(null);

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 1, 500);
    // look into the box from the front corner, high enough to see the floor
    const distance = 116;
    const tilt = (68 * Math.PI) / 180;
    const flat = distance * Math.cos(tilt) * Math.SQRT1_2;
    camera.position.set(flat, 5 + distance * Math.sin(tilt), flat);
    camera.lookAt(0, 5, 0);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x661111, 1.9));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(10, 60, 25);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.001;
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 });
    scene.add(sun);

    // the box: a floor and four walls, 30 x 30 x 16 cm
    const red = new THREE.MeshStandardMaterial({ color: 0xb00a12, roughness: 0.55 });
    const edge = new THREE.MeshStandardMaterial({ color: 0xff3b42, roughness: 0.4 });
    const block = (w: number, ht: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, ht, d), mat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      m.castShadow = ht > 1;
      scene.add(m);
    };
    block(31.2, 0.6, 31.2, 0, -0.3, 0, red);
    [[0, 15.3, 31.2, 0.6], [0, -15.3, 31.2, 0.6], [15.3, 0, 0.6, 30], [-15.3, 0, 0.6, 30]].forEach(([x, z, w, d]) => {
      block(w, WALL, d, x, WALL / 2, z, red);
      block(w, 0.3, d, x, WALL + 0.15, z, edge);
    });

    let raf = 0;
    const meshes = new Map<string, THREE.Group>();
    const draw = () => {
      cancelAnimationFrame(raf);
      let moving = false;
      meshes.forEach((m) => {
        const d = m.position.y - m.userData.y;
        if (d > 0.05) {
          m.position.y -= d * 0.18;
          moving = true;
        } else m.position.y = m.userData.y;
      });
      renderer.render(scene, camera);
      if (moving) raf = requestAnimationFrame(draw);
    };
    const resize = new ResizeObserver(([e]) => {
      renderer.setSize(e.contentRect.width, e.contentRect.height, false);
      draw();
    });
    resize.observe(host);
    world.current = { order: [] as string[], scene, meshes, draw, textures: new Map(), loader: new THREE.TextureLoader() };

    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      disposeTree(scene);
      world.current?.textures.forEach((t: THREE.Texture) => t.dispose());
      renderer.dispose();
      renderer.domElement.remove();
      world.current = null;
    };
  }, []);

  useEffect(() => {
    const w = world.current;
    if (!w) return;
    // keep the order in which things were added, so new ones go on top
    const byKey = new Map(items.map((item) => [item.key, item]));
    w.order = w.order.filter((key: string) => byKey.has(key));
    items.forEach((item) => {
      if (!w.order.includes(item.key)) w.order.push(item.key);
    });

    const seen = new Set<string>();
    const placed: Placed[] = [];
    w.order.forEach((key: string) => {
      const item = byKey.get(key)!;
      seen.add(key);
      const spot = findSpot(item.name, placed);
      spot.y = Math.min(spot.y, WALL - spot.height); // never above the walls
      placed.push({ name: item.name, x: spot.x, z: spot.z, w: spot.w, d: spot.d, top: spot.y + spot.height });
      let mesh = w.meshes.get(key);
      if (!mesh) {
        if (!w.textures.has(item.img)) {
          const t = w.loader.load(item.img, () => world.current?.draw());
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = 8;
          w.textures.set(item.img, t);
        }
        mesh = makeItem(item.name, w.textures.get(item.img));
        mesh.position.y = spot.y + 18;
        w.scene.add(mesh);
        w.meshes.set(key, mesh);
      }
      mesh.userData.y = spot.y;
      mesh.position.x = spot.x;
      mesh.position.z = spot.z;
      mesh.rotation.y = spot.turn;
    });
    // can these extra items still go in without rising above the walls?
    canFitRef.current = (names) => {
      const trial = [...placed];
      return names.every((name) => {
        const s = findSpot(name, trial);
        trial.push({ name, x: s.x, z: s.z, w: s.w, d: s.d, top: s.y + s.height });
        return s.y + s.height <= WALL;
      });
    };

    w.meshes.forEach((mesh: THREE.Group, key: string) => {
      if (!seen.has(key)) {
        w.scene.remove(mesh);
        disposeTree(mesh);
        w.meshes.delete(key);
      }
    });
    w.draw();
  }, [items]);

  return <div ref={ref} className="pointer-events-none absolute inset-0" />;
}

export default function Page() {
  const trackRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);
  const buyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const subRef = useRef<HTMLParagraphElement>(null);

  const [boxIndex, setBoxIndex] = useState(2);
  const [revealed, setRevealed] = useState<boolean[]>(() => BOXES.map(() => false));
  const [hovered, setHovered] = useState<number | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [cart, setCart] = useState<Record<string, number>>({});
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const flyerIdRef = useRef(0);
  const productImgRefs = useRef<Record<string, HTMLImageElement | null>>({});
  const dropZoneRef = useRef<HTMLDivElement>(null);

  const [sealing, setSealing] = useState(false);
  const [sealFrame, setSealFrame] = useState(SEAL_START);
  const sealRafRef = useRef(0);

  // box capacity: items still flying count too
  const canFitRef = useRef<CanFit>(() => true);
  const pendingRef = useRef<string[]>([]);
  const [full, setFull] = useState(false);
  const hasRoom = (name: string) => {
    const ok = canFitRef.current([...pendingRef.current, name]);
    setFull(!ok);
    return ok;
  };

  const box = BOXES[boxIndex];

  const addItem = (name: string) =>
    setCart((prev) => ({ ...prev, [name]: (prev[name] ?? 0) + 1 }));

  const removeItem = (name: string) => {
    setFull(false);
    setCart((prev) => {
      const next = { ...prev };
      const q = (next[name] ?? 0) - 1;
      if (q <= 0) delete next[name];
      else next[name] = q;
      return next;
    });
  };

  const cartEntries = Object.entries(cart);
  const cartCount = cartEntries.reduce((sum, [, q]) => sum + q, 0);
  const cartTotal = cartEntries.reduce((sum, [name, q]) => {
    const item = CHOCOLATES.find((c) => c.name === name);
    return sum + (item ? item.price * q : 0);
  }, 0);

  const chipUnits: ChipUnit[] = [];
  for (const [name, q] of cartEntries) {
    const item = CHOCOLATES.find((c) => c.name === name);
    if (!item) continue;
    for (let i = 0; i < q; i++) {
      chipUnits.push({ key: `${name}-${i}`, name, img: item.img });
    }
  }

  const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const addWithDrop = (c: (typeof CHOCOLATES)[number]) => {
    if (sealing || !hasRoom(c.name)) return;

    const src = productImgRefs.current[c.name];
    const zone = dropZoneRef.current;

    if (prefersReducedMotion() || !src || !zone) {
      addItem(c.name);
      return;
    }

    const from = src.getBoundingClientRect();
    const toRect = zone.getBoundingClientRect();
    const size = 56;
    const id = ++flyerIdRef.current;

    const flyer: Flyer = {
      id,
      img: c.img,
      name: c.name,
      left: from.left,
      top: from.top,
      width: from.width,
      height: from.height,
      targetLeft: toRect.left + toRect.width / 2 - size / 2,
      targetTop: toRect.top + toRect.height / 2 - size / 2,
      targetWidth: size,
      targetHeight: size,
      flying: false,
    };

    pendingRef.current.push(c.name);
    setFlyers((prev) => [...prev, flyer]);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setFlyers((prev) => prev.map((f) => (f.id === id ? { ...f, flying: true } : f)));
        window.setTimeout(() => {
          setFlyers((prev) => prev.filter((f) => f.id !== id));
          pendingRef.current.splice(pendingRef.current.indexOf(c.name), 1);
          addItem(c.name);
        }, DROP_DURATION_MS + 30);
      });
    });
  };

  const orderCustom = () => {
    if (!cartCount || sealing) return;

    const lines = cartEntries.map(([name, q]) => `• ${name} × ${q}`).join("\n");
    const msg = `Hi The Mack, I want a custom gift box:\n${lines}\nTotal: ${rs(cartTotal)}`;

    if (prefersReducedMotion()) {
      window.open(wa(msg), "_blank");
      return;
    }

    setSealing(true);
    setSealFrame(SEAL_START);

    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / SEAL_DURATION_MS);
      setSealFrame(Math.round(SEAL_START + softEase(t) * (SEAL_END - SEAL_START)));

      if (t < 1) {
        sealRafRef.current = requestAnimationFrame(tick);
      } else {
        window.open(wa(msg), "_blank");
        setSealing(false);
      }
    };
    sealRafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => {
      if (sealRafRef.current) cancelAnimationFrame(sealRafRef.current);
    };
  }, []);

  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({
      duration: 0.9,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.5,
    });

    lenis.scrollTo(0, { immediate: true });

    let raf = 0;
    const tick = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const images = FRAMES.map((src) => {
      const img = new Image();
      img.src = src;
      if ("decode" in img) img.decode().catch(() => {});
      return img;
    });

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let raf = 0;
    let progress = 0;
    let framePos = 0;
    let lastTime = performance.now();
    let lastStoryIndex = -1;
    let lastDrawnLo = -1;
    let lastDrawnT = -1;

    const drawPair = (a: HTMLImageElement | undefined, b: HTMLImageElement | undefined, t: number) => {
      ctx.clearRect(0, 0, 640, 640);
      if (a && a.complete && a.naturalWidth) {
        ctx.globalAlpha = 1;
        ctx.drawImage(a, 0, 0, 640, 640);
      }
      if (t > 0.001 && b && b.complete && b.naturalWidth) {
        ctx.globalAlpha = t;
        ctx.drawImage(b, 0, 0, 640, 640);
        ctx.globalAlpha = 1;
      }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(64, now - lastTime) / 1000;
      lastTime = now;

      const track = trackRef.current;
      if (!track) return;

      const raw = clamp01(
        -track.getBoundingClientRect().top / (track.offsetHeight - window.innerHeight)
      );

      if (still) {
        progress = raw;
        framePos = softEase(raw) * (FRAME_COUNT - 1);
      } else {
        const k1 = lerpK(0.0008, dt);
        const k2 = lerpK(0.0004, dt);
        progress += (raw - progress) * k1;
        const targetFrame = softEase(progress) * (FRAME_COUNT - 1);
        framePos += (targetFrame - framePos) * k2;
      }

      const clampedPos = Math.min(FRAME_COUNT - 1, Math.max(0, framePos));
      const lo = Math.floor(clampedPos);
      const hi = Math.min(FRAME_COUNT - 1, lo + 1);
      const t = clampedPos - lo;

      if (lo !== lastDrawnLo || Math.abs(t - lastDrawnT) > 0.002) {
        drawPair(images[lo], images[hi], t);
        lastDrawnLo = lo;
        lastDrawnT = t;
      }

      const frameFraction = clampedPos / (FRAME_COUNT - 1);

      const storyIndex = STORIES.reduce((acc, s, i) => (frameFraction >= s.at ? i : acc), 0);
      if (storyIndex !== lastStoryIndex) {
        lastStoryIndex = storyIndex;
        const story = STORIES[storyIndex];
        if (titleRef.current) titleRef.current.textContent = story.title;
        if (subRef.current) subRef.current.textContent = story.sub;
      }

      const showBuy = frameFraction > STORIES[STORIES.length - 1].at + 0.06;
      storyRef.current?.classList.toggle("hidden", showBuy);
      buyRef.current?.classList.toggle("hidden", !showBuy);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRevealed(BOXES.map(() => true));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const idx = cardRefs.current.indexOf(entry.target as HTMLDivElement);
          if (idx === -1) return;
          setRevealed((prev) => {
            if (prev[idx]) return prev;
            const next = [...prev];
            next[idx] = true;
            return next;
          });
          io.unobserve(entry.target);
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -60px 0px" }
    );

    cardRefs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="font-sans">
      {flyers.map((f) => (
        <img
          key={f.id}
          src={f.img}
          alt=""
          aria-hidden="true"
          style={{
            position: "fixed",
            zIndex: 100,
            pointerEvents: "none",
            left: f.flying ? f.targetLeft : f.left,
            top: f.flying ? f.targetTop : f.top,
            width: f.flying ? f.targetWidth : f.width,
            height: f.flying ? f.targetHeight : f.height,
            objectFit: "contain",
            transition: f.flying
              ? `left ${DROP_DURATION_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1.15), top ${DROP_DURATION_MS}ms cubic-bezier(0.34, 1.2, 0.64, 1), width ${DROP_DURATION_MS}ms ease, height ${DROP_DURATION_MS}ms ease, transform ${DROP_DURATION_MS}ms ease`
              : "none",
            transform: f.flying ? "rotate(14deg) scale(0.85)" : "rotate(0deg) scale(1)",
            filter: "drop-shadow(0 10px 18px rgba(0,0,0,0.5))",
            willChange: "left, top, width, height, transform",
          }}
        />
      ))}

      <Snowfall
        color="#ffffff"
        snowflakeCount={120}
        speed={[0.5, 1.5]}
        wind={[-0.5, 1.0]}
        radius={[0.8, 2.5]}
        style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", pointerEvents: "none", zIndex: 1 }}
      />

      <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between gap-3 border-b border-white/10 bg-black px-[5vw] pb-2.5 pt-[calc(10px+env(safe-area-inset-top,0px))]">
        <a href="#top">
          <img src="/mack/img1.png" alt="The Mack Chocolate Shop" className="h-10.5" />
        </a>
        <div className="flex items-center gap-7 font-medium">
          <span className="hidden gap-7 sm:flex">
            <a href="#hampers">Gift boxes</a>
            <a href="#order">Custom</a>
            <a href="#visit">Visit</a>
          </span>
          <a href={wa("Hi The Mack")} className="inline-block rounded-full bg-[#e11b22] px-6 py-2.5 font-bold text-white transition-transform duration-200 hover:-translate-y-0.5">
            Order now
          </a>
        </div>
      </nav>

      <div id="top" />

      <div id="track" ref={trackRef} className="h-[300vh]">
        <div id="stage" className="sticky top-0 z-2 grid h-svh grid-rows-[1fr_auto] overflow-hidden bg-black pt-16 min-[860px]:grid-cols-[minmax(320px,42%)_1fr] min-[860px]:grid-rows-[1fr]">
          <Snowfall
            color="#ffffff"
            snowflakeCount={120}
            speed={[0.5, 1.5]}
            wind={[-0.5, 1.0]}
            radius={[0.8, 2.5]}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
          />
          <div className="relative min-h-0 min-[860px]:order-2">
            <canvas
              ref={canvasRef}
              width={640}
              height={640}
              aria-label="A gift box filling with chocolates"
              className="absolute inset-0 h-full w-full object-contain mask-[radial-gradient(closest-side,#000_85%,transparent)] transform-[translateZ(0)] will-change-transform"
            />
          </div>

          <div className="relative min-h-60 px-[6vw] pb-6 text-center min-[860px]:self-center min-[860px]:text-left">
            <div ref={storyRef}>
              <h1 ref={titleRef} className="my-1.5 mb-2.5 text-[clamp(32px,5vw,68px)] font-extrabold leading-[1.05] tracking-[-0.02em]" />
              <p ref={subRef} className="text-lg text-[#a9a6a4]" />
            </div>

            <div ref={buyRef} className="hidden">
              <div className="mx-auto max-w-105 rounded-3xl border border-white/10 bg-[#121214] p-4 text-left min-[860px]:mx-0 min-[860px]:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif text-2xl italic text-white">{box.name} box</span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00876c] px-3 py-1 text-xs font-bold text-white">
                    <TruckIcon />
                    Free delivery
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-baseline gap-x-3">
                  <b className="text-[clamp(34px,9vw,50px)] font-extrabold leading-none tracking-[-0.02em] tabular-nums text-white">
                    {rs(box.price)}
                  </b>
                  <s className="text-[15px] text-white/50">{rs(box.was)}</s>
                </div>
                <p className="mt-1 text-sm font-bold text-[#e9b949]">You save {rs(box.was - box.price)}</p>

                <div role="group" aria-label="Choose a box size" className="my-4 grid grid-cols-3 gap-2.5">
                  {BOXES.map((b, i) => (
                    <button
                      key={b.name}
                      type="button"
                      aria-pressed={i === boxIndex}
                      onClick={() => setBoxIndex(i)}
                      className={`cursor-pointer rounded-full border py-2.5 text-sm font-bold transition-colors ${
                        i === boxIndex ? "border-[#fff6e6] bg-[#fff6e6] text-black" : "border-white/20 text-white/80 hover:border-white/50"
                      }`}
                    >
                      {b.name}
                    </button>
                  ))}
                </div>

                <a
                  href={wa(`Hi The Mack, I want the ${box.name} gift box (${rs(box.price)}).`)}
                  className="block w-full rounded-full bg-[#e11b22] px-6 py-3 text-center font-bold text-white transition-transform duration-200 hover:-translate-y-0.5"
                >
                  Order this gift box
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section id="hampers" className="w-full scroll-mt-10 bg-[#c40f17] text-white">
        <div className="relative z-2 mx-auto max-w-6xl px-[4vw] py-24">
          <div className="mb-10 text-center">
            <h2 className="text-[clamp(34px,6vw,64px)] font-extrabold leading-[1.05] tracking-[-0.02em]">
              Gift box hampers
            </h2>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#00876c] px-4 py-1.5 text-sm font-bold">
              <TruckIcon />
              Free delivery on every hamper
            </p>
          </div>

          <div className="grid grid-cols-2 gap-[clamp(10px,2vw,28px)] md:grid-cols-3">
            {BOXES.map((b, i) => (
              <div
                key={b.name}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse") setHovered(i);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === "mouse") setHovered(null);
                }}
                style={{ transitionDelay: `${(i % 3) * 90}ms` }}
                className={`flex flex-col rounded-3xl bg-[#fff6e6] p-2 text-center text-black shadow-xl transition-[opacity,transform] duration-700 ${
                  revealed[i] ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
                }`}
              >
                <div className="relative aspect-square overflow-hidden rounded-2xl bg-black">
                  <img
                    src={hovered === i ? BOX_IMG : FRAMES[FRAME_COUNT - 1]}
                    alt={`Gift box ${b.name}`}
                    onClick={() => {
                      if (!window.matchMedia("(hover:hover)").matches) {
                        setHovered((prev) => (prev === i ? null : i));
                      }
                    }}
                    style={{ padding: `${(5 - i) * 3.5}%` }}
                    className="h-full w-full cursor-pointer object-contain"
                  />
                  <span className="absolute right-2 top-2 rounded-full bg-[#e9b949] px-2.5 py-1 text-[11px] font-extrabold text-black">
                    Save {rs(b.was - b.price)}
                  </span>
                </div>

                <div className="flex flex-1 flex-col items-center px-1 pb-2 pt-3">
                  <h3 className="font-serif text-xl italic">{b.name}</h3>
                  <b className="text-[clamp(20px,5vw,30px)] font-extrabold leading-tight tabular-nums">
                    {rs(b.price)}
                  </b>
                  <s className="text-[13px] text-black/50">{rs(b.was)}</s>
                  <a
                    href={wa(`Hi The Mack, I want the ${b.name} gift box (${rs(b.price)}).`)}
                    className="mt-3 block w-full rounded-full bg-[#e11b22] py-2.5 text-sm font-bold text-white transition-colors hover:bg-black"
                  >
                    Order now
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="order" className="w-full scroll-mt-10 bg-black text-white">
        <div className="relative z-2 mx-auto max-w-6xl px-[5vw] py-20">
          <h2 className="text-[clamp(34px,6vw,64px)] font-extrabold leading-[1.05] tracking-[-0.02em]">
            Pack your own box
          </h2>
          <p className="mb-8 mt-3 max-w-md text-lg text-white/80">
            Pick your chocolates and watch them land. We pack it fresh and tie the ribbon.
          </p>

          <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[1fr_1.05fr] lg:items-start lg:gap-12">
            {/* box and gift tag */}
            <div className="contents lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:block">
              <div className="sticky top-16 z-20 order-1 rounded-3xl bg-black py-2 lg:static">
                <div className="relative mx-auto aspect-square w-[min(100%,36svh)] lg:w-[min(100%,56svh)]">
                  {sealing ? (
                    <img
                      src={FRAMES[sealFrame]}
                      alt="Wrapping gift box with ribbon"
                      className="absolute inset-0 h-full w-full object-contain"
                    />
                  ) : (
                    <>
                      <BoxContents items={chipUnits} canFitRef={canFitRef} />
                      <div
                        ref={dropZoneRef}
                        className="absolute bottom-[42%] left-[30%] right-[30%] top-[38%]"
                      />
                    </>
                  )}
                </div>
                <p role="status" className="min-h-5 px-3 text-center text-sm font-bold text-white/80">
                  {sealing
                    ? "Wrapping your gift…"
                    : full
                      ? "No room for that one. Remove an item or try a smaller one."
                      : cartCount === 0
                        ? "Your box is empty"
                        : `${cartCount} item${cartCount === 1 ? "" : "s"} in your box`}
                </p>
              </div>

              <div className="relative order-3 mt-6 drop-shadow-xl">
                {/* ribbon through the punched hole */}
                <span aria-hidden="true" className="absolute -top-6 left-1/2 z-10 h-12 w-1 -translate-x-1/2 rounded-full bg-[#e9b949]" />
                <div className="rounded-b-2xl bg-[#fff6e6] px-5 pb-5 pt-14 text-black [clip-path:polygon(18%_0,82%_0,100%_56px,100%_100%,0_100%,0_56px)]">
                <span aria-hidden="true" className="absolute left-1/2 top-4 h-5 w-5 -translate-x-1/2 rounded-full border-4 border-[#e9b949] bg-black" />
                <h3 className="text-center font-serif text-2xl italic">Price Tag</h3>
                {cartCount === 0 ? (
                  <p className="mt-2 text-sm text-black/60">Add a chocolate to start your list.</p>
                ) : (
                  <ul className="mt-2 text-sm">
                    {cartEntries.map(([name, q]) => (
                      <li key={name} className="flex justify-between border-b border-dashed border-black/15 py-1.5">
                        <span>{name} × {q}</span>
                        <span className="tabular-nums">
                          {rs((CHOCOLATES.find((c) => c.name === name)?.price ?? 0) * q)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-3 flex items-baseline justify-between">
                  <span className="font-bold">Total</span>
                  <span className="text-3xl font-extrabold tabular-nums">{rs(cartTotal)}</span>
                </div>
                <button
                  type="button"
                  disabled={cartCount === 0 || sealing}
                  onClick={orderCustom}
                  className="mt-3 block w-full cursor-pointer rounded-full bg-[#e11b22] px-6 py-3 font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {sealing ? "Wrapping…" : "Order on WhatsApp"}
                </button>
              </div>
              </div>
            </div>

            {/* chocolate shelf */}
            <ul className="order-2 grid gap-2 sm:grid-cols-2 lg:col-start-1 lg:row-start-1 lg:grid-cols-1">
              {CHOCOLATES.map((c) => {
                const qty = cart[c.name] ?? 0;
                return (
                  <li
                    key={c.name}
                    className={`flex items-center gap-3 rounded-full p-2 pr-3 transition-colors ${qty ? "bg-[#2a2a2a]" : "bg-[#151515]"}`}
                  >
                    <img
                      ref={(el) => {
                        productImgRefs.current[c.name] = el;
                      }}
                      src={c.img}
                      alt=""
                      className="h-16 w-16 shrink-0 rounded-full bg-white/10 object-contain p-1.5"
                    />
                    <div className="min-w-0 flex-1">
                      <b className="block truncate">{c.name}</b>
                      <span className="text-sm text-white/70">{rs(c.price)}</span>
                    </div>
                    {qty > 0 && (
                      <>
                        <button
                          type="button"
                          disabled={sealing}
                          onClick={() => removeItem(c.name)}
                          aria-label={`Remove one ${c.name}`}
                          className="h-9 w-9 cursor-pointer rounded-full border border-white/30 text-lg font-bold disabled:opacity-40"
                        >
                          −
                        </button>
                        <span className="w-4 text-center font-extrabold tabular-nums">{qty}</span>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={sealing}
                      onClick={() => addWithDrop(c)}
                      aria-label={`Add one ${c.name}`}
                      className="h-9 w-9 cursor-pointer rounded-full bg-white text-xl font-bold text-black disabled:opacity-40"
                    >
                      +
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      <footer id="visit" className="w-full scroll-mt-10 bg-[#c40f17]">
        <div className="relative z-2 mx-auto max-w-275 px-[5vw] py-24 text-center">
          <h2 className="mb-9 text-[clamp(34px,6vw,64px)] font-extrabold leading-[1.05] tracking-[-0.02em]">
            Visit us in Matara
          </h2>
          <p className="mb-5 text-white">
            4D, Akuressa Road, Nupe, Matara
            <br />
            <a href="tel:+94712463619">071 246 3619</a> ·{" "}
            <a href="mailto:themackchocolate22@gmail.com">themackchocolate22@gmail.com</a>
          </p>
          <a href={wa("Hi The Mack")} className="inline-block rounded-full bg-white px-6 py-2.5 font-bold text-black transition-transform duration-200 hover:-translate-y-0.5">
            Chat on WhatsApp
          </a>
        </div>
      </footer>
    </div>
  );
}