import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { defineConfig } from 'vite';
import { SPECIALS, binSprite, skewerSprite } from './src/config/specials.js';
import { binImage } from './src/config/ingredientBins.js';
import { createHash } from 'node:crypto';

const sourceRoot = resolve(import.meta.dirname, 'src');
const contentRoot = resolve(import.meta.dirname, 'content');
const htmlEntries = Object.fromEntries(
  readdirSync(sourceRoot)
    .filter((name) => name.endsWith('.html'))
    .map((name) => [name.slice(0, -5), resolve(sourceRoot, name)]),
);

function collectFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolutePath = resolve(directory, entry.name);
    return entry.isDirectory() ? collectFiles(absolutePath) : [absolutePath];
  });
}

const contentFiles = collectFiles(contentRoot);

function contentRuntimeFiles() {
  const serveContent = (request, response, next) => {
    const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    if (!pathname.startsWith('/content/')) {
      next();
      return;
    }
    const relativePath = pathname.slice('/content/'.length);
    const absolutePath = resolve(contentRoot, relativePath);
    const insideContentRoot = absolutePath === contentRoot
      || absolutePath.startsWith(`${contentRoot}${sep}`);
    if (!insideContentRoot) {
      response.statusCode = 403;
      response.end();
      return;
    }
    try {
      response.statusCode = 200;
      response.setHeader('Content-Type', 'application/json; charset=utf-8');
      response.end(readFileSync(absolutePath));
    } catch (error) {
      if (error?.code === 'ENOENT' || error?.code === 'EISDIR') {
        next();
        return;
      }
      next(error);
    }
  };

  return {
    name: 'content-runtime-files',
    configureServer(server) {
      server.middlewares.use(serveContent);
    },
    generateBundle() {
      for (const absolutePath of contentFiles) {
        this.emitFile({
          type: 'asset',
          fileName: `content/${relative(contentRoot, absolutePath).split(sep).join('/')}`,
          source: readFileSync(absolutePath),
        });
      }
    },
  };
}

function publicEntryAndLegacyPathCompatibility() {
  const rewrite = (request, _response, next) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (url.pathname === '/' || url.pathname === '/index.html'
      || url.pathname === '/src' || url.pathname === '/src/') {
      request.url = `/public-shell.html${url.search}`;
    } else if (url.pathname.startsWith('/src/')) {
      request.url = `${url.pathname.slice(4)}${url.search}`;
    } else if (url.pathname === '/public') {
      request.url = `/${url.search}`;
    } else if (url.pathname.startsWith('/public/')) {
      request.url = `${url.pathname.slice(7)}${url.search}`;
    }
    next();
  };
  return {
    name: 'public-entry-and-legacy-path-compatibility',
    configureServer(server) {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite);
    },
  };
}

// 검수 빌드의 개발 서버만 지정된 원화를 읽는다. 정식 번들에는 승인 전 원화가 들어가지 않는다.
function guestReview() {
  return {
    name: 'guest-portrait-review',
    apply: (_, env) => env.command === 'serve' && env.mode === 'guest-review',
    configureServer(server) {
      const folder = process.env.YAKI_GUEST_REVIEW_DIR
        ?? resolve(import.meta.dirname, '../../art-workspace/review/evening-guests');
      server.middlewares.use('/guest-review', (req, res, next) => {
        const file = /^\/(regulars-[abc]|extras|wedding)\.png$/.exec(req.url);
        if (!file) return next();
        res.setHeader('Content-Type', 'image/png');
        res.end(readFileSync(resolve(folder, file[1] + '.png')));
      });
    },
  };
}

// 새 꼬치는 로컬 아트 작업공간에서만 검수한다. 출시 번들에 원본 또는 검수 파일을 복사하지 않는다.
function* charcoalSprites() {
  for (const item of Object.values(SPECIALS)) {
    const cuts = new Set(item.recipe);
    for (const key of cuts) yield binSprite(key, cuts.size === 5);
    for (const i of item.recipe.keys()) yield skewerSprite(item, i, 'raw');
    yield skewerSprite(item, null, 'icon');
    for (const phase of ['raw', 'cooking', 'proper', 'over', 'burnt', 'plate', 'plate2']) {
      yield skewerSprite(item, item.recipe.length, phase, false);
      if (item.seasoning !== 'salt') yield skewerSprite(item, item.recipe.length, phase, true);
    }
  }
}

function* pantrySprites() {
  yield binImage('sticks');
  yield binImage('skin');
  yield binImage('chicken');
  yield binImage('leek');
  for (const item of Object.values(SPECIALS)) {
    const cuts = new Set(item.recipe);
    for (const key of cuts) yield binImage(key, cuts.size === 5);
    if (item.action === 'orient') yield binImage('wingReverse');
  }
}

function spriteReview(name, folder, urls, flag) {
  const index = resolve(folder, 'index.json');
  let sprites = new Map();
  return {
    name,
    apply: (_, env) => env.command === 'serve' && ['guest-review', 'development'].includes(env.mode),
    config() {
      if (!existsSync(index)) return;
      // 영업 도중 한 장만 빠져도 로딩이 멈출 수 있어 시작할 때 묶음 단위로 검사한다.
      const checked = new Map();
      try {
        const { files } = JSON.parse(readFileSync(index, 'utf8'));
        for (const url of new Set(urls())) {
          const file = url.split('/').at(-1);
          const bytes = readFileSync(resolve(folder, 'sprites', file));
          if (createHash('sha256').update(bytes).digest('hex') !== files?.[file]?.sha256) {
            throw new Error(file + ' 해시 불일치');
          }
          checked.set('/' + file, bytes);
        }
      } catch (err) {
        console.warn(name + ' 미적용', err.message);
        return;
      }
      sprites = checked;
      return { define: { [flag]: true } };
    },
    configureServer(server) {
      server.middlewares.use('/' + name, (req, res, next) => {
        const sprite = sprites.get(req.url.split('?')[0]);
        if (!sprite) return next();
        res.setHeader('Content-Type', 'image/png');
        res.end(sprite);
      });
    },
  };
}

export default defineConfig({
  root: sourceRoot,
  publicDir: resolve(import.meta.dirname, 'public'),
  // 공개 루트와 기존 /src/*.html·/public/assets/* 북마크를 함께 유지한다.
  plugins: [
    contentRuntimeFiles(), publicEntryAndLegacyPathCompatibility(), guestReview(),
    spriteReview('charcoal-review', process.env.YAKI_CHARCOAL_REVIEW_DIR
      ?? resolve(import.meta.dirname, '../../art-workspace/review/charcoal'), charcoalSprites, '__YAKI_PIXEL_SKEWERS__'),
    spriteReview('pantry-review', process.env.YAKI_PANTRY_REVIEW_DIR
      ?? resolve(import.meta.dirname, '../../art-workspace/review/pantry'), pantrySprites, '__YAKI_INGREDIENT_BINS__'),
  ],
  resolve: {
    alias: [{
      find: /^\/node_modules\//,
      replacement: `${resolve(import.meta.dirname, 'node_modules')}/`,
    }],
  },
  build: {
    target: 'esnext',
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    rollupOptions: { input: htmlEntries },
  },
});
