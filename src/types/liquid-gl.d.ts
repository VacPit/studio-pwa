declare module "liquid-gl" {
  export interface LiquidGLOptions {
    target: string;
    snapshot?: string;
    content?: string | false;
    zIndex?: number;
    resolution?: number;
    engine?: "auto" | "webgpu" | "webgl2" | "webgl";
    refraction?: number;
    aberration?: number;
    bevelDepth?: number;
    bevelWidth?: number;
    frost?: number;
    shadow?: boolean;
    specular?: boolean;
    reveal?: string;
    tint?: string | null;
  }

  export interface LiquidGLInstance {
    destroy(): void;
  }

  export default function liquidGL(options: LiquidGLOptions): LiquidGLInstance;
}
