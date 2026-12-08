with open('app/page.tsx', 'r', encoding='utf-8') as f:
    text = f.read()

# Verify that the markers exist
start_marker = "      {/* ── What We Provide Section ── */}"
end_marker = "      {/* ── Section 9: Pre-Footer Book Demo CTA (Figma 1:1) ── */}"

if start_marker not in text:
    print("ERROR: start_marker not found")
    exit(1)

if end_marker not in text:
    print("ERROR: end_marker not found")
    exit(1)

start_pos = text.index(start_marker)
end_pos = text.index(end_marker)

print(f"Cutting from index {start_pos} to {end_pos}")
removed_text = text[start_pos:end_pos]
print("Snippet of removed text (first 200 chars):")
print(removed_text[:200].encode('ascii', errors='replace').decode())
print("...")
print("Snippet of removed text (last 200 chars):")
print(removed_text[-200:].encode('ascii', errors='replace').decode())

new_text = text[:start_pos] + text[end_pos:]

# Remove unused imports and state
new_text = new_text.replace('import CentralisedControlSection from "./components/CentralisedControlSection";\r\n', '')
new_text = new_text.replace('import CentralisedControlSection from "./components/CentralisedControlSection";\n', '')

new_text = new_text.replace('import MobileShowcase from "./components/MobileShowcase";\r\n', '')
new_text = new_text.replace('import MobileShowcase from "./components/MobileShowcase";\n', '')

new_text = new_text.replace('  const [isYearly, setIsYearly] = useState(false);\r\n', '')
new_text = new_text.replace('  const [isYearly, setIsYearly] = useState(false);\n', '')

new_text = new_text.replace('  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);\r\n', '')
new_text = new_text.replace('  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);\n', '')

with open('app/page.tsx', 'w', encoding='utf-8') as f:
    f.write(new_text)

print("SUCCESS: app/page.tsx updated successfully.")
