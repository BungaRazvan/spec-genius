import { RootState } from "@/store";

export const selectSampleSelector = (state: RootState) =>
  state.contracts.sample;
