import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (path) => readFileSync(path, "utf8");
const registry = JSON.parse(read("dist/r/registry.json"));
assert.equal(
  new Set(registry.items.map((i) => i.name)).size,
  registry.items.length,
);
for (const item of registry.items) {
  const built = JSON.parse(read("dist/r/" + item.name + ".json"));
  assert.equal(built.type, "registry:ui");
  for (const file of built.files) assert.equal(file.content, read(file.path));
}
console.log("Verified registry source files");
