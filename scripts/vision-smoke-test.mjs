import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import vision from '@google-cloud/vision';

const fixturePath = new URL('./fixtures/vision-synthetic-card.png', import.meta.url);
const image = await readFile(fixturePath);
const maxImageBytes = 10 * 1024 * 1024;

if (image.length > maxImageBytes) {
  throw new Error('The synthetic fixture is larger than the local smoke-test limit.');
}

const client = new vision.ImageAnnotatorClient();
const startedAt = performance.now();

try {
  const [result] = await client.documentTextDetection({
    image: { content: image },
  });
  const elapsedMs = Math.round(performance.now() - startedAt);
  const extractedText = result.fullTextAnnotation?.text?.trim();

  console.log(`Vision DOCUMENT_TEXT_DETECTION completed in ${elapsedMs} ms.`);
  console.log('Synthetic fixture: scripts/fixtures/vision-synthetic-card.png');
  console.log(`Text detected: ${extractedText ? 'yes' : 'no'}`);

  if (extractedText) {
    console.log('\nExtracted synthetic text:\n');
    console.log(extractedText);
  } else {
    console.error('Vision returned no document text for the synthetic fixture.');
    process.exitCode = 1;
  }
} catch {
  console.error(
    'Vision request failed. Check that the Cloud Vision API is enabled, the selected project has billing enabled, and local ADC is configured with permission to call Vision.',
  );
  process.exitCode = 1;
} finally {
  await client.close();
}
