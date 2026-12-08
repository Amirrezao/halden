/**
 * The bag in WebGL, built with three.js and no model files: the pouch shape, its kraft
 * paper, the printed label, the foil and the one-way valve are all made in code.
 *
 * Shape: a subdivided box bent into a stand-up pouch. The front and back pillow outwards,
 * the bottom gusset spreads, and the top pinches flat into a crimped heat seal.
 *
 * Surfaces: physically based (metalness / roughness) with studio lighting from a
 * prefiltered room environment. Each face gets three textures drawn on a canvas:
 *   - colour: kraft paper with fibres, the coloured label, the photo window and type;
 *   - roughness (green) + metalness (blue) in one image: matt kraft, satin print,
 *     glossy window film, and mirror-like foil for the logo and rules;
 *   - bump: paper fibre relief, plus the crimp ridges of the seal.
 *
 * Rendering is on demand: frames are drawn only while the bag is moving and on screen,
 * never while a phone is scrolling, and the canvas is resized only when the page is at
 * rest, so the address bar showing or hiding never makes it jump.
 */
import {
    BoxGeometry, CanvasTexture, CylinderGeometry, DirectionalLight, Group, LinearMipmapLinearFilter, Matrix4, Mesh,
    MeshBasicMaterial, MeshStandardMaterial, NeutralToneMapping, PerspectiveCamera, PlaneGeometry, PMREMGenerator,
    RingGeometry, Scene, SRGBColorSpace, WebGLRenderer,
} from 'three';
import type { BufferGeometry, Texture } from 'three';
import { RoomEnvironment } from '../../vendor/three/addons/RoomEnvironment.js';

export interface BagSpec {
    id: string;
    name: string;
    no: string;
    notes: string;
    origin: string;
    process: string;
    meta: string;
    colour: string;
    deep: string;
    photo: string;
}

export interface BagScene {
    attach(host: HTMLElement, spec: BagSpec, angle: number, idle: boolean): void;
    update(spec: BagSpec): void;
    setAngle(angle: number, animate: boolean): void;
    isAttachedTo(host: HTMLElement): boolean;
    detach(): void;
    /** Place the bag on a real table through the camera (WebXR immersive AR). */
    startAR(): Promise<void>;
}

/** Real size: the pouch is 13 cm wide, so one scene unit is 0.13 m in AR. */
const LIFE_SIZE = 0.13;

// Bag size in scene units: 1 wide, 1.4 tall, 0.42 deep (a 250 g stand-up pouch).
const W = 1;
const H = 1.4;
const D = 0.42;
const FONT_SANS = '"Bricolage Grotesque", "Bricolage Grotesque Fallback", Arial, sans-serif';
const FONT_SERIF = '"Instrument Serif", "Instrument Serif Fallback", "Times New Roman", serif';
const FONT_MONO = '"DM Mono", "DM Mono Fallback", "Courier New", monospace';

const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};

/** Bend a box point into the pouch: pinch the top, pillow the faces, spread the base. */
function pouch(x: number, y: number, z: number): [number, number, number] {
    const u = y / H + 0.5; // 0 at the bottom, 1 at the top
    const nx = (2 * x) / W; // -1 .. 1 across
    const seal = smooth(0.74, 0.88, u); // 0 in the body, 1 in the sealed top
    const pillow = 1 + 0.16 * Math.cos((nx * Math.PI) / 2) * Math.sin(Math.PI * Math.min(1, u / 0.9));
    const gusset = 1 + 0.22 * Math.pow(1 - u, 3);
    const depth = (1 - seal * 0.94) * pillow * gusset;
    const nz = (2 * z) / D;
    // Round the vertical edges a little where front meets side.
    const round = 1 - 0.05 * nz * nz * (1 - seal);
    return [x * round * (1 + 0.03 * (1 - u)), y, z * depth];
}

