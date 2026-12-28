import { build } from 'esbuild';

// lo script di contenuto viene eseguito su ogni pagina visitata: deve restare piccolo
test('lo script di contenuto pesa meno di 60 KB', async () => {
  const r = await build({
    entryPoints: ['packages/extension/src/content/index.ts'],
    bundle: true, loader: { '.png': 'dataurl' },
    write: false,
    define: { __APP_ORIGIN__: '""', __API_URL__: '""', __LISTA_PROVA__: '[]' },
  });
  expect(r.outputFiles[0]!.contents.byteLength).toBeLessThan(60_000);
});
