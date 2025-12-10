import React, { useRef } from 'react';
import { CertImage } from '../types';
import clsx from 'clsx';
import { CheckCircle2, Circle } from 'lucide-react';

interface ImageCardProps {
  image: CertImage;
  isSelected: boolean;
  isProcessing: boolean;
  isDragOver?: boolean;
  unifiedAspectRatio?: number;
  onClick: () => void;
  onToggleSelect: () => void;
  onUpdate?: (ids: string[], updates: any) => void;
  onCommit?: (ids: string[]) => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  onDragEnd?: (e: React.DragEvent) => void;
}

const ImageCard: React.FC<ImageCardProps> = ({ 
  image, 
  isSelected, 
  isProcessing, 
  isDragOver,
  unifiedAspectRatio,
  onClick,
  onToggleSelect,
  onUpdate,
  onCommit,
  draggable,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd
}) => {
  const { settings } = image;
  const containerRef = useRef<HTMLDivElement>(null);
  
  const imgStyle: React.CSSProperties = {
    filter: `brightness(${100 + settings.brightness}%) contrast(${100 + settings.contrast}%)`,
    
    // Position Absolute Logic to center image
    position: 'absolute',
    left: `calc(50% + ${settings.offsetX}%)`,
    top: `calc(50% + ${settings.offsetY}%)`,
    
    // Ensure image takes space but fits
    width: '100%',
    height: '100%',
    objectFit: 'contain',
    
    // Transform: Center anchor, then rotate/scale
    transformOrigin: 'center center',
    transform: `translate(-50%, -50%) rotate(${settings.rotation}deg) scale(${settings.scaleX}, ${settings.scaleY})`,
    
    transition: 'filter 0.2s ease, transform 0.2s cubic-bezier(0.25,1,0.5,1), left 0.1s linear, top 0.1s linear',
    cursor: isSelected ? 'move' : 'pointer'
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!isSelected || !onUpdate) return;
    
    // If selecting, we allow moving
    e.stopPropagation(); 
    e.preventDefault();

    const startX = e.clientX;
    const startY = e.clientY;
    const startOffX = settings.offsetX;
    const startOffY = settings.offsetY;

    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();

    const onMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      // Convert px delta to percentage of container
      const pctX = (dx / rect.width) * 100;
      const pctY = (dy / rect.height) * 100;

      onUpdate([image.id], {
        offsetX: startOffX + pctX,
        offsetY: startOffY + pctY
      });
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (onCommit) onCommit([image.id]);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div 
      className={clsx(
        "group relative w-full h-full flex items-center justify-center rounded-sm p-2 transition-all duration-300 ease-[cubic-bezier(0.25,1,0.5,1)]",
        draggable ? "cursor-move" : "cursor-pointer",
        isSelected && !isDragOver ? "bg-blue-50/10 z-10" : "hover:bg-slate-100/5",
        isDragOver && "scale-105 z-20",
        !isSelected && !isDragOver && "scale-100"
      )}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      draggable={!isSelected && draggable} 
      onDragStart={(e) => { e.currentTarget.style.opacity = '0.5'; onDragStart && onDragStart(e); }}
      onDragEnd={(e) => { e.currentTarget.style.opacity = '1'; onDragEnd && onDragEnd(e); }}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <div 
        onClick={(e) => { e.stopPropagation(); onToggleSelect(); }}
        className="absolute top-0 left-0 z-30 p-3 cursor-pointer group/checkbox"
      >
         <div className={clsx("transition-all duration-200 transform scale-90 group-hover/checkbox:scale-110", isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100 drop-shadow-md")}>
           {isSelected ? <CheckCircle2 className="w-6 h-6 text-blue-500 fill-white" /> : <Circle className="w-6 h-6 text-white/70 hover:text-white fill-black/20" />}
         </div>
      </div>

      <div 
        ref={containerRef}
        className={clsx(
          "relative overflow-hidden transition-all duration-300",
          isSelected ? "ring-2 ring-blue-500 ring-offset-2 ring-offset-slate-900 shadow-md" : "border border-slate-300 shadow-sm group-hover:border-slate-400 group-hover:shadow",
          isDragOver && "ring-4 ring-blue-400 ring-offset-2 ring-offset-slate-900 shadow-xl scale-[1.02]"
        )}
        style={{
          width: '100%',
          height: '100%',
          // Removed auto/auto dimensions that caused collapse
        }}
      >
         {isProcessing && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px]">
               <div className="animate-spin rounded-full h-8 w-8 border-2 border-white/30 border-t-white shadow-sm"></div>
            </div>
         )}
         <img 
           src={image.previewUrl} 
           alt={image.name} 
           style={imgStyle}
           draggable={false}
           className="select-none"
           onMouseDown={handleMouseDown}
         />
      </div>

      {settings.rotation !== 0 && (
         <div className="absolute top-1 right-1 bg-slate-900/60 backdrop-blur text-white text-[9px] px-1 rounded shadow-sm opacity-40 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
            {settings.rotation}°
         </div>
      )}
    </div>
  );
};

export default ImageCard;