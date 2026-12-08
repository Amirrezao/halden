/**
 * Type declarations for the parts of three.js (r187, vendor/three) the bag scene uses.
 * The full type package is not part of the project, so this file declares exactly what
 * the code touches; anything new the scene starts using is added here first.
 */
declare module 'three' {
    export const REVISION: string;
    export const SRGBColorSpace: string;
    export const NoColorSpace: string;
    export const NeutralToneMapping: number;
    export const DoubleSide: number;
    export const LinearMipmapLinearFilter: number;
    export const RepeatWrapping: number;

    export class Vector3 {
        constructor(x?: number, y?: number, z?: number);
        x: number;
        y: number;
        z: number;
        set(x: number, y: number, z: number): this;
    }
    export class Euler {
        x: number;
        y: number;
        z: number;
        set(x: number, y: number, z: number): this;
    }
    export class Color {
        constructor(color?: number | string);
        set(color: number | string): this;
    }

    export class Matrix4 {
        fromArray(array: ArrayLike<number>): this;
        decompose(position: Vector3, quaternion: Quaternion, scale: Vector3): this;
    }
    export class Quaternion {}
    export class Object3D {
        matrix: Matrix4;
        matrixAutoUpdate: boolean;
        quaternion: Quaternion;
        position: Vector3;
        rotation: Euler;
        scale: Vector3;
        visible: boolean;
        renderOrder: number;
        add(...objects: Object3D[]): this;
        remove(...objects: Object3D[]): this;
        traverse(callback: (object: Object3D) => void): void;
        lookAt(x: number, y: number, z: number): void;
        updateMatrix(): void;
    }
    export class Group extends Object3D {}
    export class Scene extends Object3D {
        environment: Texture | null;
        background: Color | Texture | null;
    }
    export class Camera extends Object3D {}
    export class RingGeometry extends BufferGeometry {
        constructor(innerRadius?: number, outerRadius?: number, thetaSegments?: number);
    }
    export class PerspectiveCamera extends Camera {
        constructor(fov?: number, aspect?: number, near?: number, far?: number);
        aspect: number;
        updateProjectionMatrix(): void;
    }
    export class Light extends Object3D {
        intensity: number;
    }
    export class DirectionalLight extends Light {
        constructor(color?: number | string, intensity?: number);
    }
    export class AmbientLight extends Light {
        constructor(color?: number | string, intensity?: number);
    }

    export class BufferAttribute {
        count: number;
        array: ArrayLike<number>;
        getX(index: number): number;
        getY(index: number): number;
        getZ(index: number): number;
        setXYZ(index: number, x: number, y: number, z: number): this;
        needsUpdate: boolean;
    }
    export class BufferGeometry {
        getAttribute(name: string): BufferAttribute;
        computeVertexNormals(): void;
        translate(x: number, y: number, z: number): this;
        rotateX(angle: number): this;
        dispose(): void;
    }
    export class BoxGeometry extends BufferGeometry {
        constructor(width?: number, height?: number, depth?: number, widthSegments?: number, heightSegments?: number, depthSegments?: number);
    }
    export class PlaneGeometry extends BufferGeometry {
        constructor(width?: number, height?: number, widthSegments?: number, heightSegments?: number);
    }
    export class SphereGeometry extends BufferGeometry {
        constructor(radius?: number, widthSegments?: number, heightSegments?: number);
    }
    export class CylinderGeometry extends BufferGeometry {
        constructor(radiusTop?: number, radiusBottom?: number, height?: number, radialSegments?: number);
    }

    export class Texture {
        colorSpace: string;
        anisotropy: number;
        minFilter: number;
        wrapS: number;
        wrapT: number;
        needsUpdate: boolean;
        dispose(): void;
    }
    export class CanvasTexture extends Texture {
        constructor(canvas: HTMLCanvasElement | OffscreenCanvas);
    }

    export interface MaterialParameters {
        transparent?: boolean;
        opacity?: number;
        depthWrite?: boolean;
        side?: number;
    }
    export class Material {
        transparent: boolean;
        opacity: number;
        needsUpdate: boolean;
        dispose(): void;
    }
    export interface MeshStandardMaterialParameters extends MaterialParameters {
        color?: number | string | Color;
        map?: Texture | null;
        roughness?: number;
        metalness?: number;
        roughnessMap?: Texture | null;
        metalnessMap?: Texture | null;
        bumpMap?: Texture | null;
        bumpScale?: number;
        envMapIntensity?: number;
    }
    export class MeshStandardMaterial extends Material {
        constructor(parameters?: MeshStandardMaterialParameters);
        map: Texture | null;
        roughnessMap: Texture | null;
        metalnessMap: Texture | null;
        bumpMap: Texture | null;
    }
    export interface MeshBasicMaterialParameters extends MaterialParameters {
        color?: number | string | Color;
        map?: Texture | null;
    }
    export class MeshBasicMaterial extends Material {
        constructor(parameters?: MeshBasicMaterialParameters);
    }
    export class Mesh extends Object3D {
        constructor(geometry?: BufferGeometry, material?: Material | Material[]);
        geometry: BufferGeometry;
        material: Material | Material[];
    }

    export interface WebGLRendererParameters {
        canvas?: HTMLCanvasElement;
        antialias?: boolean;
        alpha?: boolean;
        powerPreference?: 'default' | 'high-performance' | 'low-power';
        preserveDrawingBuffer?: boolean;
    }
    export class WebGLRenderer {
        constructor(parameters?: WebGLRendererParameters);
        domElement: HTMLCanvasElement;
        toneMapping: number;
        toneMappingExposure: number;
        outputColorSpace: string;
        capabilities: { getMaxAnisotropy(): number };
        setPixelRatio(ratio: number): void;
        setSize(width: number, height: number, updateStyle?: boolean): void;
        setClearColor(color: number | string, alpha?: number): void;
        render(scene: Object3D, camera: Camera): void;
        compile(scene: Object3D, camera: Camera): unknown;
        dispose(): void;
        forceContextLoss(): void;
        setAnimationLoop(callback: ((time: number, frame?: XRFrame) => void) | null): void;
        xr: {
            enabled: boolean;
            setReferenceSpaceType(type: 'local' | 'local-floor' | 'viewer'): void;
            setSession(session: XRSession): Promise<void>;
            getReferenceSpace(): XRReferenceSpace | null;
            isPresenting: boolean;
        };
    }
    export class PMREMGenerator {
        constructor(renderer: WebGLRenderer);
        fromScene(scene: Scene, sigma?: number): { texture: Texture; dispose(): void };
        dispose(): void;
    }
}
