import React, { useRef, useState } from "react";
import { Upload } from "lucide-react";

import { formatSize } from "./fileTypes";

interface FileDropzoneProps {
  extensions: string[];
  // What the hidden input is called, for screen readers.
  label?: string;
  disabled: boolean;
  maxBytes?: number;
  onFile: (file: File) => void;
}

export const FileDropzone = (props: FileDropzoneProps) => {
  const {
    extensions,
    label = "File to test",
    disabled,
    maxBytes,
    onFile,
  } = props;
  const names = extensions.map((extension) => `.${extension}`);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const accept = (file?: File) => {
    if (file && !disabled) onFile(file);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        accept(e.dataTransfer.files?.[0]);
      }}
      onClick={() => fileInputRef.current?.click()}
      className={`mt-4 cursor-pointer rounded-xl border border-dashed px-4 py-8 text-center transition ${
        dragging
          ? "border-brand-400 bg-brand-50/40"
          : "border-line-strong bg-subtle/40 hover:border-line-strong"
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        aria-label={label}
        accept={names.join(",")}
        className="hidden"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          accept(e.target.files?.[0]);
          // So that picking the same file again tests it again.
          e.target.value = "";
        }}
      />
      <Upload className="mx-auto h-5 w-5 text-faint" />
      <p className="mt-2.5 text-xs font-medium text-body">
        Drop a {names.join(", ")} file here, or click to choose one
        {maxBytes ? ` (up to ${formatSize(maxBytes)})` : ""}
      </p>
    </div>
  );
};