function pouchGeometry(): BufferGeometry {
    const geometry = new BoxGeometry(W, H, D, 28, 40, 10);
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
        const [x, y, z] = pouch(position.getX(i), position.getY(i), position.getZ(i));
        position.setXYZ(i, x, y, z);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    return geometry;
}

// ---------------------------------------------------------------------------
// Canvas textures
// ---------------------------------------------------------------------------

function canvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const element = document.createElement('canvas');
    element.width = width;
    element.height = height;
    return [element, element.getContext('2d')!];
}

/** Kraft paper: warm brown with grain and short fibres. Deterministic, so every load matches. */
function kraft(ctx: CanvasRenderingContext2D, width: number, height: number, tone = 1): void {
    ctx.fillStyle = `oklch(${(66 * tone).toFixed(1)}% 0.07 66)`;
    ctx.fillRect(0, 0, width, height);
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const image = ctx.getImageData(0, 0, width, height);
    const data = image.data;
    for (let i = 0; i < data.length; i += 4) {
        const grain = (random() - 0.5) * 22;
        data[i] = data[i]! + grain;
        data[i + 1] = data[i + 1]! + grain;
        data[i + 2] = data[i + 2]! + grain * 0.8;
    }
    ctx.putImageData(image, 0, 0);
    ctx.lineCap = 'round';
    for (let i = 0; i < (width * height) / 900; i++) {
        const x = random() * width;
        const y = random() * height;
        const length = 4 + random() * 14;
        const angle = random() * Math.PI;
        ctx.strokeStyle = random() > 0.5 ? 'oklch(48% 0.06 60 / .35)' : 'oklch(82% 0.05 75 / .3)';
        ctx.lineWidth = 0.6 + random() * 0.8;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
        ctx.stroke();
    }
}

/** Grey relief for the bump map: fibres everywhere, crimp ridges across the seal. */
function relief(width: number, height: number, sealFrom: number): HTMLCanvasElement {
    const [element, ctx] = canvas(width, height);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, width, height);
    let seed = 11;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < (width * height) / 700; i++) {
        const v = 100 + random() * 60;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(random() * width, random() * height, 1 + random() * 3, 1);
    }
    if (sealFrom < 1) {
        const top = height * (1 - sealFrom);
        for (let y = 6; y < top - 4; y += 9) {
            ctx.fillStyle = '#c8c8c8';
            ctx.fillRect(0, y, width, 3);
            ctx.fillStyle = '#404040';
            ctx.fillRect(0, y + 4, width, 2);
        }
    }
    return element;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
}

interface FaceMaps {
    color: HTMLCanvasElement;
    surface: HTMLCanvasElement;
}

// Surface image channels: green = roughness, blue = metalness (three.js convention).
const MATT = 'rgb(0,224,0)';
const PRINT = 'rgb(0,175,0)';
const FILM = 'rgb(0,60,0)';
const FOIL = 'rgb(0,70,255)';

const PX = 1024;
const PY = Math.round(PX * H / W); // the front's pixel height keeps the face's 1 : 1.4

