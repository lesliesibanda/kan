import { and, eq, gte, inArray, isNotNull, sql } from "drizzle-orm";

import type { dbClient } from "@kan/db/client";
import { cardGithubLinks } from "@kan/db/schema";

export const create = async (
  db: dbClient,
  data: {
    cardId: number;
    type: "pr" | "commit" | "branch";
    repoOwner: string;
    repoName: string;
    githubId: string;
    prNumber?: number;
    prTitle?: string;
    prStatus?: "open" | "closed" | "merged";
    prUrl?: string;
    mergedAt?: Date | null;
    commitSha?: string;
    commitMessage?: string;
    commitUrl?: string;
    branchName?: string;
  },
) => {
  const result = await db
    .insert(cardGithubLinks)
    .values(data)
    .onConflictDoNothing({
      target: [cardGithubLinks.cardId, cardGithubLinks.githubId, cardGithubLinks.type],
    })
    .returning();

  return result[0] ?? null;
};

export const upsert = async (
  db: dbClient,
  data: {
    cardId: number;
    type: "pr" | "commit" | "branch";
    repoOwner: string;
    repoName: string;
    githubId: string;
    prNumber?: number;
    prTitle?: string;
    prStatus?: "open" | "closed" | "merged";
    prUrl?: string;
    mergedAt?: Date | null;
    commitSha?: string;
    commitMessage?: string;
    commitUrl?: string;
    branchName?: string;
  },
) => {
  const result = await db
    .insert(cardGithubLinks)
    .values(data)
    .onConflictDoUpdate({
      target: [cardGithubLinks.cardId, cardGithubLinks.githubId, cardGithubLinks.type],
      set: {
        prNumber: data.prNumber,
        prTitle: data.prTitle,
        prStatus: data.prStatus,
        prUrl: data.prUrl,
        mergedAt: data.mergedAt,
        commitSha: data.commitSha,
        commitMessage: data.commitMessage,
        commitUrl: data.commitUrl,
        branchName: data.branchName,
        updatedAt: new Date(),
      },
    })
    .returning();

  return result[0] ?? null;
};

export const getByCardId = async (
  db: dbClient,
  cardId: number,
): Promise<typeof cardGithubLinks.$inferSelect[]> => {
  return db.query.cardGithubLinks.findMany({
    where: eq(cardGithubLinks.cardId, cardId),
    orderBy: (links, { desc }) => [desc(links.createdAt)],
  });
};

export const getByCardIds = async (
  db: dbClient,
  cardIds: number[],
): Promise<(typeof cardGithubLinks.$inferSelect & { cardId: number })[]> => {
  if (cardIds.length === 0) return [];
  return db.query.cardGithubLinks.findMany({
    where: inArray(cardGithubLinks.cardId, cardIds),
    orderBy: (links, { desc }) => [desc(links.createdAt)],
  });
};

export const getByGithubId = async (
  db: dbClient,
  type: "pr" | "commit" | "branch",
  githubId: string,
): Promise<typeof cardGithubLinks.$inferSelect | undefined> => {
  return db.query.cardGithubLinks.findFirst({
    where: and(
      eq(cardGithubLinks.type, type),
      eq(cardGithubLinks.githubId, githubId),
    ),
  });
};

export const getOpenPrsByCardId = async (
  db: dbClient,
  cardId: number,
): Promise<typeof cardGithubLinks.$inferSelect[]> => {
  return db.query.cardGithubLinks.findMany({
    where: and(
      eq(cardGithubLinks.cardId, cardId),
      eq(cardGithubLinks.type, "pr"),
      eq(cardGithubLinks.prStatus, "open"),
    ),
  });
};

export const getMergedPrsByCardId = async (
  db: dbClient,
  cardId: number,
): Promise<typeof cardGithubLinks.$inferSelect[]> => {
  return db.query.cardGithubLinks.findMany({
    where: and(
      eq(cardGithubLinks.cardId, cardId),
      eq(cardGithubLinks.type, "pr"),
      eq(cardGithubLinks.prStatus, "merged"),
    ),
    orderBy: (links, { desc }) => [desc(links.mergedAt)],
  });
};

export const updatePrStatus = async (
  db: dbClient,
  cardId: number,
  githubId: string,
  status: "open" | "closed" | "merged",
  mergedAt?: Date | null,
) => {
  return db
    .update(cardGithubLinks)
    .set({
      prStatus: status,
      mergedAt: mergedAt ?? null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(cardGithubLinks.cardId, cardId),
        eq(cardGithubLinks.type, "pr"),
        eq(cardGithubLinks.githubId, githubId),
      ),
    )
    .returning();
};

export const deleteByCardId = async (
  db: dbClient,
  cardId: number,
) => {
  await db
    .delete(cardGithubLinks)
    .where(eq(cardGithubLinks.cardId, cardId));
};
