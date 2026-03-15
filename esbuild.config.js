#!/usr/bin/env node
const esbuild = require("esbuild");
const path = require("path");

const isWatch = process.argv.includes("--watch");

const buildOptions = {
  entryPoints: [path.join(__dirname, "src/index.ts")],
  bundle: true,
  platform: "node",
  target: "node18",
  outfile: path.join(__dirname, "dist/index.js"),
  format: "cjs",
  sourcemap: true,
  minify: false,
  external: [],
  banner: {
    js: "#!/usr/bin/env node",
  },
  define: {
    "process.env.NODE_ENV": '"production"',
  },
};

if (isWatch) {
  esbuild
    .context(buildOptions)
    .then((ctx) => {
      ctx.watch();
      console.log("Watching for changes...");
    })
    .catch(() => process.exit(1));
} else {
  esbuild
    .build(buildOptions)
    .then(() => {
      console.log("Build complete: dist/index.js");
    })
    .catch(() => process.exit(1));
}
