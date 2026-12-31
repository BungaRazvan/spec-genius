export default function ScanningReport({
  scanProgress,
}: {
  scanProgress: number;
}) {
  return (
    <div className="p-12 text-center">
      <div className="w-10 h-10 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin mx-auto mb-4" />
      <div className="text-sm font-semibold text-slate-900 mb-1">
        Validating schema, regex rules &amp; filename pattern...
      </div>
      <div className="w-48 h-1.5 bg-slate-100 rounded-full mx-auto overflow-hidden">
        <div
          className="h-full bg-indigo-600 transition-all duration-200"
          style={{ width: `${scanProgress}%` }}
        />
      </div>
    </div>
  );
}
