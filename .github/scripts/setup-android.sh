#!/usr/bin/env bash
set -euo pipefail

# GitHub's Ubuntu runner already includes Android command-line tools. Keep them
# rather than downloading an older SDK-tools revision over the runner's setup.
: "${ANDROID_HOME:?The runner must provide ANDROID_HOME}"
sdkmanager_path="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
if [[ ! -x "$sdkmanager_path" ]]; then
  echo "Android command-line tools are missing at $sdkmanager_path" >&2
  exit 1
fi
"$sdkmanager_path" --version

# Process substitution keeps yes's normal SIGPIPE out of the command's status.
# The SDK manager's actual exit status still fails this step on an error.
license_log="${RUNNER_TEMP:-/tmp}/homeserv-android-licenses.log"
if ! "$sdkmanager_path" --sdk_root="$ANDROID_HOME" --licenses < <(yes) >"$license_log" 2>&1; then
  cat "$license_log" >&2
  exit 1
fi
"$sdkmanager_path" --sdk_root="$ANDROID_HOME" \
  'platform-tools' 'platforms;android-36' 'build-tools;35.0.0' 'build-tools;36.0.0'
