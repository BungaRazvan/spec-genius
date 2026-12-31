import React, { StrictMode } from "react";
import * as Sentry from "@sentry/react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { store } from "./store";
import { startSentry } from "./lib/telemetry/sentry";
import { Provider } from "react-redux";

import { BrowserRouter } from "react-router-dom";

startSentry();

const root = ReactDOM.createRoot(
  document.getElementById("root") as HTMLElement,
  {
    // Errors an error boundary catches are reported by the boundary.
    onUncaughtError: Sentry.reactErrorHandler(),
    onRecoverableError: Sentry.reactErrorHandler(),
  },
);

const crashed = (
  <div role="alert" className="p-8 text-center text-sm text-slate-700">
    <p>Something went wrong.</p>
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="mt-3 rounded-md bg-slate-900 px-3 py-1.5 font-medium text-white"
    >
      Reload
    </button>
  </div>
);
root.render(
  <StrictMode>
    <Provider store={store}>
      <Sentry.ErrorBoundary fallback={crashed}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </Sentry.ErrorBoundary>
    </Provider>
  </StrictMode>,
);
