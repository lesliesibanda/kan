import { t } from "@lingui/core/macro";
import { formatDistanceToNow } from "date-fns";
import { HiOutlineArrowTopRightOnSquare } from "react-icons/hi2";
import { FaGithub } from "react-icons/fa";

import { api } from "~/utils/api";

interface GitHubLinksProps {
  cardPublicId: string;
}

function StatusBadge({ status }: { status: string | null | undefined }) {
  if (!status) return null;

  const styles = {
    merged: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    open: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
    closed: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
        styles[status as keyof typeof styles] ?? styles.closed
      }`}
    >
      {status}
    </span>
  );
}

function PRItem({
  prNumber,
  prTitle,
  prStatus,
  prUrl,
  repoOwner,
  repoName,
  mergedAt,
}: {
  prNumber: number | null;
  prTitle: string | null;
  prStatus: string | null;
  prUrl: string | null;
  repoOwner: string;
  repoName: string;
  mergedAt: Date | null;
}) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-light-300 p-2 dark:border-dark-300">
      <div className="mt-0.5 text-blue-500">
        <svg
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="1.5"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007c.041-.001.082-.001.123 0a1.125 1.125 0 001.048 1.058c.036.009.072.013.11.013h.86a4.5 4.5 0 01-.85 8.844h-.86a1.125 1.125 0 00-1.058 1.048c-.001.041-.001.082 0 .123v.007"
          />
        </svg>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-light-900 dark:text-dark-100">
            PR #{prNumber}
          </span>
          <StatusBadge status={prStatus} />
        </div>
        <p className="truncate text-xs text-light-700 dark:text-dark-700">
          {prTitle ?? `${repoOwner}/${repoName}`}
        </p>
        {prUrl && (
          <a
            href={prUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex items-center gap-1 text-xs text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            <FaGithub className="h-3 w-3" />
            <span className="truncate">
              {repoOwner}/{repoName}
            </span>
            <HiOutlineArrowTopRightOnSquare className="h-3 w-3 flex-shrink-0" />
          </a>
        )}
        {mergedAt && (
          <p className="mt-1 text-xs text-green-600 dark:text-green-400">
            Merged {formatDistanceToNow(mergedAt, { addSuffix: true })}
          </p>
        )}
      </div>
    </div>
  );
}

function CommitItem({
  commitSha,
  commitMessage,
  commitUrl,
  repoOwner,
  repoName,
}: {
  commitSha: string | null;
  commitMessage: string | null;
  commitUrl: string | null;
  repoOwner: string;
  repoName: string;
}) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-light-300 p-2 dark:border-dark-300">
      <div className="mt-0.5 text-gray-500">
        <svg
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="1.5"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M17.25 8.25L21 12m0 0l-3.75 3.75M21 12H3"
          />
        </svg>
      </div>
      <div className="flex-1 min-w-0">
        <p className="truncate text-sm text-light-700 dark:text-dark-700">
          {commitMessage ?? commitSha?.slice(0, 7)}
        </p>
        {commitUrl && (
          <a
            href={commitUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex items-center gap-1 text-xs text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            <FaGithub className="h-3 w-3" />
            <span className="truncate">
              {repoOwner}/{repoName}
            </span>
            <span className="font-mono text-xs">{commitSha?.slice(0, 7)}</span>
            <HiOutlineArrowTopRightOnSquare className="h-3 w-3 flex-shrink-0" />
          </a>
        )}
      </div>
    </div>
  );
}

export function GitHubLinks({ cardPublicId }: GitHubLinksProps) {
  const { data, isLoading } = api.github.getLinkedItems.useQuery(
    { cardPublicId },
    { enabled: !!cardPublicId && cardPublicId.length >= 12 },
  );

  const prs = data?.prs ?? [];
  const commits = data?.commits ?? [];

  if (isLoading) {
    return (
      <div className="mb-4 flex w-full flex-row">
        <p className="my-2 mb-2 w-[100px] text-sm font-medium">{t`GitHub`}</p>
        <div className="flex items-center text-sm text-light-500 dark:text-dark-500">
          Loading...
        </div>
      </div>
    );
  }

  if (prs.length === 0 && commits.length === 0) {
    return null;
  }

  return (
    <div className="mb-4 w-full">
      <div className="mb-2 flex items-center gap-2">
        <FaGithub className="h-4 w-4 text-light-900 dark:text-dark-100" />
        <p className="text-sm font-medium">{t`GitHub`}</p>
      </div>

      {prs.length > 0 && (
        <div className="mb-2">
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-light-500 dark:text-dark-500">
            {t`Pull Requests`} ({prs.length})
          </p>
          <div className="space-y-2">
            {prs.map((pr) => (
              <PRItem key={pr.id} {...pr} />
            ))}
          </div>
        </div>
      )}

      {commits.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-light-500 dark:text-dark-500">
            {t`Commits`} ({commits.length})
          </p>
          <div className="space-y-2">
            {commits.slice(0, 5).map((commit) => (
              <CommitItem key={commit.id} {...commit} />
            ))}
            {commits.length > 5 && (
              <p className="text-xs text-light-500 dark:text-dark-500">
                +{commits.length - 5} more commits
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
