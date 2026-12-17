declare module "@/lib/rafitec-3d/data/factories.js" {
  export interface Rafitec3DSector {
    id: string;
    nome: string;
    cor: string;
    area: [number, number, number, number];
    info: string;
    vista: {
      de: [number, number, number];
      alvo: [number, number, number];
    };
  }

  export interface Rafitec3DFactory {
    id: "F1" | "F2" | "F3";
    name: string;
    shortName: string;
    color: string;
    address: string;
    pin: [number, number];
    interiorNote?: string;
    setores?: Rafitec3DSector[];
    linhas?: {
      nome: string;
      part: string;
      setor: string;
      u0: number;
      ws: number[];
      sentido: number;
    };
  }

  export const FACTORIES: Rafitec3DFactory[];
}

declare module "@/lib/rafitec-3d/three/SceneManager.js" {
  export interface SceneOptions {
    labels: boolean;
    neighbors: boolean;
    traffic: boolean;
    autoRotate: boolean;
    quality: "high" | "low";
    shadows: boolean;
    dimensions: boolean;
  }

  export interface SceneHoverInfo {
    factoryId?: string;
    sede?: boolean;
    neighbor?: string;
    part?: string;
    x?: number;
    y?: number;
  }

  export interface SceneCallbacks {
    onSelect?: (id: string | null) => void;
    onHover?: (info: SceneHoverInfo | null) => void;
    onCamera?: (cam: { bearing: number }) => void;
    onNear?: (id: string | null) => void;
    onInside?: (state: string | null) => void;
    onSector?: (sectorId: string | null) => void;
    onExtruder?: (extruderNumber: number | null) => void;
    onCorteMachine?: (machineId: string | null) => void;
  }

  export const SEDE_ID: string;

  export class SceneManager {
    disposed: boolean;
    inside: string | null;
    locked: boolean;
    constructor(container: HTMLElement, cb?: SceneCallbacks);
    init(onProgress?: (step: string) => void): Promise<void>;
    select(id: string | null, fly?: boolean): void;
    enterFactory(id: string): Promise<void>;
    exitFactory(opts?: { instant?: boolean }): void;
    focusSector(sectorId: string): void;
    focusExtruder(extruderNumber: number): void;
    setExtrudersStatus(selectedNum: number | null, activeStopNums?: number[]): void;
    focusCorteMachine(machineId: string): void;
    setCorteMachinesStatus(selectedId: string | null, producingIds?: string[]): void;
    setOptions(opts: Partial<SceneOptions>): void;
    updateSun(hour: number): { el: number; az: number };
    measureFps(ms?: number): Promise<number>;
    setViewShift(px: number): void;
    screenshot(): string;
    dispose(): void;
  }
}

declare module "@/lib/rafitec-3d/linha/linhas.js" {
  import type * as THREE from "three";

  export const ESTACOES: Array<[string, string, unknown]>;
  export const COMPRIMENTO_LINHA: number;
  export const LARGURA_LINHA: number;

  export interface LinhaModelo {
    root: THREE.Group;
    update: (dt: number) => void;
    dispose?: () => void;
  }

  export function criarModeloLinha(
    renderer: THREE.WebGLRenderer,
    aoProgresso?: (nome: string) => void
  ): Promise<LinhaModelo | null>;

  export function resetModeloLinha(): void;

  export class LinhasExtrusao {
    group: THREE.Group;
    distDetalhe: number;
    stats: { pecas: number; linhas: number };
    constructor(modelo: LinhaModelo, posicoes: THREE.Matrix4[]);
    update(dt: number, camera?: THREE.Camera | null): void;
  }
}

declare module "@/lib/rafitec-3d/linha/3d/layout.js" {
  export const LINHA: { larguraTotal: number };
  export const BOBINADEIRA: { x1: number };
}

declare module "@/lib/rafitec-3d/linha/placas.js" {
  import type * as THREE from "three";

  export interface PlacasExtrusorasCtrl {
    group: THREE.Group;
    pickMeshes: THREE.Object3D[];
    pick: (raycaster: THREE.Raycaster) => number | null;
    updateStates: (selectedNum: number | null, activeNumsSet?: Set<number>) => void;
    dispose: () => void;
  }

  export function criarPlacasExtrusoras(
    posicoes: THREE.Matrix4[],
    opts?: {
      placaLocal?: [number, number, number];
      alturaBaseHaste?: number;
    }
  ): PlacasExtrusorasCtrl;

  export interface AmbienteGalpaoExtrusaoCtrl {
    render: () => void;
    resize: (width: number, height: number) => void;
    dispose: () => void;
  }

  export function criarAmbienteGalpaoExtrusao(
    renderer: THREE.WebGLRenderer,
    cena: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    posicoes: THREE.Matrix4[]
  ): AmbienteGalpaoExtrusaoCtrl;
}

declare module "@/lib/rafitec-3d/linha/dados.js" {
  export interface FotoSpec {
    arquivo: string;
    titulo: string;
    descricao: string;
    largura: number;
    altura: number;
  }

  export interface RecorteFotoSpec {
    foto: keyof typeof FOTOS;
    recorte: [number, number, number, number];
  }

  export interface PontoRiscoSpec {
    id: string;
    titulo: string;
    nivel: "alto" | "medio";
    picto?: string;
    zona: {
      centro: [number, number, number];
      tamanho: [number, number, number];
    };
    pino: [number, number, number];
    camera: { az: number; el: number; dist: number };
    alvo?: [number, number, number];
    efeito?: string;
    tempo?: number;
    risco: string;
    causa: string;
    evitar: string[];
    protecao: string;
    fotos: RecorteFotoSpec[];
  }

