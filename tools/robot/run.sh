#!/bin/bash
# Runs a Blender (bpy) script with the sandbox paths. Usage: ./run.sh build.py --glb
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="${BLENDER_ROOT:-/projects/sandbox}"
mkdir -p "$HERE/cfg" "$HERE/tmp"
export BLENDER_USER_RESOURCES=$HERE/cfg BLENDER_USER_CONFIG=$HERE/cfg BLENDER_USER_SCRIPTS=$HERE/cfg/scripts
export TMPDIR=$HERE/tmp TEMP=$HERE/tmp TMP=$HERE/tmp
export LD_LIBRARY_PATH=$ROOT/.blender-libs/root/usr/lib64
cd "$HERE"
exec "$ROOT/.blender-env/bin/python" "$@"
