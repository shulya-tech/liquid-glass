import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(__dirname, 'src');
const distDir = path.join(__dirname, 'dist');

function getAllFiles(dir, baseDir = dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat && stat.isDirectory()) {
      results = results.concat(getAllFiles(fullPath, baseDir));
    } else if (file.endsWith('.ts') || file.endsWith('.js')) {
      results.push(path.relative(baseDir, fullPath));
    }
  }
  return results;
}

function minifyGlsl(glsl) {
  const lines = glsl
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => line.replace(/\/\/.*$/, '').trim())
    .filter(Boolean);

  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('#')) {
      out.push('\n' + line + '\n');
    } else {
      out.push(line.replace(/\s*([=+\-*/<>!&|,;(){}[\]])\s*/g, '$1'));
    }
  }
  return out.join(' ').replace(/\s*\n\s*/g, '\n').trim();
}

function transformProtectedSource(relPath, content) {
  const norm = relPath.replace(/\\/g, '/');
  if (norm === 'webgl/shaders.ts' || norm === 'webgl/shaders.js') {
    return content.replace(/`([\s\S]*?)`/g, (match, inner) => {
      if (inner.includes('gl_Position') || inner.includes('gl_FragColor')) {
        return '`' + minifyGlsl(inner) + '`';
      }
      return match;
    });
  }
  if (norm === 'tables.ts' || norm === 'tables.js') {
    return content.replace(/\/\*[\s\S]*?\*\//g, (c) => (c.includes('#__PURE__') ? c : '')).trimStart();
  }
  return content;
}

function rewriteRelativeSpecifiers(code, ext, isCjs) {
  if (isCjs) {
    return code.replace(/require\(\s*(['"])(\.[^'"]+)\1\s*\)/g, (_, q, spec) => {
      const clean = spec.replace(/\.(?:ts|js|mjs|cjs)$/, '');
      return `require(${q}${clean}${ext}${q})`;
    });
  }
  return code
    .replace(/(from\s+)(['"])(\.[^'"]+)\2/g, (_, prefix, q, spec) => {
      const clean = spec.replace(/\.(?:ts|js|mjs|cjs)$/, '');
      return `${prefix}${q}${clean}${ext}${q}`;
    })
    .replace(/(import\s*\(\s*)(['"])(\.[^'"]+)\2(\s*\))/g, (_, pre, q, spec, post) => {
      const clean = spec.replace(/\.(?:ts|js|mjs|cjs)$/, '');
      return `${pre}${q}${clean}${ext}${q}${post}`;
    })
    .replace(/(import\s+)(['"])(\.[^'"]+)\2/g, (_, pre, q, spec) => {
      const clean = spec.replace(/\.(?:ts|js|mjs|cjs)$/, '');
      return `${pre}${q}${clean}${ext}${q}`;
    });
}

if (fs.existsSync(distDir)) {
  fs.rmSync(distDir, { recursive: true, force: true });
}

const files = getAllFiles(srcDir);

for (const relPath of files) {
  const isTs = relPath.endsWith('.ts');
  const relPathNoExt = relPath.replace(/\.(?:ts|js)$/, '');
  const rawContent = transformProtectedSource(
    relPath,
    fs.readFileSync(path.join(srcDir, relPath), 'utf8')
  );

  const loader = isTs ? 'ts' : 'js';
  const esmRes = esbuild.transformSync(rawContent, {
    loader,
    format: 'esm',
    target: 'es2020'
  });
  const esmContent = rewriteRelativeSpecifiers(esmRes.code, '.mjs', false);
  const esmTarget = path.join(distDir, `${relPathNoExt}.mjs`);
  fs.mkdirSync(path.dirname(esmTarget), { recursive: true });
  fs.writeFileSync(esmTarget, esmContent);

  const cjsRes = esbuild.transformSync(rawContent, {
    loader,
    format: 'cjs',
    target: 'es2020'
  });
  const cjsContent = rewriteRelativeSpecifiers(cjsRes.code, '.cjs', true);
  const cjsTarget = path.join(distDir, `${relPathNoExt}.cjs`);
  fs.mkdirSync(path.dirname(cjsTarget), { recursive: true });
  fs.writeFileSync(cjsTarget, cjsContent);
}

const hasAnyJs = files.some((f) => f.endsWith('.js'));
if (!hasAnyJs && fs.existsSync(path.join(__dirname, 'tsconfig.json'))) {
  execSync('npx tsc', { stdio: 'inherit', cwd: __dirname });
}

console.log(`Successfully built ${files.length} modules into dist/ (ESM .mjs and CJS .cjs)`);
