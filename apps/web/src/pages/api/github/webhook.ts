import { createHmac, timingSafeEqual } from "crypto";
import type { NextApiRequest, NextApiResponse } from "next";
import type { Readable } from "node:stream";

import { createNextApiContext } from "@kan/api/trpc";
import * as cardRepo from "@kan/db/repository/card.repo";
import * as cardActivityRepo from "@kan/db/repository/cardActivity.repo";
import * as cardGithubLinkRepo from "@kan/db/repository/cardGithubLink.repo";
import { createLogger } from "@kan/logger";

const log = createLogger("github-webhook");

// Card public ID pattern: 12-char alphanumeric
const CARD_ID_PATTERN = /[A-Za-z0-9]{12}/g;
// KAN-XXXXX pattern for card numbers
const KAN_PATTERN = /KAN-[A-Za-z0-9]{5,}/g;

function extractCardIds(text: string): string[] {
  const publicIds = text.match(CARD_ID_PATTERN) ?? [];
  const kanIds = text.match(KAN_PATTERN) ?? [];
  return [...new Set([...publicIds, ...kanIds])];
}

async function buffer(readable: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of readable) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

function verifySignature(
  rawBody: string,
  signature: string,
  secret: string,
): boolean {
  if (!secret) return false;

  const expected = createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  try {
    return timingSafeEqual(
      Buffer.from(`sha256=${expected}`),
      Buffer.from(signature),
    );
  } catch {
    return false;
  }
}

// Find card by public ID across all workspaces
async function findCardByPublicId(
  db: any,
  publicId: string,
): Promise<any | null> {
  const result = await db.query.cards.findFirst({
    where: (cards: any, { eq }: any) => eq(cards.publicId, publicId),
  });
  return result ?? null;
}

async function handlePullRequestEvent(
  db: any,
  payload: any,
  action: string,
): Promise<void> {
  const pr = payload.pull_request;
  const repo = payload.repository;
  const owner = repo.owner.login;
  const name = repo.name;
  const prNumber = pr.number;
  const prId = `${owner}/${name}/${prNumber}`;

  // Extract card IDs from PR title and body
  const textToSearch = [pr.title, pr.body ?? ""].join(" ");
  const cardIds = extractCardIds(textToSearch);

  if (cardIds.length === 0) {
    // Also check branch name
    const branchName = pr.head?.ref ?? "";
    const branchCardIds = extractCardIds(branchName);
    if (branchCardIds.length === 0) {
      log.info({ pr: prNumber, repo: `${owner}/${name}` }, "No card IDs found in PR");
      return;
    }
  }

  const allCardIds = [...new Set([...cardIds, ...extractCardIds(pr.head?.ref ?? "")])];

  for (const cardId of allCardIds) {
    const card = await findCardByPublicId(db, cardId);
    if (!card) {
      log.info({ cardId, pr: prNumber }, "Card not found");
      continue;
    }

    const prStatus =
      action === "closed" && pr.merged ? "merged" : pr.state === "open" ? "open" : "closed";

    await cardGithubLinkRepo.upsert(db, {
      cardId: card.id,
      type: "pr",
      repoOwner: owner,
      repoName: name,
      githubId: prId,
      prNumber,
      prTitle: pr.title,
      prStatus,
      prUrl: pr.html_url,
      mergedAt: pr.merged_at ? new Date(pr.merged_at) : null,
    });

    // Auto-close card on PR merge
    if (prStatus === "merged") {
      await cardRepo.softDelete(db, {
        cardId: card.id,
        deletedAt: new Date(),
        deletedBy: card.createdBy ?? "",
      });
      log.info({ cardId, pr: prNumber }, "Card auto-closed via PR merge");
    }

    // Add activity to card
    await cardActivityRepo.create(db, {
      cardId: card.id,
      type: "card.updated.comment.added",
      toComment: `GitHub PR #${prNumber} ${prStatus}: ${pr.title} (${pr.html_url})`,
      createdBy: card.createdBy ?? "",
    });
  }
}

async function handlePushEvent(
  db: any,
  payload: any,
): Promise<void> {
  const repo = payload.repository;
  const owner = repo.owner.login;
  const name = repo.name;
  const commits = payload.commits ?? [];

  for (const commit of commits) {
    const sha = commit.id;
    const message = commit.message ?? "";
    const cardIds = extractCardIds(message);

    for (const cardId of cardIds) {
      const card = await findCardByPublicId(db, cardId);
      if (!card) continue;

      const commitId = `${owner}/${name}/${sha}`;

      await cardGithubLinkRepo.upsert(db, {
        cardId: card.id,
        type: "commit",
        repoOwner: owner,
        repoName: name,
        githubId: commitId,
        commitSha: sha,
        commitMessage: message.split("\n")[0],
        commitUrl: commit.url ?? null,
      });

      await cardActivityRepo.create(db, {
        cardId: card.id,
        type: "card.updated.comment.added",
        toComment: `GitHub commit ${sha.slice(0, 7)}: ${message.split("\n")[0]} (${commit.url ?? ""})`,
        createdBy: card.createdBy ?? "",
      });
    }
  }
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Method not allowed" });
  }

  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  const signature = req.headers["x-hub-signature-256"] as string;
  const eventType = req.headers["x-github-event"] as string;

  if (!signature || !eventType) {
    return res.status(400).json({ message: "Missing headers" });
  }

  const buf = await buffer(req as unknown as Readable);
  const rawBody = buf.toString("utf8");

  if (secret && !verifySignature(rawBody, signature, secret)) {
    log.warn("Invalid webhook signature");
    return res.status(401).json({ message: "Invalid signature" });
  }

  const payload = JSON.parse(rawBody);

  try {
    const { db } = await createNextApiContext(req);

    switch (eventType) {
      case "pull_request": {
        const action = payload.action as string;
        await handlePullRequestEvent(db, payload, action);
        break;
      }
      case "push": {
        await handlePushEvent(db, payload);
        break;
      }
      default: {
        log.info({ eventType }, "Unhandled GitHub event");
      }
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    log.error({ error, eventType }, "Error handling webhook");
    return res.status(500).json({ message: "Internal server error" });
  }
}

export const config = {
  api: {
    bodyParser: false,
  },
};
