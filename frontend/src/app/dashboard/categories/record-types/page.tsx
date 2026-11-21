"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { CategoryRecordForms } from "@/components/dashboard/category-management/category-record-forms";

function RecordTypesContent() {
  const categoryId = useSearchParams().get("categoryId");
  if (!categoryId)
    return (
      <main>
        <Link href="/dashboard/categories">Choose a category</Link>
      </main>
    );
  return <CategoryRecordForms key={categoryId} categoryId={categoryId} />;
}

export default function RecordTypesPage() {
  return (
    <Suspense
      fallback={
        <main>
          <p role="status">Loading record types…</p>
        </main>
      }
    >
      <RecordTypesContent />
    </Suspense>
  );
}
