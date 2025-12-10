export interface ImageSettings {
  brightness: number; // -100 to 100
  contrast: number;   // -100 to 100
  rotation: number;   // 0, 90, 180, 270
  scaleX: number;     // 1 to 3
  scaleY: number;     // 1 to 3
  lockAspectRatio: boolean; // true = proportional, false = free
  offsetX: number;    // Horizontal position offset (%)
  offsetY: number;    // Vertical position offset (%)
}

export interface CertImage {
  id: string;
  originalUrl: string; // The raw uploaded blob URL
  previewUrl: string;  // A possibly downscaled version for performance
  file: File;
  settings: ImageSettings;
  // History tracking
  history: ImageSettings[];
  historyIndex: number;
  width: number;
  height: number;
  name: string;
}

export enum AspectRatio {
  A4_LANDSCAPE = 'A4 Landscape',
  A4_PORTRAIT = 'A4 Portrait',
  RATIO_16_9 = '16:9',
  RATIO_4_3 = '4:3',
}

export interface LayoutConfig {
  ratio: AspectRatio;
  gap: number;
  padding: number;
  columns: number;
  backgroundColor: string;
}