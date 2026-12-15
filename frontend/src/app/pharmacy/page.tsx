import type { Metadata } from "next";
import { PharmacyApp } from "@/components/pharmacy/PharmacyApp";

export const metadata: Metadata = { title: "Pharmacy portal", robots: { index: false } };

export default function PharmacyPage() {
  return <PharmacyApp />;
}
