"use client";

import { isAddressEqual, zeroAddress } from "viem";
import { useAccount } from "wagmi";
import {
  useReadPharmaTrackerAdmin,
  useReadPharmaTrackerIsPharmacy,
  useReadPharmaTrackerPendingAdmin,
} from "@/generated";
import { appConfig } from "@/lib/config";

/** Who is the connected wallet? Everything here is read on-chain. */
export function useRole() {
  const contract = appConfig.contractAddress ?? undefined;
  const { address, isConnected, status } = useAccount();

  const admin = useReadPharmaTrackerAdmin({ address: contract, query: { enabled: !!contract } });
  const pending = useReadPharmaTrackerPendingAdmin({ address: contract, query: { enabled: !!contract } });
  const pharmacy = useReadPharmaTrackerIsPharmacy({
    address: contract,
    args: address ? [address] : undefined,
    query: { enabled: !!contract && !!address },
  });

  const isAdmin = !!address && !!admin.data && isAddressEqual(address, admin.data);
  const isPendingAdmin =
    !!address && !!pending.data && pending.data !== zeroAddress && isAddressEqual(address, pending.data);

  return {
    address,
    isConnected,
    /** True while the wallet is reconnecting or role reads are in flight. */
    isLoading:
      status === "reconnecting" ||
      status === "connecting" ||
      admin.isLoading ||
      (!!address && pharmacy.isLoading),
    /** Set when the contract cannot be read (node down, wrong address, wrong chain). */
    error: admin.error ?? pharmacy.error ?? null,
    isRefetching: admin.isFetching,
    refetch: () => {
      void admin.refetch();
      void pending.refetch();
      if (address) void pharmacy.refetch();
    },
    adminAddress: admin.data,
    pendingAdmin: pending.data && pending.data !== zeroAddress ? pending.data : undefined,
    isAdmin,
    isPendingAdmin,
    isPharmacy: !!pharmacy.data,
  };
}
