with open('app/page.tsx', 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Verify markers
start_idx = None
end_idx = None

for i, l in enumerate(lines):
    if 'Workflow Problem Section' in l:
        start_idx = i - 1  # include blank line
    if 'Section 9: Pre-Footer Book Demo CTA' in l:
        end_idx = i - 1
        break

assert start_idx is not None, "Workflow Problem Section start not found"
assert end_idx is not None, "Section 9: Pre-Footer Book Demo CTA end not found"

print(f"Removing lines {start_idx+1} to {end_idx}")
new_lines = lines[:start_idx] + lines[end_idx:]

# Remove unused imports from lines 7-15
final_lines = []
for l in new_lines:
    if 'from "lucide-react"' in l:
        continue
    if 'import StatsSection' in l:
        continue
    if 'import WaveBackgroundSection' in l:
        continue
    if 'import LightRays' in l:
        continue
    if 'import BorderGlow' in l:
        continue
    if 'import SplitText' in l:
        continue
    if 'import TextType' in l:
        continue
    if 'import BlurText' in l:
        continue
    final_lines.append(l)

with open('app/page.tsx', 'w', encoding='utf-8') as f:
    f.writelines(final_lines)

print("SUCCESS: The Problem section and unused imports removed. New line count:", len(final_lines))
