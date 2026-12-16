"""Bloondle developer tool.

  python dev.py serve              open the game in your browser
  python dev.py online             let others play it over the internet, from this PC
  python dev.py reroll             change today's tower to a random different one
  python dev.py set perma spike    make today's tower the one you name
  python dev.py reset              go back to the normal tower for today
  python dev.py today              show today's tower (spoiler)

Add --show to reroll to see which tower it picked.
"""
import argparse
import json
import os
import random
import re
import shutil
import subprocess
import sys
import threading
import unicodedata
import urllib.request
import webbrowser
from datetime import date
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SITE = Path(__file__).resolve().parent / "docs"
TOWER_DIR = SITE / "towers"
TYPES = ["primary", "military", "magic", "support"]  # the folders in docs/towers
MASK = 0xFFFFFFFF


# --- The daily pick. docs/js/daily.js does the same; tests/picks.json keeps them in step. ---

def _random_numbers(seed):
    """The mulberry32 generator: whole numbers from 0 to 2**32 - 1."""
    a = seed & MASK
    while True:
        a = (a + 0x6D2B79F5) & MASK
        t = ((a ^ (a >> 15)) * (a | 1)) & MASK
        t = ((t + (((t ^ (t >> 7)) * (t | 61)) & MASK)) & MASK) ^ t
        yield t ^ (t >> 14)


def _shuffled(ids, cycle):
    numbers = _random_numbers(cycle * 2654435761 + 12345)
    order = list(ids)
    for i in range(len(order) - 1, 0, -1):
        j = next(numbers) % (i + 1)
        order[i], order[j] = order[j], order[i]
    return order


def pick_upgrade(data, overrides, key):
    """The id of the upgrade for the day `key` (YYYY-MM-DD)."""
    ids = sorted(u["id"] for u in data["upgrades"])
    if overrides.get(key) in ids:
        return overrides[key]
    day = (date.fromisoformat(key) - date.fromisoformat(data["epoch"])).days
    cycle, position = divmod(day, len(ids))
    order = _shuffled(ids, cycle)
    if order[0] == _shuffled(ids, cycle - 1)[-1]:  # would repeat yesterday's upgrade
        order[0], order[1] = order[1], order[0]
    return order[position]


# --- Files ---

def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))  # -sig: Notepad can add a BOM


def tower_files(tower_dir):
    return [file for folder in TYPES for file in sorted((tower_dir / folder).glob("*.json"))]


def upgrades_of(tower):
    """The upgrades of a tower. Druid's third upgrade on the middle path is druid-030, its paragon druid-paragon."""
    for p, path in enumerate(tower["upgrades"]):
        for tier, upgrade in enumerate(path, 1):
            code = "".join(str(tier) if other == p else "0" for other in range(3))
            yield {"id": f"{tower['id']}-{code}", "tower": tower["name"], **upgrade}
    if "paragon" in tower:
        yield {"id": f"{tower['id']}-paragon", "tower": tower["name"], **tower["paragon"]}


def load_towers(tower_dir):
    """Every tower and its upgrades. A tower's folder is its type and its file name is its id."""
    towers = []
    for file in tower_files(tower_dir):
        try:
            towers.append({"id": file.stem, "category": file.parent.name.capitalize(), **read_json(file)})
        except ValueError as error:
            raise ValueError(f"{file} is not valid JSON: {error}") from error
    upgrades = [upgrade for tower in towers for upgrade in upgrades_of(tower)]
    return {**read_json(tower_dir / "index.json"), "towers": towers, "upgrades": upgrades}


def update_index(tower_dir):
    """List the tower files in index.json, because a web page cannot look inside a folder."""
    path = tower_dir / "index.json"
    index = read_json(path)
    files = [f"{file.parent.name}/{file.stem}" for file in tower_files(tower_dir)]
    if index["towers"] != files:
        path.write_text(json.dumps({**index, "towers": files}, indent=2) + "\n", encoding="utf-8", newline="\n")


def load_overrides(tower_dir):
    try:
        overrides = read_json(tower_dir / "overrides.json")
    except (OSError, ValueError):
        return {}
    return overrides if isinstance(overrides, dict) else {}


def save_overrides(tower_dir, overrides):
    text = json.dumps(dict(sorted(overrides.items())), indent=2) + "\n"
    (tower_dir / "overrides.json").write_text(text, encoding="utf-8", newline="\n")


# --- Finding an upgrade by name, typed as loosely as in the game (see search in game.js) ---

