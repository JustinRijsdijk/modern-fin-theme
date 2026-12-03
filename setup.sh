#!/usr/bin/env bash
# Modern Fin for Jellyfin — installer for Linux and macOS
#
# Adds (or removes) the Modern Fin @import lines in your server's
# Custom CSS (Dashboard > General > Custom CSS). Anything else already in
# your Custom CSS is kept: Modern Fin only touches the block between its
# own start/end markers.
#
# Usage:
#   ./setup.sh                         interactive
#   ./setup.sh --server http://192.168.1.10:8096 --user admin --accent blue --lite
#   ./setup.sh --server https://media.example.com --api-key <KEY> --uninstall
#
# Requires: curl, python3

set -euo pipefail

VERSION="1.0.0"
REPO="JustinRijsdijk/modern-fin-theme"
REF="${MODERN_FIN_REF:-main}"
CDN="https://cdn.jsdelivr.net/gh/${REPO}@${REF}"
MARK_START="/* modern-fin:start */"
MARK_END="/* modern-fin:end */"
CLIENT_HEADER="MediaBrowser Client=\"Modern Fin Setup\", Device=\"$(uname -s)\", DeviceId=\"modern-fin-setup\", Version=\"${VERSION}\""

SERVER=""
USERNAME=""
API_KEY=""
ACCENT=""
LITE=""
ACTION=""

bold() { printf '\033[1m%s\033[0m\n' "$*"; }
info() { printf '  %s\n' "$*"; }
ok()   { printf '  \033[32m✓\033[0m %s\n' "$*"; }
fail() { printf '  \033[31m✗\033[0m %s\n' "$*" >&2; exit 1; }

usage() {
    sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'
    exit 0
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        --server)    SERVER="${2:-}"; shift 2 ;;
        --user)      USERNAME="${2:-}"; shift 2 ;;
        --api-key)   API_KEY="${2:-}"; shift 2 ;;
        --accent)    ACCENT="${2:-}"; shift 2 ;;
        --lite)      LITE="yes"; shift ;;
        --no-lite)   LITE="no"; shift ;;
        --uninstall) ACTION="uninstall"; shift ;;
        --install)   ACTION="install"; shift ;;
        -h|--help)   usage ;;
        *) fail "Unknown option: $1 (see --help)" ;;
    esac
done

for cmd in curl python3; do
    command -v "$cmd" >/dev/null 2>&1 || fail "$cmd is required but not installed."
done

bold ""
bold "Modern Fin for Jellyfin — setup v${VERSION}"
echo

if [[ -z "$ACTION" ]]; then
    info "1) Install or update"
    info "2) Uninstall"
    read -rp "  Choose [1]: " choice
    case "${choice:-1}" in
        2) ACTION="uninstall" ;;
        *) ACTION="install" ;;
    esac
fi

if [[ -z "$SERVER" ]]; then
    read -rp "  Server URL [http://localhost:8096]: " SERVER
    SERVER="${SERVER:-http://localhost:8096}"
