"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { CategoryRecordForms } from "@/components/dashboard/category-management/category-record-forms";

function RecordTypesContent() {
  const categoryId = useSearchParams().get("categoryId");
  if (!categoryId)
    return (
      <div>
        <Link href="/dashboard/categories">Choose a category</Link>
      </div>
    );
  return <CategoryRecordForms key={categoryId} categoryId={categoryId} />;
}

export default function RecordTypesPage() {
  return (
    <Suspense
      fallback={
        <div>
          <p role="status">Loading record types…</p>
        </div>
      }
    >
      <RecordTypesContent />
    </Suspense>
  );
}
