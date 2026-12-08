#!/bin/sh
# Serves ResumeCraft on this computer only and opens it. Resumes never leave this machine.
cd "$(dirname "$0")"
(sleep 1; open http://localhost:4700/) &
python3 serve.py
