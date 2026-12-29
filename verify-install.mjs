// Run after npm install. Everything from packing through execution is offline.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const npm = (cwd, ...args) => execFileSync('npm', [
  ...args, '--offline', '--workspaces=false', '--ignore-scripts', '--no-audit', '--no-fund',
], { cwd, encoding: 'utf8' });

export async function verifyInstallation(check) {
  const staging = mkdtempSync(join(realpathSync(tmpdir()), 'nuthatch-math-'));
  const consumer = join(staging, 'consumer');
  try {
    const [archive] = JSON.parse(npm(root, 'pack', '--pack-destination', staging, '--json'));
    // Review new files deliberately before including them in an archive.
    const expected = readFileSync(join(root, 'PACKAGE_FILES.txt'), 'utf8').trim().split(/\r?\n/);
    const contents = archive.files.map(file => file.path).sort();
    assert.deepEqual(contents.filter(file => !expected.includes(file)), [], 'Unexpected files in archive');
    assert.deepEqual(expected.filter(file => !contents.includes(file)), [], 'Missing files in archive');
    assert.deepEqual(expected, [...new Set(contents)], 'Keep the archive inventory sorted and unique');
    // A guide in the installed package can link to other packaged files.
    // The Handbook stays on GitHub, so those links need the matching release tag.
    const repository = 'https://github.com/Nuthatch-Inc/nuthatch-math/blob/';
    for (const file of contents.filter(name => name.endsWith('.md'))) {
      const guide = readFileSync(join(root, file), 'utf8');
      for (const [, url] of guide.matchAll(/\]\(([^)]+)\)/g)) {
        if (url.startsWith(repository)) {
          const prefix = repository + 'v' + archive.version + '/';
          assert.ok(url.startsWith(prefix), file + ' references another release: ' + url);
          const target = url.slice(prefix.length).split('#')[0];
          assert.ok(target.startsWith('handbook/') && !target.includes('..'), url);
          if (existsSync(join(root, 'handbook'))) assert.ok(existsSync(join(root, target)), url);
        } else if (!/^(?:https?:|#)/.test(url)) {
          const target = posix.join(posix.dirname(file), url.split('#')[0]);
          assert.ok(contents.includes(target), file + ' links outside the archive: ' + url);
        }
      }
    }
    mkdirSync(consumer);
    writeFileSync(join(consumer, 'package.json'), '{"private":true,"type":"module"}\n');
    npm(consumer, 'install', '--omit=dev', join(staging, archive.filename));
    const pkg = 'node_modules/@nuthatch/math';
    const installed = JSON.parse(readFileSync(join(consumer, pkg, 'package.json')));
    assert.deepEqual(installed.dependencies, { 'fft.js': '4.0.4' });
    const run = (...args) => execFileSync(process.execPath, [
      '--permission', '--allow-fs-read=' + consumer, ...args,
    ], { cwd: consumer, stdio: 'inherit' });
    run('--input-type=module', '-e', `
      import assert from 'node:assert/strict';
      import { readFileSync } from 'node:fs';
      assert.throws(() => readFileSync(process.argv[1]), {code:'ERR_ACCESS_DENIED'});
      const pkg = './node_modules/@nuthatch/math/';
      const { exports } = JSON.parse(readFileSync(pkg + 'package.json'));
      for (const key of Object.keys(exports)) {
        if (!key.includes('*')) await import('@nuthatch/math' + key.slice(1));
      }
      // A plain import must work without a DOM, GPU, network or application.
      for (const file of readFileSync(pkg + 'PACKAGE_FILES.txt', 'utf8').split(/\\r?\\n/)) {
        if (file.startsWith('src/') && file.endsWith('.js')) await import(pkg + file);
      }
      const {computeFFT1D} = await import('@nuthatch/math');
      assert.deepEqual([...computeFFT1D({real:[1,1,0,0], normalization:'none'}).real], [2,1,0,1]);
    `, join(root, 'package.json'));
    // Run each example and test with the same filesystem restrictions.
    for (const file of contents) {
      if (/^examples\/.*\.mjs$|^test\/.*\.test\.js$/.test(file)) run(pkg + '/' + file);
    }
    if (check) await check(consumer);
    console.log('Verified', archive.filename, archive.files.length, 'files,', archive.size, 'bytes.');
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await verifyInstallation();
