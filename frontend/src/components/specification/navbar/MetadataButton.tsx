import React from "react";

const MetadataButton = (props) => {
  const { showSetting, setSetting, children, borderColor } = props;

  return (
    <button
      type="button"
      onClick={() => setSetting((visible: boolean) => !visible)}
      className={`inline-flex max-w-full items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${
        showSetting
          ? `border-${borderColor}-300 bg-${borderColor}-50 text-${borderColor}-900`
          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
      }`}
    >
      {children}
      <span aria-hidden="true">{showSetting ? "−" : "+"}</span>
    </button>
  );
};

export default MetadataButton;
