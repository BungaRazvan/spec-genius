const COLOURS = [
  "#4f46e5",
  "#db2777",
  "#0891b2",
  "#d97706",
  "#059669",
  "#7c3aed",
  "#dc2626",
  "#2563eb",
];

export const peerColour = (id: string) => {
  let sum = 0;
  for (const char of id) sum = (sum * 31 + char.charCodeAt(0)) >>> 0;
  return COLOURS[sum % COLOURS.length];
};
