// Starts Parcel with the frontend's settings from the project's one .env file.
// Only the names listed here are passed on: anything the code reads ends up in
// the JavaScript every visitor downloads, and that file also holds secrets.
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

// A Sentry DSN only allows sending reports, so the backend's is safe to share.
const SETTINGS = [
  "COLLAB_URL",
  "SENTRY_DSN",
  "SENTRY_ENVIRONMENT",
  "POSTHOG_KEY",
];

const args = process.argv.slice(2);
const file = process.env.ENV_FILE || path.join(__dirname, "..", ".env");
const values = fs.existsSync(file) ? dotenv.parse(fs.readFileSync(file)) : {};

for (const name of SETTINGS) {
  // A value already set in the shell, or by Docker, wins.
  if (process.env[name] === undefined && values[name] !== undefined) {
    process.env[name] = values[name];
  }
}

// The dev server cannot proxy websockets, so connect to Django itself.
if (args[0] !== "build" && !process.env.COLLAB_URL) {
  process.env.COLLAB_URL = "ws://localhost:7000/ws/collab/";
}

// By path, so that it does not depend on npm having set up PATH.
const parcel = path.join(path.dirname(require.resolve("parcel/package.json")), "lib", "bin.js");
const result = spawnSync(process.execPath, [parcel, ...args], { stdio: "inherit" });
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
