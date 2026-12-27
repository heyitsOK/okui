import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const registry = JSON.parse(readFileSync("registry.json", "utf8"));
mkdirSync("dist/r", { recursive: true });
writeFileSync("dist/r/registry.json", JSON.stringify(registry));
for (const item of registry.items) {
  const files = item.files.map((file) => ({
    ...file,
    content: readFileSync(file.path, "utf8"),
  }));
  writeFileSync(
    "dist/r/" + item.name + ".json",
    JSON.stringify({
      $schema: "https://ui.shadcn.com/schema/registry-item.json",
      ...item,
      files,
    }),
  );
}
