export interface ValidationFinding {
  level: "error" | "warn" | "pass";
  text: string;
}

export const checkFilenameRules = (
  name: string,
  clientCode: string,
): ValidationFinding[] => {
  const res: ValidationFinding[] = [];
  const clean = name.trim();
  if (!clean) {
    return [{ level: "error", text: "Partner filename is empty." }];
  }
  if (!clean.toUpperCase().startsWith(`${clientCode.toUpperCase()}_`)) {
    res.push({
      level: "error",
      text: `Filename "${clean}" does not start with "${clientCode}_".`,
    });
  } else {
    res.push({
      level: "pass",
      text: `Client prefix "${clientCode}_" matches pattern.`,
    });
  }
  if (!/\d{8}/.test(clean)) {
    res.push({
      level: "error",
      text: `Missing {YYYYMMDD} date token in "${clean}".`,
    });
  } else {
    res.push({
      level: "pass",
      text: "8-digit {YYYYMMDD} date token present.",
    });
  }
  return res;
};
