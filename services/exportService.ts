import jsPDF from 'jspdf';
import PptxGenJS from 'pptxgenjs';
import { CertImage, LayoutConfig, AspectRatio } from '../types';

const PIXEL_TO_MM = 0.264583;

// Helper to get dimensions in mm based on ratio
const getDimensions = (ratio: AspectRatio): { width: number; height: number; name: string } => {
  switch (ratio) {
    case AspectRatio.A4_LANDSCAPE:
      return { width: 297, height: 210, name: 'A4' };
    case AspectRatio.A4_PORTRAIT:
      return { width: 210, height: 297, name: 'A4' };
    case AspectRatio.RATIO_16_9:
      return { width: 338.67, height: 190.5, name: '16:9' };
    case AspectRatio.RATIO_4_3:
      return { width: 280, height: 210, name: '4:3' };
    default:
      return { width: 297, height: 210, name: 'Custom' };
  }
};

// Helper: Apply CSS filters and Transformations to an image and return a Data URL
const processImageForExport = async (img: CertImage, cellWidth: number, cellHeight: number): Promise<string> => {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.src = img.originalUrl;

    image.onload = () => {
      // Create canvas matching Cell Size (High Res)
      // We bake the image onto the cell canvas exactly as it appears in preview
      const scaleFactor = 3; // Higher quality export
      canvas.width = cellWidth * scaleFactor;
      canvas.height = cellHeight * scaleFactor;
      
      if (!ctx) { resolve(img.originalUrl); return; }

      ctx.filter = `brightness(${100 + img.settings.brightness}%) contrast(${100 + img.settings.contrast}%)`;
      
      // Move Origin to Center of Cell
      ctx.translate(canvas.width / 2, canvas.height / 2);

      // Apply Offset (Percentage of CELL Size)
      const moveX = canvas.width * (img.settings.offsetX / 100);
      const moveY = canvas.height * (img.settings.offsetY / 100);
      ctx.translate(moveX, moveY);

      // Apply Rotation
      ctx.rotate((img.settings.rotation * Math.PI) / 180);
      
      // Apply Scale
      ctx.scale(img.settings.scaleX, img.settings.scaleY);

      // Determine fit logic (Contain)
      // Visual dimension check
      const isVert = Math.abs(img.settings.rotation) % 180 === 90;
      const visualW = isVert ? image.height : image.width;
      const visualH = isVert ? image.width : image.height;
      const visualRatio = visualW / visualH;
      const cellRatio = canvas.width / canvas.height;
      
      let fitScale = 1;
      if (visualRatio > cellRatio) {
         fitScale = canvas.width / visualW;
      } else {
         fitScale = canvas.height / visualH;
      }
      
      // Draw centered at (0,0) (relative to transformed context)
      ctx.drawImage(image, -image.width * fitScale / 2, -image.height * fitScale / 2, image.width * fitScale, image.height * fitScale);

      // Export as PNG to preserve transparency. 
      // JPEG would replace transparent areas with black.
      resolve(canvas.toDataURL('image/png'));
    };
    image.onerror = () => resolve(img.originalUrl); // Fallback
  });
};

export const exportToPDF = async (images: CertImage[], config: LayoutConfig) => {
  const { width: docWidth, height: docHeight } = getDimensions(config.ratio);
  const pdf = new jsPDF({
    orientation: docWidth > docHeight ? 'l' : 'p',
    unit: 'mm',
    format: [docWidth, docHeight]
  });

  if (config.backgroundColor !== '#ffffff' && config.backgroundColor !== 'transparent') {
    pdf.setFillColor(config.backgroundColor);
    pdf.rect(0, 0, docWidth, docHeight, 'F');
  }

  const cols = config.columns;
  const rows = Math.ceil(images.length / cols);
  
  const availWidth = docWidth - (config.padding * 2);
  const availHeight = docHeight - (config.padding * 2);
  const cellWidth = (availWidth - (config.gap * (cols - 1))) / cols;
  const cellHeight = (availHeight - (config.gap * (rows - 1))) / rows;
  
  const pxPerMm = 10;
  
  const processedImages = await Promise.all(images.map(img => processImageForExport(img, cellWidth * pxPerMm, cellHeight * pxPerMm)));

  processedImages.forEach((imgData, index) => {
    const colIndex = index % cols;
    const rowIndex = Math.floor(index / cols);

    const x = config.padding + (colIndex * (cellWidth + config.gap));
    const y = config.padding + (rowIndex * (cellHeight + config.gap));

    // The image is already baked with correct aspect and position inside the cell dimensions
    // Use PNG to support transparency (preventing black boxes)
    pdf.addImage(imgData, 'PNG', x, y, cellWidth, cellHeight);
  });

  pdf.save('certificates.pdf');
};

export const exportToPPTX = async (images: CertImage[], config: LayoutConfig) => {
  const pptx = new PptxGenJS();
  
  let slideW = 10; // inches
  let slideH = 5.625; // inches

  if (config.ratio === AspectRatio.RATIO_4_3) {
    slideW = 10; slideH = 7.5;
  } else if (config.ratio === AspectRatio.A4_LANDSCAPE) {
    slideW = 11.69; slideH = 8.27; pptx.defineLayout({ name:'A4L', width: slideW, height: slideH }); pptx.layout = 'A4L';
  } else if (config.ratio === AspectRatio.A4_PORTRAIT) {
    slideW = 8.27; slideH = 11.69; pptx.defineLayout({ name:'A4P', width: slideW, height: slideH }); pptx.layout = 'A4P';
  } else {
    pptx.layout = 'LAYOUT_16x9';
  }

  const paddingIn = config.padding / 25.4;
  const gapIn = config.gap / 25.4;

  const slide = pptx.addSlide();
  
  if (config.backgroundColor) {
    slide.background = { color: config.backgroundColor.replace('#', '') };
  }

  const cols = config.columns;
  const rows = Math.ceil(images.length / cols);
  
  const cellWidthIn = (slideW - (paddingIn * 2) - (gapIn * (cols - 1))) / cols;
  const cellHeightIn = (slideH - (paddingIn * 2) - (gapIn * (rows - 1))) / rows;

  const pxPerInch = 300;
  const processedImages = await Promise.all(images.map(img => processImageForExport(img, cellWidthIn * pxPerInch, cellHeightIn * pxPerInch)));

  processedImages.forEach((imgData, index) => {
    const colIndex = index % cols;
    const rowIndex = Math.floor(index / cols);

    const x = paddingIn + (colIndex * (cellWidthIn + gapIn));
    const y = paddingIn + (rowIndex * (cellHeightIn + gapIn));
    
    // Draw the pre-baked cell image filling the PPTX placeholder
    slide.addImage({
      data: imgData,
      x: x,
      y: y,
      w: cellWidthIn,
      h: cellHeightIn
    });
  });

  pptx.writeFile({ fileName: 'certificates.pptx' });
};