const parent = (path) => path.split("/").slice(0, -1).join("/");
const leaf = (path) => path.split("/").pop();
const join = (dir, name) => (dir ? dir + "/" + name : name);
const titleOf = (path) => leaf(path).replace(/\.md$/i, "");
function validName(name) {
  if (!name.trim() || /[<>:"/\\|?*\x00-\x1f]|[. ]$/.test(name))
    throw Error("Choose a valid file name");
  return name;
}
const diskFS = (() => {
  async function directory(root, path) {
    for (const name of path.split("/").filter(Boolean))
      root = await root.getDirectoryHandle(name);
    return root;
  }
  async function scan(root, path = "", data = { notes: {}, dirs: [] }) {
    for await (const [name, entry] of root.entries()) {
      const key = join(path, name);
      if (entry.kind === "directory") {
        data.dirs.push(key);
        await scan(entry, key, data);
      } else if (/\.md$/i.test(name))
        data.notes[key] = await (await entry.getFile()).text();
    }
    return data;
  }
  async function create(root, path, dir = false) {
    const folder = await directory(root, parent(path)),
      name = leaf(path);
    for await (const key of folder.keys())
      if (key.toLowerCase() === name.toLowerCase())
        throw Error("Already exists on disk");
    return dir
      ? folder.getDirectoryHandle(name, { create: true })
      : folder.getFileHandle(name, { create: true });
  }
  async function check(root, path, previous) {
    const f = await (
      await directory(root, parent(path))
    ).getFileHandle(leaf(path));
    if ((await (await f.getFile()).text()) !== previous)
      throw Error("File changed on disk. Export a backup before refreshing.");
    return f;
  }
  async function write(root, path, text, previous) {
    const file =
      previous === undefined
        ? await create(root, path)
        : await check(root, path, previous);
    const writer = await file.createWritable();
    try {
      await writer.write(text);
      await writer.close();
    } catch (e) {
      await writer.abort().catch(() => {});
      throw e;
    }
  }
  async function remove(root, path, dir, previous) {
    const folder = await directory(root, parent(path));
    if (!dir) await check(root, path, previous);
    await folder.removeEntry(leaf(path), { recursive: dir });
  }
  return { scan, create, write, remove, check };
})();
