import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { EditorToolbar } from "./EditorToolbar";
import { CenterCanvas } from "./CenterCanvas";
import { RightSidebar } from "./RightSidebar";
import { FloatingToolbar } from "./FloatingToolbar";
import { LayersPanel } from "./LayersPanel";
import { TemplatesPanel } from "./TemplatesPanel";
import { AdjustmentsPanel } from "./AdjustmentsPanel";
import { SaveDialog, SaveDialogData } from "./SaveDialog";
import { toast } from "sonner";
import { ImageElement as ImageElementType } from "../../../lib/canvasTypes";
import {
  saveDesign,
  saveTemplate,
  loadDesignById,
  loadTemplateById,
  generateId,
  type DesignMetadata,
} from "../../../lib/storage";
import { canvasTemplatesApi, generationsApi } from "../../../lib/api";
import { ASSISTANT_QUOTA_KEY } from "../../../hooks/useAssistantQuota";
import {
  getGalleryCanvasTemplateById,
  isGalleryTemplateId,
  isAiGenerationId,
} from "../../../lib/galleryTemplateCatalog";
import {
  captureCanvasData,
  generateThumbnail,
  restoreCanvasData,
  scheduleFitCanvasZoomToViewport,
} from "../../../lib/canvasState";
import { downloadCanvas } from "../../../lib/canvasExport";
import { useCanvasStore } from "../../../hooks/useCanvasStore";
import { PanelStateProvider } from "../../../lib/panelState";

interface EditorLayoutProps {
  onBackClick?: () => void;
  designId?: string;
  templateId?: string;
}

