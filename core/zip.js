function backup(workspace, personal, settings) {
  const files = Object.create(null);
  for (const [path, content] of Object.entries(workspace.notes))
    files["notes/" + path] = lib.strToU8(content);
  for (const path of workspace.dirs)
    files["notes/" + path + "/"] = new Uint8Array();
  files["devdock.json"] = lib.strToU8(
    JSON.stringify({ personal, settings }, null, 2),
  );
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([lib.zipSync(files)], { type: "application/zip" }),
  );
  link.download = "DevDock-" + new Date().toISOString().slice(0, 10) + ".zip";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
