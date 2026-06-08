CREATE TYPE "public"."github_link_type" AS ENUM('pr', 'commit', 'branch');--> statement-breakpoint
CREATE TYPE "public"."pr_status" AS ENUM('open', 'closed', 'merged');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "card_github_link" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"type" "github_link_type" NOT NULL,
	"cardId" bigint NOT NULL,
	"repoOwner" varchar(255) NOT NULL,
	"repoName" varchar(255) NOT NULL,
	"githubId" varchar(255) NOT NULL,
	"prNumber" integer,
	"prTitle" text,
	"prStatus" "pr_status",
	"prUrl" text,
	"mergedAt" timestamp,
	"commitSha" varchar(40),
	"commitMessage" text,
	"commitUrl" text,
	"branchName" varchar(255),
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp
);--> statement-breakpoint
ALTER TABLE "card_github_link" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "card_github_link" ADD CONSTRAINT "card_github_link_cardId_card_id_fk" FOREIGN KEY ("cardId") REFERENCES "public"."card"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "card_github_link_card_idx" ON "card_github_link"("cardId");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "card_github_link_type_idx" ON "card_github_link"("type");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "card_github_link_repo_idx" ON "card_github_link"("repoOwner","repoName");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "unique_github_link" ON "card_github_link"("cardId","githubId","type");
