# Benchmarks

Build the library first (`npm ci && npm run build` in the root), then `npm install` here.

- `npm run size`: bundle size, React excluded
- `npm run stream`: streams an answer token by token. `CHARS=20000 RUNS=1 ONLY=npm-diff,prototype` changes the run
- `npm run memory`: a chat of ten answers, about three minutes
- `npm run bugs`: reproduces the known bugs in 1.0.40

`prototype.jsx` is a proof for measuring, not library code.
