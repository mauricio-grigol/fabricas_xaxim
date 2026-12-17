declare module "three" {
  export const REVISION: string;
  export const SRGBColorSpace: string;
  export const sRGBEncoding: number;
  export const RepeatWrapping: number;
  export const PCFSoftShadowMap: number;
  export const DoubleSide: number;
  export const ACESFilmicToneMapping: number;

  export class Vector2 {
    x: number;
    y: number;
    constructor(x?: number, y?: number);
    subVectors(a: Vector2, b: Vector2): this;
    normalize(): this;
    dot(v: Vector2): number;
    distanceTo(v: Vector2): number;
  }

  export class Vector3 {
    x: number;
    y: number;
    z: number;
    constructor(x?: number, y?: number, z?: number);
    set(x: number, y: number, z: number): this;
    setScalar(scalar: number): this;
    copy(v: Vector3): this;
    clone(): Vector3;
    add(v: Vector3): this;
    addScaledVector(v: Vector3, s: number): this;
    sub(v: Vector3): this;
    subVectors(a: Vector3, b: Vector3): this;
    multiplyScalar(s: number): this;
    applyAxisAngle(axis: Vector3, angle: number): this;
    normalize(): this;
    length(): number;
    distanceTo(v: Vector3): number;
    dot(v: Vector3): number;
    crossVectors(a: Vector3, b: Vector3): this;
    negate(): this;
    lerp(v: Vector3, alpha: number): this;
    project(camera: Camera): this;
    toArray(): [number, number, number];
  }

  export class Quaternion {
    setFromUnitVectors(vFrom: Vector3, vTo: Vector3): this;
    setFromAxisAngle(axis: Vector3, angle: number): this;
    setFromEuler(euler: Euler): this;
  }

  export class Matrix4 {
    compose(position: Vector3, quaternion: Quaternion, scale: Vector3): this;
    copy(m: Matrix4): this;
    makeBasis(xAxis: Vector3, yAxis: Vector3, zAxis: Vector3): this;
    setPosition(x: number | Vector3, y?: number, z?: number): this;
    makeRotationX(theta: number): this;
    makeRotationY(theta: number): this;
    makeRotationZ(theta: number): this;
    makeScale(x: number, y: number, z: number): this;
    makeTranslation(x: number, y: number, z: number): this;
    multiply(m: Matrix4): this;
    multiplyMatrices(a: Matrix4, b: Matrix4): this;
  }

  export class Euler {
    x: number;
    y: number;
    z: number;
    constructor(x?: number, y?: number, z?: number);
    set(x: number, y: number, z: number): this;
  }

  export class Color {
    r: number;
    g: number;
    b: number;
    constructor(color?: string | number);
    set(value: string | number): this;
    setScalar(scalar: number): this;
    convertSRGBToLinear(): this;
  }

  export class Object3D {
    name: string;
    position: Vector3;
    rotation: Euler;
    quaternion: Quaternion;
    scale: Vector3;
    matrix: Matrix4;
    matrixAutoUpdate: boolean;
    up: Vector3;
    visible: boolean;
    castShadow: boolean;
    receiveShadow: boolean;
    frustumCulled: boolean;
    renderOrder: number;
    userData: Record<string, unknown>;
    geometry?: BufferGeometry;
    material?: Material | Material[];
    children: Object3D[];
    add(...object: Object3D[]): this;
    clone(recursive?: boolean): this;
    removeFromParent(): this;
    lookAt(x: Vector3 | number, y?: number, z?: number): void;
    raycast(raycaster: Raycaster, intersects: unknown[]): void;
    updateMatrixWorld(force?: boolean): void;
    traverse(callback: (object: Object3D) => void): void;
  }

  export class Group extends Object3D {}

  export class Scene extends Object3D {
    background: Color | null;
    fog: Fog | null;
    environment: Texture | null;
    environmentIntensity: number;
  }

  export class Fog {
    constructor(color: string | number, near?: number, far?: number);
  }

  export class Camera extends Object3D {
    updateProjectionMatrix(): void;
  }

  export class PerspectiveCamera extends Camera {
    aspect: number;
    constructor(fov?: number, aspect?: number, near?: number, far?: number);
    setViewOffset(
      fullWidth: number,
      fullHeight: number,
      x: number,
      y: number,
      width: number,
      height: number
    ): void;
  }

  export class OrthographicCamera extends Camera {
    constructor(
      left?: number,
      right?: number,
      top?: number,
      bottom?: number,
      near?: number,
      far?: number
    );
  }

  export class Texture {
    colorSpace: string;
    encoding?: number;
    anisotropy: number;
    wrapS: number;
    wrapT: number;
    repeat: { set(x: number, y: number): void };
    offset: { x: number; y: number };
    needsUpdate: boolean;
    image: HTMLCanvasElement;
    dispose(): void;
  }

  export class CanvasTexture extends Texture {
    constructor(canvas: HTMLCanvasElement);
  }

  export class BufferAttribute {
    count: number;
    needsUpdate: boolean;
    constructor(array: ArrayLike<number>, itemSize: number);
  }

  export class Float32BufferAttribute extends BufferAttribute {}

  export class BufferGeometry {
    attributes: Record<string, BufferAttribute>;
    setAttribute(name: string, attribute: BufferAttribute): this;
    setIndex(index: number[]): this;
    setDrawRange(start: number, count: number): void;
    applyMatrix4(matrix: Matrix4): this;
    applyQuaternion(q: Quaternion): this;
    scale(x: number, y: number, z: number): this;
    rotateX(angle: number): this;
    rotateY(angle: number): this;
    rotateZ(angle: number): this;
    translate(x: number, y: number, z: number): this;
    computeBoundingSphere(): void;
    computeVertexNormals(): void;
    dispose(): void;
  }

  export class PlaneGeometry extends BufferGeometry {
    constructor(width?: number, height?: number);
  }

  export class RingGeometry extends BufferGeometry {
    constructor(
      innerRadius?: number,
      outerRadius?: number,
      thetaSegments?: number,
      phiSegments?: number
    );
  }

  export class BoxGeometry extends BufferGeometry {
    constructor(width?: number, height?: number, depth?: number);
  }

  export class CylinderGeometry extends BufferGeometry {
    constructor(
      radiusTop?: number,
      radiusBottom?: number,
      height?: number,
      radialSegments?: number,
      heightSegments?: number,
      openEnded?: boolean
    );
  }

  export class ConeGeometry extends BufferGeometry {
    constructor(radius?: number, height?: number, radialSegments?: number);
  }

  export class SphereGeometry extends BufferGeometry {
    constructor(radius?: number, widthSegments?: number, heightSegments?: number);
  }

  export class TorusGeometry extends BufferGeometry {
    constructor(
      radius?: number,
      tube?: number,
      radialSegments?: number,
      tubularSegments?: number
    );
  }

  export class CatmullRomCurve3 {
    constructor(points?: Vector3[]);
  }

  export class TubeGeometry extends BufferGeometry {
    constructor(
      path?: CatmullRomCurve3,
      tubularSegments?: number,
      radius?: number,
      radialSegments?: number,
      closed?: boolean
    );
  }

  export class EdgesGeometry extends BufferGeometry {
    constructor(geometry?: BufferGeometry, thresholdAngle?: number);
  }

  export class LatheGeometry extends BufferGeometry {
    constructor(points?: Vector2[], segments?: number);
  }

  export class Material {
    map?: Texture | null;
    opacity: number;
    transparent: boolean;
    depthTest: boolean;
    depthWrite: boolean;
    side: number;
    dispose(): void;
    clone(): this;
  }

  export class MeshBasicMaterial extends Material {
    color: Color;
    constructor(parameters?: Record<string, unknown>);
  }

  export class MeshStandardMaterial extends Material {
    color: Color;
    emissive: Color;
    emissiveIntensity: number;
    constructor(parameters?: Record<string, unknown>);
  }

  export class MeshPhysicalMaterial extends MeshStandardMaterial {
    constructor(parameters?: Record<string, unknown>);
  }

  export class ShadowMaterial extends Material {
    constructor(parameters?: Record<string, unknown>);
  }

  export class LineBasicMaterial extends Material {
    color: Color;
    constructor(parameters?: Record<string, unknown>);
  }

  export class SpriteMaterial extends Material {
    constructor(parameters?: Record<string, unknown>);
  }

  export class Mesh extends Object3D {
    geometry: BufferGeometry;
    material: Material | Material[];
    constructor(geometry?: BufferGeometry, material?: Material | Material[]);
  }

  export class InstancedMesh extends Mesh {
    count: number;
    instanceMatrix: { needsUpdate: boolean };
    constructor(geometry?: BufferGeometry, material?: Material, count?: number);
    setMatrixAt(index: number, matrix: Matrix4): void;
    dispose(): void;
  }

  export class LineSegments extends Object3D {
    material: Material;
    constructor(geometry?: BufferGeometry, material?: Material);
  }

  export class GridHelper extends Object3D {
    constructor(
      size?: number,
      divisions?: number,
      colorCenterLine?: string | number,
      colorGrid?: string | number
    );
    dispose(): void;
  }

  export class Sprite extends Object3D {
    material: SpriteMaterial;
    constructor(material?: SpriteMaterial);
  }

  export class Raycaster {
    setFromCamera(coords: Vector2, camera: Camera): void;
    intersectObjects(
      objects: Object3D[],
      recursive?: boolean
    ): Array<{ distance: number; point: Vector3; object: Object3D }>;
  }

  export class Clock {
    constructor(autoStart?: boolean);
    getDelta(): number;
    getElapsedTime(): number;
  }

  export class Light extends Object3D {}

  export class AmbientLight extends Light {
    constructor(color?: string | number, intensity?: number);
  }

  export class HemisphereLight extends Light {
    constructor(skyColor?: string | number, groundColor?: string | number, intensity?: number);
  }

  export class DirectionalLight extends Light {
    target: Object3D;
    shadow: {
      mapSize: { set(width: number, height: number): void };
      camera: OrthographicCamera & Record<string, unknown>;
      bias: number;
      normalBias: number;
    };
    constructor(color?: string | number, intensity?: number);
  }

  export class WebGLRenderTarget {
    texture: Texture;
    dispose(): void;
  }

  export class PMREMGenerator {
    constructor(renderer: WebGLRenderer);
    fromScene(scene: Scene, sigma?: number): WebGLRenderTarget;
    dispose(): void;
  }

  export class WebGLRenderer {
    domElement: HTMLCanvasElement;
    shadowMap: {
      enabled: boolean;
      type: number;
    };
    outputColorSpace?: string;
    outputEncoding?: number;
    toneMapping?: number;
    toneMappingExposure?: number;
    constructor(parameters?: Record<string, unknown>);
    setPixelRatio(value: number): void;
    setSize(width: number, height: number, updateStyle?: boolean): void;
    setClearColor(color: number, alpha?: number): void;
    render(scene: Scene, camera: Camera): void;
    forceContextLoss(): void;
    dispose(): void;
  }

  export const MathUtils: {
    lerp(x: number, y: number, t: number): number;
  };
}

declare module "three/examples/jsm/environments/RoomEnvironment.js" {
  import { Scene } from "three";
  export class RoomEnvironment extends Scene {
    constructor();
  }
}

declare module "three/addons/controls/OrbitControls.js" {
  import { Camera, Vector3 } from "three";
  export class OrbitControls {
    target: Vector3;
    enableDamping: boolean;
    dampingFactor: number;
    minDistance: number;
    maxDistance: number;
    maxPolarAngle: number;
    constructor(object: Camera, domElement?: HTMLElement);
    update(): boolean;
    dispose(): void;
  }
}

declare module "three/addons/misc/Timer.js" {
  export class Timer {
    update(timestamp?: number): this;
    getDelta(): number;
    getElapsed(): number;
    dispose(): this;
  }
}

declare module "three/examples/jsm/utils/BufferGeometryUtils.js" {
  import { BufferGeometry } from "three";
  export function mergeGeometries(
    geometries: BufferGeometry[],
    useGroups?: boolean
  ): BufferGeometry | null;
}
