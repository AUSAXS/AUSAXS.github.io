// Runs the Python examples of run-python.js in Pyodide, off the main thread so the page stays responsive.
//
// pyAUSAXS is installed from PyPI with micropip, which picks the Pyodide wheel (platform tag pyemscripten_*_wasm32).
// The Pyodide version must match the ABI of that wheel: Pyodide 314.x is pyemscripten_2026_0. When pyAUSAXS moves to
// a new ABI (ABI in its .github/workflows/build-pyodide-wheel.yml), move the version here and in
// tests/examples/package.json with it. Until then, micropip keeps installing the newest wheel built for this ABI.
//
// Messages in:  {id, code, page, chain, fresh, setup}, run one block in the namespace of a chain of blocks of page, a
//               new one if fresh, which first runs the code setup (see run_python.py).
//               The playground (playground.js) adds keepSettings, to keep the settings of the blocks before it in the
//               namespace, as in a notebook, and playground: true, to run in the playground folder (see below).
//               While Python runs, the page changes the playground folder through it, as it keeps the folder in memory:
//               {id, op: "list"}: only list the files of the playground folder.
//               {id, op: "write", name, data}, {id, op: "remove", name}: write the bytes data to the file name of the
//               playground folder, or remove it. {id, op: "clear"}: remove everything there.
//               {id, op: "read", name}: the bytes of a file of the playground folder, to download it.
//               {id, op: "complete", code, line, column, page, chain}: the completions at a position of code, for the
//               editor of the playground, from jedi, which is loaded the first time (see complete in run_python.py).
// Messages out: {id, type: "status", text}, {id, type: "stdout" | "stderr", text} for each line printed,
//               {id, type: "done", error, figures}, with error null or a traceback, and figures data: URLs, of PNG images or
//               of animated GIFs. A run in the playground folder and the file operations also give the files of the
//               folder, files: [{name, size, example}], and whether it is kept, persistent; "read" gives data instead,
//               and "complete" completions: [{name, type, prefix, signature, doc}].
//
// The playground folder is the working directory of the playground: home/playground, in memory. Its files are kept in
// the IndexedDB of the site by playground-files.js, which the page reads while Python is not running: they are copied
// into the folder by the first message of the playground, and the files created, changed or removed there are written
// back after every run and file operation (see saveFolder). The example files are written into the folder whenever
// they are missing. Without IndexedDB, the folder is only kept in memory, and persistent is false.
//
// The first run downloads some 25 MB (Pyodide, numpy, matplotlib, pyAUSAXS), which can take a minute. Those files never
// change at their URL, so they are kept in the Cache Storage of the site (see cachedFetch) rather than left to the HTTP
// cache, which may drop large files. That shows whether Python has been set up before, and while it downloads, the
// status counts the megabytes so far.

const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";
const WHEELS = "https://files.pythonhosted.org/"; // pyAUSAXS from PyPI; its index on pypi.org is not cached
const CACHE = `ausaxs-python ${PYODIDE}`; // a new Pyodide version starts a new cache, and the old one is deleted

// the structure and data files the examples read, written to the working directory; the playground folder only gets
// EXAMPLES. The helper and the data are fetched with the version of this script (see hooks/asset_version.py), so a
// new deploy is not mixed with old files.
const versioned = (path) => Object.assign(new URL(path, import.meta.url), { search: new URL(import.meta.url).search });
const EXAMPLES = ["2epe.pdb", "2epe.dat", "Ag_crystal.cif", "LAR1-2-full.pdb", "LAR1-2-full.dat"]; // the same as EXAMPLES of playground-files.js
const FILES = [...EXAMPLES, "1LE1-md.pdb", "1LE1-md.npy"]; // also the trajectory of the MD trajectories page, kept out of the playground
// large files, fetched only for a block whose code names them, so other pages do not download them
const ON_DEMAND = ["4f5s.pdb", "SASDWB3.dat", "SASDJG5_single.pdb", "SASDJG5.dat"]; // the SANS and rigid-body examples
const DATA = "../assets/examples/";
const HELPER = versioned("run_python.py");
let fileStore = null; // promise of playground-files.js, imported the first time the playground needs it
const store = () => fileStore ??= import(versioned("playground-files.js"));

let current = null; // id of the running block, which printed output belongs to
let quiet = false;   // drop the output of the setup, such as micropip's "Loaded numpy"
let runtime = null; // promise of {pyodide, run}
let queue = Promise.resolve();

const post = (id, type, fields) => self.postMessage({ id, type, ...fields });
const print = (type) => (text) => quiet || post(current, type, { text });

// The files of PYODIDE and WHEELS are served from the cache, or downloaded and cached. Pyodide and micropip both use the
// global fetch, so replacing it covers them. Without Cache Storage (an insecure context, some private windows) it is
// the plain fetch.
const network = self.fetch.bind(self);
let cache = null; // promise of the Cache, or of null without one
const wheelsUsed = new Set(); // the pyAUSAXS wheels this setup fetched; the others are older releases
let step = null; // the step of the setup in progress, {downloading, bytes}, whose downloads the status counts

