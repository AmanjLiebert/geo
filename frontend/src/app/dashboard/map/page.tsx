import { mapEntriesPageSize, mapEntryStatuses } from "@/lib/visitor-map-api";
import { MapWorkspace } from "./map-workspace";

type Search = Record<string, string | string[] | undefined>;

export default async function DashboardMapPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { q, status, page } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 120) : "";
  const selectedStatus = mapEntryStatuses.find((value) => value === status);
  const number = typeof page === "string" ? Number(page) : 1;
  const selectedPage = Number.isSafeInteger(number) && number >= 1 && (number - 1) * mapEntriesPageSize <= 1_000_000 ? number : 1;
  return <MapWorkspace query={query} status={selectedStatus} page={selectedPage} />;
}
