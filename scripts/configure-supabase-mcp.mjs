import { spawnSync } from 'node:child_process';

const projectRef = process.argv[2];

if (!projectRef || !/^[a-z0-9]{20}$/.test(projectRef)) {
  console.error('Uso: pnpm mcp:supabase SEU_PROJECT_REF');
  process.exit(1);
}

const url = new URL('https://mcp.supabase.com/mcp');
url.searchParams.set('project_ref', projectRef);
url.searchParams.set('read_only', 'true');
url.searchParams.set('features', 'database,docs');

const result = spawnSync('codex', ['mcp', 'add', 'supabase', '--url', url.href], { stdio: 'inherit' });
if (result.error?.code === 'ENOENT') {
  console.error('Instale o CLI do Codex antes de configurar o MCP.');
}
process.exitCode = result.status ?? 1;
