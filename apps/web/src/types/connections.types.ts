import type { ReactNode } from "react";

export type LogStatusFilter = "ALL" | "COMPLETED" | "FAILED" | "PENDING";

export interface ProviderItem {
  api_endpoint: string;
  icon: ReactNode;
  name: string;
  description: string;
  privacy?: string;
  payout?: string;
  isConnected: boolean;
  isUseOauth?: boolean;
  key: string;
  soon: boolean;
}
