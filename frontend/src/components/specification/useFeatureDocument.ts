/**
 * Loads and saves one part of a contract that has its own endpoint, such as the
 * data model. Requests run one at a time so each save uses the latest revision.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, apiFetchRequired } from "@/lib/api";
import { same } from "@/lib/collab/docs";
import { useAppDispatch } from "@/lib/hooks";
import { fetchContractById } from "@/store/contracts/thunks";

export const errorText = (error: unknown): string => {
  if (error instanceof ApiError && error.data && typeof error.data === "object") {
    return Object.values(error.data).flat().join(" ");
  }

  return error instanceof Error ? error.message : "Something went wrong.";
};

interface Change<T> {
  method: "PUT" | "POST";
  path?: string;
  body: Record<string, unknown>;
  // The part this change rests on: it is not repeated if someone else changed it.
  basedOn: (document: T) => unknown;
}

export const useFeatureDocument = <T extends { revision: number }>(
  contractId: string,
  contractRevision: number | undefined,
  name: "data-model" | "workflow" | "delivery-profile",
) => {
  const dispatch = useAppDispatch();
  const url = `/api/contracts/${contractId}/${name}/`;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  // Goes up each time the queue empties.
  const [settled, setSettled] = useState(0);
  const latest = useRef<T | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);

  const apply = useCallback((next: T) => {
    latest.current = next;
    setData(next);
  }, []);

  const enqueue = useCallback((job: () => Promise<void>): Promise<boolean> => {
    pending.current += 1;

    const run = queue.current
      .then(job)
      .then(
        () => true,
        (reason) => {
          setError(errorText(reason));
          return false;
        },
      )
      .finally(() => {
        pending.current -= 1;
        if (!pending.current) setSettled((count) => count + 1);
      });
    queue.current = run;

    return run;
  }, []);

  useEffect(() => {
    void enqueue(async () => apply(await apiFetchRequired<T>(url)));
  }, [url, contractRevision, apply, enqueue]);

  const save = useCallback(
    ({ method, path = "", body, basedOn }: Change<T>) =>
      enqueue(async () => {
        setError("");
        const before = latest.current;
        if (!before) return;

        const send = () =>
          apiFetchRequired<T>(url + path, {
            method,
            body: { ...body, revision: latest.current!.revision },
          });
        let next: T;

        try {
          next = await send();
        } catch (reason) {
          if (!(reason instanceof ApiError) || reason.status !== 409) {
            throw reason;
          }

          const fresh = await apiFetchRequired<T>(url);
          apply(fresh);

          if (!same(basedOn(fresh), basedOn(before))) {
            throw new Error(
              "Someone else changed this while you were working. Check it and try again.",
            );
          }

          next = await send();
        }

        apply(next);
        // The rest of the page needs the new revision and records.
        dispatch(fetchContractById(contractId));
      }),
    [apply, contractId, dispatch, enqueue, url],
  );

  return { data, error, settled, save };
};