const openCache = () => cache ??= (async () => {
    try {
        for (const name of await caches.keys()) if (name.startsWith("ausaxs-python ") && name !== CACHE) await caches.delete(name);
        return await caches.open(CACHE);
    } catch {
        return null;
    }
})();

async function cachedFetch(resource, options) {
    const url = String(resource instanceof Request ? resource.url : resource);
    const method = options?.method ?? (resource instanceof Request ? resource.method : "GET");
    if (method !== "GET" || !(url.startsWith(PYODIDE) || url.startsWith(WHEELS))) return network(resource, options);
    if (url.startsWith(WHEELS)) wheelsUsed.add(url);
    const store = await openCache();
    const hit = await store?.match(url).catch(() => undefined);
    if (hit) return hit;
    const response = await network(resource, options);
    if (store && response.ok) {
        store.put(url, response.clone()).catch(() => {});
        countDownload(response.clone());
    }
    return response;
}
self.fetch = cachedFetch;

async function countDownload(response) {
    const counting = step;
    const reader = response.body.getReader();
    try {
        for (let chunk; !(chunk = await reader.read()).done;) {
            if (!counting || step !== counting) continue;
            const before = (counting.bytes / 1e6).toFixed(1);
            counting.bytes += chunk.value.length;
            const after = (counting.bytes / 1e6).toFixed(1);
            if (after !== before) post(current, "status", { text: `${counting.downloading} (only the first time): ${after} MB…` });
        }
    } catch {
        // the download failed; whoever fetched it reports that
    }
}

// Report a step of the setup: text while it runs from the cache, downloading once it downloads.
function startStep(text, downloading) {
    step = { downloading, bytes: 0 };
    post(current, "status", { text });
}

async function start() {
    const store = await openCache();
    const cached = !store || !!(await store.match(`${PYODIDE}pyodide.asm.wasm`).catch(() => undefined));
    startStep(cached ? "Starting Python…" : "Downloading Python (only the first time)…", "Downloading Python");
    const { loadPyodide } = await import(`${PYODIDE}pyodide.mjs`); // after self.fetch is replaced
    const pyodide = await loadPyodide({ stdout: print("stdout"), stderr: print("stderr") });

    startStep("Loading pyAUSAXS…", "Downloading pyAUSAXS");
    quiet = true;
    await pyodide.loadPackage("micropip", { messageCallback: () => {} });
    await pyodide.runPythonAsync("import micropip\nawait micropip.install('pyausaxs')");
    // keep only the pyAUSAXS release just installed
    if (store) for (const request of await store.keys()) {
        if (request.url.startsWith(WHEELS) && !wheelsUsed.has(request.url)) await store.delete(request).catch(() => {});
    }

    const fetchBytes = async (url) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`could not fetch ${url}: ${response.status}`);
        return new Uint8Array(await response.arrayBuffer());
    };
    const home = pyodide.runPython("import os; os.getcwd()");
    for (const name of FILES) pyodide.FS.writeFile(`${home}/${name}`, await fetchBytes(versioned(DATA + name)));

    const helper = pyodide.globals.get("dict")();
    pyodide.runPython(new TextDecoder().decode(await fetchBytes(HELPER)), { globals: helper });
    quiet = false;
    step = null;
    return { pyodide, run: helper.get("run"), complete: helper.get("complete"), home, fetchBytes };
}

// Write the ON_DEMAND files that code names, and that are not written yet, to the working directory.
async function fetchNamed(python, code) {
    const { pyodide, home, fetchBytes } = python;
    for (const name of ON_DEMAND) {
        const path = `${home}/${name}`;
        if (!code.includes(name) || pyodide.FS.analyzePath(path).exists) continue;
        startStep(`Loading ${name}…`, `Downloading ${name}`);
        pyodide.FS.writeFile(path, await fetchBytes(versioned(DATA + name)));
    }
}

// The files of a folder, without its folders.
function listFiles(pyodide, dir) {
    return pyodide.FS.readdir(dir)
        .map((name) => ({ name, stat: pyodide.FS.stat(`${dir}/${name}`) }))
        .filter(({ stat }) => pyodide.FS.isFile(stat.mode))
        .map(({ name, stat }) => ({ name, size: stat.size, example: EXAMPLES.includes(name) }))
        .sort((a, b) => a.name.localeCompare(b.name));
}

const modified = (FS, path) => FS.stat(path).mtime.getTime();

