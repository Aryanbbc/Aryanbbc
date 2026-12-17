import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(await (await import('node:fs/promises')).readFile(resolve(here, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('GITHUB_TOKEN is not set. Skipping GitHub data fetch; the renderer will use sample data where needed.');
  process.exit(0);
}

const query = `query ProfileData($login: String!) {
  user(login: $login) {
    login name avatarUrl url followers { totalCount }
    contributionsCollection {
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { contributionCount date weekday } }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: {field: UPDATED_AT, direction: DESC}) {
      totalCount
      nodes {
        name url description primaryLanguage { name color }
        stargazerCount forkCount
        languages(first: 10, orderBy: SIZE) { edges { size node { name color } } }
        defaultBranchRef { target { ... on Commit { history(first: 8) { nodes { oid messageHeadline committedDate } } } } }
      }
    }
    pullRequests(states: MERGED, first: 1) { totalCount }
    issues(states: CLOSED, first: 1) { totalCount }
  }
}`;

const response = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'animated-github-profile-cards'
  },
  body: JSON.stringify({ query, variables: { login: config.githubUsername } })
});
if (!response.ok) throw new Error(`GitHub API returned ${response.status}: ${await response.text()}`);
const payload = await response.json();
if (payload.errors?.length) throw new Error(payload.errors.map(e => e.message).join('; '));
const user = payload.data?.user;
if (!user) throw new Error(`GitHub user not found: ${config.githubUsername}`);

const repos = user.repositories.nodes;
const languageTotals = new Map();
for (const repo of repos) {
  for (const edge of repo.languages.edges) {
    const current = languageTotals.get(edge.node.name) ?? { name: edge.node.name, color: edge.node.color, size: 0 };
    current.size += edge.size;
    languageTotals.set(edge.node.name, current);
  }
}
const languages = [...languageTotals.values()].sort((a, b) => b.size - a.size);
const commits = repos.flatMap(repo => (repo.defaultBranchRef?.target?.history?.nodes ?? []).map(commit => ({
  ...commit, repository: repo.name, repositoryUrl: repo.url
}))).sort((a, b) => new Date(b.committedDate) - new Date(a.committedDate)).slice(0, 20);
const stars = repos.reduce((sum, repo) => sum + repo.stargazerCount, 0);
const calendarWeeks = user.contributionsCollection.contributionCalendar.weeks;
const days = calendarWeeks.flatMap(week => week.contributionDays);

const data = {
  fetchedAt: new Date().toISOString(),
  user: { login: user.login, name: user.name, avatarUrl: user.avatarUrl, url: user.url, followers: user.followers.totalCount },
  stats: {
    commits: user.contributionsCollection.totalCommitContributions,
    pullRequests: user.contributionsCollection.totalPullRequestContributions,
    issues: user.contributionsCollection.totalIssueContributions,
    stars,
    repositories: user.repositories.totalCount
  },
  contributions: {
    total: user.contributionsCollection.contributionCalendar.totalContributions,
    weeks: calendarWeeks,
    days
  },
  languages,
  repositories: repos.map(repo => ({
    name: repo.name, url: repo.url, description: repo.description,
    language: repo.primaryLanguage?.name ?? 'Other',
    languageColor: repo.primaryLanguage?.color ?? '#8b8b8b',
    stars: repo.stargazerCount, forks: repo.forkCount
  })),
  commits
};

const output = resolve(here, 'data/github.json');
await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify(data, null, 2) + '\n');
console.log(`Saved public GitHub data for @${user.login} to profile/data/github.json`);
