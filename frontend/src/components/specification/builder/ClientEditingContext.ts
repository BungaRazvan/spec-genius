import { createContext, useContext } from "react";

/** True inside a client's own version, where team-only settings are hidden. */
export const ClientEditingContext = createContext(false);

export const useIsClientEditing = () => useContext(ClientEditingContext);

/** True while a client edits the real draft, where patterns are the team's. */
export const LiveClientContext = createContext(false);

export const useIsLiveClient = () => useContext(LiveClientContext);
