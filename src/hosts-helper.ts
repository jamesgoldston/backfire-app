import { requireUser } from "./auth";
import { isLocalDashboardHost } from "./html";
import { jsonError } from "./http";
import { allCurrentBaitHostnames, getInstitution, listInstitutions } from "./institutions";
import type { AppEnv } from "./types";

function localFlag(request: Request): boolean {
  const url = new URL(request.url);
  if (url.searchParams.get("local") === "1") {
    return true;
  }
  return isLocalDashboardHost(url.hostname);
}

function selectedHostnames(request: Request): { hostnames: string[]; label: string; marker: string } {
  const url = new URL(request.url);
  const institutionId = (url.searchParams.get("institution") ?? "").trim().toLowerCase();
  const institution = institutionId ? getInstitution(institutionId) : null;
  if (institution) {
    return {
      hostnames: institution.currentHostnames,
      label: institution.name,
      marker: institution.id,
    };
  }
  return {
    hostnames: allCurrentBaitHostnames(),
    label: listInstitutions()
      .map((item) => item.name)
      .join(", "),
    marker: "bait",
  };
}

function windowsScript(local: boolean, hostnames: string[], label: string, marker: string): string {
  const ipBlock = local
    ? `$ips = @("127.0.0.1")`
    : `$ips = @(Resolve-DnsName -Name "backfire.app" -Type A | Where-Object { $_.IPAddress } | Select-Object -ExpandProperty IPAddress -Unique)
if (-not $ips -or $ips.Count -eq 0) {
  Write-Error "Could not resolve backfire.app. Check the network and try again."
  exit 1
}`;

  return `# Backfire hosts helper for Windows
# Maps fictional bait hostnames on this machine only.
# Institutions: ${label}
# Run from an elevated PowerShell prompt.

$ErrorActionPreference = "Stop"
${ipBlock}
$hostsPath = Join-Path $env:SystemRoot "System32\\drivers\\etc\\hosts"
$markerStart = "# BEGIN backfire-${marker}"
$markerEnd = "# END backfire-${marker}"
$names = @(${hostnames.map((name) => `"${name}"`).join(", ")})

$existing = @()
if (Test-Path $hostsPath) {
  $existing = Get-Content -Path $hostsPath
}

$kept = New-Object System.Collections.Generic.List[string]
$skip = $false
foreach ($line in $existing) {
  if ($line -eq $markerStart) { $skip = $true; continue }
  if ($line -eq $markerEnd) { $skip = $false; continue }
  if (-not $skip) { [void]$kept.Add($line) }
}

[void]$kept.Add($markerStart)
foreach ($ip in $ips) {
  foreach ($name in $names) {
    [void]$kept.Add("$ip $name")
  }
}
[void]$kept.Add($markerEnd)
Set-Content -Path $hostsPath -Value $kept -Encoding ascii
Write-Host "Bait hostnames now resolve on this machine only."
Write-Host "Open the bank hostname from the Backfire dashboard, then sign in with the session username and password."
`;
}

function unixScript(local: boolean, hostnames: string[], label: string, marker: string): string {
  const ipBlock = local
    ? `IPS="127.0.0.1"`
    : `IPS="$( (command -v dig >/dev/null && dig +short backfire.app A) || (command -v getent >/dev/null && getent ahostsv4 backfire.app | awk '{print $1}') || true )"
IPS="$(printf '%s\\n' "$IPS" | awk 'NF && $1 ~ /^[0-9.]+$/ {print $1}' | sort -u)"
if [ -z "$IPS" ]; then
  echo "Could not resolve backfire.app. Check the network and try again." >&2
  exit 1
fi`;

  return `#!/usr/bin/env bash
# Backfire hosts helper for macOS and Linux
# Maps fictional bait hostnames on this machine only.
# Institutions: ${label}
# Run with sudo.

set -euo pipefail
${ipBlock}
HOSTS_FILE="/etc/hosts"
MARKER_START="# BEGIN backfire-${marker}"
MARKER_END="# END backfire-${marker}"
NAMES="${hostnames.join(" ")}"

tmpdir="$(mktemp -d)"
trap 'rm -rf "$tmpdir"' EXIT
if [ -f "$HOSTS_FILE" ]; then
  awk -v start="$MARKER_START" -v end="$MARKER_END" '
    $0 == start { skip=1; next }
    $0 == end { skip=0; next }
    !skip { print }
  ' "$HOSTS_FILE" > "$tmpdir/hosts"
else
  : > "$tmpdir/hosts"
fi

{
  cat "$tmpdir/hosts"
  echo "$MARKER_START"
  for ip in $IPS; do
    for name in $NAMES; do
      echo "$ip $name"
    done
  done
  echo "$MARKER_END"
} > "$tmpdir/next"

if [ "$(id -u)" -ne 0 ]; then
  echo "Re-run with sudo so the helper can update $HOSTS_FILE." >&2
  exit 1
fi

cp "$tmpdir/next" "$HOSTS_FILE"
echo "Bait hostnames now resolve on this machine only."
echo "Open the bank hostname from the Backfire dashboard, then sign in with the session username and password."
`;
}

export async function handleHostsHelper(request: Request, env: AppEnv): Promise<Response> {
  const authed = await requireUser(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  const url = new URL(request.url);
  const os = (url.searchParams.get("os") ?? "").toLowerCase();
  const local = localFlag(request);
  const selected = selectedHostnames(request);
  if (os === "windows") {
    return new Response(windowsScript(local, selected.hostnames, selected.label, selected.marker), {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "content-disposition": 'attachment; filename="backfire-hosts.ps1"',
        "cache-control": "no-store",
      },
    });
  }
  if (os === "macos" || os === "linux" || os === "unix") {
    return new Response(unixScript(local, selected.hostnames, selected.label, selected.marker), {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "content-disposition": 'attachment; filename="backfire-hosts.sh"',
        "cache-control": "no-store",
      },
    });
  }
  return jsonError("Choose os=windows, os=macos, or os=linux", 400);
}

export function hostsInstructions(local: boolean): {
  local: boolean;
  hostnames: string[];
  windows: string;
  unix: string;
} {
  const hostnames = allCurrentBaitHostnames();
  const target = local ? "127.0.0.1" : "the current backfire.app address";
  return {
    local,
    hostnames,
    windows: `Open PowerShell as Administrator, then run the downloaded backfire-hosts.ps1. It maps ${hostnames.join(", ")} to ${target}.`,
    unix: `Run sudo bash backfire-hosts.sh after download. It maps ${hostnames.join(", ")} to ${target}.`,
  };
}
