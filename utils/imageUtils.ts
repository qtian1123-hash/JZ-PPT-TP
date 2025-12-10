import { CertImage } from "../types";

export const generateId = () => Math.random().toString(36).substr(2, 9);

export const createImageFromBlob = (file: File): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
};

/**
 * Applies current settings (rotation, brightness, contrast, scale) to the image
 * and returns a new Data URL. This "bakes" the edits into the image.
 */
export const bakeImageEdits = async (img: CertImage): Promise<string> => {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.src = img.originalUrl;

    image.onload = () => {
      const isRotated = img.settings.rotation % 180 !== 0;
      
      // Canvas size matches the rotated dimensions (view port)
      canvas.width = isRotated ? image.height : image.width;
      canvas.height = isRotated ? image.width : image.height;
      
      if (!ctx) { resolve(img.originalUrl); return; }

      // Apply filters
      ctx.filter = `brightness(${100 + img.settings.brightness}%) contrast(${100 + img.settings.contrast}%)`;
      
      // Transform context to center
      ctx.translate(canvas.width / 2, canvas.height / 2);
      
      // Apply rotation
      ctx.rotate((img.settings.rotation * Math.PI) / 180);
      
      // Apply scaling (Zoom) - X and Y independently
      ctx.scale(img.settings.scaleX, img.settings.scaleY);
      
      // Draw image centered
      ctx.drawImage(image, -image.width / 2, -image.height / 2);

      resolve(canvas.toDataURL('image/jpeg', 0.95));
    };
    image.onerror = () => resolve(img.originalUrl);
  });
};

/**
 * Intelligently crops the image by removing the background border.
 * Assumes the background color can be determined from the top-left corner.
 */
export const autoCropImage = async (imgUrl: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) { resolve(imgUrl); return; }

      ctx.drawImage(img, 0, 0);
      
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      const { width, height } = canvas;

      // We assume the background color is the color of the top-left pixel
      const bgR = data[0];
      const bgG = data[1];
      const bgB = data[2];
      
      // Tolerance for background color matching (0-255)
      const tolerance = 40; 

      const isBackground = (idx: number) => {
        const r = data[idx];
        const g = data[idx+1];
        const b = data[idx+2];
        return (Math.abs(r - bgR) < tolerance && 
                Math.abs(g - bgG) < tolerance && 
                Math.abs(b - bgB) < tolerance);
      };

      let top = 0;
      let bottom = height;
      let left = 0;
      let right = width;

      // Find Top
      for (let y = 0; y < height; y++) {
        let rowHasContent = false;
        for (let x = 0; x < width; x++) {
          if (!isBackground((y * width + x) * 4)) {
            rowHasContent = true;
            break;
          }
        }
        if (rowHasContent) {
          top = y;
          break;
        }
      }

      // Find Bottom
      for (let y = height - 1; y >= 0; y--) {
        let rowHasContent = false;
        for (let x = 0; x < width; x++) {
          if (!isBackground((y * width + x) * 4)) {
            rowHasContent = true;
            break;
          }
        }
        if (rowHasContent) {
          bottom = y + 1;
          break;
        }
      }

      // Find Left
      for (let x = 0; x < width; x++) {
        let colHasContent = false;
        for (let y = top; y < bottom; y++) {
          if (!isBackground((y * width + x) * 4)) {
            colHasContent = true;
            break;
          }
        }
        if (colHasContent) {
          left = x;
          break;
        }
      }

      // Find Right
      for (let x = width - 1; x >= 0; x--) {
        let colHasContent = false;
        for (let y = top; y < bottom; y++) {
          if (!isBackground((y * width + x) * 4)) {
            colHasContent = true;
            break;
          }
        }
        if (colHasContent) {
          right = x + 1;
          break;
        }
      }

      const cropW = right - left;
      const cropH = bottom - top;

      // Sanity check: if we cropped everything or nothing changed substantially
      if (cropW <= 0 || cropH <= 0 || (cropW === width && cropH === height)) {
        resolve(imgUrl);
        return;
      }

      // Create cropped canvas
      const finalCanvas = document.createElement('canvas');
      finalCanvas.width = cropW;
      finalCanvas.height = cropH;
      const finalCtx = finalCanvas.getContext('2d');
      if (!finalCtx) { resolve(imgUrl); return; }

      finalCtx.drawImage(img, left, top, cropW, cropH, 0, 0, cropW, cropH);
      resolve(finalCanvas.toDataURL('image/jpeg', 0.95));
    };
    img.onerror = () => resolve(imgUrl);
    img.src = imgUrl;
  });
};

