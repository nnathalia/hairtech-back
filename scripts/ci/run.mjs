// Runs one CI step, limited to what the PR changed. Same behavior locally and on GitHub Actions.
//
//   node scripts/ci/run.mjs plan     shows what will run (and writes the step outputs on GitHub)
//   node scripts/ci/run.mjs docs     documentation rules (README.md and docs/)
//   node scripts/ci/run.mjs format   Prettier on the changed files
//   node scripts/ci/run.mjs lint     oxlint on the changed files
//   node scripts/ci/run.mjs unit     unit tests of the changed modules
//
// Env: CI_BASE (base branch or commit, default origin/main) and CI_LABELS (PR labels, comma-separated).
import { spawnSync } from 'node:child_process';
import { appendFileSync, readdirSync, readFileSync } from 'node:fs';
import { getChanges, LABEL_FULL, LABEL_NO_DOCS } from './changes.mjs';

const onGitHub = process.env.GITHUB_ACTIONS === 'true';
const changes = getChanges();

const PRETTIER = 'node_modules/prettier/bin/prettier.cjs';
const OXLINT = 'node_modules/oxlint/bin/oxlint';
const JEST = 'node_modules/jest/bin/jest.js';
// Where the environment variables are documented
const CONFIG_DOC = 'docs/configuracao.md';

function error(message) {
  console.log(onGitHub ? `::error::${message.replaceAll('\n', '%0A')}` : `ERRO: ${message}`);
}

function warning(message) {
  console.log(onGitHub ? `::warning::${message.replaceAll('\n', '%0A')}` : `AVISO: ${message}`);
}

// Calls the tool's JS entry point with node directly: no shell, so file names are never interpreted
function run(nodeArgs) {
  console.log(`> node ${nodeArgs.join(' ')}`);
  const result = spawnSync(process.execPath, nodeArgs, { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function list(items) {
  return items.length ? items.map((item) => `\`${item}\``).join(', ') : '—';
}

function plan() {
  const yes = (value) => (value ? 'sim' : 'não');
  let unit = 'nenhum';
  if (changes.full) unit = 'todos';
  else if (changes.modules.length || changes.sharedFiles.length) {
    unit = [
      changes.modules.length && `módulos ${list(changes.modules)}`,
      changes.sharedFiles.length && `relacionados a ${list(changes.sharedFiles)}`,
    ]
      .filter(Boolean)
      .join(' e ');
  }

  const summary = [
    '### Plano do CI',
    '',
    `| Verificação | Roda? |`,
    `| --- | --- |`,
    `| Modo completo (\`${LABEL_FULL}\` ou mudança de configuração) | ${yes(changes.full)} |`,
    `| Formatação e lint | ${changes.full ? 'projeto inteiro' : `${changes.tsFiles.length} arquivo(s)`} |`,
    `| Build | ${yes(changes.code)} |`,
    `| Testes unitários | ${unit} |`,
    `| Testes e2e | ${yes(changes.e2e)} |`,
    `| Banco (migrações, pendências e seed) | ${yes(changes.db)} |`,
    `| Docs | sempre |`,
    '',
    `Arquivos alterados: ${changes.changed.length}`,
  ].join('\n');
  console.log(summary);

  if (onGitHub) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
    const outputs = { code: changes.code, e2e: changes.e2e, db: changes.db, full: changes.full };
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      Object.entries(outputs)
        .map(([key, value]) => `${key}=${value}\n`)
        .join(''),
    );
  }
}

function docs() {
  let failed = false;

  if (changes.docsTriggers.length && !changes.docsChanged) {
    if (changes.labels.includes(LABEL_NO_DOCS)) {
      warning(`A documentação não mudou, liberado pela label "${LABEL_NO_DOCS}".`);
    } else {
      error(
        'Este PR muda a API ou a configuração, mas não atualiza a documentação (README.md ou docs/).\n' +
          `Arquivos: ${changes.docsTriggers.join(', ')}\n` +
          `Atualize a documentação (veja AGENTS.md) ou, se não houver nada a documentar, adicione a label "${LABEL_NO_DOCS}".`,
      );
      failed = true;
    }
  }

  // Every variable in .env.example must be documented in docs/configuracao.md
  const configDoc = readFileSync(CONFIG_DOC, 'utf8');
  const envKeys = readFileSync('.env.example', 'utf8')
    .split('\n')
    .map((line) => /^([A-Z][A-Z0-9_]*)=/.exec(line.trim())?.[1])
    .filter(Boolean);
  const undocumented = envKeys.filter((key) => !configDoc.includes(`\`${key}\``));
  if (undocumented.length) {
    error(
      `Variáveis do .env.example sem documentação em ${CONFIG_DOC}: ${undocumented.join(', ')}`,
    );
    failed = true;
  }

  // Ignores the marker when it is quoted in backticks (docs/desenvolvimento.md explains this rule)
  const docFiles = [
    'README.md',
    ...readdirSync('docs')
      .filter((name) => name.endsWith('.md'))
      .map((name) => `docs/${name}`),
  ];
  for (const file of docFiles) {
    const pending = readFileSync(file, 'utf8').match(/(?<!`)<!-- PENDENTE/g)?.length ?? 0;
    if (pending) {
      warning(`${file} tem ${pending} marcador(es) "<!-- PENDENTE -->" de documentação a completar.`);
    }
  }

  if (failed) process.exit(1);
  console.log('Docs ok.');
}

function format() {
  if (changes.full) return run([PRETTIER, '--check', 'src/**/*.ts', 'test/**/*.ts']);
  if (!changes.tsFiles.length)
    return console.log('Nenhum arquivo .ts alterado: formatação pulada.');
  run([PRETTIER, '--check', ...changes.tsFiles]);
}

function lint() {
  if (changes.full) return run([OXLINT, '--type-aware', 'src/', 'test/']);
  if (!changes.tsFiles.length) return console.log('Nenhum arquivo .ts alterado: lint pulado.');
  run([OXLINT, '--type-aware', ...changes.tsFiles]);
}

function unit() {
  const jest = ['--experimental-vm-modules', JEST, '--passWithNoTests'];

  if (changes.newModulesWithoutTests.length) {
    error(
      `Módulo novo sem testes: ${changes.newModulesWithoutTests.map((m) => `src/${m}`).join(', ')}. ` +
        'Adicione pelo menos um arquivo .spec.ts.',
    );
    process.exit(1);
  }

  if (changes.full) return run([...jest, '--coverage', '--coverageReporters=text-summary']);

  if (!changes.modules.length && !changes.sharedFiles.length) {
    return console.log('Nenhum módulo alterado: testes unitários pulados.');
  }

  // Only the tests inside the changed modules, with coverage limited to them
  if (changes.modules.length) {
    run([
      ...jest,
      '--coverage',
      '--coverageReporters=text-summary',
      ...changes.modules.map((m) => `--collectCoverageFrom=src/${m}/**/*.ts`),
      ...changes.modules.map((m) => `src/${m}/`),
    ]);
  }

  // Shared code (common, db, config, app.module): only the tests that import the changed files
  if (changes.sharedFiles.length) {
    run([...jest, '--findRelatedTests', ...changes.sharedFiles]);
  }
}

const steps = { plan, docs, format, lint, unit };
const step = steps[process.argv[2]];
if (!step) {
  console.error(`Uso: node scripts/ci/run.mjs <${Object.keys(steps).join('|')}>`);
  process.exit(2);
}
step();
