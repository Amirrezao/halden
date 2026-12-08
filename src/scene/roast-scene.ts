/**
 * The roast, as a scene: a heap of 200 coffee beans that change from green to brown as
 * the roast moves on. Built on three.js's WebGPU renderer, which falls back to WebGL 2
 * on its own where WebGPU is missing.
 *
 * Each bean's colour is worked out on the GPU in TSL (three.js's shading language) from
 * one number, the roast progress, plus a per-bean random offset, because beans never roast
 * evenly. At first crack the beans swell by about a sixth and jump slightly, as they do
 * when steam pressure cracks them open.
 */
import { DirectionalLight, Group, HemisphereLight, InstancedMesh, MeshStandardNodeMaterial, NeutralToneMapping, Object3D, PerspectiveCamera, Scene, SphereGeometry, WebGPURenderer } from 'three-webgpu';
import { color, hash, instanceIndex, mix, positionLocal, smoothstep, uniform } from 'three-tsl';
import type { TSLNode } from 'three-tsl';

export interface RoastScene {
    setProgress(progress: number): void;
    attach(host: HTMLElement): Promise<boolean>;
    detach(): void;
}

const BEANS = 200;
/** Bean length in scene units (the heap is about 5 units across). */
const BEAN = 0.55;
/** Progress at first crack: around 196 °C, two thirds of the way through a light roast. */
export const FIRST_CRACK = 0.72;

/** A coffee bean: a flattened ellipsoid with the crease down its flat side. */
function beanGeometry(): SphereGeometry {
    const geometry = new SphereGeometry(1, 28, 18);
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
        let x = position.getX(i) * 0.62 * BEAN;
        let y = position.getY(i) * 0.42 * BEAN;
        const z = position.getZ(i) * 0.95 * BEAN;
        if (y > 0) {
            // Flat side, with an S-shaped crease along the bean's length.
            y *= 0.55;
            const crease = x - 0.06 * BEAN * Math.sin((z / BEAN) * 3.2);
            y -= 0.12 * BEAN * Math.exp(-(crease * crease) / (0.004 * BEAN * BEAN));
        }
        x *= 1 - 0.08 * Math.abs(z / BEAN);
        position.setXYZ(i, x, y, z);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    return geometry;
}

