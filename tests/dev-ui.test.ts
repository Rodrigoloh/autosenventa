import assert from "node:assert/strict";
import { test } from "node:test";
import { isDevUiEnabled } from "../src/lib/dev-ui";

test("/dev/ui se abre en desarrollo local", () => {
  assert.equal(isDevUiEnabled({ NODE_ENV: "development" }), true);
});

test("/dev/ui responde 404 en builds sin la variable", () => {
  assert.equal(isDevUiEnabled({ NODE_ENV: "production" }), false);
  assert.equal(isDevUiEnabled({ NODE_ENV: "production", VERCEL_ENV: "preview" }), false);
  assert.equal(isDevUiEnabled({ NODE_ENV: "production", VERCEL_ENV: "preview", DRVN_ENABLE_DEV_UI: "1" }), false);
  assert.equal(isDevUiEnabled({ NODE_ENV: "production", VERCEL_ENV: "preview", DRVN_ENABLE_DEV_UI: "false" }), false);
});

test("/dev/ui se abre en Preview solo con DRVN_ENABLE_DEV_UI=true", () => {
  assert.equal(isDevUiEnabled({ NODE_ENV: "production", VERCEL_ENV: "preview", DRVN_ENABLE_DEV_UI: "true" }), true);
});

test("/dev/ui nunca se abre en Production, aunque exista la variable", () => {
  assert.equal(isDevUiEnabled({ NODE_ENV: "production", VERCEL_ENV: "production", DRVN_ENABLE_DEV_UI: "true" }), false);
  assert.equal(isDevUiEnabled({ NODE_ENV: "development", VERCEL_ENV: "production" }), false);
});
