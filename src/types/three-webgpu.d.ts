/**
 * Declarations for the WebGPU build of three.js (vendor/three/three.webgpu.js, imported as
 * "three-webgpu") and its shading language TSL ("three-tsl"). The WebGPU build carries
 * the same core classes as the WebGL one, so those are re-declared from "three".
 */
declare module 'three-webgpu' {
    import type { Camera, Color, Material, MaterialParameters, Object3D, BufferGeometry } from 'three';
    export { Color, DirectionalLight, Group, Matrix4, Object3D, PerspectiveCamera, Scene, SphereGeometry, Vector3 } from 'three';

    export class HemisphereLight extends Object3D {
        constructor(skyColor?: number | string, groundColor?: number | string, intensity?: number);
    }
    export class InstancedMesh extends Object3D {
        constructor(geometry: BufferGeometry, material: Material, count: number);
        count: number;
        setMatrixAt(index: number, matrix: import('three').Matrix4): void;
        instanceMatrix: { needsUpdate: boolean };
    }
    /** A node-based standard material: its inputs can be TSL expressions. */
    export class MeshStandardNodeMaterial extends Material {
        constructor(parameters?: MaterialParameters & { roughness?: number; metalness?: number });
        colorNode: unknown;
        roughnessNode: unknown;
        positionNode: unknown;
    }
    export class WebGPURenderer {
        constructor(parameters?: { canvas?: HTMLCanvasElement; antialias?: boolean; alpha?: boolean; forceWebGL?: boolean });
        domElement: HTMLCanvasElement;
        backend: { isWebGPUBackend?: boolean };
        toneMapping: number;
        init(): Promise<this>;
        setPixelRatio(ratio: number): void;
        setSize(width: number, height: number, updateStyle?: boolean): void;
        setClearColor(color: number | string | Color, alpha?: number): void;
        render(scene: Object3D, camera: Camera): void;
        dispose(): void;
    }
    export const NeutralToneMapping: number;
}

declare module 'three-tsl' {
    /** A TSL expression; its methods build further expressions. */
    export interface TSLNode {
        add(value: TSLNode | number): TSLNode;
        sub(value: TSLNode | number): TSLNode;
        mul(value: TSLNode | number): TSLNode;
        value: number;
    }
    export function uniform(value: number): TSLNode;
    export function float(value: number): TSLNode;
    export function vec3(x: TSLNode | number, y?: TSLNode | number, z?: TSLNode | number): TSLNode;
    export function color(hex: number): TSLNode;
    export function mix(a: TSLNode, b: TSLNode, t: TSLNode | number): TSLNode;
    export function smoothstep(low: TSLNode | number, high: TSLNode | number, x: TSLNode): TSLNode;
    export function hash(seed: TSLNode): TSLNode;
    export const instanceIndex: TSLNode;
    export const positionLocal: TSLNode;
}
