# Benchmarks

Build the library first (`npm ci && npm run build` in the root), then `npm install` here.

- `npm run size`: bundle size, React excluded
- `npm run stream`: streams an answer token by token. `CHARS=20000 RUNS=1 ONLY=npm-diff,next` changes the run
- `npm run memory`: a chat of ten answers, about three minutes
- `npm run bugs`: reproduces the known bugs in 1.0.40
- `npm run check`: the limits that CI holds
- `npm run compare`: 1.0.40 and 2.0 side by side at http://localhost:5180

`npm-*` is 1.0.40 from npm. `next*` is the build in this repo.
