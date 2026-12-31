// Query strings and fragments can hold secrets: an invite link carries its
// token in the fragment (/review#token). Nothing after ? or # is ever sent.
const URL_TAIL = /((?:https?|wss?):\/\/[^\s?#"'<>]*|^\/[^\s?#]*)[?#][^\s"'<>]*/g;

export const scrubUrls = (text: string) => text.replace(URL_TAIL, "$1");

/** Applies `transform` to every string in an event. */
export const mapStrings = <T>(
  value: T,
  transform: (text: string) => string,
  depth = 0,
): T => {
  if (typeof value === "string") return transform(value) as T;
  if (!value || typeof value !== "object" || depth > 10) return value;

  if (Array.isArray(value)) {
    return value.map((item) => mapStrings(item, transform, depth + 1)) as T;
  }

  // Dates and the like are passed through untouched.
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;

  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      mapStrings(item, transform, depth + 1),
    ]),
  ) as T;
};
