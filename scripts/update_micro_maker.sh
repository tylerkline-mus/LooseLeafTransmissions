#!/bin/bash
# Updates micro-maker.json and saves it. GitHub starts scheduled jobs hours late, so a run that begins in the
# morning of a release day stays on until the episode is out (8:00 Eastern) and checks every two minutes.
export TZ=America/New_York
due()  { python3 -c "import json,sys;d=json.load(open('micro-maker.json'));t=sys.argv[1];sys.exit(not(any(x['d']==t for x in d['next']) and not any(e['d']==t for e in d['episodes'])))" "$(date +%F)"; }
save() {
  python3 scripts/build_micro_maker.py || return 1
  git add micro-maker.json
  git diff --cached --quiet && return 0
  for try in 1 2 3; do
    git fetch -q origin main && git reset -q --mixed origin/main && git add micro-maker.json
    git diff --cached --quiet && return 0
    git commit -qm "Update micro/Maker episodes" && git push -q origin HEAD:main && return 0
    sleep 5
  done
  return 1
}
git config user.name "micro/Maker updater"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
save; ok=$?
[ "$1" = wait ] || exit $ok
now=$((10#$(date +%H) * 60 + 10#$(date +%M)))
if [ $now -ge 170 ] && [ $now -lt 525 ] && due; then            # 2:50 to 8:45; a job may last six hours
  [ $now -lt 481 ] && { echo "Waiting for 8:01"; sleep $(( (481 - now) * 60 )); }
  while due && [ $((10#$(date +%H) * 60 + 10#$(date +%M))) -lt 525 ]; do save; ok=$?; due && sleep 120; done
fi
exit $ok
