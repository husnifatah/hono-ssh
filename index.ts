import { Hono, Context } from 'hono';
import { serve } from '@hono/node-server';
import { NodeSSH } from 'node-ssh';

interface SshRequestBody {
  host: string;
  username: string;
  password: string;
  command: string;
}

const app = new Hono();
const ssh = new NodeSSH();

app.use('/execute', async (c, next) => {
  const apiKey = c.req.header('X-API-KEY');
  const validApiKey = process.env.API_KEY;

  if (!apiKey || apiKey !== validApiKey) {
    return c.json({ error: 'Akses ditolak. API Key tidak valid.' }, 403);
  }

  await next();
});

app.post('/execute', async (c: Context) => {
  try {
    const { host, username, password, command } = await c.req.json<SshRequestBody>();

    if (!host || !username || !password || !command) {
      return c.json({ jobStatus: 'failed', error: 'Payload tidak lengkap.' }, 400);
    }

    console.log(`Mencoba koneksi ke ${host}...`);
    await ssh.connect({ host, username, password });
    console.log('Koneksi berhasil.');

    console.log(`Menjalankan perintah: "${command}"`);
    const result = await ssh.execCommand(command);

    return c.json({
      jobStatus: 'success',
      commandExecuted: command,
      output: {
        stdout: result.stdout,
        stderr: result.stderr,
      },
    });
  } catch (error: any) {
    console.error('Terjadi error:', error.message);
    return c.json({
      jobStatus: 'failed',
      error: error.message,
    }, 500);
  } finally {
    if (ssh.isConnected()) {
      console.log('Menutup koneksi.');
      ssh.dispose();
    }
  }
});

console.log("Server berjalan di http://localhost:3000");
serve({
  fetch: app.fetch,
  port: 3000,
});