import React, { useRef, useState } from "react";
import { CheckCircle2, Play, Upload } from "lucide-react";

interface FileDropzoneProps {
  onFile: (file?: File | null) => void;
  onTestBroken: () => void;
  onTestValid: () => void;
}

export const FileDropzone = (props: FileDropzoneProps) => {
  const { onFile, onTestBroken, onTestValid } = props;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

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
        onFile(e.dataTransfer.files?.[0]);
      }}
      onClick={() => fileInputRef.current?.click()}
      className={`mt-4 cursor-pointer rounded-xl border border-dashed px-4 py-8 text-center transition ${
        dragging
          ? "border-indigo-400 bg-indigo-50/40"
          : "border-slate-300 bg-slate-50/40 hover:border-slate-400"
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.xlsx,.json"
        className="hidden"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      <Upload className="mx-auto h-5 w-5 text-slate-400" />
      <p className="mt-2.5 text-xs font-medium text-slate-700">
        Drop a .csv, .xlsx, or .json batch file here
      </p>

      <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTestBroken();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
        >
          <Play className="h-3 w-3 fill-current" />
          <span>Test Broken File</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTestValid();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          <span>Test Valid Batch</span>
        </button>
      </div>
    </div>
  );
};
