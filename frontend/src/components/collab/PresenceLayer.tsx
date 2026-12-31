/**
 * Other people's cursors: a ring round the box they are in, their text cursor
 * inside it, and their mouse pointer over the row it is on.
 *
 * Positions are anchored to `data-collab` and `data-collab-row` elements, not
 * to the page, because the two sides' screens are laid out differently.
 */
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { MousePointer2 } from "lucide-react";

import type { PeerState } from "@/lib/collab/connection";

import { useLive } from "./LiveContext";
import { peerColour } from "./peers";

const POINTER_EVERY = 80;

const find = (attribute: string, value: string) =>
  document.querySelector<HTMLElement>(
    `[${attribute}="${CSS.escape(value)}"]`,
  );

/** Where a character sits inside a text box, found with an invisible copy. */
const caretPosition = (
  element: HTMLInputElement | HTMLTextAreaElement,
  index: number,
) => {
  const style = window.getComputedStyle(element);
  const mirror = document.createElement("div");
  const marker = document.createElement("span");
  const box = element.getBoundingClientRect();

  for (const name of [
    "boxSizing",
    "width",
    "borderTopWidth",
    "borderLeftWidth",
    "borderRightWidth",
    "paddingTop",
    "paddingLeft",
    "paddingRight",
    "fontFamily",
    "fontSize",
    "fontWeight",
    "letterSpacing",
    "lineHeight",
    "textTransform",
  ] as const) {
    mirror.style[name] = style[name];
  }

  mirror.style.position = "absolute";
  mirror.style.visibility = "hidden";
  mirror.style.whiteSpace =
    element instanceof HTMLTextAreaElement ? "pre-wrap" : "pre";
  mirror.style.overflowWrap = "break-word";
  mirror.textContent = element.value.slice(0, index);
  marker.textContent = "\u200b";
  mirror.appendChild(marker);
  document.body.appendChild(mirror);

  const x = marker.offsetLeft - element.scrollLeft;
  const height = marker.offsetHeight;
  const y =
    element instanceof HTMLTextAreaElement
      ? marker.offsetTop - element.scrollTop
      : (box.height - height) / 2;
  mirror.remove();

  // Off the edge of the box means off screen.
  if (x < 0 || x > box.width || y < -1 || y + height > box.height + 1) {
    return null;
  }

  return { left: box.left + x, top: box.top + y, height };
};

const caretOf = (element: HTMLElement, state: PeerState) =>
  (element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement) &&
  typeof state.focus?.end === "number"
    ? caretPosition(element, state.focus.end)
    : null;

const useShareOwnPresence = (live: boolean) => {
  const { sendPresence } = useLive();

  useEffect(() => {
    if (!live) return undefined;

    const mine: PeerState = {};
    let timer: ReturnType<typeof setTimeout> | undefined;

    const share = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = undefined;
        sendPresence(mine);
      }, POINTER_EVERY);
    };

    const focus = () => {
      const element = document.activeElement as HTMLElement | null;
      const key = element?.getAttribute("data-collab");
      const text = element as HTMLInputElement | null;
      mine.focus = key
        ? {
            key,
            start: text?.selectionStart ?? null,
            end: text?.selectionEnd ?? null,
          }
        : undefined;
      share();
    };

    const move = (event: MouseEvent) => {
      const row = (event.target as HTMLElement).closest?.("[data-collab-row]");
      const box = row?.getBoundingClientRect();
      mine.pointer =
        row && box && box.width && box.height
          ? {
              anchor: row.getAttribute("data-collab-row") as string,
              x: (event.clientX - box.left) / box.width,
              y: (event.clientY - box.top) / box.height,
            }
          : undefined;
      share();
    };

    const events = ["focusin", "focusout", "selectionchange", "input"] as const;
    // After a focus change the new element is not yet the active one.
    const soon = () => setTimeout(focus, 0);
    events.forEach((name) => document.addEventListener(name, soon));
    document.addEventListener("mousemove", move);

    return () => {
      clearTimeout(timer);
      events.forEach((name) => document.removeEventListener(name, soon));
      document.removeEventListener("mousemove", move);
    };
  }, [live, sendPresence]);
};

export const PresenceLayer = () => {
  const { status, peers } = useLive();
  const [, setTick] = useState(0);
  const live = status === "live";

  useShareOwnPresence(live);

  // Rows move with scrolling, resizing, typing and reordering.
  useEffect(() => {
    if (!live || !peers.length) return undefined;

    const redraw = () => setTick((tick) => tick + 1);
    const timer = setInterval(redraw, 200);
    window.addEventListener("scroll", redraw, true);
    window.addEventListener("resize", redraw);

    return () => {
      clearInterval(timer);
      window.removeEventListener("scroll", redraw, true);
      window.removeEventListener("resize", redraw);
    };
  }, [live, peers.length]);

  if (!live) return null;

  return createPortal(
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50">
      {peers.map((peer) => {
        const colour = peerColour(peer.id);
        const focused = peer.state.focus
          ? find("data-collab", peer.state.focus.key)
          : null;
        const box = focused?.getBoundingClientRect();
        const caret = focused ? caretOf(focused, peer.state) : null;
        const { pointer } = peer.state;
        const row = pointer
          ? find("data-collab-row", pointer.anchor)
          : null;
        const rowBox = row?.getBoundingClientRect();
        const label = (
          <span
            style={{ backgroundColor: colour }}
            className="whitespace-nowrap rounded px-1 text-[10px] font-semibold leading-4 text-white"
          >
            {peer.name}
          </span>
        );

        return (
          <React.Fragment key={peer.id}>
            {box && box.width > 0 && (
              <div
                className="absolute rounded"
                style={{
                  left: box.left - 2,
                  top: box.top - 2,
                  width: box.width + 4,
                  height: box.height + 4,
                  border: `2px solid ${colour}`,
                }}
              >
                <span className="absolute -top-4 right-0">{label}</span>
              </div>
            )}
            {caret && (
              <div
                className="absolute w-0.5"
                style={{ ...caret, backgroundColor: colour }}
              />
            )}
            {pointer && rowBox && rowBox.width > 0 && (
              <div
                className="absolute flex items-start transition-all duration-100"
                style={{
                  left: rowBox.left + pointer.x * rowBox.width,
                  top: rowBox.top + pointer.y * rowBox.height,
                }}
              >
                <MousePointer2
                  className="h-4 w-4"
                  style={{ color: colour, fill: colour }}
                />
                <span className="mt-3">{label}</span>
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>,
    document.body,
  );
};
