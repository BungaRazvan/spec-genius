import { createContext, useContext } from "react";

import type { LiveContract } from "@/lib/collab/useLiveContract";

export const LiveContext = createContext<LiveContract>({
  status: "off",
  message: "",
  peers: [],
  sendPresence: () => {},
});

export const useLive = () => useContext(LiveContext);

/** True while edits are saved by the shared document, not by a Save button. */
export const isShared = (status: LiveContract["status"]) =>
  status === "connecting" || status === "live" || status === "reconnecting";
