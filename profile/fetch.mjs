// GitHub 공개 데이터를 읽어 data/github.json 에 저장합니다.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const here = new URL('./', import.meta.url);
const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN이 없어 건너뜁니다. 카드는 샘플 데이터로 그려집니다.');
  process.exit(0);
}
const { username } = JSON.parse(await readFile(new URL('config.json', here), 'utf8'));

const query = `query($login:String!,$after:String){
  user(login:$login){
    avatarUrl(size:400)
    followers{totalCount}
    pullRequests{totalCount}
    issues{totalCount}
    repositories(first:100,after:$after,ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC){
      totalCount
      pageInfo{hasNextPage endCursor}
      nodes{stargazerCount languages(first:30,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}
    }
    contributionsCollection{
      totalCommitContributions
      contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}
    }
  }
}`;

async function ask(after) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-cards' },
    body: JSON.stringify({ query, variables: { login: username, after } }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.errors || !json.data?.user) {
    throw new Error(`GitHub API 오류 (${res.status}): ${JSON.stringify(json.errors ?? json.message ?? json)}`);
  }
  return json.data.user;
}

const user = await ask(null);
const repos = [...user.repositories.nodes];
let page = user.repositories.pageInfo;
while (page.hasNextPage) {
  const next = (await ask(page.endCursor)).repositories;
  repos.push(...next.nodes);
  page = next.pageInfo;
}

const languages = {};
for (const r of repos) for (const e of r.languages.edges) languages[e.node.name] = (languages[e.node.name] ?? 0) + e.size;

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const cal = user.contributionsCollection.contributionCalendar;
const data = {
  commits: user.contributionsCollection.totalCommitContributions,
  pullRequests: user.pullRequests.totalCount,
  issues: user.issues.totalCount,
  stars: repos.reduce((n, r) => n + r.stargazerCount, 0),
  repos: user.repositories.totalCount,
  followers: user.followers.totalCount,
  languages,
  contributions: cal.totalContributions,
  days: cal.weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] }))),
};
await mkdir(new URL('data/', here), { recursive: true });
// 헤더의 픽셀 얼굴은 GitHub 프로필 사진으로 그립니다. 사진을 바꾸면 다음 실행 때 따라 바뀝니다.
try {
  const img = await fetch(user.avatarUrl);
  if (!img.ok) throw new Error(`HTTP ${img.status}`);
  await writeFile(new URL('data/avatar.png', here), Buffer.from(await img.arrayBuffer()));
} catch (e) {
  console.log(`프로필 사진을 받지 못해 기존 이미지를 씁니다: ${e.message}`);
}
await writeFile(new URL('data/github.json', here), JSON.stringify(data, null, 2));
console.log(`저장 완료: 기여 ${data.contributions}, 커밋 ${data.commits}, 저장소 ${data.repos}`);
