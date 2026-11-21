import { DashboardApiError, type FieldDataType } from "./dashboard-api";
import { requestRecordResource } from "./record-extras-api";

export type RecordFormOption = { key?: string; label: string };
export type RecordFormField = {
  key?: string;
  label: string;
  dataType: FieldDataType;
  required: boolean;
  options: RecordFormOption[];
};

export type ManagedRecordForm = {
  id: string;
  name: string;
  versionId: string;
  archived: boolean;
  protectedDefault: boolean;
  recordCount: number;
};

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formPath(categoryId: string) {
  return `/api/v1/scientific-structure/categories/${encodeURIComponent(categoryId)}/record-types`;
}

export async function listManagedRecordForms(categoryId: string): Promise<ManagedRecordForm[]> {
  const response = await requestRecordResource(`${formPath(categoryId)}/manage`);
  if (!object(response) || !Array.isArray(response.items)) {
    throw new DashboardApiError("Record types could not be loaded.", 200, "server");
  }
  return response.items.map((item: unknown) => {
    if (
      !object(item) ||
      typeof item.id !== "string" ||
      typeof item.name !== "string" ||
      typeof item.versionId !== "string" ||
      typeof item.archived !== "boolean" ||
      typeof item.protectedDefault !== "boolean" ||
      typeof item.recordCount !== "number" ||
      !Number.isSafeInteger(item.recordCount) ||
      item.recordCount < 0
    ) {
      throw new DashboardApiError("Record types could not be loaded.", 200, "server");
    }
    return {
      id: item.id,
      name: item.name,
      versionId: item.versionId,
      archived: item.archived,
      protectedDefault: item.protectedDefault,
      recordCount: item.recordCount,
    };
  });
}

export async function saveRecordForm(
  categoryId: string,
  input: { name: string; fields: RecordFormField[] },
  current?: ManagedRecordForm,
): Promise<void> {
  const path = formPath(categoryId);
  const result = current
    ? await requestRecordResource(`${path}/${encodeURIComponent(current.id)}`, "PATCH", {
        ...input,
        expectedVersionId: current.versionId,
      })
    : await requestRecordResource(path, "POST", input);
  if (
    !object(result) ||
    typeof result.id !== "string" ||
    typeof result.versionId !== "string" ||
    (current && result.id !== current.id)
  ) {
    throw new DashboardApiError("The saved form could not be confirmed.", 200, "server");
  }
}

export async function archiveRecordForm(
  categoryId: string,
  current: ManagedRecordForm,
): Promise<void> {
  const result = await requestRecordResource(
    `${formPath(categoryId)}/${encodeURIComponent(current.id)}/archive`,
    "POST",
    {
      expectedVersionId: current.versionId,
      expectedRecordCount: current.recordCount,
    },
  );
  if (!object(result) || result.id !== current.id || result.archived !== true) {
    throw new DashboardApiError("The removal could not be confirmed.", 200, "server");
  }
}
