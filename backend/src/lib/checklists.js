import { prisma } from "./prisma.js";

/**
 * Sample checklist content comes from public sources (KKWIEER admission page
 * and college MahaDBT notices); the college must confirm; admins can edit.
 */
export async function getChecklistsForCategory(categoryId) {
  const [commonItems, categoryLinks] = await Promise.all([
    prisma.documentItem.findMany({
      where: {
        isActive: true,
        appliesToAll: true,
      },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: {
        id: true,
        kind: true,
        name: true,
        note: true,
        isConditional: true,
        sortOrder: true,
      },
    }),
    categoryId
      ? prisma.categoryDocument.findMany({
          where: {
            categoryId,
            document: { isActive: true },
          },
          select: {
            isConditionalOverride: true,
            noteOverride: true,
            document: {
              select: {
                id: true,
                kind: true,
                name: true,
                note: true,
                isConditional: true,
                sortOrder: true,
              },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const byKind = {
    ADMISSION: new Map(),
    SCHOLARSHIP: new Map(),
  };

  for (const item of commonItems) {
    byKind[item.kind]?.set(item.id, {
      id: item.id,
      sortOrder: item.sortOrder,
      name: item.name,
      note: item.note,
      isConditional: item.isConditional,
    });
  }

  for (const link of categoryLinks) {
    const doc = link.document;
    // If a document is present both via appliesToAll and a category link, category overrides win.
    byKind[doc.kind]?.set(doc.id, {
      id: doc.id,
      sortOrder: doc.sortOrder,
      name: doc.name,
      note: link.noteOverride ?? doc.note,
      isConditional: link.isConditionalOverride ?? doc.isConditional,
    });
  }

  const formatSorted = (entries) =>
    [...entries.values()]
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
      .map(({ name, note, isConditional }) => ({
        name,
        note,
        isConditional,
      }));

  // Without a category, return only appliesToAll admission items and an empty scholarship list.
  return {
    admission: formatSorted(byKind.ADMISSION),
    scholarship: categoryId ? formatSorted(byKind.SCHOLARSHIP) : [],
  };
}

/**
 * categoryConfirmed is true only when the journey has a category AND Stage 1
 * (Reception) is COMPLETED, because Reception staff confirm or update the
 * student's category before completing Stage 1.
 */
export function isCategoryConfirmed(categoryId, journeyStages) {
  if (!categoryId) return false;
  const stageOne = journeyStages.find((js) => js.stage?.order === 1);
  return stageOne?.status === "COMPLETED";
}

export function sortCategoriesOpenFirst(categories) {
  return [...categories].sort((a, b) => {
    if (a.name === "Open" && b.name !== "Open") return -1;
    if (b.name === "Open" && a.name !== "Open") return 1;
    return a.id - b.id;
  });
}
