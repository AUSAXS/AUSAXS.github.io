// Run buttons for the Python examples. A code block written as ```python {.run} gets a Run button, which runs it in the
// browser with Pyodide and pyAUSAXS (see run-python-worker.js); nothing is installed and no server is involved.
//
// A block stands on its own, and runs in a fresh namespace each time. A block written as ```python {.run .continue}
// instead continues from the blocks above it, like the cells of a notebook: it shares the namespace of the nearest
// standalone block above it and of the continuing blocks between them, its chain, and running it first runs the blocks
// of its chain above it that have not run yet. Such a block is marked as continuing from above. The code can be edited
// before it is run.
//
// A setup block, ```python {.run .setup}, has no Run button: it runs at the start of every fresh namespace of its page,
// before the block that starts it. It holds code the examples share but that is not their point, such as plotting
// helpers, and is shown collapsed (in a ??? admonition). tests/examples/run_examples.mjs runs every block the same way under Node.js.
//
// The worker and the output of a block are shared with the playground (playground.js) through window.ausaxsPython.

(() => {
    // the worker is fetched with the version of this script (see hooks/asset_version.py), so a deploy is not mixed with old files
    const workerUrl = new URL("run-python-worker.js", document.currentScript.src);
    workerUrl.search = new URL(document.currentScript.src).search;
    let worker = null;
    let generation = 0; // counts the workers started, so a new one, with an empty working directory, can be told apart
    let nextId = 0;
    let pages = 0; // each page gets its own namespace, also after instant navigation
    const handlers = new Map(); // id of a sent message -> function receiving its replies

    // Fail everything sent and not done yet, and start a new worker next time.
    function failAll(error, fields = {}) {
        for (const handle of handlers.values()) handle({ type: "done", error, figures: [], files: null, ...fields });
        handlers.clear();
        worker = null;
    }

    // Send a message to the worker (see run-python-worker.js for the messages), passing its replies to onMessage.
    // Returns a promise of the final reply, {type: "done", error, ...}.
    function send(message, onMessage = () => {}) {
        if (!worker) {
            worker = new Worker(workerUrl, { type: "module" });
            generation++;
            worker.onmessage = ({ data }) => handlers.get(data.id)?.(data);
            // the worker failed to load, e.g. the CDN is blocked
            worker.onerror = (e) => failAll(`Could not start Python: ${e.message || "network error"}`);
        }
        const id = nextId++;
        return new Promise((resolve) => {
            handlers.set(id, (reply) => {
                onMessage(reply);
                if (reply.type === "done") {
                    handlers.delete(id);
                    resolve(reply);
                }
            });
            worker.postMessage({ id, ...message });
        });
    }

    // Stop Python, whatever it is doing; the replies still due are {type: "done", stopped: true}. The next message
    // starts a new worker, which loads Python again (from the cache, so in a few seconds).
    function stop() {
        if (!worker) return;
        worker.terminate();
        failAll("Stopped", { stopped: true });
    }

    // AUSAXS colours its log with ANSI escapes. Its log lines are shown muted and its warnings highlighted, which
    // keeps them apart from the example's own output.
    const ANSI = /\x1b\[([\d;]*)m/g;
    function ansiClass(codes, previous) {
        let cls = previous;
        for (const code of codes.split(";").map(Number)) {
            if (code === 0) cls = "";
            else if ([31, 33, 91, 93].includes(code)) cls = "ausaxs-run__warn";
            else if ((code >= 30 && code <= 37) || (code >= 90 && code <= 97)) cls = "ausaxs-run__log";
        }
        return cls;
    }

    // The output of a block in an element: its printed lines, an error, and the figures. The element is hidden while
    // it is empty, unless keepShown.
    class Output {
        constructor(element, keepShown = false) {
            this.element = element;
            this.keepShown = keepShown;
            this.clear();
        }

        update() {
            if (!this.keepShown) this.element.hidden = !this.element.childElementCount;
        }

        clear() {
            this.element.replaceChildren();
            this.text = null;
            this.ansi = "";
            this.update();
        }

        print(text, stream) {
            if (!this.text) {
                this.text = document.createElement("pre");
                this.element.append(this.text);
                this.update();
            }
            const line = document.createDocumentFragment();
            let cls = stream === "stderr" ? "ausaxs-run__warn" : this.ansi;
            let at = 0;
            const append = (part) => {
                if (!part) return;
                const span = document.createElement("span");
                span.className = cls;
                span.textContent = part;
                line.append(span);
            };
            for (const match of text.matchAll(ANSI)) {
                append(text.slice(at, match.index));
                cls = ansiClass(match[1], cls);
                at = match.index + match[0].length;
            }
            append(text.slice(at) + "\n");
            if (stream !== "stderr") this.ansi = cls;
            this.text.append(line);
        }

        // the final reply of a run: its error, if any, and its figures
        done({ error, figures }) {
            if (error) this.element.append(Object.assign(document.createElement("pre"), { className: "ausaxs-run__error", textContent: error }));
            for (const src of figures) {
                const alt = src.startsWith("data:image/gif") ? "Animation produced by the example" : "Figure produced by the example";
                this.element.append(Object.assign(document.createElement("img"), { src, alt }));
            }
            this.update();
        }
    }

    class Block {
        constructor(div, cell, chain) {
            this.cell = cell;
            this.chain = chain; // the blocks sharing a namespace, headed by a standalone block
            chain.blocks.push(this);
            this.code = div.querySelector("code");
            this.original = this.code.innerHTML;
            this.ran = false;

            this.code.contentEditable = "plaintext-only";
            this.code.spellcheck = false;
            this.code.setAttribute("aria-label", "Python code, editable");
            this.code.addEventListener("input", () => { this.reset.hidden = false; });

            const bar = document.createElement("div");
            bar.className = "ausaxs-run__bar";
            this.button = Object.assign(document.createElement("button"), { type: "button", className: "ausaxs-run__button", textContent: "Run" });
            this.button.title = "Run this example in your browser";
            this.button.addEventListener("click", () => cell.run(this));
            this.reset = Object.assign(document.createElement("button"), { type: "button", className: "ausaxs-run__reset", textContent: "Reset code", hidden: true });
            this.reset.addEventListener("click", () => {
                this.code.innerHTML = this.original;
                this.reset.hidden = true;
            });
            this.status = Object.assign(document.createElement("span"), { className: "ausaxs-run__status" });
            bar.append(this.button, this.reset, this.status);

            const output = Object.assign(document.createElement("div"), { className: "ausaxs-run__output", hidden: true });
            output.setAttribute("aria-live", "polite");
            this.output = new Output(output);
            div.after(bar, output);

            // a block that continues from the blocks above it is marked by an icon beside the copy button. Material adds
            // that button's nav to the pre when it mounts the block, which may be before or after this runs.
            if (!this.standalone) {
                const icon = Object.assign(document.createElement("span"), { className: "md-code__button ausaxs-run__continues" });
                icon.title = "Continues from above: this example uses what the examples above it define. Running it also runs those that have not run yet.";
                icon.setAttribute("role", "img");
                icon.setAttribute("aria-label", "Continues from above");
                const pre = div.querySelector("pre");
                const place = () => {
                    const nav = pre.querySelector(":scope > .md-code__nav");
                    if (nav) nav.prepend(icon);
                    return !!nav;
                };
                if (!place()) new MutationObserver((_, observer) => { if (place()) observer.disconnect(); }).observe(pre, { childList: true });
            }
        }

        get standalone() { return this.chain.blocks[0] === this; }

        setStatus(text) { this.status.textContent = text; }

        async execute() {
            this.output.clear();
            this.button.disabled = true;
            this.setStatus("Running…");
            // a standalone block starts its chain over, in a fresh namespace, so the blocks after it have to run again
            if (this.standalone) for (const b of this.chain.blocks) b.ran = false;
            // textContent, since innerText is empty while the setup is collapsed; it is not editable, so they agree
            const setup = this.standalone ? this.cell.setup.map((code) => code.textContent).join("\n") : "";
            const message = { code: this.code.innerText, page: this.cell.page, chain: this.chain.index, fresh: this.standalone, setup };
            const reply = await send(message, (reply) => {
                if (reply.type === "status") this.setStatus(reply.text);
                else if (reply.type === "stdout" || reply.type === "stderr") this.output.print(reply.text, reply.type);
            });
            this.output.done(reply);
            const ok = !reply.error;
            this.button.disabled = false;
            this.ran = ok;
            this.setStatus(ok ? "" : "Failed");
            return ok;
        }
    }

    // The runnable blocks of one page, in chains. Runs are queued, so they always happen in the order they were asked for.
    class Notebook {
        constructor(divs) {
            this.page = ++pages;
            this.setup = divs.filter((div) => div.classList.contains("setup")).map((div) => div.querySelector("code"));
            const chains = [];
            for (const div of divs.filter((div) => !div.classList.contains("setup"))) {
                if (!div.classList.contains("continue") || !chains.length) chains.push({ index: chains.length, blocks: [] });
                new Block(div, this, chains.at(-1));
            }
            this.queue = Promise.resolve();
        }

        run(block) {
            // the blocks of its chain above it that have not run yet, and then the block itself
            const above = (b) => !block.standalone && b.chain.blocks.indexOf(b) < block.chain.blocks.indexOf(block);
            for (const b of block.chain.blocks) if (b === block || (above(b) && !b.ran)) b.setStatus("Waiting…");
            this.queue = this.queue.then(async () => {
                const todo = [...block.chain.blocks.filter((b) => above(b) && !b.ran), block];
                for (const [i, b] of todo.entries()) {
                    if (!(await b.execute()) && b !== block) {
                        for (const later of todo.slice(i + 1)) later.setStatus("");
                        block.setStatus("An example above failed");
                        return;
                    }
                }
            });
        }
    }

    window.ausaxsPython = {
        send,
        stop,
        Output,
        newPage: () => ++pages,
        get alive() { return !!worker; },
        get generation() { return generation; },
    };

    document$.subscribe(({ body }) => {
        const divs = [...body.querySelectorAll("div.highlight.run")];
        if (divs.length) new Notebook(divs);
    });
})();
