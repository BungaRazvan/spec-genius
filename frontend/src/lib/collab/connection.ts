/** The socket that keeps local documents in step with everyone else's. */
import * as Y from "yjs";

import type { Channel, Docs } from "./docs";

/** Marks changes that came from the server, so they are not sent back. */
export const REMOTE = Symbol("remote");

export type CollabStatus =
  | "connecting"
  | "live"
  | "reconnecting"
  // Never connected: the page keeps working the ordinary way.
  | "offline"
  | "closed";

export interface PeerState {
  focus?: { key: string; start: number | null; end: number | null };
  pointer?: { anchor: string; x: number; y: number };
}

export interface Peer {
  id: string;
  name: string;
  side: "team" | "client";
  state: PeerState;
}

interface Handlers {
  getTicket: () => Promise<string>;
  onDocs: (docs: Docs) => void;
  onRemote: () => void;
  onStatus: (status: CollabStatus, message?: string) => void;
  onPeers: (peers: Peer[]) => void;
}

const toBase64 = (bytes: Uint8Array) => {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    text += String.fromCharCode(
      ...Array.from(bytes.subarray(i, i + 0x8000)),
    );
  }
  return btoa(text);
};

const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

/**
 * The same origin as the page, unless COLLAB_URL says otherwise: the dev
 * server cannot pass websockets on, so development points at Django directly.
 */
const socketUrl = () => {
  const scheme = window.location.protocol === "https:" ? "wss" : "ws";

  return (
    process.env.COLLAB_URL || `${scheme}://${window.location.host}/ws/collab/`
  );
};

const UNAUTHORIZED = 4001;
const CONNECT_TIMEOUT = 5000;

export class CollabConnection {
  private socket: WebSocket | null = null;
  private docs: Docs = {};
  private epoch = "";
  private peers = new Map<string, Peer>();
  private retry: ReturnType<typeof setTimeout> | undefined;
  private timeout: ReturnType<typeof setTimeout> | undefined;
  private attempts = 0;
  private wasLive = false;
  private stopped = false;
  private message = "";

  constructor(private handlers: Handlers) {}

  start() {
    this.handlers.onStatus("connecting");
    this.connect();
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.retry);
    clearTimeout(this.timeout);
    this.socket?.close();
    this.socket = null;
  }

  sendPresence(state: PeerState) {
    this.send({ type: "presence", state });
  }

  private send(message: object) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message));
    }
  }

  private sendUpdate(channel: Channel, update: Uint8Array) {
    this.send({ type: "update", doc: channel, data: toBase64(update) });
  }

  private finish(status: CollabStatus) {
    this.handlers.onStatus(status, this.message);
    this.stop();
  }

  private async connect() {
    let ticket: string;

    try {
      ticket = await this.handlers.getTicket();
    } catch (error) {
      if (this.stopped) return;
      const code = (error as { status?: number }).status;

      if (!this.wasLive) this.finish("offline");
      else if (code === 403 || code === 404) this.finish("closed");
      else this.later();
      return;
    }

    if (this.stopped) return;

    const socket = new WebSocket(socketUrl());
    this.socket = socket;
    this.timeout = setTimeout(() => socket.close(), CONNECT_TIMEOUT);
    socket.onopen = () => this.send({ type: "auth", ticket });
    socket.onmessage = (event) => this.receive(JSON.parse(event.data));
    socket.onclose = (event) => this.closed(event.code);
  }

  private later() {
    this.handlers.onStatus("reconnecting");
    const delay = Math.min(1000 * 2 ** this.attempts, 10000);
    this.attempts += 1;
    this.retry = setTimeout(() => this.connect(), delay);
  }

  private closed(code: number) {
    clearTimeout(this.timeout);
    if (this.stopped) return;

    this.peers.clear();
    this.handlers.onPeers([]);

    if (!this.wasLive) this.finish("offline");
    else if (code === UNAUTHORIZED && this.message) this.finish("closed");
    // Fetching the next ticket finds out whether we may still come back.
    else this.later();
  }

  private receive(message: any) {
    if (message.type === "init") {
      this.initialise(message.docs, message.epoch);
    } else if (message.type === "update") {
      const doc = this.docs[message.doc as Channel];
      if (!doc) return;
      Y.applyUpdate(doc, fromBase64(message.data), REMOTE);
      this.handlers.onRemote();
    } else if (message.type === "presence") {
      const { peer, name, side, state } = message;
      this.peers.set(peer, { id: peer, name, side, state });
      this.handlers.onPeers(Array.from(this.peers.values()));
    } else if (message.type === "leave") {
      this.peers.delete(message.peer);
      this.handlers.onPeers(Array.from(this.peers.values()));
    } else if (message.type === "rejected") {
      // Our copy now differs from the server's: take theirs from scratch.
      this.epoch = "";
      this.handlers.onStatus("reconnecting", message.reason);
    } else if (message.type === "closed") {
      this.message = message.reason;
    }
  }

  private initialise(states: Record<string, string>, epoch: string) {
    clearTimeout(this.timeout);
    // The same documents as before can be merged, which keeps edits that
    // never reached the server. Different ones replace ours.
    const resume = this.wasLive && epoch === this.epoch;
    this.epoch = epoch;

    if (!resume) {
      this.docs = {};
      Object.keys(states).forEach((name) => {
        const channel = name as Channel;
        const doc = new Y.Doc();
        doc.on("update", (update: Uint8Array, origin: unknown) => {
          if (origin !== REMOTE && this.docs[channel] === doc) {
            this.sendUpdate(channel, update);
          }
        });
        this.docs[channel] = doc;
      });
    }

    Object.entries(states).forEach(([name, state]) => {
      const doc = this.docs[name as Channel];
      if (doc) Y.applyUpdate(doc, fromBase64(state), REMOTE);
    });

    if (resume) {
      Object.entries(this.docs).forEach(([name, doc]) => {
        this.sendUpdate(name as Channel, Y.encodeStateAsUpdate(doc));
      });
    }

    this.wasLive = true;
    this.attempts = 0;

    if (!resume) this.handlers.onDocs(this.docs);
    this.handlers.onRemote();
    this.handlers.onStatus("live");
  }
}