  export interface EmergenciaPossivelSpec {
    nome: string;
    pos: [number, number, number];
    foto: keyof typeof FOTOS;
    recorte: [number, number, number, number];
  }

  export const MAQUINA: {
    nome: string;
    codigo: string;
    funcao: string;
    medidas: string;
    aviso: string;
  };

  export const FOTOS: Record<"foto1" | "foto2", FotoSpec>;

  export const CORES: {
    fundo: string;
    piso: string;
    risco: { alto: string; medio: string };
    [key: string]: unknown;
  };

  export const PONTOS: PontoRiscoSpec[];
  export const ORDEM_TOUR: string[];

  export const EMERGENCIA: {
    titulo: string;
    camera: { alvo: [number, number, number]; az: number; el: number; dist: number };
    confirmadas: Array<string | { nome: string }>;
    textoConfirmadas: string;
    possiveis: EmergenciaPossivelSpec[];
    faltaVerificar: string[];
    referencia: string;
  };

  export const TOUR: {
    tempoParada: number;
    tempoEmergencia: number;
    tempoTransicao: number;
    reinicioAutomatico: number;
  };
}

declare module "@/lib/rafitec-3d/linha/3d/texturas.js" {
  import type * as THREE from "three";

  export function tex(nome: string, ...args: unknown[]): THREE.CanvasTexture;
  export function texRep(nome: string, rx?: number, ry?: number, ...args: unknown[]): THREE.CanvasTexture;
  export function resetTexturasCache(): void;
}

declare module "@/lib/rafitec-3d/linha/3d/Visualizador.js" {
  import type * as THREE from "three";

  export interface AreaOcupada {
    direita?: number;
    base?: number;
    esquerda?: number;
    topo?: number;
  }

  export class Visualizador {
    container: HTMLElement;
    renderer: THREE.WebGLRenderer;
    cena: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controles: {
      enabled: boolean;
      addEventListener: (type: "start" | "change" | "end", listener: () => void) => void;
      dispose: () => void;
    };
    largura: number;
    altura: number;
    areaOcupada?: AreaOcupada;
    usuarioMexeu: boolean;
    pronto: boolean;
    destruido: boolean;
    constructor(
      container: HTMLElement,
      opcoes?: { congelado?: boolean; semFundir?: boolean; qualidade?: "alta" | "baixa" }
    );
    iniciar(): void;
    carregar(aoProgresso?: (fracao: number, texto: string) => void): Promise<void>;
    definirAreaOcupada(area?: AreaOcupada): void;
    passo(dt: number): void;
    on(fn: (tipo: string, dado?: number) => void): () => void;
    destruir(): void;
  }
}

declare module "@/lib/rafitec-3d/linha/3d/cameraTour.js" {
  import type { Visualizador } from "@/lib/rafitec-3d/linha/3d/Visualizador.js";

  export class CameraTour {
    emVoo: boolean;
    constructor(viz: Visualizador);
    reenquadrar(instantaneo?: boolean): Promise<boolean>;
    cancelar(): void;
  }
}

declare module "@/lib/rafitec-3d/linha/3d/seguranca.js" {
  import type { Visualizador } from "@/lib/rafitec-3d/linha/3d/Visualizador.js";

  export class CamadaSeguranca {
    constructor(viz: Visualizador);
    mostrarPonto(id: string): void;
    mostrarTodos(): void;
    mostrarEmergencia(): void;
    esconderTudo(): void;
    pontoNoClique(xCliente: number, yCliente: number): string | null;
    destruir(): void;
  }
}

declare module "@/lib/rafitec-3d/linha/tour.js" {
  import type { Visualizador } from "@/lib/rafitec-3d/linha/3d/Visualizador.js";
  import type { CameraTour } from "@/lib/rafitec-3d/linha/3d/cameraTour.js";
  import type { CamadaSeguranca } from "@/lib/rafitec-3d/linha/3d/seguranca.js";
  import type { PontoRiscoSpec } from "@/lib/rafitec-3d/linha/dados.js";

  export type ParadaTour =
    | { tipo: "ponto"; id: string; numero: number; ponto: PontoRiscoSpec }
    | { tipo: "emergencia"; id: "emergencia"; numero: number };

  export interface EstadoTour {
    modo: "inicio" | "tour" | "emergencia" | "visaoGeral";
    indice: number;
    pausado: boolean;
    autoReinicio: boolean;
    jaRodou: boolean;
    progresso: number;
    contagem: number;
    emVoo: boolean;
    total: number;
  }

  export class ControladorTour {
    viz: Visualizador;
    cam: CameraTour;
    seg: CamadaSeguranca;
    paradas: ParadaTour[];
    estado: EstadoTour;
    constructor(deps: { viz: Visualizador; camTour: CameraTour; seg: CamadaSeguranca });
    assinar(fn: (estado: EstadoTour) => void): () => void;
    visaoGeral(opts?: { instantaneo?: boolean }): Promise<void>;
    irParaParada(i: number, opts?: { instantaneo?: boolean }): Promise<void>;
    usuario(
      acao: "proxima" | "anterior" | "recomecar" | "pausar" | "continuar" | "alternarPausa" | "visaoGeral" | "irParaPonto",
      ...args: unknown[]
    ): Promise<void> | void;
    tick(dt: number): void;
    destruir(): void;
  }
}
