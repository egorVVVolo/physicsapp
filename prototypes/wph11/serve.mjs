import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';

const files = [
  ['/index.html', './index.html', 'text/html'],
  ['/pilot.css', './pilot.css', 'text/css'],
  ['/pilot.mjs', './pilot.mjs', 'text/javascript'],
  ['/scene.mjs', './scene.mjs', 'text/javascript'],
  ['/fonts/plex-regular.ttf', '../../node_modules/@expo-google-fonts/ibm-plex-sans/400Regular/IBMPlexSans_400Regular.ttf', 'font/ttf'],
  ['/fonts/plex-semibold.ttf', '../../node_modules/@expo-google-fonts/ibm-plex-sans/600SemiBold/IBMPlexSans_600SemiBold.ttf', 'font/ttf'],
  ['/src/physics/kinematics.ts', '../../src/physics/kinematics.ts', 'text/javascript'],
  ['/src/physics/moments.ts', '../../src/physics/moments.ts', 'text/javascript'],
];
const routes = new Map(files.map(([path, file, type]) => [path, { file, type }]));
const port = Number(process.env.WPH11_PREVIEW_PORT || 4193);

createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const route = routes.get(path === '/' ? '/index.html' : path);
  if (!route) {
    res.writeHead(404).end();
    return;
  }
  try {
    const bytes = await readFile(new URL(route.file, import.meta.url));
    const body = path.endsWith('.ts') ? stripTypeScriptTypes(bytes.toString()) : bytes;
    res.writeHead(200, { 'Content-Type': route.type, 'Cache-Control': 'no-store' }).end(body);
  } catch (error) {
    process.stderr.write(error.message + '\n');
    res.writeHead(500).end();
  }
}).listen(port, '127.0.0.1', () => process.stdout.write('WPH11 preview: http://127.0.0.1:' + port + '\n'));
