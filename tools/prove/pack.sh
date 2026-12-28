#!/bin/sh
# Packs the folder /out/NAME as /out/NAME.tar.gz: pack.sh NAME
#
# The same files always give the same archive, byte for byte. Their order, dates, owner and permissions are set
# here, so they don't depend on where or when it's packed.
set -eu
name=$1

# A folder that's shared with Windows doesn't keep track of which files can be run.
cp -R "/out/$name" /tmp/
cd /tmp
find "$name" -type d -exec chmod 755 {} +
find "$name" -type f -exec chmod 644 {} +
chmod 755 "$name/signal" "$name/verify.sh"

tar --create --file "$name.tar" --format ustar --sort name --mtime 2026-12-28T00:00:00Z \
    --owner 0 --group 0 --numeric-owner "$name"
gzip -9 -n -c "$name.tar" > "/out/$name.tar.gz"
