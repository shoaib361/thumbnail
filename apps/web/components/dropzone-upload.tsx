"use client";

import { useCallback, useRef, useState, type DragEvent } from "react";
import { ImageUp, X } from "lucide-react";
import clsx from "clsx";

export function DropzoneUpload({
  label,
  file,
  onChange,
}: {
  label: string;
  file: File | null;
  onChange: (file: File | null) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const previewUrl = file ? URL.createObjectURL(file) : null;

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragging(false);
      const dropped = e.dataTransfer.files?.[0];
      if (dropped && dropped.type.startsWith("image/")) onChange(dropped);
    },
    [onChange],
  );

  return (
    <div>
      <span className="label-base">{label}</span>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={clsx(
          "flex h-28 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed text-center transition",
          dragging ? "border-brand-500 bg-brand-500/5" : "border-slate-200 hover:border-slate-300 dark:border-white/10 dark:hover:border-white/20",
        )}
      >
        {previewUrl ? (
          <div className="relative h-full w-full p-1.5">
            <img src={previewUrl} alt={label} className="h-full w-full rounded object-cover" />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
              }}
              className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
            >
              <X size={12} />
            </button>
          </div>
        ) : (
          <>
            <ImageUp size={18} className="text-slate-400" />
            <span className="text-xs text-slate-400">Drag & drop or click</span>
          </>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
    </div>
  );
}
