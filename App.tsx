import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import LayoutPreview from './components/LayoutPreview';
import InspectorPanel from './components/InspectorPanel';
import { CertImage, LayoutConfig, AspectRatio, ImageSettings } from './types';
import { generateId, createImageFromBlob, getSmartGridColumns, bakeImageEdits, autoCropImage, calculateAutoContrastValue } from './utils/imageUtils';
import { detectOrientation } from './services/geminiService';
import { exportToPDF, exportToPPTX } from './services/exportService';

const App: React.FC = () => {
  const [images, setImages] = useState<CertImage[]>([]);
  
  // Selection State
  const [selectedImageIds, setSelectedImageIds] = useState<Set<string>>(new Set());
  
  const [isProcessing, setIsProcessing] = useState(false); // Global processing
  const [processingImageIds, setProcessingImageIds] = useState<Set<string>>(new Set()); // Individual processing
  
  // AI Feature Toggle
  const [isAIEnabled, setIsAIEnabled] = useState(false);

  const [config, setConfig] = useState<LayoutConfig>({
    ratio: AspectRatio.A4_LANDSCAPE,
    gap: 2,
    padding: 6,
    columns: 2,
    backgroundColor: '#ffffff'
  });

  // Intelligent column adjustment
  useEffect(() => {
    if (images.length > 0) {
      let ratioW = 297, ratioH = 210;
      if (config.ratio === AspectRatio.A4_LANDSCAPE) { ratioW = 297; ratioH = 210; }
      else if (config.ratio === AspectRatio.A4_PORTRAIT) { ratioW = 210; ratioH = 297; }
      else if (config.ratio === AspectRatio.RATIO_16_9) { ratioW = 338; ratioH = 190; }
      else if (config.ratio === AspectRatio.RATIO_4_3) { ratioW = 280; ratioH = 210; }
      
      const totalAspect = images.reduce((sum, img) => {
         const isRotatedVertical = Math.abs(img.settings.rotation) % 180 === 90;
         const w = isRotatedVertical ? img.height : img.width;
         const h = isRotatedVertical ? img.width : img.height;
         return sum + (w / h);
      }, 0);
      
      const avgAspect = totalAspect / images.length;
      const suggestedCols = getSmartGridColumns(images.length, ratioW, ratioH, avgAspect);
      setConfig(prev => ({ ...prev, columns: suggestedCols }));
    }
  }, [images.length, config.ratio]); 

  const handleUpload = async (files: FileList) => {
    setIsProcessing(true);
    const newImages: CertImage[] = [];
    let aiQuotaExceeded = false;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      let imgElem: HTMLImageElement;
      
      try {
        imgElem = await createImageFromBlob(file);
      } catch (error) {
        console.error("Failed to load image:", file.name);
        continue;
      }
      
      let rotation = 0;
      if (isAIEnabled && process.env.API_KEY && !aiQuotaExceeded) {
         try {
            rotation = await detectOrientation(file);
         } catch (err: any) {
            if (err.message === "QUOTA_EXCEEDED") {
               console.warn("Gemini Quota Exceeded");
               aiQuotaExceeded = true;
               rotation = 0;
            } else {
               rotation = 0;
            }
         }
      }

      const initialSettings: ImageSettings = {
        brightness: 0,
        contrast: 0,
        rotation: rotation,
        scaleX: 1,
        scaleY: 1,
        lockAspectRatio: true,
        offsetX: 0,
        offsetY: 0
      };

      newImages.push({
        id: generateId(),
        originalUrl: imgElem.src,
        previewUrl: imgElem.src,
        file,
        width: imgElem.width,
        height: imgElem.height,
        name: file.name,
        settings: initialSettings,
        history: [initialSettings],
        historyIndex: 0
      });
    }

    setImages(prev => [...prev, ...newImages]);
    setIsProcessing(false);
  };

  const handleSelectImage = (id: string | null, multiSelect: boolean) => {
    if (id === null) {
      setSelectedImageIds(new Set());
      return;
    }
    setSelectedImageIds(prev => {
      const newSet = new Set(multiSelect ? prev : []);
      if (multiSelect && newSet.has(id)) {
         newSet.delete(id);
      } else {
         newSet.add(id);
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    if (selectedImageIds.size === images.length && images.length > 0) {
      setSelectedImageIds(new Set());
    } else {
      setSelectedImageIds(new Set(images.map(img => img.id)));
    }
  };

  const handleReorderImages = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    setImages(prev => {
      const copy = [...prev];
      const temp = copy[fromIndex];
      copy[fromIndex] = copy[toIndex];
      copy[toIndex] = temp;
      return copy;
    });
  };

  // Generic Update Handler
  const handleUpdateImages = (ids: string[], updates: Partial<ImageSettings>) => {
    setImages(prev => prev.map(img => 
      ids.includes(img.id) ? { ...img, settings: { ...img.settings, ...updates } } : img
    ));
  };

  // Rotation Handler
  const handleRotateImages = (ids: string[], degrees: number) => {
    setImages(prev => prev.map(img => 
      ids.includes(img.id) ? { ...img, settings: { ...img.settings, rotation: img.settings.rotation + degrees } } : img
    ));
    setTimeout(() => handleCommitChanges(ids), 0);
  };

  // History Commit
  const handleCommitChanges = (ids: string[]) => {
    setImages(prev => prev.map(img => {
      if (!ids.includes(img.id)) return img;

      const currentHistory = img.history[img.historyIndex];
      const isSame = 
        currentHistory.brightness === img.settings.brightness &&
        currentHistory.contrast === img.settings.contrast &&
        currentHistory.rotation === img.settings.rotation &&
        currentHistory.scaleX === img.settings.scaleX &&
        currentHistory.scaleY === img.settings.scaleY &&
        currentHistory.lockAspectRatio === img.settings.lockAspectRatio &&
        currentHistory.offsetX === img.settings.offsetX &&
        currentHistory.offsetY === img.settings.offsetY;

      if (isSame) return img;

      const newHistory = img.history.slice(0, img.historyIndex + 1);
      newHistory.push({ ...img.settings });
      
      return {
        ...img,
        history: newHistory,
        historyIndex: newHistory.length - 1
      };
    }));
  };

  const handleUndo = (ids: string[]) => {
    setImages(prev => prev.map(img => {
      if (!ids.includes(img.id) || img.historyIndex <= 0) return img;
      const newIndex = img.historyIndex - 1;
      return {
        ...img,
        settings: { ...img.history[newIndex] },
        historyIndex: newIndex
      };
    }));
  };

  const handleRedo = (ids: string[]) => {
    setImages(prev => prev.map(img => {
      if (!ids.includes(img.id) || img.historyIndex >= img.history.length - 1) return img;
      const newIndex = img.historyIndex + 1;
      return {
        ...img,
        settings: { ...img.history[newIndex] },
        historyIndex: newIndex
      };
    }));
  };

  const handleAutoContrast = async (ids: string[]) => {
    setProcessingImageIds(prev => {
      const next = new Set(prev);
      ids.forEach(id => next.add(id));
      return next;
    });

    try {
      const updates = await Promise.all(ids.map(async (id) => {
        const img = images.find(i => i.id === id);
        if (!img) return null;
        const autoVal = await calculateAutoContrastValue(img.originalUrl);
        return { id, contrast: autoVal };
      }));

      setImages(prev => prev.map(img => {
        const update = updates.find(u => u && u.id === img.id);
        if (update) {
          return { ...img, settings: { ...img.settings, contrast: update.contrast } };
        }
        return img;
      }));
      handleCommitChanges(ids);
    } finally {
      setProcessingImageIds(prev => {
        const next = new Set(prev);
        ids.forEach(id => next.delete(id));
        return next;
      });
    }
  };

  const handleSaveImage = async (ids: string[]) => {
    setProcessingImageIds(prev => {
        const next = new Set(prev);
        ids.forEach(id => next.add(id));
        return next;
    });

    try {
        await Promise.all(ids.map(async (id) => {
            const imgToSave = images.find(img => img.id === id);
            if (!imgToSave) return;

            const bakedDataUrl = await bakeImageEdits(imgToSave);
            const imgObj = new Image();
            imgObj.src = bakedDataUrl;
            await new Promise((resolve) => { imgObj.onload = resolve; });

            const defaultSettings: ImageSettings = {
              rotation: 0,
              scaleX: 1,
              scaleY: 1,
              lockAspectRatio: true,
              brightness: 0,
              contrast: 0,
              offsetX: 0,
              offsetY: 0
            };

            setImages(prev => prev.map(img => {
              if (img.id === id) {
                return {
                  ...img,
                  originalUrl: bakedDataUrl,
                  previewUrl: bakedDataUrl,
                  width: imgObj.width,
                  height: imgObj.height,
                  settings: defaultSettings,
                  history: [defaultSettings],
                  historyIndex: 0
                };
              }
              return img;
            }));
        }));
    } finally {
        setProcessingImageIds(prev => {
            const next = new Set(prev);
            ids.forEach(id => next.delete(id));
            return next;
        });
    }
  };
  
  const handleAutoCrop = async (ids: string[]) => {
    setProcessingImageIds(prev => {
        const next = new Set(prev);
        ids.forEach(id => next.add(id));
        return next;
    });

    try {
        await Promise.all(ids.map(async (id) => {
            const imgToProcess = images.find(img => img.id === id);
            if (!imgToProcess) return;

            const bakedUrl = await bakeImageEdits(imgToProcess);
            const croppedUrl = await autoCropImage(bakedUrl);

            const imgObj = new Image();
            imgObj.src = croppedUrl;
            await new Promise((resolve) => { imgObj.onload = resolve; });

            const defaultSettings: ImageSettings = {
              rotation: 0, 
              scaleX: 1, 
              scaleY: 1, 
              lockAspectRatio: true, 
              brightness: 0, 
              contrast: 0,
              offsetX: 0,
              offsetY: 0
            };

            setImages(prev => prev.map(img => {
                if (img.id === id) {
                    return {
                        ...img,
                        originalUrl: croppedUrl,
                        previewUrl: croppedUrl,
                        width: imgObj.width,
                        height: imgObj.height,
                        settings: defaultSettings,
                        history: [defaultSettings],
                        historyIndex: 0
                    };
                }
                return img;
            }));
        }));
    } catch (error) {
        console.error("Auto crop failed");
    } finally {
        setProcessingImageIds(prev => {
            const next = new Set(prev);
            ids.forEach(id => next.delete(id));
            return next;
        });
    }
  };

  const handleRemoveImage = (ids: string[]) => {
    setImages(prev => prev.filter(img => !ids.includes(img.id)));
    setSelectedImageIds(new Set());
  };

  const handleExportPDF = async () => {
    if (images.length === 0) return alert("没有图片可以导出 (No images)");
    await exportToPDF(images, config);
  };

  const handleExportPPTX = async () => {
     if (images.length === 0) return alert("没有图片可以导出 (No images)");
     await exportToPPTX(images, config);
  };

  const selectedImages = images.filter(img => selectedImageIds.has(img.id));

  return (
    <div className="flex h-screen bg-slate-950 text-slate-200 overflow-hidden">
      <Sidebar 
        onUpload={handleUpload}
        layoutConfig={config}
        onConfigChange={setConfig}
        onExportPDF={handleExportPDF}
        onExportPPTX={handleExportPPTX}
        isProcessing={isProcessing}
        isAIEnabled={isAIEnabled}
        onToggleAI={setIsAIEnabled}
      />
      
      <main className="flex-1 flex flex-col min-w-0 bg-slate-950/50">
        <header className="h-14 border-b border-slate-800 flex items-center px-6 justify-between bg-slate-900">
            <div className="text-sm font-medium text-slate-400">
               {images.length} 张图片已加载
            </div>
            <div className="flex gap-4 text-xs text-slate-500 items-center">
                <span>AI 助手: {isAIEnabled ? (process.env.API_KEY ? 'Active' : 'No Key') : 'Disabled'}</span>
                {images.length > 0 && (
                  <>
                    <span className="text-slate-600">|</span>
                    <button 
                      onClick={handleSelectAll}
                      className="hover:text-blue-400 transition-colors flex items-center gap-1 font-medium"
                    >
                      {selectedImageIds.size === images.length && selectedImageIds.size > 0
                        ? '取消全选' 
                        : '全选'}
                    </button>
                  </>
                )}
            </div>
        </header>

        <LayoutPreview 
          images={images}
          config={config}
          selectedIds={selectedImageIds}
          onSelectImage={handleSelectImage}
          processingImageIds={processingImageIds}
          onReorder={handleReorderImages}
          // Pass new handlers specifically for direct manipulation
          onUpdate={handleUpdateImages}
          onCommit={handleCommitChanges}
        />
      </main>

      <InspectorPanel 
        selectedImages={selectedImages}
        onUpdate={handleUpdateImages}
        onRotate={handleRotateImages}
        onCommit={handleCommitChanges}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSave={handleSaveImage}
        onAutoCrop={handleAutoCrop}
        onAutoContrast={handleAutoContrast}
        onRemove={handleRemoveImage}
      />
    </div>
  );
};

export default App;