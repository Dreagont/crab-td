// Tests, builds, then publishes dist/ as one commit on the gh-pages branch.
// Uses a temporary git index, so the current branch, staged files and working tree stay as they are.
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');
const BRANCH = 'gh-pages';
const URL = 'https://dreagont.github.io/crab-td/';

const git = (args, env = {}, cwd = ROOT) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'] }).trim();

const npm = (script) => new Promise((ok, fail) => {
  const child = spawn(`npm run ${script}`, { cwd: ROOT, shell: true, stdio: 'inherit' });
  child.on('error', fail);
  child.on('close', (code) => (code === 0 ? ok() : fail(new Error(`npm run ${script} lỗi (mã ${code})`))));
});

const temp = mkdtempSync(join(tmpdir(), 'crab-deploy-'));
try {
  const checks = await Promise.allSettled([npm('test'), npm('build')]);
  const failed = checks.find((c) => c.status === 'rejected');
  if (failed) throw failed.reason;

  // Without .nojekyll, GitHub Pages runs the files through Jekyll first.
  writeFileSync(join(DIST, '.nojekyll'), '');
  writeFileSync(join(DIST, 'README.md'), `# Crab Invasion và Crab TD\n\nBản build để chơi trên web: ${URL}\n`);

  git(['fetch', '--quiet', 'origin', `+refs/heads/${BRANCH}:refs/remotes/origin/${BRANCH}`]);
  const parent = git(['rev-parse', `refs/remotes/origin/${BRANCH}`]);

  const index = { GIT_INDEX_FILE: join(temp, 'index') };
  const gitDir = git(['rev-parse', '--absolute-git-dir']);
  git(['-c', 'core.autocrlf=false', `--git-dir=${gitDir}`, `--work-tree=${DIST}`, 'add', '--all', '--force', '.'], index, DIST);
  const tree = git(['write-tree'], index);

  if (tree === git(['rev-parse', `${parent}^{tree}`])) {
    console.log(`\nWeb đã là bản mới nhất, không có gì để đẩy: ${URL}`);
  } else {
    const dirty = git(['status', '--porcelain']) ? ' + thay đổi chưa commit' : '';
    const message = `Deploy ${git(['rev-parse', '--short', 'HEAD'])}${dirty}`;
    // Same author as the last deploy, so a private email in git config is not published.
    const [name, email] = git(['log', '-1', '--format=%an%n%ae', parent]).split('\n');
    const commit = git(['commit-tree', tree, '-p', parent, '-m', message], {
      GIT_AUTHOR_NAME: name, GIT_AUTHOR_EMAIL: email, GIT_COMMITTER_NAME: name, GIT_COMMITTER_EMAIL: email,
    });
    git(['push', '--quiet', 'origin', `${commit}:refs/heads/${BRANCH}`]);
    console.log(`\nĐã đẩy "${message}". Khoảng 1-2 phút nữa web cập nhật: ${URL}`);
  }
} catch (e) {
  console.error(`\nChưa deploy: ${e.message}`);
  process.exitCode = 1;
} finally {
  rmSync(temp, { recursive: true, force: true });
}
