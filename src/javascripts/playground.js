// The AUSAXS playground: the Python notebook (playground/notebook.md), a notebook of code cells that run in the browser
// with Pyodide and pyAUSAXS, in the worker of run-python.js, which this script shares through window.ausaxsPython; and
// Online fitting (playground/fit.md), a form for the same, without code (see FitForm below).
//
// The cells share one Python namespace, and the settings carry over from cell to cell, as in Jupyter. "Run all" starts
// a fresh namespace, with the default settings, and runs every cell from the top. Running a single cell continues the
// namespace; if there is none yet (nothing has run since the page was opened, or since Stop ended Python), the cells
// above it run first, to rebuild it. The label of a cell shows the order in which the cells ran, [1], [2], ...
//
// The working directory is the playground folder, whose files are kept in the IndexedDB of the site (see
// folderOperation and playground-files.js), so the uploaded files and the files the code writes survive a reload. They
// never leave the browser. Python starts only with a run, or Ctrl+Space for completions: the files are listed, added,
// removed and downloaded without it. The cells are kept in localStorage; loading the first example starts the notebook
// over, and "Clear all" in the file list removes the visitor's files. The example files cannot be removed, as the
// examples need them (the worker puts them back whenever they are missing). The file list of the notebook shows only
// some of them, and removing one only hides it; a menu lists the others again (see exampleFiles). Online fitting always
// offers them all.
//
// The examples are the ```python {.playground} blocks of the page, which are hidden. A block starts an example, named
// by the comment on its first line, and the blocks ```python {.playground .continue} after it are its further cells.
// The first example is the starting one. tests/examples/run_examples.mjs runs them like the other examples.
//
// The editor is CodeMirror 6, served by the site: hooks/vendor_codemirror.py downloads the files of PACKAGES from
// jsDelivr at build time, into assets/external/cdn.jsdelivr.net/npm/, next to the files of the privacy plugin, so the
// page contacts no other server. Its packages import each other by name, and jsDelivr's +esm builds pin those imports
// to different versions of the same package, which breaks CodeMirror (it allows one copy of each). So the packages are
// loaded as they are published, with an import map that pins every one of them to a single version. To update
// CodeMirror, move these versions together, keeping the imports of every file in the map; the hook reads them from
// here. Without the editor, the code is edited in plain text areas.

