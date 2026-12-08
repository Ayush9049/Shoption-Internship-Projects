with open('app/page.tsx', 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Verify markers
assert 'New Empty Viewport' in lines[372], f"Expected New Empty Viewport at 373, got: {lines[372]}"
assert 'Section 9: Pre-Footer Book Demo CTA' in lines[608], f"Expected BookDemoCta at 609, got: {lines[608]}"

# Cut lines from index 372 to 608
new_lines = lines[:372] + lines[608:]

with open('app/page.tsx', 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print("SUCCESS: Removed Hidden Cost section. New line count:", len(new_lines))
