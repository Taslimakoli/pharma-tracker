"use client";

import { useQuery } from "@tanstack/react-query";
import { nowSeconds } from "@/lib/format";
import { publicClient } from "@/lib/viemClient";

/**
 * "Now" as the contract sees it, in seconds. Expiry rules use block.timestamp,
 * which can run ahead of this computer's clock (e.g. after evm_increaseTime on a
 * local node), so statuses shown in the UI follow the chain, not the wall clock.
 */
export function useChainNow(): number {
  const { data } = useQuery({
    queryKey: ["chainClock"],
    queryFn: async () => {
      const block = await publicClient.getBlock({ blockTag: "latest" });
      return Math.max(0, Number(block.timestamp) - nowSeconds());
    },
    refetchInterval: 15_000,
  });
  return nowSeconds() + (data ?? 0);
}
