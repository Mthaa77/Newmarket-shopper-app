// Run after building. Check the package that the receiving team will use,
// including source-relative documentation links. No network or credentials.
import { access, readFile, readdir } from 'node:fs/promises';
import { dirname, resolve, relative } from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const files = await readdir('dist', { recursive:true });
const allowed = /^(?:index\.html|manifest\.webmanifest|sw\.js|public(?:\/.*)?|src(?:\/(?:newmarket-[A-Z0-9]+\.(?:css|js)|concourse\.js|tenants\.js))?)$/;
for (const path of files) {
  assert.ok(allowed.test(path.replaceAll('\\', '/')), 'Unexpected build output: ' + path);
}
for (const path of ['sw.js', 'manifest.webmanifest', 'src/tenants.js', 'src/concourse.js',
  'public/maps/mall-newmarket-3d.html', 'public/maps/mall-newmarket-3d.js', 'public/maps/start.js',
  'public/maps/g1-plan.js', 'public/maps/g1-landmarks.js', 'public/maps/g1-walks.js', 'public/maps/g1.css', 'public/maps/g1-controls.css',
  'public/open-offer.js', 'public/navigate/three.module.min.js']) {
  await access('dist/' + path);
}
const html = await readFile('dist/index.html', 'utf8');
assert.match(html, /name="newmarket-build" content="[a-f0-9]{20}"/);
for (const ext of ['css', 'js']) {
  const bundles = files.filter(path => /^src[/\\]newmarket-/.test(path) && path.endsWith('.' + ext));
  assert.equal(bundles.length, 1);
  assert.ok(html.includes(bundles[0].replaceAll('\\', '/')), 'Missing ' + ext + ' bundle link');
}
// The release banner and the author should agree across the site and GitHub.
// Keep the logo same-origin so it remains available on an offline visit.
const {author} = JSON.parse(await readFile('package.json', 'utf8'));
const publisher = html.match(/<meta name="author" content="([^"]+)"/)?.[1];
assert.equal(publisher, 'Carter Digitals');
assert.ok(author.startsWith(publisher));
const share = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
assert.ok(share);
const sharePath = new URL(share, 'https://example.org').pathname;
assert.ok(sharePath.startsWith('/public/brand/'));
await access('dist' + sharePath);
assert.ok((await readFile('README.md','utf8')).includes(sharePath.slice(1)));
assert.ok((await readFile('dist/sw.js','utf8')).includes('/public/brand/carter-digitals.png'));

const guides = ['README.md', 'SECURITY.md', 'CONTRIBUTING.md',
  ...(await readdir('docs')).filter(n => n.endsWith('.md')).map(n => 'docs/' + n)];
let checked = 0;
for (const path of guides) {
  const text = await readFile(path, 'utf8');
  for (const [, link] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(https?:|mailto:|#)/.test(link)) continue;
    const file = resolve(dirname(path), decodeURIComponent(link.split('#')[0]));
    assert.ok(!relative(root, file).startsWith('..'), 'Link outside the repository in ' + path);
    await access(file);
    checked++;
  }
}
console.log('Verified build contents and ' + checked + ' local links in ' + guides.length + ' guides.');
