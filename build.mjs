import {
  cpSync,
  existsSync,
  readFileSync,
  readdirSync,
  mkdirSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
const sources = [
  "index.html",
  "app.js",
  "components",
  "domain",
  "styles",
  "data",
  "services",
  "utils",
  "assets",
];
for (const file of readFileSync("index.html", "utf8").matchAll(
  /(?:src|href)="([^":#?]+)"/g,
)) {
  if (!existsSync(file[1])) throw Error("Recurso ausente " + file[1]);
}
mkdirSync("dist", { recursive: true });
for (const path of sources) {
  const files = path.endsWith(".js")
    ? [path]
    : path.includes(".")
      ? []
      : readdirSync(path).map((name) => path + "/" + name);
  for (const file of files.filter((f) => f.endsWith(".js")))
    execFileSync(process.execPath, ["--check", file]);
  cpSync(path, "dist/" + path, { recursive: true });
}