export function createRoastScene(): RoastScene {
    const renderer = new WebGPURenderer({ antialias: true, alpha: true });
    renderer.toneMapping = NeutralToneMapping;
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    canvas.setAttribute('aria-hidden', 'true');

    const scene = new Scene();
    scene.add(new HemisphereLight(0xfff4e8, 0x3a2a20, 1.4));
    const key = new DirectionalLight(0xffffff, 2.2);
    key.position.set(3, 5, 4);
    scene.add(key);
    const camera = new PerspectiveCamera(32, 1, 0.1, 60);
    camera.position.set(0, 5.6, 8.2);
    camera.lookAt(0, 0.2, 0);

    // Roast colour ramp, from green coffee to a light-medium roast.
    const progress = uniform(0);
    const jitter: TSLNode = hash(instanceIndex).sub(0.5).mul(0.12);
    const p = progress.add(jitter);
    let ramp: TSLNode = color(0x8a9a5b); // green
    const stops: [number, number, number][] = [
        [0.2, 0.36, 0xc9b26a], // drying: yellowing
        [0.36, 0.55, 0xb9895a], // Maillard: tan
        [0.55, 0.7, 0x8d5a33], // cinnamon
        [0.7, 0.86, 0x6b3f22], // first crack: light brown
        [0.86, 1.05, 0x4f2e19], // development: medium brown
    ];
    for (const [from, to, hex] of stops) ramp = mix(ramp, color(hex), smoothstep(from, to, p));
    const material = new MeshStandardNodeMaterial({ roughness: 0.62, metalness: 0 });
    material.colorNode = ramp;
    // Green coffee is dull and dense; roasted beans lose water and gain a slight sheen.
    material.roughnessNode = mix(uniform(0.78), uniform(0.42), smoothstep(0.5, 1, p));
    // Swelling at first crack, about a sixth larger, varying a little per bean.
    material.positionNode = positionLocal.mul(smoothstep(FIRST_CRACK - 0.04, FIRST_CRACK + 0.06, p).mul(0.16).add(1));

    const beans = new InstancedMesh(beanGeometry(), material, BEANS);
    const heap = new Group();
    heap.add(beans);
    scene.add(heap);
    const dummy = new Object3D();
    let seed = 3;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const resting: { x: number; y: number; z: number; rx: number; ry: number; rz: number }[] = [];
    for (let i = 0; i < BEANS; i++) {
        // A low heap: denser and higher in the middle.
        const r = Math.sqrt(random()) * 2.3;
        const a = random() * Math.PI * 2;
        resting.push({ x: Math.cos(a) * r, y: (2.3 - r) * 0.26 + random() * 0.18, z: Math.sin(a) * r, rx: random() * 6.3, ry: random() * 6.3, rz: random() * 6.3 });
    }
    function layout(pop: number): void {
        resting.forEach((bean, i) => {
            const kick = pop * Math.max(0, Math.sin(i * 12.9898) * 0.5 + 0.5) * 0.25;
            dummy.position.set(bean.x, bean.y + kick, bean.z);
            dummy.rotation.set(bean.rx + kick, bean.ry, bean.rz);
            dummy.updateMatrix();
            beans.setMatrixAt(i, dummy.matrix);
        });
        beans.instanceMatrix.needsUpdate = true;
    }
    layout(0);

    let host: HTMLElement | null = null;
    let raf = 0;
    let target = 0;
    let shown = 0;
    let crackPop = 0;
    let last = 0;
    let visible = true;
    let ready = false;
    let watcher: IntersectionObserver | null = null;
    let sizer: ResizeObserver | null = null;

    function size(): void {
        if (!host) return;
        const width = host.clientWidth;
        const height = host.clientHeight;
        if (!width || !height) return;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        draw();
    }

    function frame(time: number): void {
        raf = 0;
        if (!host?.isConnected) return detach();
        const dt = last ? Math.min(0.05, (time - last) / 1000) : 1 / 60;
        last = time;
        const before = shown;
        shown += (target - shown) * (1 - Math.exp(-8 * dt));
        if (Math.abs(target - shown) < 0.0005) shown = target;
        if (before < FIRST_CRACK && shown >= FIRST_CRACK) crackPop = 1;
        crackPop = Math.max(0, crackPop - dt * 2.5);
        progress.value = shown;
        layout(Math.sin(crackPop * Math.PI));
        heap.rotation.y += dt * 0.08;
        renderer.render(scene, camera);
        if ((shown !== target || crackPop > 0) && visible) raf = requestAnimationFrame(frame);
        else last = 0;
    }

    function draw(): void {
        if (!raf && host && ready && visible) raf = requestAnimationFrame(frame);
    }

    function detach(): void {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        watcher?.disconnect();
        sizer?.disconnect();
        watcher = sizer = null;
        host?.classList.remove('ready');
        canvas.remove();
        host = null;
    }

    return {
        setProgress(next) {
            target = Math.min(1, Math.max(0, next));
            draw();
        },
        async attach(nextHost) {
            detach();
            host = nextHost;
            if (!ready) {
                await renderer.init();
                ready = true;
            }
            if (host !== nextHost) return false;
            host.appendChild(canvas);
            host.dataset.backend = renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';
            watcher = new IntersectionObserver((entries) => {
                visible = entries.some((entry) => entry.isIntersecting);
                draw();
            });
            watcher.observe(host);
            sizer = new ResizeObserver(size);
            sizer.observe(host);
            size();
            requestAnimationFrame(() => host?.classList.add('ready'));
            return true;
        },
        detach,
    };
}