/** The front: kraft pouch, coloured label, foil logo and rules, photo window, name. */
function front(spec: BagSpec, photo: HTMLImageElement | null): FaceMaps {
    const [color, c] = canvas(PX, PY);
    const [surface, s] = canvas(PX, PY);
    kraft(c, PX, PY);
    s.fillStyle = MATT;
    s.fillRect(0, 0, PX, PY);
    const sealBottom = PY * 0.14;
    // Label panel
    const lx = 70;
    const ly = sealBottom + 70;
    const lw = PX - 140;
    const lh = PY - ly - 90;
    c.fillStyle = spec.colour;
    roundRect(c, lx, ly, lw, lh, 34);
    c.fill();
    s.fillStyle = PRINT;
    roundRect(s, lx, ly, lw, lh, 34);
    s.fill();
    // Foil logo and rules
    c.fillStyle = 'oklch(86% 0.09 85)';
    c.font = `800 118px ${FONT_SANS}`;
    c.textBaseline = 'alphabetic';
    c.fillText('Halden', lx + 56, ly + 150);
    s.fillStyle = FOIL;
    s.font = c.font;
    s.fillText('Halden', lx + 56, ly + 150);
    for (const y of [ly + 190, ly + lh - 150]) {
        c.fillRect(lx + 56, y, lw - 112, 5);
        s.fillRect(lx + 56, y, lw - 112, 5);
    }
    // Photo window
    const wx = lx + 56;
    const wy = ly + 225;
    const ww = lw - 112;
    const wh = lh - 530;
    c.save();
    roundRect(c, wx, wy, ww, wh, 26);
    c.clip();
    c.fillStyle = spec.deep;
    c.fillRect(wx, wy, ww, wh);
    if (photo) {
        const scale = Math.max(ww / photo.naturalWidth, wh / photo.naturalHeight);
        const pw = photo.naturalWidth * scale;
        const ph = photo.naturalHeight * scale;
        c.drawImage(photo, wx + (ww - pw) / 2, wy + (wh - ph) / 2, pw, ph);
    }
    c.restore();
    s.fillStyle = FILM;
    roundRect(s, wx, wy, ww, wh, 26);
    s.fill();
    // Name and details
    c.fillStyle = 'oklch(97% 0.01 85)';
    c.font = `700 92px ${FONT_SANS}`;
    c.fillText(spec.name, wx, ly + lh - 190, ww);
    c.font = `500 38px ${FONT_MONO}`;
    c.fillStyle = 'oklch(94% 0.02 85 / .8)';
    c.fillText(spec.meta.toUpperCase(), wx, ly + lh - 80, ww);
    c.fillText(spec.no.toUpperCase(), wx + ww - c.measureText(spec.no.toUpperCase()).width, ly + lh - 80);
    return { color, surface };
}

/** The back: kraft with a coloured band, tasting notes and the farm details. */
function back(spec: BagSpec): FaceMaps {
    const [color, c] = canvas(PX, PY);
    const [surface, s] = canvas(PX, PY);
    kraft(c, PX, PY, 0.97);
    s.fillStyle = MATT;
    s.fillRect(0, 0, PX, PY);
    const top = PY * 0.14 + 70;
    c.fillStyle = spec.colour;
    c.fillRect(0, top, PX, 140);
    s.fillStyle = PRINT;
    s.fillRect(0, top, PX, 140);
    c.fillStyle = 'oklch(97% 0.01 85)';
    c.font = `500 40px ${FONT_MONO}`;
    c.fillText('ROASTED IN SMALL BATCHES', 90, top + 86);
    c.fillStyle = 'oklch(25% 0.03 55)';
    c.font = `italic 400 108px ${FONT_SERIF}`;
    let y = top + 300;
    const words = (spec.notes + '.').split(' ');
    let line = '';
    for (const word of words) {
        const next = line ? line + ' ' + word : word;
        if (c.measureText(next).width > PX - 180 && line) {
            c.fillText(line, 90, y);
            y += 118;
            line = word;
        }
        else {
            line = next;
        }
    }
    c.fillText(line, 90, y);
    c.font = `500 40px ${FONT_MONO}`;
    c.fillStyle = 'oklch(30% 0.03 55 / .85)';
    c.fillText(spec.origin.toUpperCase(), 90, PY - 260);
    c.fillText(spec.process.toUpperCase(), 90, PY - 200);
    c.fillStyle = 'oklch(86% 0.09 85)';
    c.fillRect(90, PY - 150, PX - 180, 5);
    s.fillStyle = FOIL;
    s.fillRect(90, PY - 150, PX - 180, 5);
    return { color, surface };
}