fi
SERVER="${SERVER%/}"
[[ "$SERVER" =~ ^https?:// ]] || SERVER="http://${SERVER}"

curl -fsS --max-time 10 "${SERVER}/System/Info/Public" >/dev/null 2>&1 \
    || fail "Can't reach a Jellyfin server at ${SERVER}."
ok "Found Jellyfin at ${SERVER}"

# ---------------------------------------------------------------- auth
TOKEN=""
if [[ -n "$API_KEY" ]]; then
    TOKEN="$API_KEY"
else
    [[ -n "$USERNAME" ]] || read -rp "  Admin username: " USERNAME
    for attempt in 1 2 3; do
        read -rsp "  Password: " MF_PASSWORD; echo
        export MF_USERNAME="$USERNAME" MF_PASSWORD
        body=$(python3 -c 'import json,os; print(json.dumps({"Username": os.environ["MF_USERNAME"], "Pw": os.environ["MF_PASSWORD"]}))')
        if response=$(curl -fsS --max-time 15 -X POST "${SERVER}/Users/AuthenticateByName" \
                -H "Content-Type: application/json" \
                -H "Authorization: ${CLIENT_HEADER}" \
                --data "$body" 2>/dev/null); then
            TOKEN=$(printf '%s' "$response" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("AccessToken",""))')
            is_admin=$(printf '%s' "$response" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("User",{}).get("Policy",{}).get("IsAdministrator",False))')
            unset MF_PASSWORD
            [[ "$is_admin" == "True" ]] || fail "That account isn't an administrator."
            break
        fi
        info "Wrong username or password (attempt ${attempt}/3)."
    done
    [[ -n "$TOKEN" ]] || fail "Couldn't sign in."
fi
AUTH="${CLIENT_HEADER}, Token=\"${TOKEN}\""
ok "Signed in"

# ------------------------------------------------------------- options
if [[ "$ACTION" == "install" ]]; then
    if [[ -z "$ACCENT" ]]; then
        echo
        info "Accent colour:"
        info "1) Violet (default)   2) Blue   3) Coral   4) Green"
        read -rp "  Choose [1]: " c
        case "${c:-1}" in 2) ACCENT="blue" ;; 3) ACCENT="coral" ;; 4) ACCENT="green" ;; *) ACCENT="violet" ;; esac
    fi
    case "$ACCENT" in violet|blue|coral|green) ;; *) fail "Unknown accent '${ACCENT}' (violet, blue, coral, green)." ;; esac

    if [[ -z "$LITE" ]]; then
        read -rp "  Use Lite mode for low-power devices (no blur or animations)? [y/N]: " l
        [[ "${l:-n}" =~ ^[Yy] ]] && LITE="yes" || LITE="no"
    fi
fi

# ------------------------------------------------- build the CSS block
BLOCK=""
if [[ "$ACTION" == "install" ]]; then
    BLOCK="${MARK_START}"$'\n'"@import url(\"${CDN}/modern-fin.css\");"
    [[ "$ACCENT" != "violet" ]] && BLOCK+=$'\n'"@import url(\"${CDN}/styles/modern-fin-${ACCENT}.css\");"
    [[ "$LITE" == "yes" ]] && BLOCK+=$'\n'"@import url(\"${CDN}/styles/modern-fin-lite.css\");"
    BLOCK+=$'\n'"${MARK_END}"
fi

# ------------------------------------------ read, merge, write branding
branding=$(curl -fsS --max-time 15 "${SERVER}/System/Configuration/branding" \
    -H "Authorization: ${AUTH}") || fail "Couldn't read the branding settings."

export MF_BLOCK="$BLOCK" MF_START="$MARK_START" MF_END="$MARK_END"
updated=$(printf '%s' "$branding" | python3 -c '
import json, os, re, sys
cfg = json.load(sys.stdin)
css = cfg.get("CustomCss") or ""
start, end, block = os.environ["MF_START"], os.environ["MF_END"], os.environ["MF_BLOCK"]
css = re.sub(re.escape(start) + r".*?" + re.escape(end) + r"\n?", "", css, flags=re.S).strip()
if block:
    # @import rules must come first in a stylesheet
    css = block + ("\n\n" + css if css else "")
cfg["CustomCss"] = css
print(json.dumps(cfg))
')

curl -fsS --max-time 15 -X POST "${SERVER}/System/Configuration/branding" \
    -H "Content-Type: application/json" \
    -H "Authorization: ${AUTH}" \
    --data "$updated" >/dev/null || fail "Couldn't save the branding settings."

echo
if [[ "$ACTION" == "install" ]]; then
    ok "Modern Fin installed (accent: ${ACCENT}, lite: ${LITE})"
    echo
    bold "Next steps"
    info "• In each client: Settings > Display > Theme > Dark"
    info "• Hard-refresh the web client (Ctrl/Cmd + Shift + R)"
else
    ok "Modern Fin removed. Your other Custom CSS was kept."
fi
echo