def plain(text):
    """Lower case words without accents or punctuation: "M.O.A.R Glaives 4-0-0" is "moar glaives 400"."""
    text = "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c))
    words = re.sub(r"[^a-z0-9]+", " ", re.sub(r"[.'\u2019]", "", text.lower())).strip()
    return re.sub(r"\b(\d) (\d) (\d)\b", r"\1\2\3", words)


def singular(word):
    return word[:-1] if len(word) > 3 and word.endswith("s") else word


def find_upgrades(data, text):
    """Upgrades that fit the text. An exact name or id beats a partial one."""
    def whole(value):
        return singular(plain(value).replace(" ", ""))

    if not plain(text):
        return []
    exact = [u for u in data["upgrades"] if whole(text) in (whole(u["name"]), whole(u["id"]))]
    words = [singular(word) for word in plain(text).split()]
    partly = [
        u for u in data["upgrades"]
        if all(any(name.startswith(word) for name in plain(f"{u['name']} {u['id']}").split()) for word in words)
    ]
    return exact or partly


def full_name(upgrade):
    return f"{upgrade['name']} ({upgrade['tower']})"


# --- Web server ---

class SiteHandler(SimpleHTTPRequestHandler):
    server_version = "Bloondle"
    protocol_version = "HTTP/1.1"  # lets the browser use one connection for many files
    # Windows can report .js as plain text, which browsers refuse to run as a module.
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript", ".json": "application/json",
        ".css": "text/css", ".svg": "image/svg+xml",
    }

    def end_headers(self):
        # Browsers keep the files, but ask whether they changed. A changed day is never kept.
        kept = not self.path.startswith("/towers/overrides.json")
        self.send_header("Cache-Control", "no-cache" if kept else "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


class SiteServer(ThreadingHTTPServer):
    allow_reuse_address = False  # on Windows, True would let two servers share one port
    request_queue_size = 128  # the page asks for all tower files at once; the normal 5 refuses some


def make_server(folder, port):
    return SiteServer(("127.0.0.1", port), partial(SiteHandler, directory=str(folder)))


def already_running(port):
    """Whether this game, and not some other program, answers on the port."""
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/", timeout=1) as response:
            return response.headers.get("Server", "").startswith("Bloondle")
    except (OSError, ValueError):
        return False


def start_server(port):
    """A server on the port, or on one of the next if another program has it. None if all are taken."""
    for candidate in range(port, port + 20):
        try:
            return make_server(SITE, candidate)
        except OSError:
            continue
    print(f"Ports {port} to {port + 19} are all in use. Try --port with another number.")
    return None


def serve(port, open_browser):
    # Browsers keep progress per address, so a second copy on another port would look empty.
    if already_running(port):
        url = f"http://localhost:{port}/"
        print(f"Bloondle is already running at {url}")
        if open_browser:
            webbrowser.open(url)
        return 0
    server = start_server(port)
    if server is None:
        return 1
    url = f"http://localhost:{server.server_address[1]}/"
    print(f"Bloondle is running at {url}\nPress Ctrl+C to stop.", flush=True)
    if server.server_address[1] != port:
        print(f"Another program uses port {port}. Progress made there does not show up here.", flush=True)
    if open_browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("Stopped.")
    finally:
        server.server_close()
    return 0


# --- Online, through a Cloudflare Tunnel ---

def find_cloudflared():
    """The command that starts cloudflared, or None. A fresh install is not on the PATH yet."""
    folders = [Path(os.environ.get(name, "")) / "cloudflared" for name in ("ProgramFiles(x86)", "ProgramFiles")]
    found = shutil.which("cloudflared") or next((f for f in (d / "cloudflared.exe" for d in folders) if f.is_file()), None)
    return [str(found)] if found else None


def public_address(line):
    """The address in a line of cloudflared's output, if there is one."""
    match = re.search(r"https://(?!api\.)[a-z0-9-]+\.trycloudflare\.com", line)
    return match.group() if match else None


def say_when_reachable(address, stopped, pause=10):
    """Cloudflare can take many minutes before a new address works, so this keeps trying it."""
    while not stopped.is_set():
        try:
            with urllib.request.urlopen(address, timeout=10):
                print(f"The address works now. Share it: {address}", flush=True)
                return
        except (OSError, ValueError):
            stopped.wait(pause)


def online(port, cloudflared):
    """Serves the game and a tunnel to it until the window is closed."""
    server = None
    if not (port and already_running(port)):
        server = start_server(port)
        if server is None:
            return 1
        threading.Thread(target=server.serve_forever, daemon=True).start()
        port = server.server_address[1]
    tunnel = subprocess.Popen(
        [*cloudflared, "tunnel", "--no-autoupdate", "--url", f"http://127.0.0.1:{port}"],
        stderr=subprocess.PIPE, encoding="utf-8", errors="replace",
    )
    stopped = threading.Event()
    try:
        print("Connecting to Cloudflare...", flush=True)
        for line in tunnel.stderr:
            address = public_address(line)
            if address:
                print(f"\nBloondle's address:\n\n  {address}\n\nKeep this window open. Closing it takes the "
                      "game offline, and the next start gives a new address.\n\nWaiting until the address works. "
                      "This can take 20 minutes or more; restarting only starts the wait again.", flush=True)
                threading.Thread(target=say_when_reachable, args=(address, stopped), daemon=True).start()
            elif re.search(r"\bERR\b", line):
                print(line.rstrip(), flush=True)
        print("The tunnel stopped, so the game is offline. Run this again for a new address.")
        return 1
    except KeyboardInterrupt:
        print("Stopped. The game is offline.")
        return 0
    finally:
        stopped.set()
        tunnel.terminate()
        tunnel.stderr.close()
        tunnel.wait()
        if server:
            server.shutdown()
            server.server_close()


# --- Commands ---

def main(argv=None, tower_dir=TOWER_DIR, today=None):
    parser = argparse.ArgumentParser(
        prog="python dev.py", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    commands = parser.add_subparsers(dest="command", required=True, metavar="command")
    serve_args = commands.add_parser("serve", help="open the game in your browser")
    serve_args.add_argument("--port", type=int, default=8000)
    serve_args.add_argument("--no-open", action="store_true", help="do not open the browser")
    online_args = commands.add_parser("online", help="let others play it over the internet, from this PC")
    online_args.add_argument("--port", type=int, default=8000)
    reroll_args = commands.add_parser("reroll", help="change today's tower to a random different one")
    reroll_args.add_argument("--show", action="store_true", help="also say which tower it is")
    set_args = commands.add_parser("set", help="choose today's tower by name")
    set_args.add_argument("name", nargs="+")
    commands.add_parser("reset", help="go back to the normal tower for today")
    commands.add_parser("today", help="show today's tower (spoiler)")
    args = parser.parse_args(argv)

    update_index(tower_dir)
    if args.command == "serve":
        return serve(args.port, not args.no_open)
    if args.command == "online":
        cloudflared = find_cloudflared()
        if not cloudflared:
            print("This needs Cloudflare's tunnel program. Install it with:\n  winget install Cloudflare.cloudflared")
            return 1
        return online(args.port, cloudflared)

    today = today or date.today().isoformat()
    try:
        data = load_towers(tower_dir)
    except ValueError as error:
        print(error)
        return 1
    overrides = load_overrides(tower_dir)
    names = {u["id"]: full_name(u) for u in data["upgrades"]}
    current = pick_upgrade(data, overrides, today)

    if args.command == "today":
        changed = " (changed by you)" if overrides.get(today) in names else ""
        print(f"Tower for {today}: {names[current]}{changed}")
        return 0

    if args.command == "reroll":
        overrides[today] = random.choice([i for i in names if i != current])
        save_overrides(tower_dir, overrides)
        shown = f": {names[overrides[today]]}" if args.show else ". No spoilers; add --show to see it"
        print(f"New tower for {today}{shown}.\nGo back to the game to play it.")
        return 0

    if args.command == "set":
        typed = " ".join(args.name)
        matches = find_upgrades(data, typed)
        if len(matches) != 1:
            if matches:
                more = f", and {len(matches) - 15} more" if len(matches) > 15 else ""
                print(f'"{typed}" fits more than one tower: {", ".join(map(full_name, matches[:15]))}{more}')
            else:
                print(f'No tower matches "{typed}". Try a name such as Perma-Spike, or Spike Factory to see all of those.')
            return 1
        overrides[today] = matches[0]["id"]
        save_overrides(tower_dir, overrides)
        print(f"Tower for {today} is now {full_name(matches[0])}.\nGo back to the game to play it.")
        return 0

    overrides.pop(today, None)  # reset
    save_overrides(tower_dir, overrides)
    print(f"Back to the normal tower for {today}.\nGo back to the game to play it.")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(errors="replace")  # a terminal may lack the letters of a name like Pouākai
    sys.exit(main())
