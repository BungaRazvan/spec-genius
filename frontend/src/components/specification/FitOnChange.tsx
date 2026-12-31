import { useEffect, useRef } from "react";
import { useNodesInitialized, useReactFlow } from "@xyflow/react";

/**
 * Brings the whole diagram into view when `of` changes, such as after an import.
 * Must be a child of ReactFlow. Ordinary edits leave the view where it is.
 */
export const FitOnChange = ({ of }: { of: string }) => {
  const measured = useNodesInitialized();
  const { fitView } = useReactFlow();
  const shown = useRef("");

  useEffect(() => {
    if (!measured || shown.current === of) return;

    shown.current = of;
    void fitView({ maxZoom: 1, padding: 0.1 });
  }, [measured, of, fitView]);

  return null;
};
