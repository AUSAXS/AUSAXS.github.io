// The pyAUSAXS playground (pyausaxs/playground.md): one large editor whose code runs in the browser with Pyodide and
// pyAUSAXS, in the worker of run-python.js, which this script shares through window.ausaxsPython. Every run is a fresh
// script: it starts in a new namespace, with the default settings.
//
// Files can be uploaded to the working directory of that Python, and downloaded from it. That directory is a virtual
// folder in the memory of the worker, so nothing leaves the browser. The uploaded files are also kept here, in the
// memory of the page: Python only starts on the first run, and they are written to it then, and written again after
// Stop, which ends the worker. They do not survive a reload. The code does, in localStorage.
//
// The starting scripts are the ```python {.playground} blocks of the page, which are hidden. The first line of each is
// a comment that names it, and the first script is the default. tests/examples/run_examples.mjs runs them like the
// other examples.
//
// The editor is CodeMirror 6, from jsDelivr. Its packages import each other by name, and jsDelivr's +esm builds pin
// those imports to different versions of the same package, which breaks CodeMirror (it allows one copy of each). So the
// packages are loaded as they are published, with an import map that pins every one of them to a single version. To
// update CodeMirror, move these versions together, keeping the imports of every file in the map. Without the editor,
// e.g. with the CDN blocked, the code is edited in a plain text area.

