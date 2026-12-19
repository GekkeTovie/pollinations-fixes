import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Chip, Surface } from "@pollinations/ui";
import { AuthInfoCard } from "@pollinations/ui/auth";
import * as uiHooks from "@pollinations/ui/hooks";
import { Markdown } from "@pollinations/ui/markdown";
import { PaidChip } from "@pollinations/ui/wallet";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { act, create } from "react-test-renderer";

test("built subpaths reuse the root components", async () => {
    const previousActEnvironment = globalThis.IS_REACT_ACT_ENVIRONMENT;
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    let renderer;
    try {
        await act(async () => {
            renderer = create(
                createElement(
                    AuthInfoCard,
                    null,
                    createElement(PaidChip, null, "Paid"),
                ),
            );
        });
        assert.equal(renderer.root.findByType(Surface).type, Surface);
        assert.equal(renderer.root.findByType(Chip).type, Chip);
    } finally {
        await act(async () => renderer?.unmount());
        globalThis.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
    }
});

test("the built Markdown entry renders with its ESM dependencies", () => {
    const html = renderToStaticMarkup(
        createElement(Markdown, null, "**Hello** [docs](https://example.test)"),
    );
    assert.match(html, /<strong[^>]*>Hello<\/strong>/);
    assert.match(html, /href="https:\/\/example\.test"/);
});

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const uiSrc = resolve(repoRoot, "packages/ui/src");
const hooksDist = resolve(repoRoot, "packages/ui/dist/hooks/index.js");

function resolveSourceFile(id) {
    for (const candidate of [
        id,
        `${id}.ts`,
        `${id}.tsx`,
        resolve(id, "index.ts"),
    ]) {
        if (existsSync(candidate) && statSync(candidate).isFile())
            return candidate;
    }
    return null;
}

/** Relative imports reachable from the hook sources, with no component files. */
function hookSourceImports(entries) {
    const seen = new Set();
    const stack = entries.map((entry) =>
        resolveSourceFile(resolve(uiSrc, entry)),
    );
    const allowed = [
        resolve(uiSrc, "hooks") + sep,
        resolve(uiSrc, "lib") + sep,
        resolve(repoRoot, "shared") + sep,
    ];
    while (stack.length) {
        const file = stack.pop();
        if (!file || seen.has(file)) continue;
        seen.add(file);
        // Type-only imports/re-exports load no code at runtime.
        const source = readFileSync(file, "utf8").replace(
            /^(?:import|export)\s+type\b[\s\S]*?from\s*["'][^"']+["'];?/gm,
            "",
        );
        for (const match of source.matchAll(
            /(?:from|import)\s+["'](\.[^"']+)["']/g,
        )) {
            const target = resolveSourceFile(resolve(dirname(file), match[1]));
            assert.ok(target, `Unresolved import ${match[1]} in ${file}`);
            assert.ok(
                allowed.some((root) => target.startsWith(root)),
                `Hook source reaches outside hooks/lib: ${relative(repoRoot, target)}`,
            );
            stack.push(target);
        }
    }
    return seen;
}

/** Every built chunk reachable from an entry through static or dynamic imports. */
function builtImportGraph(entry) {
    const seen = new Set();
    const stack = [entry];
    while (stack.length) {
        const file = stack.pop();
        if (!file || seen.has(file) || !existsSync(file)) continue;
        seen.add(file);
        const source = readFileSync(file, "utf8");
        const specifiers = [
            ...source.matchAll(/(?:from|import)\s+["']([^"']+)["']/g),
            ...source.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g),
        ].map((match) => match[1]);
        for (const specifier of specifiers) {
            if (!specifier.startsWith(".")) continue;
            const target = resolve(dirname(file), specifier);
            if (existsSync(target) && statSync(target).isFile())
                stack.push(target);
        }
    }
    return seen;
}

test("hook sources never import components, Ark UI or react-markdown", () => {
    const files = hookSourceImports(["hooks/index.ts", "hooks/sdk.ts"]);
    assert.ok(files.size > 5);
    for (const file of files) {
        const source = readFileSync(file, "utf8");
        assert.doesNotMatch(
            source,
            /from\s+["'](?:@ark-ui\/react|react-markdown|remark-|rehype-)/,
            `Hook source imports UI rendering packages: ${relative(repoRoot, file)}`,
        );
    }
});

test("the built hooks entry loads no components, Ark UI or react-markdown", () => {
    assert.equal(typeof uiHooks.useColorMode, "function");
    assert.equal(typeof uiHooks.useAppUserAccount, "undefined");
    assert.equal(typeof uiHooks.useOnline, "function");
    const chunks = builtImportGraph(hooksDist);
    assert.ok(chunks.size > 0);
    for (const chunk of chunks) {
        const source = readFileSync(chunk, "utf8");
        assert.doesNotMatch(
            source,
            /@ark-ui\/react|react-markdown|remark-gfm|rehype-slug|@pollinations\/sdk/,
            `Hooks entry reaches a forbidden import in ${relative(repoRoot, chunk)}`,
        );
    }
});