// The playground folder (see the top), filled from the store once per worker, with the example files that are missing.
// python.saved holds the modification time of every file as the store has it, or as it was written here for an
// example file, so saveFolder can tell what changed.
async function openFolder(python) {
    const { pyodide: { FS }, home } = python;
    if (!python.folder) {
        const dir = `${home}/playground`;
        FS.mkdirTree(dir);
        python.saved = new Map();
        try {
            for (const file of await (await store()).readAll()) {
                FS.writeFile(`${dir}/${file.name}`, file.data);
                python.saved.set(file.name, modified(FS, `${dir}/${file.name}`));
            }
            python.persistent = true;
        } catch (e) {
            console.warn("The playground folder cannot be kept in this browser:", e);
            python.persistent = false;
        }
        python.folder = dir;
    }
    for (const name of EXAMPLES) {
        const path = `${python.folder}/${name}`;
        if (!FS.analyzePath(path).exists) {
            FS.writeFile(path, FS.readFile(`${home}/${name}`));
            python.saved.set(name, modified(FS, path));
        }
    }
    return python.folder;
}

// Write the files created or changed in the playground folder since they were last saved to the store, and remove the
// ones that are gone from it. An example file is only stored once changed.
async function saveFolder(python) {
    if (!python.persistent) return;
    const { pyodide: { FS }, folder, saved } = python;
    try {
        const files = await store();
        const present = new Set();
        for (const { name } of listFiles(python.pyodide, folder)) {
            present.add(name);
            const time = modified(FS, `${folder}/${name}`);
            if (saved.get(name) === time) continue;
            await files.write(name, FS.readFile(`${folder}/${name}`), time);
            saved.set(name, time);
        }
        for (const name of [...saved.keys()]) {
            if (present.has(name)) continue;
            await files.remove(name);
            saved.delete(name);
        }
    } catch (e) {
        console.warn("The playground folder could not be saved:", e);
    }
}

// The files of the playground folder, without its folders, and whether they are kept.
const folderState = (python) => ({ files: listFiles(python.pyodide, python.folder), persistent: python.persistent });

function removeTree(FS, dir) {
    for (const name of FS.readdir(dir)) {
        if (name === "." || name === "..") continue;
        const path = `${dir}/${name}`;
        if (FS.isDir(FS.lstat(path).mode)) {
            removeTree(FS, path);
            FS.rmdir(path);
        } else FS.unlink(path);
    }
}

// The completions at a position of code, from jedi (about 1.6 MB, loaded the first time, quietly).
async function completeCode(python, { id, code, line, column, page, chain }) {
    python.jedi ??= python.pyodide.loadPackage("jedi", { messageCallback: () => {} })
        .catch((e) => { python.jedi = null; throw e; }); // tried again next time
    await python.jedi;
    const cwd = await openFolder(python);
    const result = python.complete(code, line, column, page, chain, cwd);
    const completions = result.toJs({ dict_converter: Object.fromEntries });
    result.destroy();
    post(id, "done", { error: null, completions });
}

// A file operation of the playground, on a file name of its folder: its name only, no path.
async function fileOperation(python, { id, op, name, data }) {
    const { FS } = python.pyodide;
    const dir = await openFolder(python);
    if (["read", "write", "remove"].includes(op)) (await store()).checkName(name);
    const path = `${dir}/${name}`;
    if (op === "read") return post(id, "done", { error: null, data: FS.readFile(path) });
    if (op === "write") FS.writeFile(path, data);
    else if (op === "remove") FS.unlink(path);
    else if (op === "clear") {
        removeTree(FS, dir);
        await saveFolder(python); // removes them from the store
        await openFolder(python); // the example files again
    } else if (op !== "list") throw new Error(`unknown operation: ${op}`);
    if (op !== "list") await saveFolder(python);
    post(id, "done", { error: null, ...folderState(python) });
}

async function handle(message) {
    const { id, op, code, page, chain, fresh, setup, keepSettings, playground } = message;
    current = id;
    try {
        runtime ??= start();
        const python = await runtime.catch((e) => { runtime = null; quiet = false; throw e; });
        if (op === "complete") return await completeCode(python, message);
        if (op) return fileOperation(python, message);
        const { pyodide, run } = python;
        const cwd = playground ? await openFolder(python) : null;
        await pyodide.loadPackagesFromImports(`${setup}\n${code}`, {
            messageCallback: (text) => {
                if (!text.startsWith("Loading ")) return;
                const names = text.slice(8).split(", ");
                startStep(`${text}…`, `Downloading ${names.length > 3 ? `${names.length} packages` : names.join(", ")}`);
            },
        });
        await fetchNamed(python, `${setup}\n${code}`);
        step = null;
        post(id, "status", { text: "Running…" });
        const result = await run(code, page, chain, fresh, setup, !!keepSettings, cwd);
        const { error, figures } = result.toJs({ dict_converter: Object.fromEntries });
        result.destroy();
        if (playground) await saveFolder(python); // the files the code wrote
        post(id, "done", { error, figures, ...(playground ? folderState(python) : {}) });
    } catch (e) {
        post(id, "done", { error: String(e?.message ?? e), figures: [], files: null });
    }
}

self.onmessage = ({ data }) => { queue = queue.then(() => handle(data)); };
