import { watch } from "node:fs";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import sirv from "sirv";

const flag = name => process.argv.find(arg => arg.startsWith("--" + name + "="))?.split("=")[1];
const host = flag("host") || "127.0.0.1";
const port = Number(flag("port") || 8080);
const server = createServer(sirv("_site", { dev: true, dotfiles: true }));

// A fresh process reloads the extension modules. Coalesce edits during a build.
let running = false, pending = false;
function build() {
  if (running) return void (pending = true);
  running = true;
  spawn(process.execPath, ["build.ts"], { stdio: "inherit" }).on("exit", code => {
    if (!code && !server.listening) server.listen(port, host, () => console.log(`http://${host}:${port}/`));
    running = false;
    if (pending) {
      pending = false;
      build();
    }
  });
}
for (const dir of ["public", "pages", "_includes", "extensions"]) watch(dir, { recursive: true }, build);
watch(".", (_, file) => { if (file?.match(/\.(js|ts)$/)) build(); });
build();
