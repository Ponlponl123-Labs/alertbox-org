import { ConnectionOAuthRedirect } from "@/components/features/streamer";

export default function StripeRedirectPage() {
  return <ConnectionOAuthRedirect provider="stripe" />;
}
