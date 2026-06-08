import { decryptToken } from "./encryption";
import * as integrationRepo from "@kan/db/repository/integration.repo";
import type { dbClient } from "@kan/db/client";
import { createLogger } from "@kan/logger";

const log = createLogger("github");

const GITHUB_API_BASE = "https://api.github.com";

interface GitHubAPIError {
  message: string;
  status: number;
}

async function githubRequest(
  db: dbClient,
  userId: string,
  path: string,
  options?: RequestInit,
): Promise<any> {
  const integration = await integrationRepo.getProviderForUser(
    db,
    userId,
    "github",
  );

  if (!integration) {
    throw new Error("GitHub not connected");
  }

  const token = decryptToken(integration.accessToken);

  const response = await fetch(`${GITHUB_API_BASE}${path}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const error: GitHubAPIError = {
      message: `GitHub API error: ${response.status} ${response.statusText}`,
      status: response.status,
    };
    log.error({ path, status: response.status }, error.message);
    throw error;
  }

  return response.json();
}

export async function getPullRequest(
  db: dbClient,
  userId: string,
  owner: string,
  repo: string,
  prNumber: number,
): Promise<any> {
  return githubRequest(
    db,
    userId,
    `/repos/${owner}/${repo}/pulls/${prNumber}`,
  );
}

export async function getPullRequestCommits(
  db: dbClient,
  userId: string,
  owner: string,
  repo: string,
  prNumber: number,
): Promise<any[]> {
  return githubRequest(
    db,
    userId,
    `/repos/${owner}/${repo}/pulls/${prNumber}/commits`,
  );
}

export async function searchCommits(
  db: dbClient,
  userId: string,
  owner: string,
  repo: string,
  query: string,
): Promise<any> {
  return githubRequest(
    db,
    userId,
    `/repos/${owner}/${repo}/commits`,
    {
      method: "GET",
    },
  );
}

export async function getCommit(
  db: dbClient,
  userId: string,
  owner: string,
  repo: string,
  sha: string,
): Promise<any> {
  return githubRequest(
    db,
    userId,
    `/repos/${owner}/${repo}/commits/${sha}`,
  );
}

export async function searchIssues(
  db: dbClient,
  userId: string,
  query: string,
): Promise<any> {
  return githubRequest(
    db,
    userId,
    `/search/issues?q=${encodeURIComponent(query)}`,
  );
}

export async function listRepositories(
  db: dbClient,
  userId: string,
  type: "owner" | "member" = "owner",
): Promise<any[]> {
  return githubRequest(
    db,
    userId,
    `/user/repos?type=${type}`,
  );
}

// Parse card public ID from text (branch name, PR title, commit message)
// Card public IDs are 12-char alphanumeric strings
// Also supports KAN-XXXXX format if card numbers are used
export function extractCardPublicIds(text: string): string[] {
  // Match 12-char public IDs (alphanumeric)
  const publicIdMatches = text.match(/[A-Za-z0-9]{12}/g) ?? [];
  // Match KAN-XXXXX format (card numbers)
  const kanMatches = text.match(/KAN-[A-Za-z0-9]{5,}/g) ?? [];
  return [...new Set([...publicIdMatches, ...kanMatches])];
}

export function extractCardPublicId(text: string): string | null {
  const ids = extractCardPublicIds(text);
  return ids[0] ?? null;
}
