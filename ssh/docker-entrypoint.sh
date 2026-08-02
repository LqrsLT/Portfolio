#!/bin/sh
set -e

# The key lives on a volume so a restart does not look like a different host to
# everyone who has connected before.
if [ ! -f "$HOST_KEY_PATH" ]; then
    echo "generating a host key at $HOST_KEY_PATH"
    ssh-keygen -t ed25519 -N '' -C portfolio-ssh -f "$HOST_KEY_PATH" >/dev/null
fi

exec "$@"
