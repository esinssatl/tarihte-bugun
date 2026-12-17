"""Boot real iOS simulators and capture unsigned app launch review screens.

This is a launch smoke test, not signed-device or UI interaction certification.
Only simulator devices created by this script are used or deleted.
"""
import json
import os
from pathlib import Path
import plistlib
import re
import struct
import subprocess
import time

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "build/Build/Products/Debug-iphonesimulator/App.app"
OUT = ROOT / "ios-simulator-smoke"
OUT.mkdir(exist_ok=True)
with (APP / "Info.plist").open("rb") as file:
    bundle_id = plistlib.load(file)["CFBundleIdentifier"]
expected_id = json.loads((ROOT / "capacitor.config.json").read_text())["appId"]
assert bundle_id == expected_id

# Explicit Apple screenshot-size-compatible simulator types. Match real
# installed runtime and device type metadata rather than guessing a UDID.
TARGETS = {
    "iphone-medium": (
        ("iPhone 17 Pro", "iPhone 16 Pro", "iPhone 17", "iPhone 16", "iPhone 15 Pro"),
        {(1206, 2622), (1179, 2556)},
    ),
    "ipad-13": (
        ("iPad Pro 13-inch (M5)", "iPad Pro 13-inch (M4)", "iPad Air 13-inch (M3)",
         "iPad Air 13-inch (M2)", "iPad Pro (13-inch) (M4)", "iPad Pro (13-inch) (M5)",
         "iPad Pro (12.9-inch) (6th generation)"),
        {(2064, 2752), (2048, 2732)},
    ),
}

def command(*args, timeout=120, check=True):
    result = subprocess.run(["xcrun", "simctl", *map(str, args)], text=True,
                            capture_output=True, timeout=timeout, check=False)
    if check and result.returncode:
        raise RuntimeError("simctl " + str(args[0]) + " failed: " + result.stderr.strip())
    return result

def version(runtime):
    return tuple(int(n) for n in re.findall(r"\d+", runtime.get("version", "")))

def normalize(name):
    return re.sub(r"[^a-z0-9]", "", name.lower())

metadata = json.loads(command("list", "-j").stdout)
runtimes = sorted(
    (r for r in metadata["runtimes"] if r.get("isAvailable") and
     r["identifier"].startswith("com.apple.CoreSimulator.SimRuntime.iOS-")),
    key=version, reverse=True,
)
if not runtimes:
    raise RuntimeError("No available iOS simulator runtime")
runtime = runtimes[0]
report = {
    "source_commit": os.environ.get("GITHUB_SHA", "local"),
    "bundle_id": bundle_id,
    "runtime": runtime["name"],
    "type": "Native iOS simulator startup screenshots only; unsigned build",
    "screenshots": [],
}

def screenshot_dimensions(path):
    with path.open("rb") as png:
        assert png.read(8) == b"\x89PNG\r\n\x1a\n"
        assert png.read(8)[4:] == b"IHDR"
        return struct.unpack(">II", png.read(8))

def capture(label, candidates, allowed_dimensions):
    types = {normalize(t["name"]): t for t in metadata["devicetypes"]}
    kind = next((types[normalize(name)] for name in candidates if normalize(name) in types), None)
    if kind is None:
        raise RuntimeError("No required simulator device type installed for " + label)
    udid = command("create", "TarihteBugun-Smoke-" + label,
                   kind["identifier"], runtime["identifier"]).stdout.strip()
    try:
        print(f"Booting {kind['name']} ({runtime['name']})", flush=True)
        command("boot", udid, timeout=120)
        command("bootstatus", udid, "-b", timeout=360)
        command("ui", udid, "appearance", "light", check=False)
        command("status_bar", udid, "override", "--time", "9:41", "--dataNetwork", "wifi",
                "--wifiMode", "active", "--wifiBars", "3", "--batteryState", "unplugged",
                "--batteryLevel", "100", check=False)
        command("install", udid, str(APP), timeout=120)
        launch = command("launch", udid, bundle_id, timeout=120)
        match = re.search(r":\s*(\d+)\s*$", launch.stdout)
        if not match:
            raise RuntimeError("Could not confirm simulator process ID: " + launch.stdout)
        pid = int(match.group(1))
        time.sleep(18)  # allow initial live network content / fallback UI to render
        # Simulator processes run on the same macOS host.
        subprocess.run(["ps", "-p", str(pid), "-o", "pid="], check=True, capture_output=True)
        path = OUT / (label + ".png")
        command("io", udid, "screenshot", str(path))
        dimensions = screenshot_dimensions(path)
        if dimensions not in allowed_dimensions:
            raise RuntimeError(f"Unexpected screenshot dimensions for {label}: {dimensions}")
        report["screenshots"].append({"file": path.name, "device": kind["name"],
                                      "pixels": list(dimensions), "launch_process_alive": True})
        print(f"Captured {label} {dimensions}", flush=True)
    finally:
        command("shutdown", udid, timeout=120, check=False)
        command("delete", udid, timeout=120, check=False)

try:
    for label, (candidates, dimensions) in TARGETS.items():
        capture(label, candidates, dimensions)
finally:
    (OUT / "report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
