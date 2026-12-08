with open('app/page.tsx', 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Verify markers
start_idx = None
end_idx = None

for i, l in enumerate(lines):
    if 'Solutions / Features Section - Team Visuals' in l:
        start_idx = i - 1  # include preceding blank line
    if 'Workflow Problem Section' in l:
        end_idx = i - 1
        break

assert start_idx is not None, "start_idx not found"
assert end_idx is not None, "end_idx not found"

print(f"Removing lines {start_idx+1} to {end_idx}:")
print("Start line:", repr(lines[start_idx]))
print("End line:", repr(lines[end_idx]))

new_lines = lines[:start_idx] + lines[end_idx:]

content = "".join(new_lines)

# Ensure #features anchor is on ConversationsViewSection
if 'id="features"' not in content:
    content = content.replace(
        '<ConversationsViewSection />',
        '<div id="features">\n        <ConversationsViewSection />\n      </div>'
    )

with open('app/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print("SUCCESS: Target Teams section removed, #features anchor preserved.")
