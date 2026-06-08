import { TRPCError } from "@trpc/server";
import { z } from "zod";

import * as cardGithubLinkRepo from "@kan/db/repository/cardGithubLink.repo";
import * as cardRepo from "@kan/db/repository/card.repo";
import * as integrationRepo from "@kan/db/repository/integration.repo";

import { createTRPCRouter, protectedProcedure } from "../trpc";
import { decryptToken } from "../utils/encryption";

export const githubRouter = createTRPCRouter({
  // Get all GitHub links for a card
  getLinkedItems: protectedProcedure
    .input(z.object({ cardPublicId: z.string().min(12) }))
    .output(
      z.object({
        prs: z.array(
          z.object({
            id: z.number(),
            repoOwner: z.string(),
            repoName: z.string(),
            prNumber: z.number().nullable(),
            prTitle: z.string().nullable(),
            prStatus: z.string().nullable(),
            prUrl: z.string().nullable(),
            mergedAt: z.date().nullable(),
            createdAt: z.date(),
          }),
        ),
        commits: z.array(
          z.object({
            id: z.number(),
            repoOwner: z.string(),
            repoName: z.string(),
            commitSha: z.string().nullable(),
            commitMessage: z.string().nullable(),
            commitUrl: z.string().nullable(),
            createdAt: z.date(),
          }),
        ),
        branches: z.array(
          z.object({
            id: z.number(),
            repoOwner: z.string(),
            repoName: z.string(),
            branchName: z.string().nullable(),
            createdAt: z.date(),
          }),
        ),
      }),
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.user?.id;
      if (!userId)
        throw new TRPCError({
          message: "User not authenticated",
          code: "UNAUTHORIZED",
        });

      const card = await cardRepo.getByPublicId(ctx.db, input.cardPublicId);
      if (!card)
        throw new TRPCError({
          message: "Card not found",
          code: "NOT_FOUND",
        });

      const links = await cardGithubLinkRepo.getByCardId(ctx.db, card.id);

      return {
        prs: links
          .filter((l) => l.type === "pr")
          .map((l) => ({
            id: l.id,
            repoOwner: l.repoOwner,
            repoName: l.repoName,
            prNumber: l.prNumber,
            prTitle: l.prTitle,
            prStatus: l.prStatus,
            prUrl: l.prUrl,
            mergedAt: l.mergedAt,
            createdAt: l.createdAt,
          })),
        commits: links
          .filter((l) => l.type === "commit")
          .map((l) => ({
            id: l.id,
            repoOwner: l.repoOwner,
            repoName: l.repoName,
            commitSha: l.commitSha,
            commitMessage: l.commitMessage,
            commitUrl: l.commitUrl,
            createdAt: l.createdAt,
          })),
        branches: links
          .filter((l) => l.type === "branch")
          .map((l) => ({
            id: l.id,
            repoOwner: l.repoOwner,
            repoName: l.repoName,
            branchName: l.branchName,
            createdAt: l.createdAt,
          })),
      };
    }),

  // Check if GitHub is connected
  isConnected: protectedProcedure
    .output(z.object({ connected: z.boolean() }))
    .query(async ({ ctx }) => {
      const userId = ctx.user?.id;
      if (!userId)
        throw new TRPCError({
          message: "User not authenticated",
          code: "UNAUTHORIZED",
        });

      const connected = await integrationRepo.isProviderAvailableForUser(
        ctx.db,
        userId,
        "github",
      );
      return { connected };
    }),

  // Get webhook URL for GitHub configuration
  getWebhookUrl: protectedProcedure
    .output(z.object({ url: z.string() }))
    .query(async ({ ctx }) => {
      const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";
      return {
        url: `${baseUrl}/api/github/webhook`,
      };
    }),

  // Get list of repositories for the connected GitHub account
  listRepositories: protectedProcedure
    .output(z.array(
      z.object({
        id: z.number(),
        name: z.string(),
        full_name: z.string(),
        html_url: z.string(),
        private: z.boolean(),
      }),
    ))
    .query(async ({ ctx }) => {
      const userId = ctx.user?.id;
      if (!userId)
        throw new TRPCError({
          message: "User not authenticated",
          code: "UNAUTHORIZED",
        });

      const integration = await integrationRepo.getProviderForUser(
        ctx.db,
        userId,
        "github",
      );

      if (!integration)
        throw new TRPCError({
          message: "GitHub not connected",
          code: "BAD_REQUEST",
        });

      const token = decryptToken(integration.accessToken);

      const response = await fetch("https://api.github.com/user/repos?type=owner", {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
        },
      });

      if (!response.ok) {
        throw new TRPCError({
          message: "Failed to fetch repositories",
          code: "INTERNAL_SERVER_ERROR",
        });
      }

      return response.json() as Promise<{
        id: number;
        name: string;
        private: boolean;
        full_name: string;
        html_url: string;
      }[]>;
    }),
});
