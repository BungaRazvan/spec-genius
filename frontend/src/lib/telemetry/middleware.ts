import { createListenerMiddleware, isAnyOf } from "@reduxjs/toolkit";

import {
  generateContractSample,
  validateContractFile,
} from "@/components/specification/sample/thunks";
import type { RootState } from "@/store";
import {
  createWorkspace,
  loginWithEmail,
  signupWithEmail,
  VERIFY_EMAIL,
} from "@/store/auth/ducks";
import {
  createDraftVersion,
  publishContractVersion,
} from "@/store/contracts/thunks";

import { track } from "./analytics";

/** Records what people did, once it has worked. */
export const createAnalyticsMiddleware = () => {
  const listener = createListenerMiddleware();
  const on = (
    matcher: (action: unknown) => boolean,
    record: (state: RootState) => void,
  ) =>
    listener.startListening({
      predicate: (action) => matcher(action),
      effect: (_action, api) => record(api.getState() as RootState),
    });
  const format = (state: RootState) => state.contracts.activeContract?.format;

  // A new account waits for its email to be confirmed, so signup "fails".
  on(
    (action) =>
      signupWithEmail.fulfilled.match(action) ||
      (signupWithEmail.rejected.match(action) &&
        action.payload === VERIFY_EMAIL),
    () => track("signed_up"),
  );
  on(isAnyOf(loginWithEmail.fulfilled), () => track("logged_in"));
  on(isAnyOf(createWorkspace.fulfilled), () => track("workspace_created"));
  on(isAnyOf(publishContractVersion.fulfilled), () =>
    track("contract_published"),
  );
  on(isAnyOf(createDraftVersion.fulfilled), () => track("version_created"));
  on(isAnyOf(generateContractSample.fulfilled), (state) =>
    track("sample_generated", { format: format(state) }),
  );
  on(isAnyOf(validateContractFile.fulfilled), (state) =>
    track("file_tested", { format: format(state) }),
  );

  return listener.middleware;
};
