#!/usr/bin/env bash
# Fallback if models were not uploaded with the archive.
set -euo pipefail

DET="assets/models/scrfd_10g_kps.onnx"
REC="assets/models/adaface_ir101.onnx"

need_download=0
if [[ ! -f "$DET" || ! -f "$REC" ]]; then
  need_download=1
elif [[ $(wc -c < "$DET") -lt 1000000 || $(wc -c < "$REC") -lt 1000000 ]]; then
  need_download=1
fi

if [[ "$need_download" -eq 1 ]]; then
  echo "[eas-build-pre-install] Models missing — downloading..."
  npm run download-models
else
  echo "[eas-build-pre-install] Models already present"
  ls -lh "$DET" "$REC"
fi

# Best-effort prepare (quality signal). App still works if this fails.
if command -v python3 >/dev/null 2>&1; then
  python3 -m pip install --user --quiet onnx 2>/dev/null || true
  npm run prepare-models || echo "[eas-build-pre-install] prepare-models skipped"
fi
