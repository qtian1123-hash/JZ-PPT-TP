import React, { useState, useRef } from 'react';
import { CertImage, LayoutConfig, AspectRatio } from '../types';
import ImageCard from './ImageCard';
import { ZoomIn, ZoomOut, RotateCcw, Maximize, Scan } from 'lucide-react';

interface LayoutPreviewProps {
  images: CertImage[];
  config: LayoutConfig;
  selectedIds: Set<string>;
  onSelectImage: (id: string | null, multiSelect: boolean) => void;
  processingImageIds: Set<string>;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onUpdate: (ids: string[], updates: any) => void;
  onCommit: (ids: string[]) => void;
}

const LayoutPreview: React.FC<LayoutPreviewProps> = ({ 
  images, 
  config, 
  selectedIds,
  onSelectImage,
  processingImageIds,
  onReorder,
  onUpdate,
  onCommit
}) => {
  const [viewScale, setViewScale] = useState(1);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  // Calculate aspect ratio for the container
  const getContainerAspectRatio = () => {
    switch (config.ratio) {
      case AspectRatio.A4_LANDSCAPE: return 297 / 210;
      case AspectRatio.A4_PORTRAIT: return 210 / 297;
      case AspectRatio.RATIO_16_9: return 16 / 9;
      case AspectRatio.RATIO_4_3: return 4 / 3;
      default: return 16 / 9;
    }
  };

  const aspectRatio = getContainerAspectRatio();

  // Standardize grid cells using average aspect ratio
  const avgAspectRatio = images.length > 0 
    ? images.reduce((sum, img) => {
        const isRotatedVertical = Math.abs(img.settings.rotation) % 180 === 90;
        const w = isRotatedVertical ? img.height : img.width;
        const h = isRotatedVertical ? img.width : img.height;
        return sum + (w / h);
      }, 0) / images.length
    : 1.5;

  const handleZoomIn = (e: React.MouseEvent) => {
    e.stopPropagation();
    setViewScale(prev => Math.min(prev + 0.1, 3));
  };

  const handleZoomOut = (e: React.MouseEvent) => {
    e.stopPropagation();
    setViewScale(prev => Math.max(prev - 0.1, 0.2));
  };

  const handleResetZoom = (e: React.MouseEvent) => {
    e.stopPropagation();
    setViewScale(1);
  };

  const handleAutoZoom = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!viewportRef.current) return;

    const { clientWidth, clientHeight } = viewportRef.current;
    const padding = 120; 
    
    const availableWidth = Math.max(0, clientWidth - padding);
    const availableHeight = Math.max(0, clientHeight - padding);

    const contentWidth = 1000;
    const contentHeight = 1000 / aspectRatio;

    const scaleW = availableWidth / contentWidth;
    const scaleH = availableHeight / contentHeight;
    const newScale = Math.min(scaleW, scaleH);

    setViewScale(Math.max(0.1, newScale));
  };

  const handleBackgroundClick = (e: React.MouseEvent) => {
    onSelectImage(null, false);
  };

  // Drag and Drop Handlers
  const handleDragStart = (e: React.DragEvent, index: number) => {
    e.dataTransfer.setData('text/plain', index.toString());
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };
  
  const handleDragEnd = () => {
    setDragOverIndex(null);
  }

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    setDragOverIndex(null);
    const sourceIndexStr = e.dataTransfer.getData('text/plain');
    const sourceIndex = parseInt(sourceIndexStr, 10);
    
    if (!isNaN(sourceIndex)) {
      onReorder(sourceIndex, targetIndex);
    }
  };

  return (
    <div 
      className="flex-1 bg-slate-950/50 relative overflow-hidden flex flex-col"
      onClick={handleBackgroundClick} 
    >
      <div 
        ref={viewportRef}
        className="flex-1 overflow-auto flex items-center justify-center p-12"
      >
        <div 
           className="relative transition-transform duration-200 ease-out origin-center"
           style={{ transform: `scale(${viewScale})` }}
        >
          <div 
            className="bg-white shadow-2xl relative transition-all duration-300 ring-1 ring-slate-900/5"
            style={{
              width: '1000px',
              height: `${1000 / aspectRatio}px`,
              backgroundColor: config.backgroundColor || 'white',
              padding: `${config.padding}px`,
            }}
            onClick={(e) => e.stopPropagation()} 
          >
            {images.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center text-slate-400 border-2 border-dashed border-slate-200 m-8 rounded-xl bg-slate-50/50">
                <div className="text-center">
                   <p className="font-medium text-slate-400">暂无图片</p>
                   <p className="text-sm opacity-60">Upload images to start layout</p>
                </div>
              </div>
            ) : (
              <div 
                className="grid h-full w-full"
                style={{
                  gridTemplateColumns: `repeat(${config.columns}, minmax(0, 1fr))`,
                  gap: `${config.gap}px`,
                  gridAutoRows: 'minmax(0, 1fr)', 
                }}
              >
                {images.map((img, index) => (
                  <ImageCard 
                    key={img.id} 
                    image={img} 
                    isSelected={selectedIds.has(img.id)}
                    isProcessing={processingImageIds.has(img.id)}
                    isDragOver={dragOverIndex === index}
                    unifiedAspectRatio={avgAspectRatio}
                    onClick={() => onSelectImage(img.id, false)}
                    onToggleSelect={() => onSelectImage(img.id, true)}
                    onUpdate={onUpdate}
                    onCommit={onCommit}
                    draggable={true}
                    onDragStart={(e) => handleDragStart(e, index)}
                    onDragOver={(e) => handleDragOver(e, index)}
                    onDrop={(e) => handleDrop(e, index)}
                    onDragEnd={handleDragEnd}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-slate-800/90 backdrop-blur border border-slate-700 rounded-full shadow-xl flex items-center p-1.5 gap-1 z-50">
        <button onClick={handleZoomOut} className="p-2 hover:bg-slate-700 rounded-full text-slate-300 hover:text-white transition-colors" title="Zoom Out"><ZoomOut className="w-4 h-4" /></button>
        <span className="text-xs font-mono text-slate-400 w-12 text-center select-none">{Math.round(viewScale * 100)}%</span>
        <button onClick={handleZoomIn} className="p-2 hover:bg-slate-700 rounded-full text-slate-300 hover:text-white transition-colors" title="Zoom In"><ZoomIn className="w-4 h-4" /></button>
        <div className="w-px h-4 bg-slate-700 mx-1" />
        <button onClick={handleAutoZoom} className="p-2 hover:bg-slate-700 rounded-full text-slate-300 hover:text-white transition-colors flex items-center gap-1.5 px-3" title="Fit to Screen"><Scan className="w-3.5 h-3.5" /><span className="text-[10px] font-medium hidden sm:inline">适应屏幕</span></button>
        <button onClick={handleResetZoom} className="p-2 hover:bg-slate-700 rounded-full text-slate-300 hover:text-white transition-colors" title="Reset Zoom (100%)"><RotateCcw className="w-4 h-4" /></button>
      </div>
    </div>
  );
};

export default LayoutPreview;