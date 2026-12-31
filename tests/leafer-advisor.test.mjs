import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const article = readFileSync(new URL("../sections/main-article.liquid", import.meta.url), "utf8");
const theme = readFileSync(new URL("../layout/theme.liquid", import.meta.url), "utf8");
const js = readFileSync(new URL("../assets/leaf-leafer-advisor.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../assets/leaf-leafer-advisor.css", import.meta.url), "utf8");

test("article pages load the advisor assets only when the embed is present", () => {
  assert.match(article, /section\.leafer-advisor/);
  assert.match(article, /leaf-leafer-advisor\.js/);
  assert.match(article, /leaf-leafer-advisor\.css/);
  assert.doesNotMatch(theme, /leaf-leafer-advisor\.js/);
});

test("compiled advisor assets stay production-safe and progressive", () => {
  assert.doesNotMatch(js, /sourceMappingURL=/);
  assert.match(js, /leafer-advisor/);
  assert.match(js, /data-advisor-fallback/);
  assert.match(js, /data-advisor-config/);
  assert.match(css, /\.leafer-advisor/);
  assert.match(js, /Wähle einfach|W\\xE4hle einfach/);
});
