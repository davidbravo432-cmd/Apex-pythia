#!/usr/bin/env bash
"""
Apex Sports Intelligence — CV Tagging Runner
Usage: ./run_tagger.sh -i <video> -o <output.json> [--visualize]
"""

set -euo pipefail

VENV="${CV_ENV:-/tmp/cv-env}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

usage() {
    cat <<EOF
Usage: $(basename "$0") -i INPUT_VIDEO [-o OUTPUT_JSON] [--visualize]

Run the Apex CV video tagging prototype.

Options:
  -i, --input     Input video file (required)
  -o, --output    Output JSON file (default: events.json)
  --visualize     Show live visualization window (requires display)
  -h, --help      Show this help

Examples:
  $(basename "$0") -i match.mp4 -o tags.json
  $(basename "$0") -i match.mp4 --visualize
EOF
    exit 0
}

INPUT=""
OUTPUT="events.json"
VISUALIZE=""

while [[ $# -gt 0 ]]; do
    case "$1" in
        -i|--input)    INPUT="$2"; shift 2 ;;
        -o|--output)   OUTPUT="$2"; shift 2 ;;
        --visualize)   VISUALIZE="--visualize"; shift ;;
        -h|--help)     usage ;;
        *) echo "Unknown option: $1"; usage ;;
    esac
done

if [[ -z "$INPUT" ]]; then
    echo "Error: --input is required"
    usage
fi

if [[ ! -f "$INPUT" ]]; then
    echo "Error: input file not found: $INPUT"
    exit 1
fi

# Activate virtual environment
if [[ ! -d "$VENV" ]]; then
    echo "Creating virtual environment..."
    python3 -m venv "$VENV"
    source "$VENV/bin/activate"
    pip install -q opencv-contrib-python numpy
else
    source "$VENV/bin/activate"
fi

echo "Running CV tagger on: $INPUT"
echo "Output: $OUTPUT"
python "$SCRIPT_DIR/video_tagging_prototype.py" -i "$INPUT" -o "$OUTPUT" $VISUALIZE