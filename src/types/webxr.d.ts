/**
 * The parts of the WebXR Device API, AR module and hit-test module the AR view uses.
 * TypeScript's DOM library does not include WebXR yet.
 */
interface XRRigidTransform {
    readonly matrix: Float32Array;
}
interface XRPose {
    readonly transform: XRRigidTransform;
}
interface XRSpace extends EventTarget {}
interface XRReferenceSpace extends XRSpace {}
interface XRHitTestResult {
    getPose(baseSpace: XRSpace): XRPose | null;
}
interface XRHitTestSource {
    cancel(): void;
}
interface XRFrame {
    readonly session: XRSession;
    getHitTestResults(source: XRHitTestSource): XRHitTestResult[];
}
interface XRSessionInit {
    requiredFeatures?: string[];
    optionalFeatures?: string[];
    domOverlay?: { root: Element };
}
interface XRSession extends EventTarget {
    requestReferenceSpace(type: 'viewer' | 'local' | 'local-floor'): Promise<XRReferenceSpace>;
    requestHitTestSource?(options: { space: XRSpace }): Promise<XRHitTestSource>;
    end(): Promise<void>;
}
interface XRSystem {
    isSessionSupported(mode: 'immersive-ar' | 'immersive-vr' | 'inline'): Promise<boolean>;
    requestSession(mode: 'immersive-ar', init?: XRSessionInit): Promise<XRSession>;
}
interface Navigator {
    readonly xr?: XRSystem;
}
