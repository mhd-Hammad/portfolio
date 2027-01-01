#!/bin/bash
# Installs headless Blender 5.0.1 (the bpy Python module) in a fresh Kiro sandbox (Amazon Linux 2023).
# /tmp and ~/.local are not writable there, so everything goes under $ROOT.
# Usage: bash tools/setup-blender.sh          (ROOT defaults to /projects/sandbox)
set -e
ROOT="${BLENDER_ROOT:-/projects/sandbox}"
cd "$ROOT"

# 1. Python 3.11 venv with bpy (bpy 5.0.1 wheels are only built for Python 3.11)
if [ ! -x .blender-env/bin/python ]; then
  python3.11 -m venv .blender-env
  .blender-env/bin/pip install -q bpy==5.0.1
fi

# 2. bpy needs libSM, libICE, libGL and libXt, which the sandbox lacks and dnf can't install
#    (read-only system). Download the RPMs and unpack them into a local folder instead.
mkdir -p .blender-libs/rpms .blender-libs/root .blender-libs/cache .blender-libs/log
cd .blender-libs/rpms
O="--setopt=logdir=$PWD/../log --setopt=cachedir=$PWD/../cache --setopt=persistdir=$PWD/../cache -q"
for pkg in libSM libICE libglvnd libglvnd-glx mesa-libGL libXt; do
  url=$(dnf $O repoquery --location --arch x86_64 --latest-limit 1 "$pkg" 2>/dev/null | grep '^http' | head -1)
  [ -n "$url" ] && curl -sLO "$url"
done
cd ../root
for f in ../rpms/*.rpm; do rpm2archive - < "$f" | tar xz; done   # no cpio/bsdtar in the sandbox
cd "$ROOT"

# 3. Check
LD_LIBRARY_PATH=$ROOT/.blender-libs/root/usr/lib64 .blender-env/bin/python -c "import bpy; print('blender', bpy.app.version_string)"
