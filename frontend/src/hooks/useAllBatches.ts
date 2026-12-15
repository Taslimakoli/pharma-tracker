"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchAllBatches } from "@/lib/batches";
import { appConfig } from "@/lib/config";

/** Every batch ever listed, via getBatches paging. Needs no wallet. */
export function useAllBatches() {
  const contract = appConfig.contractAddress;
  return useQuery({
    queryKey: ["allBatches", contract],
    queryFn: () => (contract ? fetchAllBatches(contract) : Promise.resolve([])),
    enabled: !!contract,
  });
}
