import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "react-redux";
import * as Y from "yjs";

import {
  localEditsShared,
  remoteContractApplied,
} from "@/store/contracts/ducks";
import type { RootState } from "../../store";
import type { Contract } from "../../types/contract";

import { keepCaret } from "./caret";
import {
  CollabConnection,
  CollabStatus,
  Peer,
  PeerState,
} from "./connection";
import { Docs, readContract, writeContract } from "./docs";

const LOCAL = Symbol("local");

export interface LiveContract {
  // "off" when the page is not editing together at all.
  status: CollabStatus | "off";
  message: string;
  peers: Peer[];
  sendPresence: (state: PeerState) => void;
}

interface Options {
  enabled: boolean;
  contractId: string | undefined;
  getTicket: () => Promise<string>;
}

/** Keeps the store's active contract in step with everyone editing it. */
export const useLiveContract = ({
  enabled,
  contractId,
  getTicket,
}: Options): LiveContract => {
  const store = useStore<RootState>();
  const [status, setStatus] = useState<LiveContract["status"]>("off");
  const [message, setMessage] = useState("");
  const [peers, setPeers] = useState<Peer[]>([]);
  const connection = useRef<CollabConnection | null>(null);
  const ticket = useRef(getTicket);
  ticket.current = getTicket;

  useEffect(() => {
    if (!enabled || !contractId) return undefined;

    let docs: Docs | null = null;
    let undo: Y.UndoManager | null = null;
    let applied: Contract | null = null;
    let seen = store.getState().contracts.editVersion;

    const current = () => {
      const { activeContract } = store.getState().contracts;
      return activeContract?.id === contractId ? activeContract : null;
    };

    const show = () => {
      const contract = current();
      if (!docs || !contract) return;

      applied = readContract(docs, contract);
      store.dispatch(remoteContractApplied(applied));
    };

    // Local edits go into the documents; anything else is put back over them.
    const unsubscribe = store.subscribe(() => {
      const { dirty, editVersion } = store.getState().contracts;
      const contract = current();
      const edited = dirty && editVersion !== seen;
      seen = editVersion;

      if (!docs || !contract) return;

      if (edited) {
        const target = docs;
        const write = () => writeContract(target, contract);
        const shared = () =>
          target.internal ? target.internal.transact(write, LOCAL) : write();
        target.shared?.transact(shared, LOCAL);
        applied = contract;
        store.dispatch(localEditsShared());
      } else if (!dirty && contract !== applied) {
        show();
      }
    });

    const link = new CollabConnection({
      getTicket: () => ticket.current(),
      onDocs: (next) => {
        docs = next;
        undo?.destroy();
        const scope = Object.values(next).flatMap((doc) => [
          doc.getMap("meta"),
          doc.getMap("records"),
          doc.getMap("fields"),
        ]);
        // Only this editor's own changes can be undone.
        undo = new Y.UndoManager(scope, { trackedOrigins: new Set([LOCAL]) });
      },
      onRemote: () => keepCaret(show),
      onStatus: (next, text) => {
        setStatus(next);
        setMessage(text ?? "");
      },
      onPeers: setPeers,
    });
    connection.current = link;
    link.start();

    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || !undo) return;

      const key = event.key.toLowerCase();
      const redo = key === "y" || (key === "z" && event.shiftKey);
      if (key !== "z" && !redo) return;

      // Other text boxes, such as comments, keep the browser's own undo.
      const target = event.target as HTMLElement;
      if (
        target.matches("input, textarea") &&
        !target.hasAttribute("data-collab")
      ) {
        return;
      }

      event.preventDefault();
      if (redo) undo.redo();
      else undo.undo();
      keepCaret(show);
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
      unsubscribe();
      link.stop();
      undo?.destroy();
      connection.current = null;
      setStatus("off");
      setPeers([]);
    };
  }, [enabled, contractId, store]);

  const sendPresence = useCallback((state: PeerState) => {
    connection.current?.sendPresence(state);
  }, []);

  return {
    status: enabled && status === "off" ? "connecting" : status,
    message,
    peers,
    sendPresence,
  };
};
