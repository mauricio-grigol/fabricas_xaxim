declare module "three" {
  export const REVISION: string;
  export const SRGBColorSpace: string;
  export const sRGBEncoding: number;
  export const RepeatWrapping: number;
  export const PCFSoftShadowMap: number;
  export const DoubleSide: number;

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
    sub(v: Vector3): this;
    subVectors(a: Vector3, b: Vector3): this;
    multiplyScalar(s: number): this;
    normalize(): this;
    length(): number;
    dot(v: Vector3): number;
    crossVectors(a: Vector3, b: Vector3): this;
    negate(): this;
    lerp(v: Vector3, alpha: number): this;
    project(camera: Camera): this;
    toArray(): [number, number, number];
  }

  export class Quaternion {
    setFromUnitVectors(vFrom: Vector3, vTo: Vector3): this;
  }

  export class Euler {
    x: number;
    y: number;
    z: number;
    set(x: number, y: number, z: number): this;
  }

  export class Color {
    constructor(color?: string | number);
    setScalar(scalar: number): this;
    convertSRGBToLinear(): this;
  }

  export class Object3D {
    position: Vector3;
    rotation: Euler;
    quaternion: Quaternion;
    scale: Vector3;
    up: Vector3;
    visible: boolean;
    castShadow: boolean;
    receiveShadow: boolean;
    geometry?: BufferGeometry;
    add(...object: Object3D[]): this;
    removeFromParent(): this;
    lookAt(x: Vector3 | number, y?: number, z?: number): void;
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
    dispose(): void;
  }

  export class CanvasTexture extends Texture {
    constructor(canvas: HTMLCanvasElement);
  }

  export class BufferAttribute {
    constructor(array: ArrayLike<number>, itemSize: number);
  }

  export class Float32BufferAttribute extends BufferAttribute {}

  export class BufferGeometry {
    setAttribute(name: string, attribute: BufferAttribute): this;
    setIndex(index: number[]): this;
    setDrawRange(start: number, count: number): void;
    computeBoundingSphere(): void;
    computeVertexNormals(): void;
    dispose(): void;
  }

  export class PlaneGeometry extends BufferGeometry {
    constructor(width?: number, height?: number);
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

  export class LatheGeometry extends BufferGeometry {
    constructor(points?: Vector2[], segments?: number);
  }

  export class Material {
    map?: Texture | null;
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

  export class Mesh extends Object3D {
    constructor(geometry?: BufferGeometry, material?: Material | Material[]);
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
    constructor(parameters?: Record<string, unknown>);
    setPixelRatio(value: number): void;
    setSize(width: number, height: number, updateStyle?: boolean): void;
    setClearColor(color: number, alpha?: number): void;
    render(scene: Scene, camera: Camera): void;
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
