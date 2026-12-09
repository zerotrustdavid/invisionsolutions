#!/bin/bash
# usage: e2e/serve.sh <port>
# Starts the production build (`next start`) from the repository root and proves
# the server answering is the one just started: the port must be free first, and
# the server's own banner must report the Next.js version in package-lock.json.
# A bare "something answered" is not accepted, because a stale server answers too.
set -u
port=$1
log="${RUNNER_TEMP:-${TMPDIR:-/tmp}}/next-start-$port.log"
want=$(node -p "require('./package-lock.json').packages['node_modules/next'].version")
if curl -s -o /dev/null --max-time 2 "http://localhost:$port/"; then
  echo "REFUSING: something is already listening on $port"; exit 3
fi
(npx next start -p "$port" > "$log" 2>&1 &)
for _ in $(seq 1 60); do
  curl -s -o /dev/null "http://localhost:$port/" && break; sleep 1
done
if grep -q "EADDRINUSE" "$log"; then echo "FAILED: EADDRINUSE"; cat "$log"; exit 4; fi
if ! grep -q "Next.js $want" "$log"; then
  echo "WRONG SERVER: wanted Next.js $want, the log says:"; cat "$log"; exit 5
fi
if ! curl -s -o /dev/null --fail "http://localhost:$port/"; then
  echo "NO ANSWER from the server on $port:"; cat "$log"; exit 6
fi
echo "OK: Next.js $want serving the production build on $port"
