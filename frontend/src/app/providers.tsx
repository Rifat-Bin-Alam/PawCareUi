"use client";

import { PawCareProvider } from "../context/PawCareContext";
import type { ReactNode } from "react";

export default function Providers({
  children,
}: {
  children: ReactNode;
}) {
  return <PawCareProvider>{children}</PawCareProvider>;
}