/** Sides, top and bottom: plain kraft, with the brand set vertically on the gussets. */
function side(label: string): FaceMaps {
    const width = Math.round(PX * D / W);
    const [color, c] = canvas(width, PY);
    const [surface, s] = canvas(width, PY);
    kraft(c, width, PY, 0.94);
    s.fillStyle = MATT;
    s.fillRect(0, 0, width, PY);
    if (label) {
        c.save();
        c.translate(width / 2 + 14, PY * 0.56);
        c.rotate(Math.PI / 2);
        c.font = `500 34px ${FONT_MONO}`;
        c.fillStyle = 'oklch(32% 0.03 55 / .8)';
        c.textAlign = 'center';
        c.fillText(label, 0, 0);
        c.restore();
    }
    return { color, surface };
}

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

export function createBagScene(): BagScene {
    const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = NeutralToneMapping;
    renderer.outputColorSpace = SRGBColorSpace;
    const canvasElement = renderer.domElement;
    canvasElement.setAttribute('aria-hidden', 'true');

    const scene = new Scene();
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
    const key = new DirectionalLight(0xfff1e0, 1.4);
    key.position.set(2.4, 3.2, 4);
    scene.add(key);

    const camera = new PerspectiveCamera(26, 1, 0.1, 50);
    camera.position.set(0, 0.62, 5.4);
    camera.lookAt(0, 0.02, 0);

    const bag = new Group();
    scene.add(bag);
    const geometry = pouchGeometry();
    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const material = () => new MeshStandardMaterial({ roughness: 1, metalness: 1, bumpScale: 1.2 });
    // BoxGeometry face order: +x, -x, +y, -y, +z (front), -z (back).
    const faces = [material(), material(), material(), material(), material(), material()];
    const body = new Mesh(geometry, faces);
    bag.add(body);

    // One-way degassing valve, a small disc pressed into the label beside the logo.
    const [vx, vy, vz] = pouch(0.32, 0.3, D / 2);
    const valve = new Mesh(new CylinderGeometry(0.052, 0.052, 0.014, 32), new MeshStandardMaterial({ color: 0x2a2420, roughness: 0.42, metalness: 0 }));
    valve.rotation.set(Math.PI / 2, 0, 0);
    valve.position.set(vx, vy, vz + 0.004);
    bag.add(valve);

    // Soft contact shadow under the bag.
    const [shadowCanvas, sc] = canvas(256, 256);
    const gradient = sc.createRadialGradient(128, 128, 0, 128, 128, 128);
    gradient.addColorStop(0, 'rgba(20,14,10,.42)');
    gradient.addColorStop(1, 'rgba(20,14,10,0)');
    sc.fillStyle = gradient;
    sc.fillRect(0, 0, 256, 256);
    const shadowGeometry = new PlaneGeometry(1.7, 0.95);
    shadowGeometry.rotateX(-Math.PI / 2);
    const shadow = new Mesh(shadowGeometry, new MeshBasicMaterial({ map: new CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }));
    shadow.position.set(0, -H / 2 - 0.005, 0);
    scene.add(shadow);

    const textures: Texture[] = [];
    const texture = (source: HTMLCanvasElement, colour: boolean) => {
        const result = new CanvasTexture(source);
        if (colour) result.colorSpace = SRGBColorSpace;
        result.anisotropy = anisotropy;
        result.minFilter = LinearMipmapLinearFilter;
        textures.push(result);
        return result;
    };
    const frontRelief = texture(relief(512, 717, 0.86), false);
    const sideRelief = texture(relief(256, 717, 1), false);

    let host: HTMLElement | null = null;
    let inAR = false;
    let current: BagSpec | null = null;
    let photo: HTMLImageElement | null = null;
    let raf = 0;
    let last = 0;
    let angle = -28;
    let target = -28;
    let easing = false;
    let idle = false;
    let visible = true;
    let scrolling = false;
    let scrollTimer = 0;
    let width = 0;
    let resizeWaiting = false;
    let drawn = false;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    let viewWatcher: IntersectionObserver | null = null;
    let sizeWatcher: ResizeObserver | null = null;

    function paint(spec: BagSpec): void {
        for (const old of textures.splice(2)) old.dispose();
        const maps: FaceMaps[] = [side(''), side('HALDEN · ' + spec.no.toUpperCase()), side(''), side(''), front(spec, photo), back(spec)];
        maps.forEach((map, index) => {
            const face = faces[index]!;
            face.map = texture(map.color, true);
            face.roughnessMap = face.metalnessMap = texture(map.surface, false);
            face.bumpMap = index >= 4 ? frontRelief : sideRelief;
            face.needsUpdate = true;
        });
    }

    function loadPhoto(spec: BagSpec): void {
        const image = new Image();
        image.decoding = 'async';
        image.src = spec.photo;
        image.decode().then(() => {
            if (current?.id !== spec.id) return;
            photo = image;
            paint(spec);
            kick();
        }, () => {});
    }

    function resize(): void {
        if (!host) return;
        const next = Math.round(host.clientWidth);
        if (!next || Math.abs(next - width) < 2) return;
        // Never resize while a phone scrolls: wait for the page to rest.
        if (scrolling) {
            resizeWaiting = true;
            return;
        }
        width = next;
        const height = Math.round(host.clientHeight) || next;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        kick(true);
    }

    function frame(time: number): void {
        raf = 0;
        if (!host || !host.isConnected) {
            detach();
            return;
        }
        const dt = last ? Math.min(0.05, (time - last) / 1000) : 1 / 60;
        last = time;
        if (easing) {
            angle += (target - angle) * (1 - Math.exp(-7 * dt));
            if (Math.abs(target - angle) < 0.05) {
                angle = target;
                easing = false;
            }
        }
        const wobble = idle ? 16 * Math.sin((time / 9000) * Math.PI * 2) : 0;
        bag.rotation.y = ((angle + wobble) * Math.PI) / 180;
        renderer.render(scene, camera);
        if (!drawn) {
            drawn = true;
            host.classList.add('ready');
        }
        if ((idle || easing) && visible && !scrolling && !document.hidden) {
            raf = requestAnimationFrame(frame);
        }
        else {
            last = 0;
        }
    }

    function kick(force = false): void {
        if (raf || !host || inAR || (!force && (!visible || scrolling || document.hidden))) return;
        raf = requestAnimationFrame(frame);
    }

    const onScroll = () => {
        if (!coarse) return;
        scrolling = true;
        clearTimeout(scrollTimer);
        scrollTimer = window.setTimeout(onScrollEnd, 180);
    };
    const onScrollEnd = () => {
        if (!scrolling) return;
        scrolling = false;
        clearTimeout(scrollTimer);
        if (resizeWaiting) {
            resizeWaiting = false;
            resize();
        }
        kick();
    };
    const onVisibility = () => kick();
    const onContextLost = (event: Event) => {
        event.preventDefault();
        host?.classList.remove('ready');
        drawn = false;
    };
    canvasElement.addEventListener('webglcontextlost', onContextLost);

    function attach(nextHost: HTMLElement, spec: BagSpec, startAngle: number, startIdle: boolean): void {
        detach();
        host = nextHost;
        host.appendChild(canvasElement);
        angle = target = startAngle;
        idle = startIdle;
        width = 0;
        drawn = false;
        update(spec);
        resize();
        viewWatcher = new IntersectionObserver((entries) => {
            visible = entries.some((entry) => entry.isIntersecting);
            kick();
        });
        viewWatcher.observe(host);
        sizeWatcher = new ResizeObserver(resize);
        sizeWatcher.observe(host);
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('scrollend', onScrollEnd);
        document.addEventListener('visibilitychange', onVisibility);
        kick(true);
    }

    function update(spec: BagSpec): void {
        if (current && current.id === spec.id && current.meta === spec.meta) return;
        const changedCoffee = current?.id !== spec.id;
        current = spec;
        if (changedCoffee) photo = null;
        paint(spec);
        if (changedCoffee) loadPhoto(spec);
        kick(true);
    }

    function detach(): void {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        viewWatcher?.disconnect();
        sizeWatcher?.disconnect();
        viewWatcher = sizeWatcher = null;
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('scrollend', onScrollEnd);
        document.removeEventListener('visibilitychange', onVisibility);
        host?.classList.remove('ready');
        canvasElement.remove();
        host = null;
    }

    /**
     * AR: the page's renderer hands its frames to the headset or phone camera. A ring
     * follows the surface the camera finds (hit test); a tap puts the bag there at life
     * size, standing on the surface with its shadow. Closing returns everything as it was.
     */
    async function startAR(): Promise<void> {
        if (!navigator.xr || inAR) return;
        const overlay = document.createElement('div');
        overlay.className = 'ar-overlay';
        overlay.innerHTML = '<p class="ar-tip glass" role="status">Point at a table or the floor, then tap to place the bag.</p><button type="button" class="btn btn-light ar-close">Close</button>';
        document.body.appendChild(overlay);
        let session: XRSession;
        try {
            session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay'], domOverlay: { root: overlay } });
        }
        catch {
            overlay.remove();
            return;
        }
        inAR = true;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        const ringGeometry = new RingGeometry(0.06, 0.075, 40);
        ringGeometry.rotateX(-Math.PI / 2);
        const reticle = new Mesh(ringGeometry, new MeshBasicMaterial({ color: 0xffffff }));
        reticle.matrixAutoUpdate = false;
        reticle.visible = false;
        const placed = new Group();
        placed.visible = false;
        placed.scale.set(LIFE_SIZE, LIFE_SIZE, LIFE_SIZE);
        bag.position.set(0, H / 2, 0);
        shadow.position.set(0, 0.004, 0);
        placed.add(bag, shadow);
        scene.add(placed, reticle);
        const tip = overlay.querySelector<HTMLElement>('.ar-tip')!;
        overlay.querySelector('.ar-close')!.addEventListener('click', () => void session.end());

        renderer.xr.enabled = true;
        renderer.xr.setReferenceSpaceType('local');
        await renderer.xr.setSession(session);
        const viewer = await session.requestReferenceSpace('viewer');
        const hitSource = await session.requestHitTestSource?.({ space: viewer });
        const pose = new Matrix4();
        let reticleMatrix: Float32Array = new Float32Array(16);
        session.addEventListener('select', () => {
            if (!reticle.visible) return;
            pose.fromArray(reticleMatrix);
            pose.decompose(placed.position, placed.quaternion, placed.scale);
            placed.scale.set(LIFE_SIZE, LIFE_SIZE, LIFE_SIZE);
            placed.visible = true;
            tip.textContent = 'Tap somewhere else to move it.';
        });
        renderer.setAnimationLoop((_time, frame) => {
            const space = renderer.xr.getReferenceSpace();
            const hit = frame && hitSource && space ? frame.getHitTestResults(hitSource)[0] : undefined;
            const hitPose = hit && space ? hit.getPose(space) : null;
            reticle.visible = !!hitPose;
            if (hitPose) {
                reticleMatrix = hitPose.transform.matrix;
                reticle.matrix.fromArray(reticleMatrix);
            }
            renderer.render(scene, camera);
        });
        session.addEventListener('end', () => {
            renderer.setAnimationLoop(null);
            renderer.xr.enabled = false;
            hitSource?.cancel();
            bag.position.set(0, 0, 0);
            shadow.position.set(0, -H / 2 - 0.005, 0);
            scene.add(bag, shadow);
            scene.remove(placed, reticle);
            ringGeometry.dispose();
            overlay.remove();
            inAR = false;
            width = 0;
            resize();
            kick(true);
        });
    }

    return {
        startAR,
        attach,
        update,
        detach,
        isAttachedTo: (element) => host === element && element.isConnected,
        setAngle(next, animate) {
            target = next;
            idle = false;
            if (animate) {
                easing = true;
            }
            else {
                angle = next;
                easing = false;
            }
            kick(true);
        },
    };
}
