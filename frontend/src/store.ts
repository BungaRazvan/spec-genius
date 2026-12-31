import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./store/auth/ducks";
import contractsReducer from "./store/contracts/ducks";
import { createAnalyticsMiddleware } from "./lib/telemetry/middleware";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    contracts: contractsReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().prepend(createAnalyticsMiddleware()),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
