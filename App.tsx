import { useEffect } from 'react';
import shell from '../hnstv-web/templates/index.html?raw';
import data from '../hnstv-web/data/channel.json';
import hero from '../hnstv-web/static/images/hero.jpg';
import logoSvg from '../hnstv-web/static/images/logo.svg';
import paidCourses from '../hnstv-web/data/paid-courses.json';
import { boot } from '../hnstv-web/static/js/app.js';
import appSource from './App.tsx?raw';

const SHELL = import.meta.env.VITE_SHELL === 'android' ? 'android' : 'web';
const iconFiles = import.meta.glob('../hnstv-web/static/icons/*.png', { import: 'default', eager: true }) as Record<string, string>;
const iconUrl = (name: string) => iconFiles[`../hnstv-web/static/icons/${name}`] ?? '';
const apkFiles = import.meta.glob('../hnstv-web/static/app/*.apk', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const apk = SHELL === 'web' ? (Object.values(apkFiles)[0] ?? '') : '';
const sourceText = SHELL === 'web' ? import.meta.glob([
  '../hnstv-web/**/*.{html,css,js,mjs,java,xml,sh,txt,md,svg}', '../hnstv-web/Procfile', '../hnstv-web/.gitignore',
  '!../hnstv-web/android-app/assets/**', '!../hnstv-web/tests/**',
  '../server/*.{mjs,js}', '../scripts/*.{mjs,js}', '../index.html', '../package.json', '../vite.config.ts', '../tsconfig.json', '../public/manifest.webmanifest', './*.{ts,tsx}',
], { query: '?raw', import: 'default', eager: true }) as Record<string, string> : {};
const sourceImages = SHELL === 'web' ? import.meta.glob(['../hnstv-web/static/**/*.{png,jpg}', '../hnstv-web/android-app/res/**/*.png'], { import: 'default', eager: true }) as Record<string, string> : {};
const toPath = (key: string) => key.startsWith('../') ? key.slice(3) : key.startsWith('./') ? `src/${key.slice(2)}` : key;
function sourceFiles() {
  if (SHELL !== 'web') return undefined;
  const files = Object.entries(sourceText).map(([key, content]) => ({ path: toPath(key), content }));
  files.push({ path: 'src/App.tsx', content: appSource });
  files.push({ path: 'hnstv-web/data/channel.json', content: JSON.stringify(data, null, 1) });
  files.push({ path: 'hnstv-web/data/paid-courses.json', content: JSON.stringify(paidCourses, null, 2) });
  const unique = [...new Map(files.map(f => [f.path, f])).values()];
  return { files: unique, binaries: Object.entries({ ...sourceImages, ...apkFiles }).map(([key, url]) => ({ path: toPath(key), url })) };
}
const logo = data.channel.avatar || logoSvg;
const body = (shell.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? '')
  .replace(/<script[\s\S]*?<\/script>/gi, '')
  .replace(/\{\{\s*logo_url\s*\}\}/g, logo)
  .replace(/\{\{\s*url_for\(\s*'static'\s*,\s*filename\s*=\s*'([^']+)'\s*\)\s*\}\}/g, (_m, file: string) => file.endsWith('hero.jpg') ? hero : `/static/${file}`)
  .replace(/\{\{[\s\S]*?\}\}/g, '');
export default function App() {
  useEffect(() => {
    boot({
      mode: 'static', shell: SHELL, apk, data, paid_courses: paidCourses,
      source: sourceFiles(),
      icons: { icon192: iconUrl('icon-192.png'), icon512: iconUrl('icon-512.png'), apple: iconUrl('apple-touch-icon.png') },
      images: { logo, banner: data.channel.banner || hero, hero },
    });
  }, []);
  return <div dangerouslySetInnerHTML={{ __html: body }} />;
}
