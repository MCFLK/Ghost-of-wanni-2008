// node build.mjs [--dev]  ->  one self-contained index.html
import { build } from 'esbuild'; import fs from 'fs'; const dev = process.argv.includes('--dev');
const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'esm', minify: !dev, write: false, loader: { '.json': 'json' }, charset: 'utf8', legalComments: 'none', target: 'es2022' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'), has = fs.existsSync('vo') && fs.readdirSync('vo').some(f => f.endsWith('.mp3'));
const lic = '/*! three.js (MIT, three.js authors) | ez-tree (MIT, (c) 2024 Daniel Greenheck) | body mesh and rig: MakeHuman / MPFB assets (CC0) */\n';
const html = fs.readFileSync('src/shell.html', 'utf8').replace('/*GAME*/', () => lic + js + (has ? '\nGHOSTS_VO.files=true;' : '')); fs.writeFileSync('index.html', html); console.log('index.html', (html.length / 1e6).toFixed(2), 'MB', has ? '+ vo/' : '');
// static site folder for Cloudflare Workers
fs.rmSync('dist', { recursive: true, force: true }); fs.mkdirSync('dist'); fs.copyFileSync('index.html', 'dist/index.html');
for (const [from, to] of [['public/assets', 'dist/assets'], ['vo', 'dist/vo']]) if (fs.existsSync(from)) fs.cpSync(from, to, { recursive: true });
