// The files of the playground folder, kept in the IndexedDB of the site (database "ausaxs-playground"), so they
// survive a reload; they never leave the browser. This module is shared by the page (playground.js), which lists,
// adds, removes and downloads the files here while Python is not running, and by the worker (run-python-worker.js),
// which copies them into Python's working directory when Python starts and writes back the files the code created,
// changed or removed after every run. Only the files at the top of the folder are kept, not its subfolders.
//
// Two object stores: "files", {name, size, modified} per file, for a quick listing, and "contents", its bytes, both
// under the name of the file. The example files are not stored: the worker writes them into the folder when they are
// missing, so they are always there for the examples; a file of the same name in the store takes their place.

export const EXAMPLES = ["2epe.pdb", "2epe.dat", "Ag_crystal.cif", "LAR1-2-full.pdb", "LAR1-2-full.dat", "2epe-md.pdb", "2epe-md.npy"];
export const DATABASE = "ausaxs-playground";

let connection = null;

// The database, opened once. It closes when it is to be deleted (the privacy page), so it does not block that.
export function open() {
    return connection ??= new Promise((resolve, reject) => {
        const request = indexedDB.open(DATABASE, 1);
        request.onupgradeneeded = () => {
            request.result.createObjectStore("files");
            request.result.createObjectStore("contents");
        };
        request.onsuccess = () => {
            const db = request.result;
            db.onversionchange = () => {
                db.close();
                connection = null;
            };
            resolve(db);
        };
        request.onerror = () => reject(request.error);
    }).catch((e) => {
        connection = null;
        throw e;
    });
}

// Do something with the object stores in one transaction, and give the result of the request it returns, if any.
async function transaction(mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(["files", "contents"], mode);
        const request = action(tx.objectStore("files"), tx.objectStore("contents"));
        tx.oncomplete = () => resolve(request?.result);
        tx.onerror = tx.onabort = () => reject(tx.error);
    });
}

export function checkName(name) {
    if (!name || name.includes("/") || name === "." || name === "..") throw new Error(`not a file name: ${name}`);
}

// [{name, size, modified}], sorted by name
export async function list() {
    const files = await transaction("readonly", (meta) => meta.getAll());
    return files.sort((a, b) => a.name.localeCompare(b.name));
}

// The bytes of a file, a Uint8Array, or undefined if there is no such file.
export const read = (name) => transaction("readonly", (meta, contents) => contents.get(name));

// [{name, size, modified, data}], every file with its bytes (both stores list them in the order of their names)
export async function readAll() {
    let files = [];
    let data = [];
    await transaction("readonly", (meta, contents) => {
        meta.getAll().onsuccess = (e) => { files = e.target.result; };
        contents.getAll().onsuccess = (e) => { data = e.target.result; };
    });
    return files.map((file, i) => ({ ...file, data: data[i] }));
}

export function write(name, data, modified = Date.now()) {
    checkName(name);
    return transaction("readwrite", (meta, contents) => {
        meta.put({ name, size: data.length, modified }, name);
        contents.put(data, name);
    });
}

export const remove = (name) => transaction("readwrite", (meta, contents) => {
    meta.delete(name);
    contents.delete(name);
});

export const clear = () => transaction("readwrite", (meta, contents) => {
    meta.clear();
    contents.clear();
});
