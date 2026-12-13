#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
build_dir="$(mktemp -d)"
trap 'rm -rf -- "$build_dir"' EXIT
rustc --edition=2021 main.rs -o "$build_dir/the-zone"
"$build_dir/the-zone" "$@"
