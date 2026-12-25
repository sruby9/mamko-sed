import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Vygeneruje sw.js se seznamem všech souborů, aby hra běžela i bez signálu. */
function serviceWorker(): Plugin {
  return {
    name: 'service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const pub = readdirSync('public');
      const files = ['./', ...pub, ...Object.keys(bundle).filter((f) => f !== 'index.html' && !f.endsWith('.woff'))];
      // Verze závisí na obsahu, takže každé nasazení se samo projeví.
      const hash = createHash('sha256').update(JSON.stringify(files));
      for (const f of pub) hash.update(readFileSync(`public/${f}`));
      const html = bundle['index.html'];
      if (html?.type === 'asset') hash.update(html.source);
      const source = readFileSync('src/sw.template.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 10))
        .replace('__FILES__', JSON.stringify(files));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  // Relativní cesty: hra pak funguje i v podsložce (GitHub Pages).
  base: './',
  build: { target: 'es2022' },
  plugins: [serviceWorker()],
});
