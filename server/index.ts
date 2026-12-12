// Local server: `npm start` / `npm run dev:api`. On Vercel the same app runs as a function (see scripts/build-vercel.mjs).
import app, { providerInfo } from './app';

const port = Number(process.env.PORT) || 8787;
app.listen(port, () => {
  const p = providerInfo();
  console.log(`HaqAI API on http://localhost:${port}  |  AI: ${p ? `${p.name} (${p.model})` : 'NOT CONFIGURED — rule-based fallback active'}`);
});
