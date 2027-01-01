import React from "react";

import { useLive } from "./LiveContext";
import { peerColour } from "./peers";

const LABELS = {
  off: "",
  offline: "Live editing unavailable",
  closed: "Live editing ended",
  connecting: "Connecting…",
  reconnecting: "Reconnecting…",
  live: "Saved automatically",
};

/** Who is here, and whether edits are being saved. */
export const LiveStatus = () => {
  const { status, message, peers } = useLive();

  if (status === "off") return null;

  return (
    <div className="flex items-center gap-2">
      <div className="flex -space-x-1.5">
        {peers.map((peer) => (
          <span
            key={peer.id}
            title={`${peer.name}${peer.side === "client" ? " (client)" : ""}`}
            style={{ backgroundColor: peerColour(peer.id) }}
            className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold uppercase text-white ring-2 ${
              peer.side === "client" ? "ring-amber-400" : "ring-card"
            }`}
          >
            {peer.name.slice(0, 2)}
          </span>
        ))}
      </div>
      <span role="status" className="text-xs font-semibold text-muted-foreground">
        {message || LABELS[status]}
      </span>
    </div>
  );
};
