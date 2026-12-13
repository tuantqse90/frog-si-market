#!/bin/sh
# Copies the shared helper into every skill, so each skill folder works on its own once installed.
cd "$(dirname "$0")/../skills" || exit 1
for d in */; do
  [ "$d" = "_shared/" ] && continue
  [ -d "$d/scripts" ] && cp _shared/frog_api.py "$d/scripts/frog_api.py"
done
echo "helper synced"