(() => {
    // "name": "package@version/file", one per line, as the hook reads them
    const PACKAGES = {
        "@codemirror/state": "@codemirror/state@6.5.2/dist/index.js",
        "@codemirror/view": "@codemirror/view@6.38.6/dist/index.js",
        "@codemirror/language": "@codemirror/language@6.11.3/dist/index.js",
        "@codemirror/commands": "@codemirror/commands@6.9.0/dist/index.js",
        "@codemirror/autocomplete": "@codemirror/autocomplete@6.19.0/dist/index.js",
        "@codemirror/lang-python": "@codemirror/lang-python@6.2.1/dist/index.js",
        "@lezer/common": "@lezer/common@1.2.3/dist/index.js",
        "@lezer/highlight": "@lezer/highlight@1.2.1/dist/index.js",
        "@lezer/lr": "@lezer/lr@1.4.2/dist/index.js",
        "@lezer/python": "@lezer/python@1.1.18/dist/index.js",
        "@marijn/find-cluster-break": "@marijn/find-cluster-break@1.0.2/src/index.js",
        "crelt": "crelt@1.0.6/index.js",
        "style-mod": "style-mod@4.1.2/src/style-mod.js",
        "w3c-keyname": "w3c-keyname@2.2.8/index.js",
    };
    const VENDOR = new URL("../assets/external/cdn.jsdelivr.net/npm/", document.currentScript.src).href;
    const STORAGE = "ausaxs-playground-notebook";
    const SAVED = "ausaxs-playground-saved"; // the saved script, one, as {cells, time}

    // The import map of CodeMirror, added as this script runs, when the page is loaded. It has to be in place before
    // the page imports its first module: many browsers ignore an import map added after that, and the page does import
    // one, playground-files.js (see openStore), for instance when a fit runs. Added later, on the first editor, it came
    // too late after a fit followed by a switch to the notebook (instant navigation keeps the page, so no reload), and
    // the cells were plain text, without highlighting or completion. The map stays in the head across those switches.
    if (!document.querySelector("script[data-ausaxs-importmap]")) {
        const map = Object.fromEntries(Object.entries(PACKAGES).map(([name, path]) => [name, VENDOR + path]));
        const script = Object.assign(document.createElement("script"), { type: "importmap", textContent: JSON.stringify({ imports: map }) });
        script.dataset.ausaxsImportmap = "";
        document.head.append(script);
    }

    // CodeMirror, loaded once, the first time a cell needs it.
    let codemirror = null;
    const loadCodeMirror = () => codemirror ??= (async () => {
        const names = ["@codemirror/state", "@codemirror/view", "@codemirror/language", "@codemirror/commands", "@codemirror/autocomplete", "@codemirror/lang-python", "@lezer/highlight"];
        const [state, view, language, commands, autocomplete, python, highlight] = await Promise.all(names.map((name) => import(name)));
        return { ...state, ...view, ...language, ...commands, ...autocomplete, ...python, ...highlight };
    })();

    const element = (tag, props = {}, ...children) => {
        const e = Object.assign(document.createElement(tag), props);
        e.append(...children);
        return e;
    };

    const button = (className, textContent, title) => element("button", { type: "button", className, textContent, title });

    const iconButton = (className, label, onClick) => {
        const b = element("button", { type: "button", className, title: label });
        b.setAttribute("aria-label", label);
        b.addEventListener("click", onClick);
        return b;
    };

    // The code of the cells, [code], in localStorage.
    const storage = {
        get() {
            try {
                const cells = JSON.parse(localStorage.getItem(STORAGE))?.cells;
                return Array.isArray(cells) && cells.length && cells.every((c) => typeof c === "string") ? cells : null;
            } catch {
                return null;
            }
        },
        set(cells) { try { localStorage.setItem(STORAGE, JSON.stringify({ cells })); } catch { /* private window: not kept */ } },
        // whether the cells are kept: they are as written
        works() {
            try {
                const kept = JSON.parse(localStorage.getItem(STORAGE))?.cells;
                return Array.isArray(kept);
            } catch {
                return false;
            }
        },
    };

    // The saved script, {cells, time}, in localStorage: the cells that loading a script replaced, when they were not
    // an example or the saved script already (see Playground.keep), offered in the menu of scripts. The cells of the
    // notebook are kept anyway (see storage), so the save button only says so.
    const savedScript = {
        get() {
            try {
                const saved = JSON.parse(localStorage.getItem(SAVED));
                const ok = Array.isArray(saved?.cells) && saved.cells.length && saved.cells.every((c) => typeof c === "string");
                return ok ? { cells: saved.cells, time: Number(saved.time) || Date.now() } : null;
            } catch {
                return null;
            }
        },
        set(cells) {
            try {
                localStorage.setItem(SAVED, JSON.stringify({ cells, time: Date.now() }));
                return true;
            } catch {
                return false; // private window, or no room: not kept
            }
        },
    };

    // The cells of a script, as one string to compare, ignoring blank space around each cell.
    const scriptKey = (cells) => cells.map((code) => code.trim()).join("\n\0");

    // The example files listed in the notebook's file list: at first only those of 2epe, which most examples use, so
    // the others do not crowd it. The others are in the folder all the same, and the menu at the end of the list (see
    // renderFiles) lists them again; loading an example lists those it names. Kept in localStorage (or for this page
    // only, without it). The first version kept the hidden ones instead, under "ausaxs-playground-hidden", now removed.
    const SHOWN = "ausaxs-playground-examples";
    const DEFAULT_EXAMPLES = ["2epe.pdb", "2epe.dat"];
    const exampleFiles = {
        names: (() => {
            try {
                localStorage.removeItem("ausaxs-playground-hidden");
                const names = JSON.parse(localStorage.getItem(SHOWN));
                return new Set(Array.isArray(names) ? names.filter((n) => typeof n === "string") : DEFAULT_EXAMPLES);
            } catch {
                return new Set(DEFAULT_EXAMPLES);
            }
        })(),
        shown(name) { return this.names.has(name); },
        show(name) { if (!this.names.has(name)) { this.names.add(name); this.save(); } },
        hide(name) { if (this.names.delete(name)) this.save(); },
        save() {
            try {
                localStorage.setItem(SHOWN, JSON.stringify([...this.names]));
            } catch { /* private window: for this page only */ }
        },
    };
    const visible = (files) => files.filter((f) => !f.example || exampleFiles.shown(f.name));

    // The display settings of the notebook, for readability: the size of the code and its output, and its colours,
    // those of the site, high contrast, or without syntax colours. The stylesheet does the rest, from
    // --ausaxs-code-scale and data-colors on the notebook. Kept in localStorage.
    const DISPLAY = "ausaxs-playground-display";
    const SIZES = [["0.85", "Small"], ["1", "Normal"], ["1.2", "Large"], ["1.45", "Larger"], ["1.75", "Largest"]];
    const COLORS = [["site", "As the site"], ["high", "High contrast"], ["plain", "No syntax colours"]];
    const displaySettings = {
        get() {
            try {
                const saved = JSON.parse(localStorage.getItem(DISPLAY)) ?? {};
                return {
                    size: SIZES.some(([v]) => v === saved.size) ? saved.size : "1",
                    colors: COLORS.some(([v]) => v === saved.colors) ? saved.colors : "site",
                };
            } catch {
                return { size: "1", colors: "site" };
            }
        },
        set(settings) { try { localStorage.setItem(DISPLAY, JSON.stringify(settings)); } catch { /* not kept */ } },
        apply(root, { size, colors }) {
            root.style.setProperty("--ausaxs-code-scale", size);
            root.dataset.colors = colors;
        },
    };

    // Save data, bytes or a string, as a file name on the visitor's computer.
    function saveFile(name, data, type = "application/octet-stream") {
        const url = URL.createObjectURL(new Blob([data], { type }));
        const link = element("a", { href: url, download: name });
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
    }

    // The cells as one Python script, to run on one's own computer. "# %%" starts each cell, which VS Code, Spyder and
    // PyCharm run one at a time, as in a notebook.
    function script(cells) {
        const header = [
            `# pyAUSAXS code from the AUSAXS playground, ${location.origin}${location.pathname}`,
            "#",
            "# To run it on your own computer, install pyAUSAXS and matplotlib (pip install pyausaxs matplotlib), and run",
            "# it in the folder that holds the files it names. Those of the playground can be downloaded from its file list.",
            "# Each \"# %%\" starts a cell, which VS Code, Spyder and PyCharm can run one at a time, as in a notebook.",
        ];
        return `${header.join("\n")}\n\n${cells.map((code) => `# %%\n${code.trim()}\n`).join("\n")}`;
    }

    // The playground folder as the page sees it. Its files are kept in IndexedDB by playground-files.js, which the page
    // reads and changes itself while Python is not running, so listing, adding, removing and downloading files never
    // starts Python. While Python runs, the worker holds the folder in memory and writes it back to the store, so
    // files are then added, removed and cleared through it; the listings and downloads still come from the store. An
    // example file the store does not hold is fetched from the site. Without IndexedDB, everything goes through the
    // worker, which keeps the files in memory only. folderOperation({op, name, data}) gives {files, persistent}, the
    // files as [{name, size, example}] (size null for an example file not yet in the folder), or {data} for "read".
    const SCRIPT = new URL(document.currentScript.src);
    const versioned = (path) => Object.assign(new URL(path, SCRIPT), { search: SCRIPT.search }).href;
    let fileStore = null;
    const openStore = () => fileStore ??= import(versioned("playground-files.js"))
        .then(async (files) => { await files.open(); return files; })
        .catch((e) => { console.warn("The playground folder cannot be kept in this browser:", e); return null; });

    async function folderListing(files) {
        const stored = await files.list();
        const names = new Set(stored.map((f) => f.name));
        return [
            ...stored.map(({ name, size }) => ({ name, size, example: files.EXAMPLES.includes(name) })),
            ...files.EXAMPLES.filter((name) => !names.has(name)).map((name) => ({ name, size: null, example: true })),
        ].sort((a, b) => a.name.localeCompare(b.name));
    }

    async function folderOperation(message, onMessage = () => {}) {
        const python = window.ausaxsPython;
        const files = await openStore();
        const { op, name, data } = message;
        if (files && (!python.alive || op === "list" || op === "read")) {
            if (op === "read") {
                const stored = await files.read(name);
                if (stored) return { data: stored };
                if (!files.EXAMPLES.includes(name)) throw new Error("no such file");
                const response = await fetch(versioned(`../assets/examples/${name}`));
                if (!response.ok) throw new Error(`could not fetch ${name}`);
                return { data: new Uint8Array(await response.arrayBuffer()) };
            }
            if (op === "write") await files.write(name, data);
            else if (op === "remove") await files.remove(name);
            else if (op === "clear") await files.clear();
            return { files: await folderListing(files), persistent: true };
        }
        if (!files && !python.alive && op === "list") return { files: null, persistent: false }; // listed once Python runs
        const reply = await python.send(message, onMessage);
        if (reply.error) throw Object.assign(new Error(reply.error), { stopped: reply.stopped });
        return reply;
    }

    const formatSize = (bytes) => bytes < 1e3 ? `${bytes} B` : bytes < 1e6 ? `${(bytes / 1e3).toFixed(1)} kB` : `${(bytes / 1e6).toFixed(1)} MB`;

    // Colours and fonts of the site's own code blocks (Material's --md-code-* variables), so the editor follows the
    // light and dark scheme with them, and the display settings, which set those variables and --ausaxs-code-scale.
    function editorTheme(cm) {
        const color = (name) => `var(--md-code-hl-${name}-color)`;
        const style = cm.HighlightStyle.define([
            { tag: [cm.tags.keyword, cm.tags.self], color: color("keyword") },
            { tag: [cm.tags.string, cm.tags.special(cm.tags.string)], color: color("string") },
            { tag: [cm.tags.number, cm.tags.bool, cm.tags.null], color: color("number") },
            { tag: cm.tags.comment, color: color("comment") },
            { tag: [cm.tags.function(cm.tags.variableName), cm.tags.function(cm.tags.propertyName)], color: color("function") },
            { tag: [cm.tags.className, cm.tags.definition(cm.tags.className)], color: color("constant") },
            { tag: [cm.tags.operator, cm.tags.operatorKeyword], color: color("operator") },
            { tag: [cm.tags.punctuation, cm.tags.bracket], color: color("punctuation") },
        ]);
        const theme = cm.EditorView.theme({
            "&": { fontSize: "calc(0.85em * var(--ausaxs-code-scale, 1))", color: "var(--md-code-fg-color)", backgroundColor: "var(--md-code-bg-color)" },
            "&.cm-focused": { outline: "none" },
            ".cm-scroller": { fontFamily: "var(--md-code-font-family)", lineHeight: "1.6" },
            ".cm-content": { caretColor: "var(--md-code-fg-color)", padding: "0.5em 0" },
            ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--md-code-fg-color)" },
            ".cm-gutters": { color: "var(--md-default-fg-color--lighter)", backgroundColor: "var(--md-code-bg-color)", border: "none" },
            ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "transparent" },
            "&.cm-focused .cm-activeLine, &.cm-focused .cm-activeLineGutter": { backgroundColor: "var(--md-default-fg-color--lightest)" },
            "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
                { backgroundColor: "var(--ausaxs-gold-line)" },
            ".cm-matchingBracket": { backgroundColor: "var(--ausaxs-gold-line)", outline: "none" },
            // the completion popup and the docstring beside it
            ".cm-tooltip": { color: "var(--md-default-fg-color)", backgroundColor: "var(--md-default-bg-color)", border: "1px solid var(--ausaxs-code-border)", borderRadius: "0.2rem" },
            ".cm-tooltip.cm-tooltip-autocomplete > ul": { fontFamily: "var(--md-code-font-family)", maxHeight: "16em" },
            ".cm-tooltip.cm-tooltip-autocomplete > ul > li": { padding: "0.1em 0.6em 0.1em 0.3em" },
            ".cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]": { color: "var(--md-default-fg-color)", backgroundColor: "var(--ausaxs-gold-line)" },
            ".cm-completionDetail": { marginLeft: "0.8em", fontStyle: "normal", color: "var(--md-default-fg-color--light)" },
            ".cm-completionMatchedText": { textDecoration: "none", fontWeight: "700" },
            ".cm-tooltip.cm-completionInfo": { maxWidth: "32em", padding: "0.4em 0.7em", whiteSpace: "pre-wrap", fontFamily: "var(--md-code-font-family)", fontSize: "0.9em" },
        });
        return [theme, cm.syntaxHighlighting(style)];
    }

    // An editor in box: a plain text area at once, replaced by CodeMirror once it has loaded. Ctrl+Enter calls onRun,
    // Shift+Enter onRunNext, and complete(context) gives the completions (a CodeMirror completion source). onChange is
    // called on every change of the code, and onType(cursor) on those the visitor types, in CodeMirror only, as the text
    // area has no completion; cursor() gives the screen position of the cursor, {left, top, bottom}. Returns
    // {get, set, focus}.
    let warned = false;
    function createEditor(box, code, { onChange, onType, onRun, onRunNext, complete }) {
        const area = element("textarea", { className: "ausaxs-cell__textarea", value: code, spellcheck: false });
        area.setAttribute("aria-label", "Python code");
        const fit = () => { area.rows = Math.min(30, Math.max(3, area.value.split("\n").length)); };
        fit();
        area.addEventListener("input", () => { fit(); onChange(); });
        area.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                onRun();
            } else if (e.key === "Enter" && e.shiftKey) {
                e.preventDefault();
                onRunNext();
            } else if (e.key === "Tab" && !e.shiftKey) {
                e.preventDefault();
                area.setRangeText("    ", area.selectionStart, area.selectionEnd, "end");
            }
        });
        box.replaceChildren(area);
        const editor = { get: () => area.value, set: (text) => { area.value = text; fit(); }, focus: () => area.focus() };

        loadCodeMirror().then((cm) => {
            if (!area.isConnected) return; // the cell was removed, or the page left, meanwhile
            const focused = document.activeElement === area;
            const view = new cm.EditorView({
                parent: box,
                state: cm.EditorState.create({
                    doc: area.value,
                    extensions: [
                        cm.Prec.highest(cm.keymap.of([
                            { key: "Mod-Enter", run: () => { onRun(); return true; } },
                            { key: "Shift-Enter", run: () => { onRunNext(); return true; } },
                        ])),
                        cm.lineNumbers(),
                        cm.highlightActiveLineGutter(),
                        cm.highlightSpecialChars(),
                        cm.history(),
                        cm.drawSelection(),
                        cm.indentOnInput(),
                        cm.bracketMatching(),
                        cm.closeBrackets(),
                        // none in comments, where every word typed would bring up completions
                        cm.autocompletion({
                            override: [(context) => cm.syntaxTree(context.state).resolveInner(context.pos, -1).name === "Comment" ? null : complete(context)],
                            activateOnTypingDelay: 150,
                        }),
                        cm.highlightActiveLine(),
                        cm.keymap.of([...cm.closeBracketsKeymap, ...cm.defaultKeymap, ...cm.historyKeymap, cm.indentWithTab]),
                        cm.EditorView.lineWrapping,
                        cm.python(),
                        cm.indentUnit.of("    "),
                        editorTheme(cm),
                        cm.EditorView.contentAttributes.of({ "aria-label": "Python code" }),
                        cm.EditorView.updateListener.of((update) => {
                            if (!update.docChanged) return;
                            onChange();
                            if (update.transactions.some((tr) => tr.isUserEvent("input") || tr.isUserEvent("delete"))) {
                                onType(() => view.coordsAtPos(view.state.selection.main.head));
                            }
                        }),
                    ],
                }),
            });
            area.remove();
            if (focused) view.focus();
            editor.get = () => view.state.doc.toString();
            editor.set = (text) => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
            editor.focus = () => view.focus();
        }).catch((e) => {
            if (!warned) console.warn("The code editor could not be loaded, so the code is edited as plain text:", e);
            warned = true;
        });
        return editor;
    }

    // A code cell: a bar with its run button, its label and its actions, the editor, and its output.
    class Cell {
        constructor(notebook, code) {
            this.count = 0; // its number in the order of the runs of the namespace, 0 if it has not run in it
            this.runButton = iconButton("ausaxs-cell__run", "Run this cell (Ctrl+Enter; Shift+Enter runs it and moves to the next)", () => notebook.run(this));
            this.label = element("span", { className: "ausaxs-cell__label" });
            const bar = element("div", { className: "ausaxs-cell__bar" }, this.runButton, this.label, element("span", { className: "ausaxs-cell__spacer" }),
                iconButton("ausaxs-cell__action ausaxs-cell__up", "Move this cell up", () => notebook.move(this, -1)),
                iconButton("ausaxs-cell__action ausaxs-cell__down", "Move this cell down", () => notebook.move(this, 1)),
                iconButton("ausaxs-cell__action ausaxs-cell__add", "Add a cell below this one", () => notebook.add("", this)),
                iconButton("ausaxs-cell__action ausaxs-cell__delete", "Delete this cell", () => notebook.remove(this)));
            const box = element("div", { className: "ausaxs-cell__editor" });
            const output = element("div", { className: "ausaxs-cell__output", hidden: true });
            output.setAttribute("aria-live", "polite");
            this.output = new notebook.python.Output(output);
            this.element = element("section", { className: "ausaxs-cell" }, bar, box, output);
            this.element.setAttribute("aria-label", "Code cell");
            this.editor = createEditor(box, code, {
                onChange: () => notebook.save(),
                onType: (cursor) => notebook.showHint(box, cursor),
                onRun: () => notebook.run(this),
                onRunNext: () => notebook.run(this, true),
                complete: (context) => notebook.complete(this, context),
            });
        }

        get code() { return this.editor.get(); }

        // the label: a state such as "Running…", or else the number of its run
        setLabel(text) { this.label.textContent = text ?? (this.count ? `[${this.count}]` : ""); }
    }

    class Playground {
        constructor(root, examples) {
            this.root = root;
            this.python = window.ausaxsPython;
            this.page = this.python.newPage();
            this.examples = examples;
            this.cells = [];
            this.queue = Promise.resolve(); // the runs, one after the other
            this.epoch = 0;                 // counts the Stops; a run queued before a Stop does not run
            this.busy = 0;                  // the runs queued or running
            this.starting = false;          // whether Ctrl+Space is starting Python, for its completions
            this.namespace = -1;            // the generation of the worker whose namespace the cells continue
            this.counter = 0;               // the runs in that namespace
            this.listing = null;            // the files of the playground folder, as last listed (see folderOperation)
            this.persistent = true;         // whether the browser keeps them

            // Run all, which turns into Stop while anything runs (see updateButtons)
            this.runAllButton = button("ausaxs-run__button ausaxs-playground__run", "Run all", "");
            this.runAllButton.addEventListener("click", () => this.busy ? this.stop() : this.runAll());
            this.select = element("select", { className: "ausaxs-playground__select", title: "Replace the cells with your saved script, or with an example; the first example is the starting notebook" });
            this.select.setAttribute("aria-label", "Load a script");
            this.select.addEventListener("change", () => this.loadScript());
            this.renderSelect();
            this.status = element("span", { className: "ausaxs-playground__status" });
            this.status.setAttribute("aria-live", "polite");
            const scriptButton = iconButton("ausaxs-playground__button ausaxs-playground__icon ausaxs-playground__download", "Download the cells as a Python script, to run on your own computer", () => {
                saveFile("ausaxs_notebook.py", script(this.cells.map((cell) => cell.code)), "text/x-python");
                this.setStatus("Saved the cells as ausaxs_notebook.py");
            });
            // the cells are kept on every change (see storage), so saving only writes them now, and says so
            const saveButton = iconButton("ausaxs-playground__button ausaxs-playground__icon ausaxs-playground__save", "Save the script in this browser", () => {
                this.save(true);
                this.showToast(storage.works() ? "Script saved. It will be here when you come back to the site." : "This browser does not let the page keep the script: use the download button to keep a copy.");
            });
            this.toast = element("span", { className: "ausaxs-playground__toast", hidden: true });
            this.toast.setAttribute("role", "status");
            this.hint = null;       // the popup that completion needs Python, while it shows (see showHint)
            this.hinted = false;    // whether it showed, once a page view
            const bar = this.bar = element("div", { className: "ausaxs-playground__bar" },
                this.runAllButton, this.select, this.status,
                element("span", { className: "ausaxs-playground__end" }, saveButton, scriptButton, this.displayMenu(), this.toast));
            this.updateButtons();

            // the input of Add files, in the file list
            this.fileInput = element("input", { type: "file", multiple: true, hidden: true });
            this.fileInput.addEventListener("change", () => { this.upload(this.fileInput.files); this.fileInput.value = ""; });

            this.files = element("div", { className: "ausaxs-playground__files" });
            this.cellBox = element("div", { className: "ausaxs-playground__cells" });
            const addButton = button("ausaxs-playground__button ausaxs-playground__add", "Add cell", "Add a cell at the end");
            addButton.addEventListener("click", () => this.add(""));
            root.replaceChildren(bar, this.fileInput, this.files, this.cellBox, element("div", { className: "ausaxs-playground__add-row" }, addButton));
            current = this; // receives the files dropped on the window

            this.setCells(storage.get() ?? examples[0]?.cells ?? [""], false);
            const imported = takeImport();
            if (imported) {
                const question = "Replace the cells of your notebook with the code from Online fitting? Cancel adds the code below your cells instead.";
                if (!this.edited() || confirm(question)) {
                    this.keep();
                    this.setCells(imported);
                }
                else for (const code of imported) this.add(code);
                this.notice = "The code from Online fitting is loaded: press Run all to run it";
                this.setStatus(this.notice);
            }
            this.renderFiles();
            this.refreshFiles();
        }

        setStatus(text) { this.status.textContent = text; }

        // While Python is not running, completion is off (see complete). The first time the visitor types in a cell, a
        // popup below the line they edit says so, in the editor box of the cell, which fades after a few seconds; once
        // a page view, and not once Python runs.
        showHint(box, cursor) {
            if (this.hinted || this.python.alive) return;
            const at = cursor();
            if (!at) return;
            this.hinted = true;
            const hint = this.hint = element("p", { className: "ausaxs-playground__hint" },
                "Python is not running. Run a cell or press ", element("kbd", { textContent: "Ctrl" }), "+", element("kbd", { textContent: "Space" }),
                " to enable code completion.");
            hint.setAttribute("role", "status");
            box.append(hint);
            const area = box.getBoundingClientRect();
            hint.style.top = `${at.bottom - area.top + 4}px`;
            hint.style.left = `${Math.max(0, Math.min(at.left - area.left - 12, area.width - hint.offsetWidth))}px`;
            this.hintTimer = setTimeout(() => this.hideHint(), 5000);
        }

        // Fade the popup out, and then remove it.
        hideHint() {
            const hint = this.hint;
            if (!hint) return;
            this.hint = null;
            clearTimeout(this.hintTimer);
            hint.classList.add("ausaxs-playground__hint--gone");
            setTimeout(() => hint.remove(), 600);
        }

        // A message below the buttons at the end of the toolbar, which fades after a while.
        showToast(text) {
            clearTimeout(this.toastTimer);
            this.toast.textContent = text;
            this.toast.hidden = false;
            this.toast.classList.remove("ausaxs-playground__toast--gone");
            this.toastTimer = setTimeout(() => {
                this.toast.classList.add("ausaxs-playground__toast--gone");
                this.toastTimer = setTimeout(() => { this.toast.hidden = true; }, 600);
            }, 4000);
        }

        // The menu of scripts: the saved script, if any, and the examples.
        renderSelect() {
            const saved = savedScript.get();
            const when = saved && new Date(saved.time).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
            this.placeholder = element("option", { value: "", disabled: true, hidden: true }); // the label of the menu, not in its list
            this.select.replaceChildren(
                this.placeholder,
                saved ? element("optgroup", { label: "Your script" }, element("option", { value: "saved", textContent: `Saved script (${when})` })) : "",
                element("optgroup", { label: "Examples" },
                    ...this.examples.map((example, i) => element("option", { value: String(i), textContent: example.name }))));
            this.showCurrent();
        }

        // The menu shows what the cells are: an example, the saved script, or else "Custom script" ("Load a script…"
        // while there are none). Called whenever the cells are kept, so it follows the typing.
        showCurrent() {
            const cells = scriptKey(this.cells.map((cell) => cell.code));
            const example = this.examples.findIndex((e) => scriptKey(e.cells) === cells);
            const saved = savedScript.get();
            const value = example >= 0 ? String(example) : saved && scriptKey(saved.cells) === cells ? "saved" : "";
            this.placeholder.textContent = cells.trim() ? "Custom script" : "Load a script…";
            this.select.value = value;
        }

        // Before the cells are replaced: save them as the saved script, unless they are an example or the saved script
        // already. Returns whether it saved them.
        keep() {
            const cells = this.cells.map((cell) => cell.code);
            if (!this.edited() || scriptKey(cells) === scriptKey(savedScript.get()?.cells ?? [])) return false;
            if (!savedScript.set(cells)) return false;
            this.renderSelect();
            return true;
        }

        // The settings button, and the menu of display settings it opens below it (see displaySettings).
        displayMenu() {
            const settings = displaySettings.get();
            displaySettings.apply(this.root, settings);
            const choice = (label, options, value, onChange) => {
                const select = element("select", { className: "ausaxs-playground__select" },
                    ...options.map(([v, text]) => element("option", { value: v, textContent: text })));
                select.value = value;
                select.addEventListener("change", () => onChange(select.value));
                return element("label", { className: "ausaxs-playground__setting" }, element("span", { textContent: label }), select);
            };
            const change = (key) => (value) => {
                settings[key] = value;
                displaySettings.apply(this.root, settings);
                displaySettings.set(settings);
            };
            const panel = element("div", { className: "ausaxs-playground__display-panel", hidden: true, id: "ausaxs-notebook-display" },
                choice("Text size of the code and its output", SIZES, settings.size, change("size")),
                choice("Colours of the code", COLORS, settings.colors, change("colors")));
            panel.setAttribute("role", "group");
            panel.setAttribute("aria-label", "Display settings");
            const menu = element("span", { className: "ausaxs-playground__menu" });
            const open = (show) => {
                panel.hidden = !show;
                toggle.setAttribute("aria-expanded", String(show));
            };
            const toggle = iconButton("ausaxs-playground__button ausaxs-playground__icon ausaxs-playground__settings", "Display: text size and colours of the code", () => open(panel.hidden));
            toggle.setAttribute("aria-expanded", "false");
            toggle.setAttribute("aria-controls", panel.id);
            document.addEventListener("click", (e) => { if (!panel.hidden && !menu.contains(e.target)) open(false); });
            menu.addEventListener("keydown", (e) => {
                if (e.key === "Escape" && !panel.hidden) {
                    open(false);
                    toggle.focus();
                }
            });
            menu.append(toggle, panel);
            return menu;
        }

        // The cells

        setCells(codes, save = true) {
            for (const cell of this.cells) cell.element.remove();
            this.cells = codes.map((code) => new Cell(this, code));
            this.cellBox.append(...this.cells.map((cell) => cell.element));
            if (save) this.save(true);
            else this.showCurrent();
        }

        save(now = false) {
            clearTimeout(this.saving);
            const write = () => {
                storage.set(this.cells.map((cell) => cell.code));
                this.showCurrent();
            };
            if (now) write();
            else this.saving = setTimeout(write, 300);
        }

        // Add a cell after the cell after, or at the end.
        add(code, after = null) {
            const cell = new Cell(this, code);
            if (after) {
                after.element.after(cell.element);
                this.cells.splice(this.cells.indexOf(after) + 1, 0, cell);
            } else {
                this.cellBox.append(cell.element);
                this.cells.push(cell);
            }
            this.save(true);
            cell.editor.focus();
            return cell;
        }

        move(cell, step) {
            const i = this.cells.indexOf(cell);
            const j = i + step;
            if (j < 0 || j >= this.cells.length) return;
            [this.cells[i], this.cells[j]] = [this.cells[j], this.cells[i]];
            if (step < 0) this.cells[i].element.before(cell.element);
            else this.cells[i].element.after(cell.element);
            this.save(true);
        }

        remove(cell) {
            if (cell.code.trim() && !confirm("Delete this cell and its code?")) return;
            if (this.cells.length === 1) {
                cell.editor.set("");
                cell.output.clear();
            } else {
                cell.element.remove();
                this.cells.splice(this.cells.indexOf(cell), 1);
            }
            this.save(true);
        }

        // whether the cells differ from every example
        edited() {
            const cells = scriptKey(this.cells.map((cell) => cell.code));
            return cells.trim() && !this.examples.some((example) => scriptKey(example.cells) === cells);
        }

        // Load the script chosen in the menu. The cells it replaces are saved first, if they are not an example or the
        // saved script already, so nothing is lost and there is nothing to ask; loading the saved script over such cells
        // swaps the two.
        loadScript() {
            const choice = this.select.value;
            const cells = choice === "saved" ? savedScript.get()?.cells : this.examples[Number(choice)]?.cells;
            if (!cells) return this.renderSelect();
            const kept = this.keep();
            this.setCells(cells);
            this.renderSelect(); // with the time of the saved script, showing what is loaded now
            // list the example files the script names, so the files it opens are in view
            const code = cells.join("\n");
            for (const file of this.listing ?? []) if (file.example && code.includes(file.name)) exampleFiles.show(file.name);
            this.renderFiles();
            if (kept) this.showToast(choice === "saved"
                ? "Saved script loaded. The cells you had are now the saved script."
                : "The cells you had are saved: find them under Load a script, as the saved script.");
        }

        // Completion: jedi in the worker, with the live namespace of the notebook, or inferring from the code of this
        // cell and the cells above it when they have not run. While typing, only while Python runs and is idle: typing
        // never starts Python (a download, the first time) and never waits behind a run. Ctrl+Space does start Python,
        // like a run, with its status in the toolbar (privacy.md says so).
        async complete(cell, context) {
            const word = context.matchBefore(/\w*/);
            const typed = word.from < word.to || context.matchBefore(/[.'"\/]/);
            if (!context.explicit && !typed) return null;
            if (this.busy || this.starting) return null;
            const starting = !this.python.alive;
            if (starting && !context.explicit) return null;
            const above = this.cells.slice(0, this.cells.indexOf(cell)).map((c) => `${c.code}\n`).join("");
            const offset = above.split("\n").length - 1;
            const line = context.state.doc.lineAt(context.pos);
            this.starting = starting;
            if (starting) this.hideHint();
            const reply = await this.python.send({
                op: "complete", code: above + context.state.doc.toString(),
                line: offset + line.number, column: context.pos - line.from, page: this.page, chain: 0,
            }, (r) => { if (starting && r.type === "status") this.setStatus(r.text); }).finally(() => { this.starting = false; });
            if (starting) this.setStatus(reply.error ? (reply.stopped ? "Stopped" : "Python could not start") : "Python is ready");
            if (context.aborted || reply.error || !reply.completions?.length) return null;
            const TYPES = { module: "namespace", class: "class", function: "function", instance: "variable", statement: "variable", param: "variable", keyword: "keyword", property: "property", path: "text" };
            const options = reply.completions.map((c) => ({
                label: c.name,
                type: TYPES[c.type] ?? "variable",
                detail: c.signature.includes("(") ? c.signature.slice(c.signature.indexOf("(")) : "",
                info: c.doc || undefined,
            }));
            // the part already typed, the same for all of them
            return { from: context.pos - reply.completions[0].prefix, options, validFor: /^\w*$/ };
        }

        // Running

        started() { return this.python.alive && this.namespace === this.python.generation; }

        clearCounts() {
            this.counter = 0;
            for (const cell of this.cells) {
                cell.count = 0;
                cell.setLabel();
            }
        }

        updateButtons() {
            const running = this.busy > 0;
            this.runAllButton.textContent = running ? "Stop" : "Run all";
            this.runAllButton.title = running ? "Stop Python. It starts again on the next run; your files are kept." : "Run every cell from the top, in a fresh Python namespace";
            this.runAllButton.classList.toggle("ausaxs-playground__run--stop", running);
        }

        enqueue(task) {
            const epoch = this.epoch;
            this.hideHint(); // a run starts Python
            this.busy++;
            this.updateButtons();
            this.queue = this.queue
                .then(() => epoch === this.epoch && task(epoch))
                .catch((e) => console.error(e))
                .finally(() => { this.busy--; this.updateButtons(); });
        }

        // Run a cell, and with next, move on to the cell after it, a new one at the end.
        run(cell, next = false) {
            if (next) {
                const after = this.cells[this.cells.indexOf(cell) + 1];
                if (after) after.editor.focus();
                else this.add("", cell);
            }
            if (this.busy) cell.setLabel("Waiting…");
            this.enqueue(async (epoch) => {
                if (!this.cells.includes(cell)) return;
                if (!this.started()) {
                    // no namespace to continue: the cells above run first, to rebuild it
                    this.clearCounts();
                    for (const above of this.cells.slice(0, this.cells.indexOf(cell))) {
                        if (!(await this.execute(above, epoch))) {
                            if (epoch === this.epoch) cell.setLabel("A cell above failed");
                            return;
                        }
                    }
                }
                await this.execute(cell, epoch);
            });
        }

        runAll() {
            for (const cell of this.cells) cell.setLabel("Waiting…");
            this.enqueue(async (epoch) => {
                this.namespace = -1; // a fresh namespace
                this.clearCounts();
                const follow = this.follower();
                try {
                    for (const cell of [...this.cells]) {
                        follow(cell);
                        const ok = await this.execute(cell, epoch);
                        if (epoch !== this.epoch) break;
                        // with its output, once its figures have their size (decode can wait for a hidden tab: not long)
                        const figures = [...cell.output.element.querySelectorAll("img")].map((img) => img.decode().catch(() => {}));
                        await Promise.race([Promise.all(figures), new Promise((resolve) => setTimeout(resolve, 1000))]);
                        follow(cell);
                        if (!ok) break;
                    }
                } finally {
                    follow.stop();
                }
                for (const cell of this.cells) if (cell.label.textContent === "Waiting…") cell.setLabel();
            });
        }

        // Run all keeps the running cell in view, centred, or, when it is taller than the screen, with its bottom, where
        // its output is, at the bottom of the screen. Until the visitor scrolls, clicks or types: then they lead.
        follower() {
            let on = true;
            const events = ["wheel", "touchstart", "keydown", "mousedown"];
            const off = (e) => { if (!this.bar.contains(e.target)) on = false; }; // not the toolbar: Stop, or the menu
            for (const name of events) window.addEventListener(name, off, { passive: true, capture: true });
            const follow = (cell) => {
                if (!on || !cell.element.isConnected) return;
                const header = document.querySelector(".md-header")?.getBoundingClientRect().bottom ?? 0;
                const top = Math.max(0, header, this.bar.getBoundingClientRect().bottom) + 8; // below what covers the page
                const room = window.innerHeight - top - 8;
                const box = cell.element.getBoundingClientRect();
                const shift = box.height <= room ? box.top - top - (room - box.height) / 2 : box.bottom - (top + room);
                if (Math.abs(shift) < 4) return;
                const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                window.scrollTo({ top: window.scrollY + shift, behavior: smooth ? "smooth" : "auto" });
            };
            follow.stop = () => { for (const name of events) window.removeEventListener(name, off, { capture: true }); };
            return follow;
        }

        // Run one cell, the first of a fresh namespace if there is none to continue. Returns whether it succeeded.
        async execute(cell, epoch) {
            if (epoch !== this.epoch || !this.cells.includes(cell)) return false;
            const fresh = !this.started();
            cell.output.clear();
            cell.setLabel("Running…");
            cell.element.classList.add("ausaxs-cell--running");
            let started = performance.now();
            const message = { code: cell.code, page: this.page, chain: 0, fresh, setup: "", keepSettings: true, playground: true };
            const reply = await this.python.send(message, (r) => {
                if (r.type === "status") {
                    this.setStatus(r.text);
                    if (r.text === "Running…") started = performance.now();
                } else if (r.type === "stdout" || r.type === "stderr") cell.output.print(r.text, r.type);
            });
            cell.element.classList.remove("ausaxs-cell--running");
            if (reply.stopped) {
                cell.setLabel("Stopped");
                return false;
            }
            cell.output.done(reply);
            this.showFolder(reply);
            // without the files, Python did not start, so there is no namespace
            if (reply.files) {
                if (fresh) this.namespace = this.python.generation;
                cell.count = ++this.counter;
            }
            cell.setLabel();
            const seconds = ((performance.now() - started) / 1000).toFixed(1);
            this.setStatus(reply.error ? "Failed" : `Done in ${seconds} s`);
            return !reply.error;
        }

        stop() {
            this.epoch++;
            this.python.stop();
            this.namespace = -1;
            for (const cell of this.cells) if (cell.label.textContent === "Waiting…") cell.setLabel();
            this.setStatus("Stopped. Python starts again on the next run; your files are kept.");
        }

        // The playground folder

        // A file operation (see folderOperation); the listing of the files it gives is shown.
        async request(message) {
            const reply = await folderOperation(message, (r) => { if (r.type === "status") this.setStatus(r.text); });
            this.showFolder(reply);
            return reply;
        }

        showFolder(reply) {
            if (!reply.files) return;
            this.listing = reply.files;
            this.persistent = reply.persistent;
            this.renderFiles();
        }

        // List the files when the page opens, without starting Python.
        async refreshFiles() {
            try {
                await this.request({ op: "list" });
            } catch (e) {
                this.setStatus(`Could not list the files: ${e.message}`);
            }
        }

        async upload(fileList) {
            const files = [...fileList];
            if (!files.length) return;
            const names = files.map((f) => f.name).join(", ");
            this.setStatus(`Copying ${names} into the playground folder…`);
            try {
                for (const file of files) {
                    exampleFiles.show(file.name); // a file of the same name as a hidden example is listed again
                    await this.request({ op: "write", name: file.name, data: new Uint8Array(await file.arrayBuffer()) });
                }
                this.setStatus(`Added ${names} to the playground folder`);
            } catch (e) {
                if (!e.stopped) this.setStatus(`Could not add the files: ${e.message}`);
            }
        }

        async download(name) {
            try {
                saveFile(name, (await this.request({ op: "read", name })).data);
            } catch (e) {
                if (!e.stopped) this.setStatus(`Could not download ${name}: ${e.message}`);
            }
        }

        // Remove a file, without asking, as it is only a copy: uploading it again is quick. An example file is only
        // hidden, as the examples need it.
        async removeFile(name, example) {
            if (example) {
                exampleFiles.hide(name);
                this.renderFiles();
                this.setStatus(`Hid the example file ${name}; the examples still use it`);
                return;
            }
            try {
                await this.request({ op: "remove", name });
                this.setStatus(`Removed ${name}`);
            } catch (e) {
                if (!e.stopped) this.setStatus(`Could not remove ${name}: ${e.message}`);
            }
        }

        async clearFiles() {
            const question = "Remove all your files from the playground folder, your uploads and the files your code wrote? This cannot be undone. The example files stay.";
            if (!confirm(question)) return;
            try {
                await this.request({ op: "clear" });
                this.setStatus("The playground folder was cleared");
            } catch (e) {
                if (!e.stopped) this.setStatus(`Could not clear the files: ${e.message}`);
            }
        }

        renderFiles() {
            const items = visible(this.listing ?? []).map((file) => {
                const download = iconButton("ausaxs-playground__file-action ausaxs-playground__download", `Download ${file.name}`, () => this.download(file.name));
                download.title = `Save ${file.name} to your computer`;
                const remove = iconButton("ausaxs-playground__file-action ausaxs-playground__remove", `${file.example ? "Hide" : "Remove"} ${file.name}`, () => this.removeFile(file.name, file.example));
                remove.title = file.example ? `Hide the example file ${file.name} from this list. The examples still use it.` : `Remove ${file.name} from the playground folder`;
                return element("li", { className: "ausaxs-playground__file" },
                    element("span", { className: "ausaxs-playground__file-name", textContent: file.name }),
                    file.example || file.size === null ? "" : element("span", { className: "ausaxs-playground__file-meta", textContent: formatSize(file.size) }),
                    download, remove);
            });
            const note = !this.listing
                ? this.persistent
                    ? "Looking for your files…"
                    : "This browser does not let the page keep files, so they are listed here once Python has started: run a cell, or add a file."
                : this.persistent
                    ? "Playground folder, kept in this browser. Your code opens the files by name."
                    : "Playground folder. This browser does not keep it, so the files are gone when you close the page. Your code opens them by name.";
            // the example files not listed, in a menu after Add files; choosing one lists it
            const hidden = (this.listing ?? []).filter((f) => f.example && !exampleFiles.shown(f.name));
            let examples = "";
            if (hidden.length) {
                const menu = element("select", { className: "ausaxs-playground__select ausaxs-playground__add-example", title: "List another example file. They are all in the playground folder already." },
                    element("option", { value: "", disabled: true, hidden: true, selected: true, textContent: "+ Example files" }), // the label, not in the list
                    ...hidden.map((f) => element("option", { value: f.name, textContent: f.name })));
                menu.setAttribute("aria-label", "List an example file");
                menu.addEventListener("change", () => { exampleFiles.show(menu.value); this.renderFiles(); });
                examples = element("li", { className: "ausaxs-playground__file-add" }, menu);
            }
            const add = button("ausaxs-playground__button ausaxs-playground__add-file", "Add files", "Copy files from your computer into the playground folder of this browser, or drop them anywhere on the page. Nothing is sent anywhere.");
            add.addEventListener("click", () => this.fileInput.click());
            let clear = "";
            if ((this.listing ?? []).some((f) => !f.example)) {
                clear = button("ausaxs-playground__link ausaxs-playground__clear-all", "Clear all", "Remove all your files from the playground folder. The example files stay, as the examples need them.");
                clear.addEventListener("click", () => this.clearFiles());
            }
            this.files.replaceChildren(
                element("div", { className: "ausaxs-playground__files-head" },
                    element("p", { className: "ausaxs-playground__files-note" }, note), clear),
                element("ul", { className: "ausaxs-playground__file-list" }, ...items, element("li", { className: "ausaxs-playground__file-add" }, add), examples));
        }
    }

    // Online fitting (playground/fit.md): a form for a fit of a structure to a dataset, or the profile of a structure
    // without one, for those who would rather not write code. It writes the Python code of the fit, which runs like a
    // notebook cell, in a fresh namespace, in the same playground folder; "Open in notebook" hands that code to the
    // notebook, through localStorage (IMPORT), which the notebook reads and removes when it opens.
    const IMPORT = "ausaxs-playground-import";
    const FORM = "ausaxs-fit-form"; // the choices of the form, kept for next time
    const RESULT = "@@AUSAXS-RESULT@@ ";
    const STRUCTURE = /\.(pdb|ent|cif|mmcif|xyz)$/i;
    const OUTPUT = /_(fit|profile)\.dat$/; // what the form writes, which is not data to fit
    const EXAMPLES = { structures: ["2epe.pdb", "Ag_crystal.cif"], data: ["2epe.dat"] }; // until the folder is listed
    const PARAMETERS = {
        a: "Intensity scale",
        b: "Background",
        cw: "Hydration shell",
        cx: "Excluded volume scale",
        cr: "Solvent density",
    };

    const py = (text) => JSON.stringify(text); // a Python string literal, for a file name
    const stem = (name) => name.replace(/\.[^.]+$/, "");

    // The Python code of a fit, as notebook cells, from the choices of the form.
    function fitCells({ structure, data, exv, fitExv, fitSolvent, fitHydration, qmin, qmax, unit }) {
        const settings = [];
        if (exv !== "simple") settings.push(`ausaxs.settings.exv(ausaxs.ExvModel.${exv})`);
        if (data) {
            const flags = [`fit_hydration=${fitHydration ? "True" : "False"}`];
            if (exv !== "simple") flags.push(`fit_excluded_volume=${fitExv ? "True" : "False"}`);
            flags.push(`fit_solvent_density=${fitSolvent ? "True" : "False"}`);
            settings.push(`ausaxs.settings.fit(${flags.join(", ")})`);
        }
        const histogram = [];
        if (qmin !== "") histogram.push(`qmin=${Number(qmin)}`);
        if (qmax !== "") histogram.push(`qmax=${Number(qmax)}`);
        if (unit) histogram.push(`unit=${py(unit)}`);
        if (histogram.length) settings.push(`ausaxs.settings.histogram(${histogram.join(", ")})`);

        const out = `${stem(structure)}_${data ? "fit" : "profile"}.dat`;
        const setup = [
            "# Online fitting: the files, and the settings of the fit",
            `structure = ${py(structure)}`,
            ...(data ? [`data = ${py(data)}`] : []),
            `output = ${py(out)}  # the ${data ? "fitted curve" : "profile"} is written to this file`,
            "",
            "import numpy as np",
            "import pyausaxs as ausaxs",
            "import matplotlib.pyplot as plt",
            "",
            ...settings,
        ].join("\n").trimEnd();
        const molecule = [
            "# The structure, with a hydration shell around it",
            "mol = ausaxs.create_molecule(structure)",
            "mol.hydrate()",
            "print(f\"Radius of gyration: {mol.Rg():.2f} Å\")",
        ].join("\n");
        const result = data ? [
            "# The fit, its parameters, and the fitted curve as a file",
            "fit = mol.fit(data)",
            "print(f\"Reduced chi-square: {fit.chi2r():.3f}\")",
            "for name, (value, lower, upper) in fit.fit_parameters().items():",
            "    print(f\"  {name} = {value:.4g}  {lower:+.2g} / {upper:+.2g}\")",
            "",
            "q, I, Ierr = fit.data_curve()",
            "np.savetxt(output, np.column_stack([q, I, Ierr, fit.fitted_curve()]), header=\"q I Ierr I_fit\")",
            "fit.plot()",
            "plt.show()",
        ] : [
            "# The SAXS profile, as a file and a plot",
            "q, I = mol.debye()",
            "np.savetxt(output, np.column_stack([q, I]), header=\"q I\")",
            "plt.semilogy(q, I)",
            "plt.xlabel(\"q [Å⁻¹]\")",
            "plt.ylabel(\"I(q)\")",
            "plt.show()",
        ];
        return { cells: [setup, molecule, result.join("\n")], out };
    }

    // Printed after the code of the fit, for the form: its numbers, as one line of JSON.
    const resultCode = (data) => [
        "import json as _json, math as _math",
        "_num = lambda x: float(x) if _math.isfinite(float(x)) else None",
        "_result = {\"rg\": _num(mol.Rg())}",
        data ? "_result.update(chi2r=_num(fit.chi2r()), chi2=_num(fit.chi2()), dof=int(fit.dof()), params={k: [_num(x) for x in v] for k, v in fit.fit_parameters().items()})" : "",
        `print(${py(RESULT)} + _json.dumps(_result))`,
    ].join("\n");

    const formStorage = {
        get() { try { return JSON.parse(localStorage.getItem(FORM)) ?? {}; } catch { return {}; } },
        set(choices) { try { localStorage.setItem(FORM, JSON.stringify(choices)); } catch { /* not kept */ } },
    };

    // A link to the choices of the form, to share them (#structure=…&data=…&exv=fraser&fit=cw,cx&qmin=…). They go in
    // the fragment of the URL, which the browser never sends to the server. The files cannot go with them, as they never
    // leave the browser they were added in: the link names them, and whoever opens it uploads their own.
    const FITTED = { cw: "fitHydration", cx: "fitExv", cr: "fitSolvent" };
    const formLink = {
        make(choices) {
            const p = new URLSearchParams();
            if (choices.structure) p.set("structure", choices.structure);
            if (choices.data) p.set("data", choices.data);
            p.set("exv", choices.exv);
            p.set("fit", Object.keys(FITTED).filter((k) => choices[FITTED[k]]).join(","));
            for (const key of ["qmin", "qmax", "unit"]) if (choices[key]) p.set(key, choices[key]);
            return `${location.origin}${location.pathname}#${p}`;
        },

        // The choices of the link that opened the page, or null; the address bar then drops them, so that a reload
        // keeps what the visitor changed since. What the link leaves out is the default.
        take() {
            const p = new URLSearchParams(location.hash.slice(1));
            if (!p.has("exv") || !p.has("fit")) return null;
            history.replaceState(history.state, "", location.pathname + location.search);
            const get = (key, valid) => { const value = p.get(key) ?? ""; return valid(value) ? value : ""; };
            const name = (value) => value !== "" && !/[/\\]/.test(value);
            const number = (value) => value !== "" && Number.isFinite(Number(value)) && Number(value) >= 0;
            const fit = p.get("fit").split(",");
            return {
                structure: get("structure", (v) => name(v) && STRUCTURE.test(v)),
                data: get("data", (v) => name(v) && !STRUCTURE.test(v) && !OUTPUT.test(v)),
                exv: get("exv", (v) => ["simple", "fraser", "grid"].includes(v)) || "simple",
                ...Object.fromEntries(Object.entries(FITTED).map(([k, choice]) => [choice, fit.includes(k)])),
                qmin: get("qmin", number),
                qmax: get("qmax", number),
                unit: get("unit", (v) => ["A", "nm"].includes(v)),
            };
        },
    };

    function saveBytes(name, data) {
        const url = data instanceof Blob || typeof data !== "string" ? URL.createObjectURL(new Blob([data])) : data;
        const link = element("a", { href: url, download: name });
        document.body.append(link);
        link.click();
        link.remove();
        if (url.startsWith("blob:")) setTimeout(() => URL.revokeObjectURL(url), 10000);
    }

    // A button that shows and hides content, in place of <details>, which Material styles as a callout.
    function disclosure(className, label, content, open = false) {
        const toggle = element("button", { type: "button", className: "ausaxs-fit__toggle", textContent: label });
        toggle.setAttribute("aria-expanded", String(open));
        const body = element("div", { className: "ausaxs-fit__toggle-body", hidden: !open }, content);
        toggle.addEventListener("click", () => {
            body.hidden = !body.hidden;
            toggle.setAttribute("aria-expanded", String(!body.hidden));
        });
        return element("div", { className }, toggle, body);
    }

    const formatNumber = (x, digits = 4) => x === null || x === undefined ? "–" : Math.abs(x) >= 1e4 || (Math.abs(x) < 1e-3 && x !== 0) ? x.toExponential(digits - 1) : Number(x.toPrecision(digits)).toString();

    // The uncertainty of a fitted parameter, from its lower (negative) and upper error: ± when they agree.
    function uncertainty(lower, upper) {
        if (lower === null || upper === null) return "–";
        if (Math.abs(lower + upper) <= 0.01 * Math.max(Math.abs(lower), Math.abs(upper))) return `± ${formatNumber(upper, 2)}`;
        return `${formatNumber(lower, 2)} / +${formatNumber(upper, 2)}`;
    }

    class FitForm {
        constructor(root) {
            this.root = root;
            this.python = window.ausaxsPython;
            this.listing = null;
            this.running = false;
            const linked = formLink.take();
            const saved = linked ?? formStorage.get();
            this.linked = linked && [linked.structure, linked.data].filter(Boolean); // the files the link names

            const field = (label, hint, ...controls) => element("div", { className: "ausaxs-fit__field" },
                element("span", { className: "ausaxs-fit__label", textContent: label }),
                hint ? element("span", { className: "ausaxs-fit__hint", textContent: hint }) : "",
                element("div", { className: "ausaxs-fit__pick" }, ...controls));
            this.input = element("input", { type: "file", hidden: true });
            this.input.addEventListener("change", () => { this.upload(this.input.files, this.target); this.input.value = ""; });
            const uploadFor = (target) => {
                const b = button("ausaxs-playground__button ausaxs-playground__upload", "Upload…", "Copy a file from your computer into the playground folder of this browser. Nothing is sent anywhere.");
                b.addEventListener("click", () => { this.target = target; this.input.click(); });
                return b;
            };
            this.structure = element("select", { className: "ausaxs-fit__select" });
            this.structure.setAttribute("aria-label", "Structure file");
            this.data = element("select", { className: "ausaxs-fit__select" });
            this.data.setAttribute("aria-label", "Data file");
            this.wanted = { structure: saved.structure ?? "2epe.pdb", data: saved.data ?? "2epe.dat" };

            const option = (value, text) => element("option", { value, textContent: text });
            this.exv = element("select", { className: "ausaxs-fit__select" },
                option("simple", "Simple (default)"), option("fraser", "Fraser"), option("grid", "Grid"));
            this.exv.value = saved.exv ?? "simple";
            const check = (label, checked) => {
                const box = element("input", { type: "checkbox", checked });
                return { box, label: element("label", { className: "ausaxs-fit__check" }, box, ` ${label}`) };
            };
            this.fitHydration = check("Hydration shell (cw)", saved.fitHydration ?? true);
            this.fitExv = check("Excluded volume (cx)", saved.fitExv ?? false);
            this.fitSolvent = check("Solvent density (cr)", saved.fitSolvent ?? false);
            const number = (placeholder, value) => {
                const n = element("input", { type: "number", step: "any", min: "0", placeholder, value: value ?? "", className: "ausaxs-fit__number" });
                return n;
            };
            this.qmin = number("0.0001", saved.qmin);
            this.qmin.setAttribute("aria-label", "Smallest q, in inverse ångström");
            this.qmax = number("0.5", saved.qmax);
            this.qmax.setAttribute("aria-label", "Largest q, in inverse ångström");
            this.unit = element("select", { className: "ausaxs-fit__select" }, option("", "Guess from the values"), option("A", "Å⁻¹"), option("nm", "nm⁻¹"));
            this.unit.value = saved.unit ?? "";
            const options = disclosure("ausaxs-fit__options", "Options",
                element("div", { className: "ausaxs-fit__option-grid" },
                    field("Excluded volume model", "Fraser and Grid model the displaced solvent per atom", this.exv),
                    field("Fitted parameters", "Besides the scale and the background", this.fitHydration.label, this.fitExv.label, this.fitSolvent.label),
                    field("q range", "In Å⁻¹; empty for the default", this.qmin, element("span", { textContent: "to" }), this.qmax),
                    field("Unit of q in the data", "", this.unit)));

            this.fitButton = element("button", { type: "submit", className: "ausaxs-run__button ausaxs-fit__go", textContent: "Fit" });
            this.cancelButton = button("ausaxs-playground__button ausaxs-playground__stop", "Cancel", "Stop the calculation");
            this.cancelButton.hidden = true;
            this.cancelButton.addEventListener("click", () => this.cancel());
            this.status = element("span", { className: "ausaxs-fit__status" });
            this.status.setAttribute("aria-live", "polite");
            const share = button("ausaxs-playground__link ausaxs-fit__share", "Copy link to these settings",
                "Copy a link that opens this page with the same settings. It names the files, but they stay on your computer: whoever opens it uploads their own.");
            share.addEventListener("click", () => this.share());
            this.linkNote = element("p", { className: "ausaxs-fit__link-note", hidden: true });
            this.linkNote.setAttribute("aria-live", "polite");

            const form = element("form", { className: "ausaxs-fit__form" },
                this.linkNote,
                element("div", { className: "ausaxs-fit__inputs" },
                    field("Structure", "PDB, mmCIF or XYZ", this.structure, uploadFor("structure")),
                    field("Data", "Columns q, I and its error", this.data, uploadFor("data"))),
                this.input, options,
                element("div", { className: "ausaxs-fit__actions" }, this.fitButton, this.cancelButton, this.status, share));
            form.addEventListener("submit", (e) => { e.preventDefault(); this.run(); });
            // the files the visitor picks are the ones wanted, also when the lists cannot show them yet
            form.addEventListener("change", (e) => {
                if (e.target === this.structure || e.target === this.data) {
                    this.wanted[e.target === this.structure ? "structure" : "data"] = e.target.value;
                    this.linked = null;
                    this.showLinkNote();
                }
                this.update();
            });

            this.results = element("div", { className: "ausaxs-fit__results", hidden: true });
            root.replaceChildren(form, this.results);
            current = this; // receives the files dropped on the window

            this.renderFiles();
            this.update();
            this.showLinkNote();
            this.refreshFiles();
        }

        setStatus(text) { this.status.textContent = text; }

        choices() {
            return {
                structure: this.structure.value,
                data: this.data.value,
                exv: this.exv.value,
                fitHydration: this.fitHydration.box.checked,
                fitExv: this.fitExv.box.checked,
                fitSolvent: this.fitSolvent.box.checked,
                qmin: this.qmin.value,
                qmax: this.qmax.value,
                unit: this.unit.value,
            };
        }

        // The form follows its choices: no data means only a profile, and the simple model has no cx to fit.
        update() {
            const choices = this.choices();
            this.fitButton.textContent = choices.data ? "Fit" : "Calculate profile";
            this.fitExv.box.disabled = choices.exv === "simple";
            this.fitExv.label.classList.toggle("ausaxs-fit__check--off", choices.exv === "simple");
            for (const c of [this.fitHydration, this.fitSolvent]) c.box.disabled = !choices.data;
            // the files wanted, not those the lists fell back to: before the folder is listed, they show only the
            // examples, and a file of the visitor's would otherwise be forgotten at every reload
            formStorage.set({ ...choices, ...this.wanted });
        }

        // Under a shared link, until the visitor picks other files: that the settings come from it, and which of the
        // files it names are not in the playground folder, until they are uploaded.
        showLinkNote() {
            this.linkNote.hidden = !this.linked;
            if (!this.linked) return;
            const missing = this.listing ? this.linked.filter((name) => !this.listing.some((f) => f.name === name)) : [];
            const names = missing.map((name) => element("code", { textContent: name }));
            this.linkNote.replaceChildren(element("strong", { textContent: "These settings come from a shared link." }),
                ...(missing.length ? [" It names ", ...(names.length > 1 ? [names[0], " and ", names[1]] : names),
                    `, which ${missing.length > 1 ? "are" : "is"} not in the playground folder of this browser. `,
                    "Files never travel in a link: upload your copy, or pick another file."] : []));
        }

        async share() {
            const link = formLink.make(this.choices());
            try {
                await navigator.clipboard.writeText(link);
                this.setStatus("Link copied. It carries the settings and the names of the files, not the files themselves.");
            } catch {
                window.prompt("Copy this link to share the settings. It names the files, but they stay on your computer.", link);
            }
        }

        // The structures and the datasets of the playground folder, in the two lists: the visitor's files, then the
        // example files, marked as such. Those are always listed, also when hidden from the notebook's file list.
        renderFiles() {
            const files = this.listing ?? [...EXAMPLES.structures, ...EXAMPLES.data].map((name) => ({ name, example: true }));
            const examples = new Set(files.filter((f) => f.example).map((f) => f.name));
            const names = [...files.filter((f) => !f.example), ...files.filter((f) => f.example)].map((f) => f.name);
            const structures = names.filter((n) => STRUCTURE.test(n));
            const data = names.filter((n) => !STRUCTURE.test(n) && !OUTPUT.test(n));
            const fill = (select, list, wanted, none) => {
                select.replaceChildren(...(none ? [element("option", { value: "", textContent: none })] : []),
                    ...list.map((name) => element("option", { value: name, textContent: examples.has(name) ? `${name} (example)` : name })));
                select.value = list.includes(wanted) ? wanted : (none ? "" : list[0] ?? "");
            };
            fill(this.structure, structures, this.wanted.structure, structures.length ? null : "No structure: upload one");
            fill(this.data, data, this.wanted.data, "None: only calculate the profile");
        }

        // A file operation (see folderOperation); the lists show the files it gives.
        async request(message) {
            const reply = await folderOperation(message, (r) => { if (r.type === "status") this.setStatus(r.text); });
            this.showFolder(reply);
            return reply;
        }

        showFolder(reply) {
            if (!reply.files) return;
            this.listing = reply.files;
            this.renderFiles();
            this.update();
            this.showLinkNote();
        }

        // List the files when the page opens, without starting Python.
        async refreshFiles() {
            try {
                await this.request({ op: "list" });
            } catch (e) {
                this.setStatus(`Could not list the files: ${e.message}`);
            }
        }

        // Upload files; the last one is chosen as the structure or the dataset, by target or else by its name.
        async upload(fileList, target = null) {
            const files = [...fileList];
            if (!files.length) return;
            this.setStatus(`Copying ${files.map((f) => f.name).join(", ")} into the playground folder…`);
            try {
                for (const file of files) {
                    exampleFiles.show(file.name);
                    await this.request({ op: "write", name: file.name, data: new Uint8Array(await file.arrayBuffer()) });
                    const as = target ?? (STRUCTURE.test(file.name) ? "structure" : "data");
                    this.linked = this.linked?.filter((name) => name !== this.wanted[as]); // replaced by this file
                    this.wanted[as] = file.name;
                }
                this.renderFiles();
                this.update();
                this.showLinkNote();
                this.setStatus(`Added ${files.map((f) => f.name).join(", ")}`);
            } catch (e) {
                if (!e.stopped) this.setStatus(`Could not add the files: ${e.message}`);
            }
        }

        cancel() {
            this.python.stop();
            this.setStatus("Cancelled");
        }

        async run() {
            const choices = this.choices();
            if (this.running || !choices.structure) return;
            this.running = true;
            this.fitButton.disabled = true;
            this.cancelButton.hidden = false;
            this.setStatus("Starting…");
            const { cells, out } = fitCells(choices);
            const code = `${cells.join("\n\n")}\n\n${resultCode(choices.data)}`;
            const log = element("div", { className: "ausaxs-fit__log-output" });
            const output = new this.python.Output(log, true);
            let result = null;
            let started = performance.now();
            try {
                const reply = await this.python.send({ code, page: this.python.newPage(), chain: 0, fresh: true, setup: "", playground: true }, (r) => {
                    if (r.type === "status") {
                        this.setStatus(r.text);
                        if (r.text === "Running…") started = performance.now();
                    } else if (r.type === "stdout" && r.text.startsWith(RESULT)) result = JSON.parse(r.text.slice(RESULT.length));
                    else if (r.type === "stdout" || r.type === "stderr") output.print(r.text, r.type);
                });
                if (reply.stopped) return;
                this.showFolder(reply);
                output.done({ error: reply.error, figures: [] });
                this.showResult({ choices, cells, out, result, figure: reply.figures[0], error: reply.error, log });
                this.setStatus(reply.error ? "Failed" : `Done in ${((performance.now() - started) / 1000).toFixed(1)} s`);
            } finally {
                this.running = false;
                this.fitButton.disabled = false;
                this.cancelButton.hidden = true;
            }
        }

        showResult({ choices, cells, out, result, figure, error, log }) {
            const parts = [];
            if (error) {
                // the last line of the traceback says what went wrong; the whole of it is in the log
                const reason = error.trim().split("\n").at(-1);
                parts.push(element("div", { className: "ausaxs-fit__error" },
                    element("strong", { textContent: "The calculation failed: " }), reason,
                    element("span", { className: "ausaxs-fit__error-hint", textContent: " Check that the files are what the form expects; the AUSAXS output below has the details." })));
            }
            if (result) {
                const stat = (value, label) => element("div", { className: "ausaxs-fit__stat" },
                    element("span", { className: "ausaxs-fit__stat-value", textContent: value }),
                    element("span", { className: "ausaxs-fit__stat-label", textContent: label }));
                const stats = [];
                if (result.chi2r !== undefined) stats.push(stat(formatNumber(result.chi2r, 3), "reduced χ²"));
                stats.push(stat(`${formatNumber(result.rg, 3)} Å`, "radius of gyration"));
                if (result.dof !== undefined) stats.push(stat(String(result.dof), "degrees of freedom"));
                parts.push(element("div", { className: "ausaxs-fit__stats" }, ...stats));
                if (result.params) {
                    const rows = Object.entries(result.params).map(([name, [value, lower, upper]]) => element("tr", {},
                        element("td", {}, element("code", { textContent: name }), ` ${PARAMETERS[name] ?? ""}`),
                        element("td", { textContent: formatNumber(value) }),
                        element("td", { textContent: uncertainty(lower, upper) })));
                    parts.push(element("table", { className: "ausaxs-fit__params" },
                        element("thead", {}, element("tr", {}, element("th", { textContent: "Parameter" }), element("th", { textContent: "Value" }), element("th", { textContent: "Uncertainty" }))),
                        element("tbody", {}, ...rows)));
                }
            }
            if (figure) parts.push(element("img", { className: "ausaxs-fit__figure", src: figure, alt: choices.data ? "The data with the fitted curve, and the residuals below" : "The SAXS profile of the structure" }));

            const actions = [];
            if (!error && this.listing?.some((f) => f.name === out)) {
                const b = button("ausaxs-playground__button ausaxs-playground__download-button", `Download ${out}`, `Save ${out} to your computer`);
                b.addEventListener("click", async () => {
                    try {
                        saveBytes(out, (await this.request({ op: "read", name: out })).data);
                    } catch (e) {
                        if (!e.stopped) this.setStatus(`Could not download ${out}: ${e.message}`);
                    }
                });
                actions.push(b);
            }
            if (figure) {
                const b = button("ausaxs-playground__button ausaxs-playground__download-button", "Download the plot", "Save the plot as a PNG image");
                b.addEventListener("click", () => saveBytes(`${stem(out)}.png`, figure));
                actions.push(b);
            }
            const scriptButton = button("ausaxs-playground__button ausaxs-playground__download-button", "Download script", "Save the Python code of this calculation, to run it on your own computer");
            scriptButton.addEventListener("click", () => saveFile(`${stem(out)}.py`, script(cells), "text/x-python"));
            actions.push(scriptButton);
            const notebook = button("ausaxs-playground__button ausaxs-fit__notebook", "Open in notebook", "Open the Python code of this calculation in the notebook, to change it or build on it");
            notebook.addEventListener("click", () => this.openInNotebook(cells));
            actions.push(notebook);
            parts.push(element("div", { className: "ausaxs-fit__downloads" }, ...actions));

            parts.push(disclosure("ausaxs-fit__log", "AUSAXS output", log, !!error));
            this.results.replaceChildren(...parts);
            this.results.hidden = false;
            if (this.results.getBoundingClientRect().top > window.innerHeight - 64) this.results.scrollIntoView({ behavior: "smooth", block: "start" });
        }

        openInNotebook(cells) {
            try { localStorage.setItem(IMPORT, JSON.stringify({ cells })); } catch { /* the notebook opens without it */ }
            const link = document.querySelector(".ausaxs-modes a[href*='notebook']");
            if (link) link.click(); // instant navigation keeps Python running
        }
    }

    // The cells "Open in notebook" handed over, if any, once.
    function takeImport() {
        try {
            const cells = JSON.parse(localStorage.getItem(IMPORT))?.cells;
            localStorage.removeItem(IMPORT);
            return Array.isArray(cells) && cells.every((c) => typeof c === "string") ? cells : null;
        } catch {
            return null;
        }
    }

    // Files dragged over any part of the window are uploaded to the playground, on its page only: elsewhere the
    // browser does what it always does. An overlay covers the window while they are dragged, and says where they go.
    // Its text ignores the pointer, so the overlay only gets a dragleave when the files leave the window; browsers
    // that leave out its relatedTarget even then are covered by hiding it once dragover stops (it fires at least
    // every 550 ms while the files are over the window). The capture phase keeps the editor from pasting their text.
    let current = null; // the playground of the page
    const overlay = element("div", { className: "ausaxs-drop", hidden: true },
        element("div", { className: "ausaxs-drop__box" },
            element("strong", { textContent: "Drop files to add them to the playground" }),
            element("span", { textContent: "They are copied into the playground folder of this browser. Nothing leaves your computer." })));
    let hiding = null;
    const hideOverlay = () => { clearTimeout(hiding); overlay.hidden = true; };
    const dropTarget = (e) => current?.root.isConnected && e.dataTransfer?.types.includes("Files");
    const onDragOver = (e) => {
        if (!dropTarget(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        if (!overlay.isConnected) document.body.append(overlay);
        overlay.hidden = false;
        clearTimeout(hiding);
        hiding = setTimeout(hideOverlay, 1000);
    };
    window.addEventListener("dragenter", onDragOver, true);
    window.addEventListener("dragover", onDragOver, true);
    window.addEventListener("dragleave", (e) => { if (!e.relatedTarget) hideOverlay(); });
    window.addEventListener("drop", (e) => {
        hideOverlay();
        if (!dropTarget(e)) return;
        e.preventDefault();
        e.stopPropagation();
        current.upload(e.dataTransfer.files);
    }, true);

    // The examples of the page: [{name, cells: [code]}].
    function readExamples(body) {
        const examples = [];
        for (const div of body.querySelectorAll("div.highlight.playground")) {
            const code = div.querySelector("code").textContent.trimEnd();
            if (div.classList.contains("continue") && examples.length) examples.at(-1).cells.push(code);
            else examples.push({ name: code.match(/^#\s*(.+)/)?.[1] ?? "Example", cells: [code] });
        }
        return examples;
    }

    // The box that says everything runs locally, closed with its ✕ button: on both pages, and for later visits, as
    // remembered in localStorage.
    const LOCAL_NOTE = "ausaxs-playground-local-note-closed";
    function closableNote(box) {
        let closed = false;
        try { closed = localStorage.getItem(LOCAL_NOTE) === "1"; } catch { /* shown */ }
        if (closed) {
            box.hidden = true;
            return;
        }
        box.append(iconButton("ausaxs-local__close", "Close this note", () => {
            box.hidden = true;
            try { localStorage.setItem(LOCAL_NOTE, "1"); } catch { /* closed on this page only */ }
        }));
    }

    // "Delete everything" of the privacy page (privacy.md): the local storage of the playground (its keys start with
    // "ausaxs-"; the theme's own settings are left alone), the Cache Storage of Python, and the IndexedDB database of
    // the playground folder (see playground-files.js), and that of its first version, which Python's IDBFS kept. Python
    // is stopped first. The connections to the database close when it is deleted; should another tab of the site still
    // hold one, the deletion waits until that tab closes.
    function forgetButton(box) {
        const status = element("span", { className: "ausaxs-forget__status" });
        status.setAttribute("aria-live", "polite");
        const go = button("ausaxs-playground__button ausaxs-playground__clear", "Delete everything", "Delete everything this site keeps in your browser");
        go.addEventListener("click", async () => {
            if (!confirm("Delete everything this site keeps in your browser: your files, your notebook, your settings, and Python? This cannot be undone.")) return;
            go.disabled = true;
            window.ausaxsPython?.stop();
            try {
                for (const key of Object.keys(localStorage)) if (key.startsWith("ausaxs-")) localStorage.removeItem(key);
            } catch { /* no local storage */ }
            try {
                for (const name of await caches.keys()) if (name.startsWith("ausaxs-python ")) await caches.delete(name);
            } catch { /* no Cache Storage */ }
            let blocked = false;
            try {
                await Promise.all(["ausaxs-playground", "/home/pyodide/playground"].map((name) => new Promise((resolve) => {
                    const request = indexedDB.deleteDatabase(name);
                    request.onsuccess = request.onerror = () => resolve();
                    request.onblocked = () => { blocked = true; resolve(); };
                })));
            } catch { /* no IndexedDB */ }
            status.textContent = blocked
                ? "Deleted, except your files, which are deleted once the other tabs of this site are closed."
                : "Deleted. The site keeps nothing in your browser now, apart from the colour scheme of the theme.";
            go.disabled = false;
        });
        box.replaceChildren(go, status);
    }

    document$.subscribe(({ body }) => {
        for (const box of body.querySelectorAll(".ausaxs-local")) closableNote(box);
        const forget = body.querySelector("#ausaxs-forget");
        if (forget) forgetButton(forget);
        // not #ausaxs-playground, which is the anchor of the heading "AUSAXS playground"
        const root = body.querySelector("#ausaxs-notebook");
        if (root) new Playground(root, readExamples(body));
        const form = body.querySelector("#ausaxs-fit");
        if (form) new FitForm(form);
    });
})();
