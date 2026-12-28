import { Suspense } from "react";
import { CategoriesScreen } from "@/features/admin/content/CategoriesScreen";
import {
  loadAdminCategories,
  updateCategoryAction,
} from "@/server/admin/content";
import AdminLoading from "../loading";

async function AdminCategoriesContent() {
  const categories = await loadAdminCategories();

  return (
    <CategoriesScreen
      categories={categories}
      onUpdateCategory={updateCategoryAction}
    />
  );
}

export default function AdminCategoriesPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminCategoriesContent />
    </Suspense>
  );
}
