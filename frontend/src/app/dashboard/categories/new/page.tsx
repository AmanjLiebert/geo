"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CategoryEditor } from "@/components/dashboard/category-management/category-editor";
import { listManagedCategories, type ManagedCategory } from "@/lib/category-management-api";

function NewCategoryContent() {
  const searchParams = useSearchParams();
  const parentId = searchParams.get("parentId");
  const [items, setItems] = useState<ManagedCategory[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    listManagedCategories()
      .then((result) => {
        if (active) setItems(result);
      })
      .catch(() => {
        if (active) setError("Categories could not be loaded. Refresh and try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <main><p role="status">Loading categories…</p></main>;
  if (error) return <main><p role="alert">{error}</p></main>;
  const roots = items.filter((item) => item.parentId === null && item.status === "active");
  const parent = roots.find((item) => item.id === parentId);
  if (parentId && !parent) {
    return <main><p role="alert">This parent category is unavailable.</p><Link href="/dashboard/categories">Back to categories</Link></main>;
  }
  return (
    <CategoryEditor
      key={parentId ?? "root"}
      mode="create"
      roots={roots}
      parent={parent}
    />
  );
}

export default function NewCategoryPage() {
  return (
    <Suspense fallback={<main><p role="status">Loading categories…</p></main>}>
      <NewCategoryContent />
    </Suspense>
  );
}
