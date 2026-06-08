import { relations } from "drizzle-orm";
import {
  bigint,
  bigserial,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

import { cards } from "./cards";

export const githubLinkTypes = ["pr", "commit", "branch"] as const;
export type GithubLinkType = (typeof githubLinkTypes)[number];
export const githubLinkTypeEnum = pgEnum(
  "github_link_type",
  githubLinkTypes,
);

export const prStatuses = ["open", "closed", "merged"] as const;
export type PrStatus = (typeof prStatuses)[number];
export const prStatusEnum = pgEnum("pr_status", prStatuses);

export const cardGithubLinks = pgTable(
  "card_github_link",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    type: githubLinkTypeEnum("type").notNull(),
    cardId: bigint("cardId", { mode: "number" })
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    // GitHub identifiers
    repoOwner: varchar("repoOwner", { length: 255 }).notNull(),
    repoName: varchar("repoName", { length: 255 }).notNull(),
    githubId: varchar("githubId", { length: 255 }).notNull(),
    // PR-specific fields
    prNumber: integer("prNumber"),
    prTitle: text("prTitle"),
    prStatus: prStatusEnum("prStatus"),
    prUrl: text("prUrl"),
    mergedAt: timestamp("mergedAt"),
    // Commit-specific fields
    commitSha: varchar("commitSha", { length: 40 }),
    commitMessage: text("commitMessage"),
    commitUrl: text("commitUrl"),
    // Branch-specific fields
    branchName: varchar("branchName", { length: 255 }),
    // Metadata
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").$onUpdateFn(() => new Date()),
  },
  (table) => [
    index("card_github_link_card_idx").on(table.cardId),
    index("card_github_link_type_idx").on(table.type),
    index("card_github_link_repo_idx").on(table.repoOwner, table.repoName),
    uniqueIndex("unique_github_link")
      .on(table.cardId, table.githubId, table.type),
  ],
).enableRLS();

export const cardGithubLinksRelations = relations(
  cardGithubLinks,
  ({ one }) => ({
    card: one(cards, {
      fields: [cardGithubLinks.cardId],
      references: [cards.id],
      relationName: "cardGithubLinksCard",
    }),
  }),
);
