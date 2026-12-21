#!/bin/bash
# build, commit and push the site. Token lives in /tmp/ghtoken.
set -e
cd "$(dirname "$0")"
python3 build.py
git add -A
git -c commit.gpgsign=false commit -q -m "${1:-تحديث الموقع}" || echo "nothing to commit"
git push "https://x-access-token:$(cat /tmp/ghtoken)@github.com/Hossamtawfek666/drosi-lectures.git" main:main
