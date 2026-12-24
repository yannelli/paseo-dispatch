import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import ts from "typescript";

export const load = createRequire(import.meta.url);
load.extensions[".ts"] = (module, path) => {
  const { outputText } = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  module._compile(outputText, path);
};