(() => {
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
    const CDN = "https://cdn.jsdelivr.net/npm/";
    const STORAGE = "ausaxs-playground-code";

    const uploads = new Map(); // name -> Uint8Array: the uploaded files, kept for the whole visit
    let synced = -1;           // the generation of the worker the uploads were written to

    // CodeMirror, loaded once. The import map has to be in place before the first module is imported; nothing else
    // on the site imports modules into the page (the worker is a page of its own), so adding it now is in time.
    let codemirror = null;
    const loadCodeMirror = () => codemirror ??= (async () => {
        if (!document.querySelector("script[data-ausaxs-importmap]")) {
            const map = Object.fromEntries(Object.entries(PACKAGES).map(([name, path]) => [name, CDN + path]));
            const script = Object.assign(document.createElement("script"), { type: "importmap", textContent: JSON.stringify({ imports: map }) });
            script.dataset.ausaxsImportmap = "";
            document.head.append(script);
        }
        const names = ["@codemirror/state", "@codemirror/view", "@codemirror/language", "@codemirror/commands", "@codemirror/autocomplete", "@codemirror/lang-python", "@lezer/highlight"];
        const [state, view, language, commands, autocomplete, python, highlight] = await Promise.all(names.map((name) => import(name)));
        return { ...state, ...view, ...language, ...commands, ...autocomplete, ...python, ...highlight };
    })();

    const element = (tag, props = {}, ...children) => {
        const e = Object.assign(document.createElement(tag), props);
        e.append(...children);
        return e;
    };

    const storage = {
        get() { try { return localStorage.getItem(STORAGE); } catch { return null; } },
        set(code) { try { localStorage.setItem(STORAGE, code); } catch { /* private window: not kept */ } },
    };

    const formatSize = (bytes) => bytes < 1e3 ? `${bytes} B` : bytes < 1e6 ? `${(bytes / 1e3).toFixed(1)} kB` : `${(bytes / 1e6).toFixed(1)} MB`;

    // Colours and fonts of the site's own code blocks (Material's --md-code-* variables), so the editor follows the
    // light and dark scheme with them.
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
            "&": { fontSize: "0.85em", color: "var(--md-code-fg-color)", backgroundColor: "var(--md-code-bg-color)" },
            "&.cm-focused": { outline: "none" },
            ".cm-scroller": { fontFamily: "var(--md-code-font-family)", lineHeight: "1.6" },
            ".cm-content": { caretColor: "var(--md-code-fg-color)", padding: "0.6em 0" },
            ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--md-code-fg-color)" },
            ".cm-gutters": { color: "var(--md-default-fg-color--lighter)", backgroundColor: "var(--md-code-bg-color)", border: "none" },
            ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "var(--md-default-fg-color--lightest)" },
            "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
                { backgroundColor: "var(--ausaxs-gold-line)" },
            ".cm-matchingBracket": { backgroundColor: "var(--ausaxs-gold-line)", outline: "none" },
        });
        return [theme, cm.syntaxHighlighting(style)];
    }

    class Playground {
        constructor(root, templates) {
            this.python = window.ausaxsPython;
            this.page = this.python.newPage();
            this.templates = templates.map((code) => ({ name: code.match(/^#\s*(.+)/)?.[1] ?? "Example", code: `${code.trimEnd()}\n` }));
            this.listing = null; // the files of the working directory, as the worker last listed them

            const button = (className, textContent, title) => element("button", { type: "button", className, textContent, title });
            this.runButton = button("ausaxs-run__button ausaxs-playground__run", "Run", "Run the code (Ctrl+Enter)");
            this.runButton.addEventListener("click", () => this.run());
            this.stopButton = button("ausaxs-playground__button ausaxs-playground__stop", "Stop", "Stop Python. It starts again on the next run, with your uploaded files.");
            this.stopButton.disabled = true;
            this.stopButton.addEventListener("click", () => this.stop());
            const input = element("input", { type: "file", multiple: true, hidden: true });
            input.addEventListener("change", () => { this.upload(input.files); input.value = ""; });
            const uploadButton = button("ausaxs-playground__button ausaxs-playground__upload", "Upload files", "Copy files from your computer into the virtual folder of this page. Nothing is sent anywhere.");
            uploadButton.addEventListener("click", () => input.click());
            this.select = element("select", { className: "ausaxs-playground__select", title: "Replace the code with an example" },
                element("option", { value: "", textContent: "Load an example…", selected: true, disabled: true }),
                ...this.templates.map((t, i) => element("option", { value: String(i), textContent: t.name })));
            this.select.setAttribute("aria-label", "Load an example");
            this.select.addEventListener("change", () => this.loadTemplate());
            this.status = element("span", { className: "ausaxs-playground__status" });
            this.status.setAttribute("aria-live", "polite");
            const bar = element("div", { className: "ausaxs-playground__bar" }, this.runButton, this.stopButton, uploadButton, input, this.select, this.status);

            this.editorBox = element("div", { className: "ausaxs-playground__editor" });
            const output = element("div", { className: "ausaxs-playground__output" });
            output.setAttribute("aria-live", "polite");
            output.setAttribute("aria-label", "Output");
            this.output = new this.python.Output(output, true);
            this.files = element("div", { className: "ausaxs-playground__files" });
            root.replaceChildren(bar, this.editorBox, this.files, output);

            this.root = root;
            current = this; // receives the files dropped on the window

            this.createEditor(storage.get() ?? this.templates[0]?.code ?? "");
            this.renderFiles();
        }

        // A plain text area at once, replaced by CodeMirror once it has loaded.
        createEditor(code) {
            const area = element("textarea", { className: "ausaxs-playground__textarea", value: code, spellcheck: false });
            area.setAttribute("aria-label", "Python code");
            area.addEventListener("input", () => storage.set(area.value));
            area.addEventListener("keydown", (e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    this.run();
                } else if (e.key === "Tab" && !e.shiftKey) {
                    e.preventDefault();
                    area.setRangeText("    ", area.selectionStart, area.selectionEnd, "end");
                }
            });
            this.editorBox.replaceChildren(area);
            this.getCode = () => area.value;
            this.setCode = (text) => { area.value = text; storage.set(text); };

            loadCodeMirror().then((cm) => {
                if (!area.isConnected) return; // the page was left meanwhile
                const focused = document.activeElement === area;
                let saving = null;
                const view = new cm.EditorView({
                    parent: this.editorBox,
                    state: cm.EditorState.create({
                        doc: area.value,
                        extensions: [
                            cm.Prec.highest(cm.keymap.of([{ key: "Mod-Enter", run: () => { this.run(); return true; } }])),
                            cm.lineNumbers(),
                            cm.highlightActiveLineGutter(),
                            cm.highlightSpecialChars(),
                            cm.history(),
                            cm.drawSelection(),
                            cm.indentOnInput(),
                            cm.bracketMatching(),
                            cm.closeBrackets(),
                            cm.highlightActiveLine(),
                            cm.keymap.of([...cm.closeBracketsKeymap, ...cm.defaultKeymap, ...cm.historyKeymap, cm.indentWithTab]),
                            cm.EditorView.lineWrapping,
                            cm.python(),
                            cm.indentUnit.of("    "),
                            editorTheme(cm),
                            cm.EditorView.contentAttributes.of({ "aria-label": "Python code" }),
                            cm.EditorView.updateListener.of((update) => {
                                if (!update.docChanged) return;
                                clearTimeout(saving);
                                saving = setTimeout(() => storage.set(view.state.doc.toString()), 300);
                            }),
                        ],
                    }),
                });
                area.remove();
                if (focused) view.focus();
                this.getCode = () => view.state.doc.toString();
                this.setCode = (text) => {
                    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
                    storage.set(text);
                };
            }).catch((e) => console.warn("The code editor could not be loaded, so the code is edited as plain text:", e));
        }

        setStatus(text) { this.status.textContent = text; }

        loadTemplate() {
            const template = this.templates[Number(this.select.value)];
            this.select.value = "";
            const code = this.getCode();
            const edited = code.trim() && !this.templates.some((t) => t.code.trim() === code.trim());
            if (edited && !confirm(`Replace your code with the example "${template.name}"?`)) return;
            this.setCode(template.code);
        }

        // The status messages of the worker, while it starts Python or runs the code.
        onReply(reply) {
            if (reply.type === "status") this.setStatus(reply.text);
            else if (reply.type === "stdout" || reply.type === "stderr") this.output.print(reply.text, reply.type);
        }

        // A file operation (see run-python-worker.js); its listing of the files, if any, is shown.
        async request(message) {
            const reply = await this.python.send(message, (r) => this.onReply(r));
            if (reply.error) throw Object.assign(new Error(reply.error), { stopped: reply.stopped });
            if (reply.files) this.listing = reply.files;
            return reply;
        }

        // Write the uploads with these names to the working directory, or all of them if it is a new worker's. This
        // starts Python if it has not started.
        async sync(names = []) {
            if (!this.python.alive || synced !== this.python.generation) {
                await this.request({ op: "list" }); // the first message to a new worker starts it
                synced = this.python.generation;
                names = [...uploads.keys()];
            }
            for (const name of names) if (uploads.has(name)) await this.request({ op: "write", name, data: uploads.get(name) });
        }

        async run() {
            if (this.running) return;
            this.running = true;
            this.runButton.disabled = true;
            this.stopButton.disabled = false;
            this.output.clear();
            this.setStatus("Starting…");
            let started = performance.now();
            try {
                await this.sync();
                const reply = await this.python.send({ code: this.getCode(), page: this.page, chain: 0, fresh: true, setup: "" }, (r) => {
                    if (r.type === "status" && r.text === "Running…") started = performance.now();
                    this.onReply(r);
                });
                if (reply.stopped) return;
                this.output.done(reply);
                // the output is below the editor: bring it into view if it starts below the window
                const output = this.output.element;
                if (output.getBoundingClientRect().top > window.innerHeight - 64) output.scrollIntoView({ behavior: "smooth", block: "start" });
                const seconds = ((performance.now() - started) / 1000).toFixed(1);
                this.setStatus(reply.error ? "Failed" : `Done in ${seconds} s`);
                await this.request({ op: "list" });
            } catch (e) {
                if (e.stopped) return;
                this.output.done({ error: e.message, figures: [] });
                this.setStatus("Failed");
            } finally {
                this.running = false;
                this.runButton.disabled = false;
                this.stopButton.disabled = true;
                this.renderFiles();
            }
        }

        stop() {
            this.python.stop();
            this.listing = null;
            this.setStatus("Stopped. Python starts again on the next run, with your uploaded files.");
            this.renderFiles();
        }

        async upload(fileList) {
            const files = [...fileList];
            if (!files.length) return;
            for (const file of files) uploads.set(file.name, new Uint8Array(await file.arrayBuffer()));
            const names = files.map((f) => f.name);
            this.renderFiles();
            // a running Python gets them now; otherwise they are written when it starts
            try {
                if (this.python.alive) await this.sync(names);
                if (!this.running) this.setStatus(`Uploaded ${names.join(", ")}`);
            } catch (e) {
                if (!e.stopped) this.setStatus(`Could not upload: ${e.message}`);
            }
            this.renderFiles();
        }

        async download(name) {
            try {
                const inPython = this.python.alive && this.listing?.some((f) => f.name === name);
                const data = inPython ? (await this.request({ op: "read", name })).data : uploads.get(name);
                const url = URL.createObjectURL(new Blob([data]));
                const link = element("a", { href: url, download: name });
                document.body.append(link);
                link.click();
                link.remove();
                setTimeout(() => URL.revokeObjectURL(url), 10000);
            } catch (e) {
                if (!e.stopped) this.setStatus(`Could not download ${name}: ${e.message}`);
            }
        }

        async remove(name) {
            uploads.delete(name);
            try {
                if (this.python.alive && this.listing?.some((f) => f.name === name)) await this.request({ op: "remove", name });
            } catch (e) {
                if (!e.stopped) this.setStatus(`Could not remove ${name}: ${e.message}`);
            }
            this.renderFiles();
        }

        // The files of the working directory, and the uploads not written to it yet.
        renderFiles() {
            const listed = this.python.alive && synced === this.python.generation ? this.listing ?? [] : [];
            const files = listed.map((f) => ({ ...f, uploaded: uploads.has(f.name) }));
            for (const [name, data] of uploads) if (!files.some((f) => f.name === name)) files.push({ name, size: data.length, uploaded: true });
            files.sort((a, b) => a.name.localeCompare(b.name));

            const items = files.map((file) => {
                const tag = file.uploaded ? "uploaded" : file.example ? "example" : "created by your code";
                const download = element("button", { type: "button", className: "ausaxs-playground__file-action ausaxs-playground__download", title: `Save ${file.name} to your computer` });
                download.setAttribute("aria-label", `Download ${file.name}`);
                download.addEventListener("click", () => this.download(file.name));
                const remove = element("button", { type: "button", className: "ausaxs-playground__file-action ausaxs-playground__remove", title: `Remove ${file.name} from the virtual folder` });
                remove.setAttribute("aria-label", `Remove ${file.name}`);
                remove.addEventListener("click", () => this.remove(file.name));
                return element("li", { className: "ausaxs-playground__file" },
                    element("code", { textContent: file.name }),
                    element("span", { className: "ausaxs-playground__file-meta", textContent: `${formatSize(file.size)} · ${tag}` }),
                    download, remove);
            });
            const note = this.python.alive && synced === this.python.generation
                ? "Files in the virtual folder of this page. Your code opens them by name."
                : "Files in the virtual folder of this page. Your code opens them by name; the example files appear once Python has started.";
            this.files.replaceChildren(
                element("p", { className: "ausaxs-playground__files-note", textContent: note }),
                element("ul", { className: "ausaxs-playground__file-list" }, ...items));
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
            element("span", { textContent: "They are copied into the virtual folder of this page. Nothing leaves your computer." })));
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

    document$.subscribe(({ body }) => {
        const root = body.querySelector("#ausaxs-playground");
        if (!root) return;
        const templates = [...body.querySelectorAll("div.highlight.playground code")].map((code) => code.textContent);
        new Playground(root, templates);
    });
})();
