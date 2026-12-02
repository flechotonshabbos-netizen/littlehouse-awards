import { randomInt, randomUUID } from 'node:crypto';
import { link, mkdir, open, readFile, stat, unlink } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { inviteDigest, readPepper } from '../lib/digests.ts';

const directory = new URL('../.private/', import.meta.url);
const destination = new URL('convites.json', directory);

async function readInvites() {
  try {
    const permissions = await stat(destination);
    if ((permissions.mode & 0o077) !== 0 && process.platform !== 'win32') {
      throw new Error('Restrinja as permissões de .private/convites.json antes de continuar.');
    }
    return JSON.parse(await readFile(destination, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    if (error instanceof SyntaxError) throw new Error('O arquivo privado de convites está inválido.');
    throw error;
  }
}

async function saveInvites(invites) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temporary = new URL('convites-' + randomUUID() + '.tmp', directory);
  const file = await open(temporary, 'wx', 0o600);
  try {
    try {
      await file.writeFile(JSON.stringify(invites, null, 2) + '\n');
      await file.sync();
    } finally {
      await file.close();
    }
    try {
      await link(temporary, destination);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  } finally {
    await unlink(temporary);
  }
  return readInvites();
}

async function provision() {
  const suppliedUrl = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!suppliedUrl || !key) throw new Error('Configure SUPABASE_URL e SUPABASE_SECRET_KEY.');
  readPepper();

  const project = new URL(suppliedUrl).origin;
  const client = createClient(project, key, {
    auth: { persistSession: false, detectSessionInUrl: false, autoRefreshToken: false },
  });

  const { data: roster, error: rosterError } = await client.rpc('awards_invite_roster');
  if (rosterError || !roster?.length) throw new Error('Confira o projeto Supabase e aplique a migração.');

  let saved = await readInvites();
  if (!saved) {
    if (roster.some((guest) => guest.issued)) {
      throw new Error('Este projeto já tem senhas. Recupere o arquivo privado original.');
    }

    const codes = new Set();
    const guests = roster.map(({ slug, name }) => {
      const prefix = slug.slice(0, 2);
      let code;
      do {
        code = prefix + String(randomInt(1000)).padStart(3, '0');
      } while (codes.has(code));
      codes.add(code);
      return { slug, name, code };
    });
    saved = await saveInvites({ project, guests });
  }

  if (saved?.project !== project || !Array.isArray(saved.guests) || saved.guests.length !== roster.length) {
    throw new Error('O arquivo privado de convites pertence a outro projeto ou lista.');
  }

  const entries = {};
  for (const { slug } of roster) {
    const code = saved.guests.find((guest) => guest?.slug === slug)?.code;
    if (typeof code !== 'string' || !/^[a-z]{2}\d{3}$/.test(code) || !code.startsWith(slug.slice(0, 2))) {
      throw new Error('O arquivo privado de convites está incompleto ou inválido.');
    }
    entries[slug] = inviteDigest(code);
  }

  const { data, error } = await client.rpc('awards_provision_invites', { p_entries: entries });
  if (error || data === 'invalid') throw new Error('O Supabase não conseguiu salvar os convites.');
  if (data !== 'ok') throw new Error('As senhas existentes não conferem com o arquivo ou o AWARDS_PEPPER.');

  console.log(roster.length + ' convites prontos em .private/convites.json.');
}

provision().catch((error) => {
  console.error(error instanceof TypeError ? 'Confira a URL e a conexão com o Supabase.' : error.message);
  process.exitCode = 1;
});
