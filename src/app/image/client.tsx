"use client";

import { useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { type ImageMode } from "./types";
import { ImageDropZone } from "./shared";
import { ChoosingView } from "./views/choosing";
import { EditView } from "./views/edit";
import { CompressView } from "./views/compress";
import { ResizeView } from "./views/resize";
import { ConvertView } from "./views/convert";
import { RemoveBgView } from "./views/remove-bg";
import { RemoveColorView } from "./views/remove-color";
import { VectorizeView } from "./views/vectorize";
import { PaletteView } from "./views/palette";
import MosaicClient from "../mosaic/client";

export default function ImageTool() {
  const [mode, setMode] = useState<ImageMode>("idle");
  const [files, setFiles] = useState<File[]>([]);

  const reset = () => {
    setMode("idle");
    setFiles([]);
  };

  const goBack = () => {
    if (files.length >= 1) setMode("choosing");
    else reset();
  };

  const handleDrop = useCallback((dropped: File[]) => {
    const imgs = dropped.filter((f) => f.type.startsWith("image/"));
    if (!imgs.length) return;
    setFiles(imgs);
    setMode("choosing");
  }, []);

  const handleAddFiles = useCallback((added: File[]) => {
    const imgs = added.filter((f) => f.type.startsWith("image/"));
    if (!imgs.length) return;
    setFiles((prev) => [...prev, ...imgs]);
  }, []);

  const handleRemoveFile = useCallback((index: number) => {
    setFiles((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) setMode("idle");
      return next;
    });
  }, []);

  const goMode = (m: ImageMode) => setMode(m);

  return (
    <div
      className={cn(
        "w-full min-h-screen",
        mode === "mosaic" ? "p-4 lg:p-6" : "p-8",
        mode === "idle" && "flex items-center justify-center",
      )}
    >
      <div
        className={cn(
          "w-full mx-auto",
          mode === "idle"
            ? "max-w-md"
            : mode === "mosaic"
              ? "max-w-none"
              : mode === "edit"
                ? "md:max-w-5xl"
                : "md:max-w-[680px]",
        )}
      >
        {mode === "idle" && <ImageDropZone onFiles={handleDrop} multiple />}
        {mode === "choosing" && (
          <ChoosingView
            files={files}
            onSelect={goMode}
            onAddFiles={handleAddFiles}
            onRemoveFile={handleRemoveFile}
            onClear={reset}
          />
        )}
        {mode === "edit" && <EditView file={files[0]} onBack={goBack} />}
        {mode === "compress" && <CompressView initialFiles={files} onBack={goBack} />}
        {mode === "resize" && <ResizeView file={files[0]} onBack={goBack} />}
        {mode === "convert" && <ConvertView initialFiles={files} onBack={goBack} />}
        {mode === "mosaic" && <MosaicClient initialFiles={files} onBack={goBack} />}
        {mode === "remove-bg" && <RemoveBgView file={files[0]} onBack={goBack} />}
        {mode === "remove-color" && <RemoveColorView file={files[0]} onBack={goBack} />}
        {mode === "vectorize" && <VectorizeView file={files[0]} onBack={goBack} />}
        {mode === "palette" && <PaletteView file={files[0]} onBack={goBack} />}
      </div>
    </div>
  );
}
