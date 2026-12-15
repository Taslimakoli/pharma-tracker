"use client";

import { useQuery } from "@tanstack/react-query";
import { appConfig } from "@/lib/config";
import { fetchPharmacies } from "@/lib/events";

/** Pharmacy list rebuilt from PharmacyUpdated events. */
export function usePharmacies() {
  const contract = appConfig.contractAddress;
  return useQuery({
    queryKey: ["pharmacies", contract],
    queryFn: () => (contract ? fetchPharmacies(contract) : Promise.resolve([])),
    enabled: !!contract,
  });
}
