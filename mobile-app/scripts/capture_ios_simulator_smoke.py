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

def retry_timeout(*args, timeout, attempts=2):
    """Retry only timed-out simulator operations; real command failures still fail."""
    for attempt in range(1, attempts + 1):
        print(f"simctl {args[0]}: attempt {attempt}/{attempts} (limit {timeout}s)", flush=True)
        try:
            return command(*args, timeout=timeout)
        except subprocess.TimeoutExpired:
            if attempt == attempts:
                raise
            print(f"simctl {args[0]} timed out; retrying after a short pause", flush=True)
            time.sleep(10)

def optional_command(*args, timeout=45):
    """Cosmetic overrides and cleanup must not obscure the actual smoke-test result."""
    try:
        result = command(*args, timeout=timeout, check=False)
        if result.returncode:
            print(f"::warning::simctl {args[0]} returned {result.returncode}: {result.stderr.strip()}", flush=True)
    except (subprocess.TimeoutExpired, OSError) as exc:
        print(f"::warning::simctl {args[0]} could not complete: {exc}", flush=True)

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
    "failures": [],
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
        try:
            command("boot", udid, timeout=120)
        except subprocess.TimeoutExpired:
            # boot may already have started; wait for its observable boot status.
            print("Boot command timed out; checking boot status before proceeding", flush=True)
        retry_timeout("bootstatus", udid, "-b", timeout=420)
        # Slow hosted Intel simulators can exceed the former two-minute install limit.
        # Retry timeouts only, and confirm the app is actually installed before launching.
        retry_timeout("install", udid, str(APP), timeout=300)
        command("get_app_container", udid, bundle_id, "app", timeout=90)
        optional_command("ui", udid, "appearance", "light")
        optional_command("status_bar", udid, "override", "--time", "9:41", "--dataNetwork", "wifi",
                         "--wifiMode", "active", "--wifiBars", "3", "--batteryState", "unplugged",
                         "--batteryLevel", "100")
        print(f"Launching {bundle_id} on {kind['name']}", flush=True)
        launch = command("launch", udid, bundle_id, timeout=180)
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
        optional_command("shutdown", udid, timeout=90)
        optional_command("delete", udid, timeout=90)

try:
    for label, (candidates, dimensions) in TARGETS.items():
        try:
            capture(label, candidates, dimensions)
        except (RuntimeError, subprocess.SubprocessError, OSError, AssertionError) as exc:
            report["failures"].append({"device": label, "error": str(exc)})
            print(f"::error::{label} smoke test failed: {exc}", flush=True)
    if report["failures"] or len(report["screenshots"]) != len(TARGETS):
        raise RuntimeError("Native simulator launch verification incomplete; see report.json and logs")
finally:
    (OUT / "report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