export function EditorLayout({ onBackClick, designId, templateId }: EditorLayoutProps) {
  // US-PAY-132 AC3: the plan comes from the server; unknown → watermark (same query as the v3 editor).
  const { data: quotaData } = useQuery({ queryKey: ASSISTANT_QUOTA_KEY, queryFn: () => generationsApi.getUsageQuota(), staleTime: 30_000 });
  
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [designName, setDesignName] = useState("Untitled Design");
  const [currentDesignId, setCurrentDesignId] = useState<string | null>(null);
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
  const [isSaveAsTemplateOpen, setIsSaveAsTemplateOpen] = useState(false);

  // Canvas store actions
  const undo = useCanvasStore((state) => state.undo);
  const redo = useCanvasStore((state) => state.redo);
  const canUndo = useCanvasStore((state) => state.history.past.length > 0);
  const canRedo = useCanvasStore((state) => state.history.future.length > 0);
  const deleteElements = useCanvasStore((state) => state.deleteElements);
  const selectedElementIds = useCanvasStore((state) => state.selectedElementIds);
  const elements = useCanvasStore((state) => state.elements);
  const copyToClipboard = useCanvasStore((state) => state.copyToClipboard);
  const pasteFromClipboard = useCanvasStore((state) => state.pasteFromClipboard);
  const activeTool = useCanvasStore((state) => state.activeTool);
  const setActiveTool = useCanvasStore((state) => state.setActiveTool);
  const loadCanvas = useCanvasStore((state) => state.loadCanvas);

  // Get selected element for AdjustmentsPanel
  const selectedElement = selectedElementIds.length === 1 
    ? elements.find((el) => el.id === selectedElementIds[0])
    : null;

  // Load design or template on mount
  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      if (designId) {
        // Clear canvas first to avoid stale elements from a previous session
        loadCanvas({ elements: [], canvasWidth: 1200, canvasHeight: 800, backgroundColor: '#FFFFFF', zoom: 1 });
        try {
          const design = await loadDesignById(designId);
          if (cancelled) return;
          if (design) {
            setDesignName(design.name);
            setCurrentDesignId(design.id);
            
            // Restore canvas data
            if (design.canvasData) {
              restoreCanvasData(design.canvasData);
            }
          }
        } catch (error) {
          console.error('Error loading design:', error);
          toast.error('Failed to load design');
        }
      } else if (templateId) {
        const starterTemplate = getGalleryCanvasTemplateById(templateId);
        if (starterTemplate) {
          setDesignName(`${starterTemplate.name} (Template)`);
          restoreCanvasData(starterTemplate.canvasData);
          scheduleFitCanvasZoomToViewport();
          return;
        }

        if (isAiGenerationId(templateId)) {
          // Infographic variation ids are not canvas templates
          return;
        }

        try {
          const template = await loadTemplateById(templateId);
          if (cancelled) return;

          const hasAiImport = useCanvasStore.getState().elements.some(
            (el) => el.type === 'image' && (el as ImageElementType).isAiImport,
          );
          if (hasAiImport) return;

          if (template) {
            setDesignName(`${template.name} (Copy)`);

            if (template.canvasData) {
              restoreCanvasData(template.canvasData);
              scheduleFitCanvasZoomToViewport();
            }
          } else if (isGalleryTemplateId(templateId)) {
            setDesignName('Untitled Design');
          }
        } catch (error) {
          console.error('Error loading template:', error);
          toast.error('Failed to load template');
        }
      }
    };
    loadData();
    return () => {
      cancelled = true;
    };
  }, [designId, templateId]);

  // Safety fit: when opening via URL params, re-fit once layout settles.
  useEffect(() => {
    if (!designId && !templateId) return;
    scheduleFitCanvasZoomToViewport();
  }, [designId, templateId]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isMod = e.metaKey || e.ctrlKey;

      // Exit preview mode with ESC
      if (e.key === 'Escape' && isPreviewMode) {
        e.preventDefault();
        setIsPreviewMode(false);
        return;
      }

      // Hand tool activation (H key)
      if (e.key === 'h' && !isMod && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        setActiveTool('hand');
      }

      // Temporary hand tool (Space key)
      if (e.key === ' ' && !isMod && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        if (activeTool !== 'hand') {
          setActiveTool('hand');
        }
      }

      // Undo (Cmd/Ctrl + Z)
      if (isMod && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      }
      
      // Redo (Cmd/Ctrl + Shift + Z or Cmd/Ctrl + Y)
      if ((isMod && e.shiftKey && e.key === 'z') || (isMod && e.key === 'y')) {
        e.preventDefault();
        redo();
      }

      // Delete (Delete or Backspace)
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElementIds.length > 0) {
        e.preventDefault();
        deleteElements(selectedElementIds);
      }

      // Copy (Cmd/Ctrl + C)
      if (isMod && e.key === 'c' && selectedElementIds.length > 0) {
        e.preventDefault();
        copyToClipboard();
        toast.success('Copied to clipboard');
      }

      // Paste (Cmd/Ctrl + V) — skip when focus is inside a text input so the
      // AI Chat textarea and other inputs can receive native clipboard paste.
      if (isMod && e.key === 'v') {
        const tag = (document.activeElement as HTMLElement)?.tagName;
        if (tag === 'TEXTAREA' || tag === 'INPUT' || (document.activeElement as HTMLElement)?.isContentEditable) {
          return;
        }
        e.preventDefault();
        pasteFromClipboard();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      // Release temporary hand tool (Space key)
      if (e.key === ' ' && activeTool === 'hand') {
        setActiveTool('select');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [undo, redo, deleteElements, selectedElementIds, copyToClipboard, pasteFromClipboard, activeTool, setActiveTool, isPreviewMode]);

  const handlePreview = () => {
    setIsPreviewMode(true);
    toast.info('Preview mode - Press ESC to exit');
  };

  const handleDesignNameChange = (newName: string) => {
    setDesignName(newName);
  };

  const handleSaveClick = () => {
    setIsSaveDialogOpen(true);
  };

  const handleSaveDialogClose = () => {
    setIsSaveDialogOpen(false);
  };

  const handleSaveAsTemplateClick = () => {
    setIsSaveAsTemplateOpen(true);
  };

  const handleSaveAsTemplateClose = () => {
    setIsSaveAsTemplateOpen(false);
  };

  /**
   * Saves the current canvas as a new private template — a copy operation.
   * Does NOT update currentDesignId or the URL; the user keeps editing their
   * original design (AC4).
   */
  const handleSaveAsTemplate = async (data: SaveDialogData) => {
    try {
      const canvasData = captureCanvasData();
      // Real render of the user's canvas. generateThumbnail() falls back to the
      // placeholder internally if capture fails, so a thumbnail problem can
      // never block a save (US-AI-042 AC5).
      const thumbnail = await generateThumbnail();

      const templatePayload = {
        id: generateId(),
        name: data.name,
        type: 'template' as const,
        category: data.category,
        thumbnail,
        canvasData,
        tags: data.tags,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        visibility: 'private' as const,
      };

      // Call the API directly — bypassing storage.ts so we never mutate
      // currentDesignId or the LocalStorage designs cache (this is a template copy).
      await canvasTemplatesApi.save(templatePayload);

      toast.success('Template saved!', {
        description: `"${data.name}" has been saved to My Templates.`,
      });
    } catch (error) {
      console.error('Error saving as template:', error);
      // AC5: clear error toast, editor state untouched
      toast.error('Template save failed', {
        description: 'Could not save your template. Check your connection and try again.',
      });
    }

    setIsSaveAsTemplateOpen(false);
  };

  const handleExport = async () => {
    const toastId = toast.loading('Exporting design...');
    try {
      const success = await downloadCanvas(designName || 'design', 'png', quotaData?.planTier);
      
      if (success) {
        toast.success('Design exported!', {
          id: toastId,
          description: 'Your design has been downloaded as a PNG file.',
        });
      } else {
        toast.error('Export failed', {
          id: toastId,
          description: 'Could not export your design. Please try again.',
        });
      }
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Export error', {
        id: toastId,
        description: 'An unexpected error occurred.',
      });
    }
  };

  const handleSave = async (data: SaveDialogData) => {
    try {
      const canvasData = captureCanvasData();
      // Real render of the user's canvas. generateThumbnail() falls back to the
      // placeholder internally if capture fails, so a thumbnail problem can
      // never block a save (US-AI-042 AC5).
      const thumbnail = await generateThumbnail();
      
      const designData = {
        id: currentDesignId || generateId(),
        name: data.name,
        type: data.type,
        category: data.category,
        thumbnail,
        canvasData,
        tags: data.tags,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      let result: { success: boolean; savedDesign: DesignMetadata };
      if (data.type === "design") {
        result = await saveDesign(designData);
      } else {
        result = await saveTemplate(designData);
      }

      if (result.success) {
        // Use the API-returned ID (may differ from local ID if API created a new DB record)
        const savedId = result.savedDesign.id;
        setCurrentDesignId(savedId);
        setDesignName(data.name);

        // Update URL to reflect the saved design ID (allows reload/bookmark to restore design)
        if (data.type === "design" && savedId) {
          const newUrl = `/editor?designId=${savedId}`;
          window.history.replaceState(null, '', newUrl);
        }

        toast.success(
          `${data.type === "design" ? "Design" : "Template"} saved successfully!`,
          {
            description: `"${data.name}" has been saved.`,
          }
        );
      } else {
        toast.error("Failed to save", {
          description: "Please try again.",
        });
      }

      setIsSaveDialogOpen(false);
    } catch (error) {
      console.error("Error saving:", error);
      toast.error("An error occurred", {
        description: "Could not save your work.",
      });
    }
  };

  return (
    <PanelStateProvider>
      <div className="h-screen w-screen flex flex-col overflow-hidden bg-background">
        {/* Top Toolbar */}
        {!isPreviewMode && (
          <EditorToolbar
            onBackClick={onBackClick}
            designName={designName}
            onDesignNameChange={handleDesignNameChange}
            onSaveClick={handleSaveClick}
            onSaveAsTemplateClick={handleSaveAsTemplateClick}
            onExportClick={handleExport}
            onPreviewClick={handlePreview}
          />
        )}
        
        {/* Main Editor Area */}
        <div className={`flex-1 flex overflow-hidden relative min-h-0 ${isPreviewMode ? 'bg-neutral-950' : ''}`}>
          {/* Center Canvas */}
          <CenterCanvas isPreviewMode={isPreviewMode} />
          
          {/* Right Sidebar - Design & Properties */}
          {!isPreviewMode && <RightSidebar />}

          {/* Floating Toolbar */}
          {!isPreviewMode && (
            <FloatingToolbar 
              onUndo={undo}
              onRedo={redo}
              canUndo={canUndo}
              canRedo={canRedo}
            />
          )}

          {/* Layers Panel */}
          {!isPreviewMode && <LayersPanel />}

          {/* Templates Panel — apply or swap a template mid-edit */}
          {!isPreviewMode && <TemplatesPanel />}

          {/* Adjustments Panel - only show when image is selected */}
          {!isPreviewMode && selectedElement && selectedElement.type === 'image' && (
            <AdjustmentsPanel element={selectedElement as ImageElementType} />
          )}
        </div>

        {/* Save Dialog (regular save — design or template) */}
        <SaveDialog
          isOpen={isSaveDialogOpen}
          onClose={handleSaveDialogClose}
          onSave={handleSave}
          initialName={designName}
        />

        {/* Save as Template Dialog — copy operation, never mutates the current design */}
        <SaveDialog
          isOpen={isSaveAsTemplateOpen}
          onClose={handleSaveAsTemplateClose}
          onSave={handleSaveAsTemplate}
          initialName={designName}
          initialType="template"
        />
      </div>
    </PanelStateProvider>
  );
}