import type { Metadata } from "next";
import { ExploreRoute } from "@/components/explore-route";
import { getPublicRecordBySlug, PublicScientificApiError } from "@/lib/public-scientific-api";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/explore/[category]/[slug]">): Promise<Metadata> {
  const { category, slug } = await params;
  const record = await getPublicRecordBySlug(category, slug).catch((error: unknown) => {
    if (error instanceof PublicScientificApiError && error.status === 404) return null;
    throw error;
  });
  if (!record) return { title: "Geological record" };
  const description = record.summary ?? record.description ?? "Published geological record.";
  return {
    title: record.title,
    description,
    alternates: { canonical: `/explore/${category}/${slug}` },
    openGraph: {
      title: `${record.title} | Geo-Kurdistan`,
      description,
      images: record.image ? [record.image.viewEndpoint] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: `${record.title} | Geo-Kurdistan`,
      description,
      images: record.image ? [record.image.viewEndpoint] : [],
    },
  };
}

export default async function RecordPage({
  params,
  searchParams,
}: PageProps<"/explore/[category]/[slug]">) {
  const { category, slug } = await params;
  return (
    <ExploreRoute
      selectedCategorySlug={category}
      selectedRecordSlug={slug}
      searchParams={await searchParams}
    />
  );
}
