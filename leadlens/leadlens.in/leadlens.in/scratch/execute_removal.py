with open('app/page.tsx', 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Verify markers
assert 'What We Provide Section' in lines[612], f"Expected What We Provide at line 613, got: {lines[612]}"
assert 'Section 9: Pre-Footer Book Demo CTA' in lines[1293], f"Expected BookDemoCTA at line 1294, got: {lines[1293]}"

# Cut out the 5 sections (indices 612 to 1293)
new_lines = lines[:612] + lines[1293:]

# Remove unused imports
cleaned_lines = []
for l in new_lines:
    if 'import CentralisedControlSection' in l:
        continue
    if 'import MobileShowcase' in l:
        continue
    if 'const [isYearly, setIsYearly]' in l:
        continue
    if 'const [selectedPlan, setSelectedPlan]' in l:
        continue
    cleaned_lines.append(l)

with open('app/page.tsx', 'w', encoding='utf-8') as f:
    f.writelines(cleaned_lines)

print("SUCCESS: 5 sections removed from app/page.tsx. New line count:", len(cleaned_lines))
