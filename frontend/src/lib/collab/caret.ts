import { flushSync } from "react-dom";

/** Applies someone else's change without moving the cursor out of place. */
export const keepCaret = (apply: () => void) => {
  const element = document.activeElement;

  if (
    !(element instanceof HTMLInputElement) &&
    !(element instanceof HTMLTextAreaElement)
  ) {
    apply();
    return;
  }

  const before = element.value;
  const { selectionStart, selectionEnd } = element;

  flushSync(apply);

  const after = element.value;

  if (selectionStart === null || selectionEnd === null || after === before) {
    return;
  }

  let same = 0;
  while (same < before.length && before[same] === after[same]) same += 1;

  // Text changed ahead of the cursor pushes it along.
  const move = (position: number) =>
    position <= same
      ? position
      : Math.max(same, position + after.length - before.length);

  element.setSelectionRange(move(selectionStart), move(selectionEnd));
};
