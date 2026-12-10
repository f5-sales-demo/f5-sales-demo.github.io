import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test as it } from 'node:test';
import { items as defaultMegaMenuItems } from '../ecosystem/menu.mjs';
import { searchSources as federatedSearchSites } from '../ecosystem/search.mjs';

const links = defaultMegaMenuItems.flatMap((item) => item.content?.categories?.flatMap((c) => c.items) || []);
const excludedDocs = [
  'api-protection',
  'bot-advanced',
  'bot-standard',
  'cdn',
  'nginx',
  'was',
  'claude-code-proxy',
  'demo-resource-template',
];

function assertDiscovery(items, sources) {
  const menuRepos = new Set();
  for (const item of items) {
    const destinations = [
      item.href,
      item.content?.footer?.href,
      ...(item.content?.categories ?? []).flatMap((category) => category.items.map((link) => link.href)),
    ];
    for (const href of destinations.filter(Boolean)) {
      const url = new URL(href, 'https://f5-sales-demo.github.io/');
      if (url.hostname === 'f5-sales-demo.github.io') menuRepos.add(url.pathname.split('/')[1]);
    }
  }
  const searchRepos = new Set(sources.map((source) => source.repo));
  for (const repo of excludedDocs) {
    assert.ok(!menuRepos.has(repo), `shared menu contains ${repo}`);
    assert.ok(!searchRepos.has(repo), `federated search contains ${repo}`);
  }
  for (const repo of ['webapp-api-protection', 'observability', 'cdn-simulator']) {
    assert.ok(menuRepos.has(repo), `shared menu lost ${repo}`);
    assert.ok(searchRepos.has(repo), `federated search lost ${repo}`);
  }
}

it('excludes unlisted documentation from the shared menu and search sources', () => {
  assertDiscovery(defaultMegaMenuItems, federatedSearchSites);
});

it('publishes the filtered shared menu and search in the active v1 release', () => {
  const shared = new URL('../shared/', import.meta.url);
  const readJson = (path) => JSON.parse(readFileSync(new URL(path, shared), 'utf8'));
  const { release } = readJson('v1/current.json');
  const { assets } = readJson(`v1/releases/${release.sha256}.json`);
  const data = readJson(`assets/${assets.data.sha256}.json`);
  assertDiscovery(data.menu.items, data.searchSources);
  assert.deepEqual(data.searchSources, federatedSearchSites);
});

it('preserves audience taxonomy and canonical project destinations', () => {
  assert.deepEqual(
    defaultMegaMenuItems.map((item) => item.label),
    ['Demos', 'Demo environment', 'Operations', 'Developer tools', 'Ecosystem', 'F5 services'],
  );
  assert.equal(new Set(links.map((item) => item.href)).size, links.length);
  for (const repo of [
    'client-side-defense',
    'canada',
    'statistics',
    'multi-cloud-networking',
    'webapp-api-protection',
    'custom-responses',
    'xcsh-action',
  ]) {
    assert.ok(links.some((item) => item.href.includes(`/${repo}/`)));
  }
  for (const repo of ['waf', 'mcn', 'mvp', 'devcontainer'])
    assert.ok(!links.some((item) => item.href.includes(`/${repo}/`)));
  assert.ok(federatedSearchSites.some((item) => item.repo === 'f5-sales-demo.github.io'));
  assert.ok(federatedSearchSites.some((item) => item.repo === 'xcsh-action'));
  const networking = defaultMegaMenuItems[0].content.categories.find(
    (c) => c.title === 'Networking and performance',
  ).items;
  const canada = networking[networking.findIndex((item) => item.label === 'Multi-Cloud Networking') + 1];
  assert.equal(canada.label, 'Canada topology');
  assert.equal(canada.icon.asset, 'canada-flag.svg');
  assert.ok(links.find((item) => item.href.includes('/html-to-markdown/')));
});

it('uses the renamed repository in navigation and federated search', () => {
  const old = 'c' + 'sd';
  assert.ok(!links.some((item) => item.href.includes(`/${old}/`)));
  assert.ok(!federatedSearchSites.some((item) => item.repo === old));
  assert.ok(federatedSearchSites.some((item) => item.repo === 'client-side-defense'));
});
