import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./store/auth/ducks";
import contractsReducer from "./store/contracts/ducks";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    contracts: contractsReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
