import React, { cache } from "react";
import { Metadata } from "next";
import { publicEden } from "@/lib/api/eden";
import { allowed_uri } from "@/consts/app/regex";
import { safeDecodeURIComponent } from "@/lib/security/security";
import PublicProfileClient, { PublicProfileData } from "./PublicProfileClient";
import Footer from "./footer";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ username: string }>;
};

const fetchProfileData = cache(
  async (username: string): Promise<PublicProfileData | null> => {
    const decodedUsername = safeDecodeURIComponent(username);
    if (!decodedUsername || !decodedUsername.startsWith("@")) {
      return null;
    }
    const uri = decodedUsername.slice(1);
    if (!allowed_uri.test(uri)) {
      return null;
    }
    try {
      const { data, error } = await publicEden.v1.profile({ uri }).details.get({
        fetch: {
          cache: "no-store",
          signal: AbortSignal.timeout(4000),
        },
      });
      if (error || !data) return null;
      return data as unknown as PublicProfileData;
    } catch {
      return null;
    }
  },
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const data = await fetchProfileData(username);
  if (!data) {
    return {
      title: "Streamer Profile - TipTo.Me!",
      description: "Support streamers on TipTo.Me!",
    };
  }

  const title = `${data.displayName || data.name} - TipTo.Me!`;
  const description =
    data.bio ||
    `Support ${data.displayName || data.name} on TipTo.Me! powered by Alertbox.org`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: data.avatar ? [data.avatar] : undefined,
    },
    icons: data.avatar ? { icon: data.avatar } : undefined,
  };
}

export default async function PublicProfilePage({ params }: Props) {
  const { username } = await params;
  const initialData = await fetchProfileData(username);

  return (
    <main className="bg-linear-to-b from-zinc-50 to-zinc-100 dark:from-zinc-950 dark:to-black">
      <section className="w-screen min-h-dvh">
        <PublicProfileClient username={username} initialData={initialData} />
      </section>
      <Footer username={username} initialData={initialData} />
    </main>
  );
}