/**
 * Calculates an optimal contrast value by analyzing the image histogram.
 * Returns a value between 0 and 100 representing the recommended increase.
 */
export const calculateAutoContrastValue = async (imgUrl: string): Promise<number> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement('canvas');
      // Downscale for performance during analysis
      const scale = Math.min(1, 300 / Math.max(img.width, img.height));
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      
      const ctx = canvas.getContext('2d');
      if (!ctx) { resolve(0); return; }
      
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      
      // Calculate Luminance Histogram
      const histogram = new Array(256).fill(0);
      let totalPixels = 0;
      
      for (let i = 0; i < data.length; i += 4) {
        // Luminance formula
        const lum = Math.round(0.299 * data[i] + 0.587 * data[i+1] + 0.114 * data[i+2]);
        histogram[lum]++;
        totalPixels++;
      }
      
      // Find 1st and 99th percentiles to ignore outliers
      let minThreshold = 0;
      let maxThreshold = 255;
      
      let sum = 0;
      const lowerCutoff = totalPixels * 0.01;
      const upperCutoff = totalPixels * 0.99;
      
      for (let i = 0; i < 256; i++) {
        sum += histogram[i];
        if (sum < lowerCutoff) minThreshold = i;
        if (sum > upperCutoff && maxThreshold === 255) maxThreshold = i;
      }
      
      // Avoid division by zero
      if (maxThreshold <= minThreshold) { resolve(0); return; }
      
      const currentRange = maxThreshold - minThreshold;
      
      // Ideal range is 0-255. 
      // If range is already > 200, little improvement needed.
      // If range is small (e.g. 50), we need large contrast.
      
      // Calculate expansion factor needed
      const factor = 255 / currentRange;
      
      // Cap the auto-enhance to avoid over-frying (e.g. max 2.5x contrast)
      const cappedFactor = Math.min(factor, 2.5);
      
      // If factor is close to 1, return 0 (no change)
      if (cappedFactor < 1.1) { resolve(0); return; }
      
      // Convert factor to slider value (-100 to 100)
      // Our app uses `contrast(100 + val %)`.
      // val = 0 means 100% (factor 1).
      // val = 100 means 200% (factor 2).
      // val = (factor - 1) * 100
      
      const sliderVal = Math.round((cappedFactor - 1) * 100);
      resolve(Math.min(100, Math.max(0, sliderVal)));
    };
    img.onerror = () => resolve(0);
    img.src = imgUrl;
  });
};


/**
 * Calculates the best number of columns to minimize empty space and maximize image size.
 * It simulates layouts to find the one where the images (preserving aspect ratio)
 * occupy the largest total area on the page.
 */
export const getSmartGridColumns = (
  count: number, 
  containerWidth: number, 
  containerHeight: number,
  avgImageAspectRatio: number = 1.414 
): number => {
  if (count <= 0) return 1;
  if (count === 1) return 1;

  let bestColumns = 1;
  let maxScore = -1;

  // Search range: 1 to count, capped at 8 for reasonable UI
  const maxCols = Math.min(count, 8); 

  for (let cols = 1; cols <= maxCols; cols++) {
    const rows = Math.ceil(count / cols);
    
    // Cell dimensions
    const cellW = containerWidth / cols;
    const cellH = containerHeight / rows;
    
    // Calculate the dimensions of the image if it fits inside this cell (Contain)
    // Scale = min(cellW / imgW, cellH / imgH)
    // Assuming normalized image W=avgAR, H=1
    
    // Option A: Constrained by width
    const drawnH_if_W = cellW / avgImageAspectRatio;
    
    // Option B: Constrained by height
    const drawnW_if_H = cellH * avgImageAspectRatio;

    let area;
    if (drawnH_if_W <= cellH) {
       // Width constraint is valid (height fits)
       // Image size: W=cellW, H=cellW/AR
       area = cellW * drawnH_if_W;
    } else {
       // Height constraint (width fits)
       // Image size: H=cellH, W=cellH*AR
       area = cellH * drawnW_if_H;
    }

    // Metric: Maximize Area.
    // This effectively minimizes the gap between image edge and cell edge.
    // If the image fills the cell better, the area is larger.
    
    // Tie-breaker: Penalize empty slots slightly.
    // If areas are identical, we prefer the layout with fewer empty slots (more compact).
    const emptySlots = (cols * rows) - count;
    const penalty = emptySlots * 0.01; // 1% penalty per empty slot
    
    const score = area * (1 - penalty);

    if (score > maxScore) {
      maxScore = score;
      bestColumns = cols;
    }
  }

  return bestColumns;
};