import type { Treaty } from "@elysiajs/eden";
import type { eden } from "@/lib/api/eden";

export type JsonDates<T> = T extends Date
  ? string
  : T extends Array<infer U>
    ? Array<JsonDates<U>>
    : T extends ReadonlyArray<infer U>
      ? ReadonlyArray<JsonDates<U>>
      : T extends object
        ? { [K in keyof T]: JsonDates<T[K]> }
        : T;

type OrgRoute = ReturnType<typeof eden.v1.org>;
type StreamerRoute = ReturnType<OrgRoute["streamers"]>;
type OrgUserRoute = ReturnType<OrgRoute["users"]>;

// Violations
export type ViolationScope = "user" | "org" | "streamer";
export type ViolationResponse = JsonDates<Treaty.Data<typeof eden.v1.me.violations.get>>;
export type ViolationItem = ViolationResponse["violate"][number];
export interface ScopedViolationEntry {
  scope: ViolationScope;
  label: string;
  data: ViolationResponse;
}

// Org Analytics & Activity
export type Timeframe = "7d" | "30d" | "90d" | "1y";
export type OrgAnalyticsData = JsonDates<
  Treaty.Data<OrgRoute["transactions"]["analytics"]["get"]>
>;
export type OrgActivityData = JsonDates<
  Treaty.Data<OrgRoute["transactions"]["activity"]["get"]>
>;

// Audit Logs
export type AuditLogResponse = JsonDates<Treaty.Data<OrgRoute["audit"]["get"]>>;
export type AuditLogItem = AuditLogResponse["logs"][number];
export type AuditLogUser = AuditLogItem["user"];

// Org Members & Invites
export type OrgMemberData = JsonDates<Treaty.Data<OrgRoute["members"]["get"]>>[number];
export type OrgMemberOption = Pick<OrgMemberData, "id" | "name" | "email" | "avatar" | "role">;
export type StreamerMini = OrgMemberData["streamers"][number];
export type StreamerPermissionAssignment = OrgMemberData["streamerAssignments"][number];
export type VerifiedTargetUser = JsonDates<Treaty.Data<OrgRoute["invites"]["lookup"]["post"]>>;
export type CreatedInviteCode = Pick<
  JsonDates<Treaty.Data<OrgRoute["invites"]["post"]>>,
  "code" | "email" | "role" | "expiresAt"
>;
export type VerifiedOrgInfo = JsonDates<Treaty.Data<typeof eden.v1.org.invites.verify.post>>;

// Social Links
export type SocialLinkRecord = JsonDates<Treaty.Data<StreamerRoute["socials"]["get"]>>[number];

// Transactions & Integrations
export type TransactionItem = JsonDates<
  Treaty.Data<StreamerRoute["transactions"]["get"]>
>["transactions"][number];
export type StreamerConnections = JsonDates<Treaty.Data<StreamerRoute["integration"]["get"]>>;
type RawRelayLog = JsonDates<
  Treaty.Data<StreamerRoute["integration"]["streamlabs"]["logs"]["get"]>
>[number];
export type RelayLog = Omit<RawRelayLog, "orgId" | "streamerId"> & {
  orgId?: string;
  streamerId?: string;
};

// Tiny Entities
export type TinyUser = JsonDates<Treaty.Data<OrgUserRoute["tiny"]["get"]>>;
export type TinyStreamer = JsonDates<Treaty.Data<StreamerRoute["tiny"]["get"]>>;
